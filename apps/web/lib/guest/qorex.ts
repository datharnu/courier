/**
 * QoreX, the QoreChain wallet, in the guest run. Adapted from Haven Escrow's practice desk
 * (`haven/escrow/apps/web/lib/practice-wallet.ts`, same author, Apache-2.0), without the MetaMask path.
 *
 * What QoreX does here: it names the visitor (its qor1 address) and sends test QOR to the guest account
 * with a bank MsgSend that QoreX shows, signs and broadcasts itself. The page never sees QoreX's keys.
 *
 * What QoreX cannot do here, and why the guest account exists:
 *  - Courier's on-chain steps verify an ML-DSA-87 signature over a contract-specific message
 *    (`PrekeyDirectory.publish`, `DeliveryReceipts.record`) with `pqcVerify`. QoreX's injected API
 *    (`listAccounts`, `connectProofPicksAccount`, `executeRequest`, `signAndBroadcast`) offers no way to
 *    sign arbitrary bytes with the account's ML-DSA-87 key, so it cannot make those signatures.
 *  - Its EVM provider (EIP-1193) is a classical secp256k1 signer and answers some methods with
 *    "not yet supported" (code 4200); it does not open or close a scoped EVM window
 *    (`MsgOpenEVMWindow`), which this chain requires before an EVM call.
 *  - Courier also needs the ML-KEM-1024 and X25519 secrets on the device that opens messages; a wallet does not hold those.
 * So the guest's keys live in this browser, and QoreX funds and identifies.
 */
import { MsgSend } from "cosmjs-types/cosmos/bank/v1beta1/tx";
import { getQorexNative, hasCapability, isQorexInstalled, qorexSignAndBroadcast } from "@qorechain/qorex-types";
import { CHAIN } from "./plan";

export const QOREX_LIMITS =
  "QoreX funds the guest and names you. It cannot sign Courier's ML-DSA-87 messages (no arbitrary-bytes ML-DSA-87 signing in its API) or open a scoped EVM window, so the publish and the receipt are signed by the guest keys in this browser.";

export function qorexPresent(): boolean {
  try {
    return isQorexInstalled();
  } catch {
    return false;
  }
}

function sendError(error: unknown, uqor: bigint): Error {
  const message = error instanceof Error ? error.message : "";
  if (/\(code 5\)|insufficient funds/i.test(message)) {
    return new Error(`QoreX does not have enough QOR to send ${uqor.toString()} uqor. Fund the QoreX account from the faucet, or lower the amount.`);
  }
  if (/reject|denied|cancel/i.test(message)) return new Error("You cancelled in QoreX. Nothing was sent.");
  return error instanceof Error ? error : new Error("QoreX could not send.");
}

/** The visitor's QoreX address on qorechain-diana. */
export async function qorexAddress(): Promise<string> {
  const native = getQorexNative();
  if (!native) throw new Error("QoreX is not installed in this browser. The faucet works without it.");
  await native.enable(CHAIN);
  const key = await native.getKey(CHAIN);
  return key.bech32Address;
}

/** QoreX shows the send, sets the fee, signs and broadcasts. Returns the Cosmos transaction hash. */
export async function fundFromQorex(toCosmos: string, uqor: bigint): Promise<{ hash: string; from: string }> {
  const native = getQorexNative();
  if (!native) throw new Error("QoreX is not installed in this browser. The faucet works without it.");
  if (!hasCapability(native, "signAndBroadcast")) throw new Error("This QoreX cannot send a transaction yet. Use the faucet.");
  await native.enable(CHAIN);
  const key = await native.getKey(CHAIN);
  const value = MsgSend.encode({
    fromAddress: key.bech32Address,
    toAddress: toCosmos,
    amount: [{ denom: "uqor", amount: uqor.toString() }],
  }).finish();
  let result: { txHash: string; code: number };
  try {
    result = await qorexSignAndBroadcast({ chainId: CHAIN, messages: [{ typeUrl: MsgSend.typeUrl, value }] });
  } catch (error) {
    throw sendError(error, uqor);
  }
  if (result.code === 5) throw sendError(new Error("Transaction failed on-chain (code 5)."), uqor);
  if (result.code !== 0) throw new Error(`QoreX reported code ${result.code}.`);
  return { hash: result.txHash, from: key.bech32Address };
}
