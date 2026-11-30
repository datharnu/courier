/**
 * The guest run's steps, in order. Each one reads the chain first, checks the refusal it must produce,
 * then sends; the page shows the cost before calling any of these.
 *
 *  1. create   - a recovery phrase made in this browser; the account, ML-DSA-87, ML-KEM-1024 and X25519 keys derived from it
 *  2. fund     - QoreX or the faucet (the page reads the balance; no server pays)
 *  3. register-mldsa, register-kem
 *  4. publish  - the guest's own bundle hash on PrekeyDirectory, in a scoped EVM window
 *  5. exchange - the demo vendor seals an invoice to that bundle (checked against the chain), the guest opens it (no transaction)
 *  6. receipt  - the guest's ML-DSA-87 receipt over that ciphertext, recorded on DeliveryReceipts
 */
import { deriveSealKeys } from "@qorechain/qoreseal";
import { pqSign } from "@qorechain/qoresign";
import { deriveUnifiedAccount, generateMnemonic, type UnifiedAccount } from "@qorechain/sdk";
import { bytesToHex, decodeFunctionResult, encodeFunctionData, getAddress, hexToBytes, type Address, type Hex } from "viem";
import { directoryAbi, encodeBundle, receiptsAbi, type Rpc } from "../check";
import { DELIVERY_RECEIPTS, DIRECTORY } from "../recorded";
import { flipSignature, makeGuestBundle, signGuestReceipt, type GuestKeys } from "./exchange";
import { dryRun, inWindow, readReceipt, type WindowRun } from "./chain";
import { isProjectAccount } from "./plan";
import type { GuestRecord, SavedBundle, SavedDelivery } from "./store";

/** A few minutes under the contract's 7-day cap, as `scripts/lib/publish.ts` uses. */
export const TTL = 7 * 24 * 60 * 60 - 600;

export type Derived = { account: UnifiedAccount; keys: GuestKeys };

export async function deriveGuest(mnemonic: string): Promise<Derived> {
  const account = await deriveUnifiedAccount(mnemonic);
  const seal = deriveSealKeys({ mnemonic, index: 0 });
  return {
    account,
    keys: { cosmos: account.cosmos, evm: account.evm.toLowerCase(), privateKey: account.privateKey as Hex, mldsaSecret: account.pqc.secretKey, seal },
  };
}

/** A new guest. A phrase that lands on a project account is discarded (it never will; the check is cheap). */
export async function createGuest(now = new Date()): Promise<GuestRecord> {
  for (;;) {
    const mnemonic = generateMnemonic(256);
    const account = await deriveUnifiedAccount(mnemonic);
    if (isProjectAccount(account.evm) || isProjectAccount(account.cosmos)) continue;
    return { v: 1, mnemonic, cosmos: account.cosmos, evm: account.evm.toLowerCase(), createdAt: now.toISOString(), backedUp: false, done: {}, txs: [] };
  }
}

export type Refusal = { label: string; outcome: string; expected: string };

/**
 * Before the publish: the contract's signing message must equal the local encoding; a copy of the
 * signature with one flipped byte must be refused SignatureInvalid; the genuine call must pass eth_call.
 */
export async function preparePublish(rpc: Rpc, derived: Derived, now: number): Promise<{ saved: SavedBundle; expiry: number; data: Hex; refusal: Refusal; genuine: string }> {
  const expiry = now + TTL;
  const saved = makeGuestBundle(derived.keys.seal.mlkemPublicKey, expiry);
  const owner = getAddress(derived.keys.evm);
  const local = encodeBundle(DIRECTORY as Address, owner, saved.hash as Hex, BigInt(expiry));
  const reply = (await rpc("eth_call", [{ to: DIRECTORY, data: encodeFunctionData({ abi: directoryAbi, functionName: "signingMessage", args: [owner, saved.hash as Hex, BigInt(expiry)] }) }, "latest"])) as Hex;
  const onChain = decodeFunctionResult({ abi: directoryAbi, functionName: "signingMessage", data: reply }) as unknown as Hex;
  if (typeof onChain !== "string" || onChain.toLowerCase() !== local.toLowerCase()) {
    throw new Error("PrekeyDirectory.signingMessage differs from the page's encoding. Nothing was signed.");
  }
  const signature = bytesToHex(pqSign(derived.keys.mldsaSecret, hexToBytes(local)));
  const forged = encodeFunctionData({ abi: directoryAbi, functionName: "publish", args: [saved.hash as Hex, BigInt(expiry), flipSignature(signature)] });
  const data = encodeFunctionData({ abi: directoryAbi, functionName: "publish", args: [saved.hash as Hex, BigInt(expiry), signature] });
  const refused = await dryRun(rpc, owner, DIRECTORY as Address, forged);
  const genuine = await dryRun(rpc, owner, DIRECTORY as Address, data);
  return { saved, expiry, data, genuine, refusal: { label: "publish with one flipped signature byte (eth_call)", outcome: refused, expected: "SignatureInvalid" } };
}

export async function sendPublish(derived: Derived, data: Hex, onStep?: (label: string, hash: string) => void): Promise<WindowRun> {
  return inWindow(derived.account, DIRECTORY as Address, data, onStep);
}

/** The receipt call and its refusals: a flipped signature byte, and (after recording) the same receipt again. */
export async function prepareReceipt(rpc: Rpc, derived: Derived, delivery: SavedDelivery): Promise<{ data: Hex; refusal: Refusal; genuine: string; args: { conversationId: Hex; counter: number; ciphertextHash: Hex; recipient: Address } }> {
  const recipient = getAddress(derived.keys.evm);
  const args = { conversationId: delivery.conversationId as Hex, counter: delivery.counter, ciphertextHash: delivery.ciphertextHash as Hex, recipient };
  const { signature } = signGuestReceipt(derived.keys.mldsaSecret, args);
  const call = (sig: Hex) => encodeFunctionData({ abi: receiptsAbi, functionName: "record", args: [args.conversationId, BigInt(args.counter), args.ciphertextHash, recipient, sig] });
  const refused = await dryRun(rpc, recipient, DELIVERY_RECEIPTS as Address, call(flipSignature(signature)));
  const data = call(signature);
  const genuine = await dryRun(rpc, recipient, DELIVERY_RECEIPTS as Address, data);
  return { data, args, genuine, refusal: { label: "receipt with one flipped signature byte (eth_call)", outcome: refused, expected: "SignatureInvalid" } };
}

export async function sendReceipt(derived: Derived, data: Hex, onStep?: (label: string, hash: string) => void): Promise<WindowRun> {
  return inWindow(derived.account, DELIVERY_RECEIPTS as Address, data, onStep);
}

/** After recording: the receipt is stored, and recording it again is refused AlreadyRecorded. */
export async function checkRecorded(rpc: Rpc, derived: Derived, data: Hex, args: { conversationId: Hex; counter: number; ciphertextHash: Hex; recipient: Address }) {
  const stored = await readReceipt(rpc, args);
  const again = await dryRun(rpc, getAddress(derived.keys.evm), DELIVERY_RECEIPTS as Address, data);
  return { stored, again: { label: "the same receipt recorded again (eth_call)", outcome: again, expected: "AlreadyRecorded" } satisfies Refusal };
}
