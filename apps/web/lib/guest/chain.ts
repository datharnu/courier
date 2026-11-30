/**
 * The network half of the guest run. Every transaction is signed here, in the browser, by the guest
 * account; no server holds a key or pays a fee.
 *
 * Adapted from Haven Escrow's practice desk (`haven/escrow/apps/web/lib/practice-chain.ts`, same author,
 * Apache-2.0): the REST and RPC reads go through same-origin rewrites in `next.config.ts` because the
 * QoreChain REST and Tendermint RPC endpoints send no CORS headers; EVM calls go straight to the public
 * EVM RPC, which does. The sequence handling (REST account vs pending EVM nonce) is the same.
 */
import { evmWindowCost } from "@qorechain/evm";
import { ALGORITHM_ML_KEM_1024 } from "@qorechain/qoreseal";
import {
  EthNativeSigner,
  REGISTER_KEM_KEY_TYPE_URL,
  buildRegisterPqcKeyMsg,
  closeEvmWindowMsg,
  fetchEvmWindow,
  openEvmWindowMsg,
  signProofOfPossession,
  type EncodeObject,
  type EthBroadcaster,
  type UnifiedAccount,
} from "@qorechain/sdk";
import {
  createPublicClient,
  createWalletClient,
  decodeErrorResult,
  decodeFunctionResult,
  encodeFunctionData,
  getAddress,
  hexToBytes,
  http,
  toFunctionSelector,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { CHAIN_ID, CallError, EVM_RPC, NETWORK, directoryAbi, receiptsAbi, type Rpc } from "../check";
import { DELIVERY_RECEIPTS, DIRECTORY } from "../recorded";
import { mldsaKey } from "../try/chain";
import { readRegistryKem } from "../try/registry";
import type { DemoFixture } from "../try/demo-keys";
import type { GuestChainView } from "./exchange";
import { CHAIN, NATIVE_FEE, WINDOW_CAP_UQOR, isProjectAccount } from "./plan";

export const REST = "/qore-rest";
export const RPC = "/qore-rpc";
export const SIGNATURE_INVALID = toFunctionSelector("SignatureInvalid()");

const diana = {
  id: Number(CHAIN_ID),
  name: "QoreChain Diana",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [EVM_RPC] } },
} as const;

function publicClient() {
  return createPublicClient({ chain: diana, transport: http(EVM_RPC) });
}

/** The plain name of a revert, or "undecoded". */
export function revertName(data: Hex | undefined): string {
  if (!data || data === "0x") return "no revert data";
  for (const abi of [directoryAbi, receiptsAbi]) {
    try {
      return decodeErrorResult({ abi, data }).errorName;
    } catch {
      continue;
    }
  }
  return data.slice(0, 10) === SIGNATURE_INVALID ? "SignatureInvalid" : `undecoded ${data.slice(0, 10)}`;
}

// ---------------------------------------------------------------- reads

async function restJson(path: string): Promise<{ status: number; body: unknown }> {
  let response: Response;
  try {
    response = await fetch(`${REST}${path}`, { headers: { accept: "application/json" } });
  } catch {
    throw new Error(NETWORK);
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { status: response.status, body };
}

export async function readUqor(cosmos: string): Promise<bigint> {
  const { status, body } = await restJson(`/cosmos/bank/v1beta1/balances/${cosmos}`);
  if (status === 404) return 0n;
  if (status !== 200) throw new Error(NETWORK);
  const balances = (body as { balances?: { denom: string; amount: string }[] })?.balances ?? [];
  return BigInt(balances.find((coin) => coin.denom === "uqor")?.amount ?? "0");
}

async function call(rpc: Rpc, to: Address, data: Hex): Promise<Hex> {
  const hex = await rpc("eth_call", [{ to, data }, "latest"]);
  if (typeof hex !== "string" || !hex.startsWith("0x")) throw new Error("eth_call returned no hex");
  return hex as Hex;
}

/** PrekeyDirectory.current(guest), both accounts' ML-DSA-87 keys, both ML-KEM-1024 registry keys, and the chain time. */
export async function readGuestChain(rpc: Rpc, guest: { cosmos: string; evm: string }, fixture: DemoFixture): Promise<GuestChainView> {
  const block = (await rpc("eth_getBlockByNumber", ["latest", false])) as { timestamp?: string } | null;
  if (!block?.timestamp) throw new Error("The latest block had no timestamp.");
  const now = Number(BigInt(block.timestamp));
  const current = decodeFunctionResult({
    abi: directoryAbi,
    functionName: "current",
    data: await call(rpc, DIRECTORY as Address, encodeFunctionData({ abi: directoryAbi, functionName: "current", args: [guest.evm as Address] })),
  }) as unknown as readonly [Hex, bigint, boolean];
  const [guestMldsa, vendorMldsa, guestKem, vendorKem] = await Promise.all([
    mldsaKey(rpc, guest.evm),
    mldsaKey(rpc, fixture.vendor.evm),
    readRegistryKem(guest.cosmos),
    readRegistryKem(fixture.vendor.cosmos),
  ]);
  return {
    hash: current[0].toLowerCase(),
    expiry: Number(current[1]),
    live: current[2] === true,
    now,
    guestMldsa,
    vendorMldsa,
    guestRegistryKem: guestKem.ok ? guestKem.kem : null,
    vendorRegistryKem: vendorKem.ok ? vendorKem.kem : null,
  };
}

/** A recorded receipt: the submitter and the block time, or null when none is stored. */
export async function readReceipt(rpc: Rpc, args: { conversationId: Hex; counter: number; ciphertextHash: Hex; recipient: Address }): Promise<{ submitter: string; recordedAt: number } | null> {
  const data = encodeFunctionData({ abi: receiptsAbi, functionName: "receipt", args: [args.conversationId, BigInt(args.counter), args.ciphertextHash, args.recipient] });
  const decoded = decodeFunctionResult({ abi: receiptsAbi, functionName: "receipt", data: await call(rpc, DELIVERY_RECEIPTS as Address, data) }) as unknown as readonly [string, bigint];
  return decoded[1] === 0n ? null : { submitter: decoded[0].toLowerCase(), recordedAt: Number(decoded[1]) };
}

/**
 * Runs a call with eth_call and returns its revert name, or "accepted". This RPC drops revert data
 * from eth_estimateGas, and eth_call keeps it, so every refusal the page shows comes from here.
 */
export async function dryRun(rpc: Rpc, from: Address, to: Address, data: Hex): Promise<string> {
  try {
    await rpc("eth_call", [{ from, to, data }, "latest"]);
    return "accepted";
  } catch (error) {
    if (error instanceof CallError) return revertName(error.data);
    throw error;
  }
}

/** The Cosmos carrier of an EVM transaction, for its explorer link. Null until it is indexed. */
export async function carrierOf(evmHash: Hex): Promise<string | null> {
  const query = encodeURIComponent(`ethereum_tx.ethereumTxHash='${evmHash.toLowerCase()}'`);
  try {
    const { status, body } = await restJson(`/cosmos/tx/v1beta1/txs?query=${query}`);
    if (status !== 200) return null;
    const hash = (body as { tx_responses?: { txhash?: string }[] })?.tx_responses?.[0]?.txhash;
    return typeof hash === "string" ? hash : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- native transactions

function toBase64(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits for a Cosmos transaction to be included and returns its result code and log. */
export async function waitForCosmosTx(hash: string, tries = 40): Promise<{ code: number; log: string }> {
  for (let i = 0; i < tries; i++) {
    const { status, body } = await restJson(`/cosmos/tx/v1beta1/txs/${hash.toUpperCase()}`).catch(() => ({ status: 0, body: null }));
    if (status === 200) {
      const response = (body as { tx_response?: { code?: number; raw_log?: string } })?.tx_response;
      return { code: Number(response?.code ?? 0), log: response?.raw_log ?? "" };
    }
    await delay(1000);
  }
  throw new Error(`Transaction ${hash} was not included within ${tries} seconds. Check it in the explorer before trying again.`);
}

async function broadcastTx(tx: Uint8Array): Promise<{ code: number; transactionHash: string; rawLog?: string }> {
  let response: Response;
  try {
    response = await fetch(RPC, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "broadcast_tx_sync", params: { tx: toBase64(tx) } }),
    });
  } catch {
    throw new Error(NETWORK);
  }
  if (!response.ok) throw new Error(NETWORK);
  const body = (await response.json()) as { error?: { message?: string; data?: string }; result?: { code?: number; hash?: string; log?: string } };
  if (body.error) throw new Error(body.error.data || body.error.message || "The node refused the transaction.");
  const result = body.result;
  if (!result?.hash) throw new Error("The node returned no transaction hash.");
  if ((result.code ?? 0) !== 0) return { code: result.code ?? 1, transactionHash: result.hash, rawLog: result.log };
  const included = await waitForCosmosTx(result.hash);
  return { code: included.code, transactionHash: result.hash, rawLog: included.log };
}

const transport: EthBroadcaster = { broadcastTx };

/** The next sequence: the higher of the REST account sequence, the pending EVM nonce, and what this page already used. */
export function chooseSequence(rest: bigint | null, pending: bigint, held: bigint | null): bigint {
  let sequence = pending;
  if (rest !== null && rest > sequence) sequence = rest;
  if (held !== null && held > sequence) sequence = held;
  return sequence;
}

const heldSequence = new Map<string, bigint>();

function noteUsed(cosmos: string, used: bigint) {
  const next = used + 1n;
  const current = heldSequence.get(cosmos);
  if (current === undefined || next > current) heldSequence.set(cosmos, next);
}

async function accountAuth(account: UnifiedAccount): Promise<{ accountNumber: bigint; sequence: bigint }> {
  const { status, body } = await restJson(`/cosmos/auth/v1beta1/accounts/${account.cosmos}`);
  if (status === 404) throw new Error("The guest account is not on chain yet. Fund it with test QOR first.");
  if (status !== 200) throw new Error(NETWORK);
  const value = (body as { account?: { account_number?: string; sequence?: string; base_account?: { account_number?: string; sequence?: string } } })?.account;
  const accountNumber = value?.account_number ?? value?.base_account?.account_number;
  if (!accountNumber) throw new Error("The account is on chain but has no account number.");
  const restSequence = value?.sequence ?? value?.base_account?.sequence;
  const pending = await publicClient().getTransactionCount({ address: getAddress(account.evm), blockTag: "pending" });
  return {
    accountNumber: BigInt(accountNumber),
    sequence: chooseSequence(restSequence === undefined ? null : BigInt(restSequence), BigInt(pending), heldSequence.get(account.cosmos) ?? null),
  };
}

function guard(account: UnifiedAccount) {
  if (isProjectAccount(account.evm) || isProjectAccount(account.cosmos)) {
    throw new Error("This page never sends from a project or recorded account.");
  }
}

async function broadcast(account: UnifiedAccount, messages: readonly EncodeObject[], signMode: "hybrid" | "classical"): Promise<{ hash: string; sequence: bigint }> {
  guard(account);
  let retried = false;
  for (;;) {
    const auth = await accountAuth(account);
    const signer = new EthNativeSigner(account, { signMode, rest: REST, signBytesVersion: "auto" });
    try {
      const result = await signer.signAndBroadcast(transport, {
        chainId: CHAIN,
        messages,
        fee: { amount: [...NATIVE_FEE.amount], gas: NATIVE_FEE.gas },
        accountNumber: auth.accountNumber,
        sequence: auth.sequence,
      });
      noteUsed(account.cosmos, auth.sequence);
      const code = (result as { code?: number }).code ?? 0;
      if (code !== 0) throw new Error(`The chain refused ${result.transactionHash} with code ${code}: ${(result as { rawLog?: string }).rawLog ?? ""}`);
      return { hash: result.transactionHash, sequence: auth.sequence };
    } catch (caught) {
      const log = caught instanceof Error ? caught.message : "The node refused the transaction.";
      if (!retried && /account sequence mismatch|incorrect account sequence/.test(log)) {
        heldSequence.delete(account.cosmos);
        retried = true;
        await delay(1000);
        continue;
      }
      throw caught;
    }
  }
}

/** MsgRegisterPQCKey with an ML-DSA-87 proof of possession. The chain requires this one to be classical-signed. */
export async function registerMldsa(account: UnifiedAccount): Promise<string> {
  const proof = signProofOfPossession({ chainId: CHAIN, account: account.cosmos, algorithmId: 1, keypair: account.pqc });
  const sent = await broadcast(
    account,
    [buildRegisterPqcKeyMsg(account.cosmos, { pqcKeypair: account.pqc, ecdsaPubkey: hexToBytes(account.publicKey as Hex), proofOfPossession: proof, keyType: "hybrid" })],
    "classical",
  );
  return sent.hash;
}

/** MsgRegisterKEMKey for the guest's ML-KEM-1024 identity key, hybrid-signed. */
export async function registerKem(account: UnifiedAccount, identityKem: Uint8Array): Promise<string> {
  const sent = await broadcast(
    account,
    [{ typeUrl: REGISTER_KEM_KEY_TYPE_URL, value: { sender: account.cosmos, algorithmId: ALGORITHM_ML_KEM_1024, publicKey: identityKem } }],
    "hybrid",
  );
  return sent.hash;
}

// ---------------------------------------------------------------- scoped EVM window

export type WindowRun = { openHash: string; callHash: Hex; closeHash: string; gasUsed: bigint };

async function waitForWindow(cosmos: string): Promise<void> {
  for (let i = 0; i < 20; i++) {
    const window = await fetchEvmWindow({ rest: REST, address: cosmos });
    if (window.live) return;
    await delay(500);
  }
  throw new Error("The EVM window did not become live.");
}

/**
 * Opens a scoped EVM window (one call, one target, value capped at WINDOW_CAP_UQOR) with a hybrid-signed
 * transaction, sends the call from the guest's EVM key, and always closes the window, even when the call fails.
 */
export async function inWindow(account: UnifiedAccount, target: Address, data: Hex, onStep?: (label: string, hash: string) => void): Promise<WindowRun> {
  guard(account);
  const client = publicClient();
  const from = getAddress(account.evm);
  const gasPrice = await client.getGasPrice();
  let gas: bigint;
  try {
    const estimated = await client.estimateGas({ account: from, to: target, data });
    gas = estimated + estimated / 5n;
  } catch {
    throw new Error("The contract refused this call before anything was sent (eth_estimateGas reverted).");
  }
  const budget = evmWindowCost({ gas, maxFeePerGas: gasPrice });
  if (budget > WINDOW_CAP_UQOR) throw new Error(`The call would need ${budget} uqor of gas, above the ${WINDOW_CAP_UQOR} uqor window cap. Nothing was sent.`);
  const opened = await broadcast(
    account,
    [openEvmWindowMsg({ sender: account.cosmos, blocks: 120, maxTxs: 1, maxValue: WINDOW_CAP_UQOR.toString(), allowedTargets: [target] })],
    "hybrid",
  );
  onStep?.("open window", opened.hash);
  let callHash: Hex | undefined;
  let gasUsed = 0n;
  let failure: unknown;
  try {
    await waitForWindow(account.cosmos);
    const signer = privateKeyToAccount(account.privateKey as Hex);
    const wallet = createWalletClient({ account: signer, chain: diana, transport: http(EVM_RPC) });
    const nonce = opened.sequence + 1n;
    callHash = await wallet.sendTransaction({ to: target, data, gas, nonce: Number(nonce), maxFeePerGas: gasPrice, maxPriorityFeePerGas: gasPrice });
    noteUsed(account.cosmos, nonce);
    onStep?.("call", callHash);
    const receipt = await client.waitForTransactionReceipt({ hash: callHash });
    gasUsed = receipt.gasUsed;
    if (receipt.status !== "success") throw new Error(`The call ${callHash} reverted on chain.`);
  } catch (error) {
    failure = error;
  }
  const closed = await broadcast(account, [closeEvmWindowMsg(account.cosmos)], "hybrid");
  onStep?.("close window", closed.hash);
  if (failure) throw failure;
  return { openHash: opened.hash, callHash: callHash!, closeHash: closed.hash, gasUsed };
}
