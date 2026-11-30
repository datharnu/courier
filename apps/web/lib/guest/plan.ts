/**
 * The /app/try/live guest run: what each step costs, what it needs, and where its transaction can be
 * opened. Pure: no network, no storage. The page asks this before every send so a visitor sees the
 * cost first.
 *
 * Every transaction is signed in the visitor's browser by a guest account the browser made. No server
 * holds a key or pays a fee, and no project account (spike, the demo identities, the recorded owners)
 * is ever used.
 */
import { DELIVERY_RECEIPTS, DIRECTORY } from "../recorded";

export const CHAIN = "qorechain-diana";
export const EXPLORER = "https://explore.qore.network";
export const REST_PUBLIC = "https://api-testnet.qore.host";
export const FAUCET = "https://dashboard.qorechain.io/faucet";

/** The fee every native transaction is sent with (the scripts and Haven Escrow's practice desk use the same). */
export const NATIVE_FEE_UQOR = 180_000n;
export const NATIVE_FEE = { amount: [{ denom: "uqor", amount: NATIVE_FEE_UQOR.toString() }], gas: "1200000" } as const;
/** The value cap of a scoped EVM window: it pays the gas of the one call inside (publish ~247k gas, receipt ~288k gas, about 32,000 uqor). */
export const WINDOW_CAP_UQOR = 200_000n;
/** About 290,000 gas at the testnet's price. Shown as the expected cost; the cap above is the most it can take. */
export const CALL_GAS_UQOR = 33_000n;

export type StepId = "register-mldsa" | "register-kem" | "publish" | "receipt";

export type StepCost = {
  id: StepId;
  label: string;
  /** What the step should cost. */
  expectUqor: bigint;
  /** The most it can take: fees plus the window cap. The balance must cover this before the page sends. */
  reserveUqor: bigint;
  /** How the transactions are signed. */
  signing: string;
  txs: string;
};

export const STEPS: readonly StepCost[] = [
  {
    id: "register-mldsa",
    label: "Register your ML-DSA-87 key with proof of possession",
    expectUqor: NATIVE_FEE_UQOR,
    reserveUqor: NATIVE_FEE_UQOR,
    signing: "Classical (secp256k1). The chain requires the first registration to be classical; it carries the ML-DSA-87 proof of possession.",
    txs: "1 Cosmos transaction (MsgRegisterPQCKey)",
  },
  {
    id: "register-kem",
    label: "Register your ML-KEM-1024 identity key",
    expectUqor: NATIVE_FEE_UQOR,
    reserveUqor: NATIVE_FEE_UQOR,
    signing: "Hybrid: secp256k1 + ML-DSA-87.",
    txs: "1 Cosmos transaction (MsgRegisterKEMKey)",
  },
  {
    id: "publish",
    label: "Publish your prekey bundle hash to PrekeyDirectory",
    expectUqor: 2n * NATIVE_FEE_UQOR + CALL_GAS_UQOR,
    reserveUqor: 2n * NATIVE_FEE_UQOR + WINDOW_CAP_UQOR,
    signing: "Window open and close are hybrid-signed; the bundle hash is signed with your ML-DSA-87 key and checked on chain by pqcVerify.",
    txs: "Open a scoped EVM window (1 call, PrekeyDirectory only), PrekeyDirectory.publish, close the window",
  },
  {
    id: "receipt",
    label: "Record your delivery receipt on DeliveryReceipts",
    expectUqor: 2n * NATIVE_FEE_UQOR + CALL_GAS_UQOR,
    reserveUqor: 2n * NATIVE_FEE_UQOR + WINDOW_CAP_UQOR,
    signing: "Window open and close are hybrid-signed; the receipt is signed with your ML-DSA-87 key and checked on chain by pqcVerify.",
    txs: "Open a scoped EVM window (1 call, DeliveryReceipts only), DeliveryReceipts.record, close the window",
  },
];

export function stepCost(id: StepId): StepCost {
  const step = STEPS.find((item) => item.id === id);
  if (!step) throw new Error(`unknown step ${id}`);
  return step;
}

/** What to fund the guest with: every step's reserve, rounded up to the next 0.1 QOR. */
export function suggestedFundingUqor(): bigint {
  const total = STEPS.reduce((sum, step) => sum + step.reserveUqor, 0n);
  return ((total + 99_999n) / 100_000n) * 100_000n;
}

/** Steps still to run and what they can take in total. */
export function remainingReserve(done: ReadonlySet<StepId>): bigint {
  return STEPS.filter((step) => !done.has(step.id)).reduce((sum, step) => sum + step.reserveUqor, 0n);
}

/** Null when the balance covers the step, or the plain reason it does not. */
export function shortfall(id: StepId, balanceUqor: bigint): string | null {
  const step = stepCost(id);
  if (balanceUqor >= step.reserveUqor) return null;
  return `This step can take up to ${qor(step.reserveUqor)} QOR and the guest account holds ${qor(balanceUqor)} QOR. Fund it first.`;
}

export function qor(uqor: bigint): string {
  const negative = uqor < 0n;
  const value = negative ? -uqor : uqor;
  const whole = value / 1_000_000n;
  const part = (value % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${part ? `.${part}` : ""}`;
}

/** Whole QOR as uqor. Accepts "1", "1.5", "0.25"; refuses anything else and more than 6 decimals. */
export function parseQor(text: string): bigint | null {
  const match = /^\s*(\d{1,6})(?:\.(\d{1,6}))?\s*$/.exec(text);
  if (!match) return null;
  return BigInt(match[1]) * 1_000_000n + BigInt((match[2] ?? "").padEnd(6, "0") || "0");
}

export type TxKind = "cosmos" | "evm";

export type TxLink = { explorer: string | null; json: string };

/**
 * Explorer and JSON links. A Cosmos hash opens directly. An EVM (0x) hash travels inside a Cosmos
 * carrier, so its explorer link needs the carrier hash (looked up after inclusion); its JSON link finds
 * it by the 0x hash.
 */
export function txLinks(kind: TxKind, hash: string, carrier?: string | null): TxLink {
  if (kind === "cosmos") {
    const upper = hash.replace(/^0x/, "").toUpperCase();
    return { explorer: `${EXPLORER}/tx/${upper}`, json: `${REST_PUBLIC}/cosmos/tx/v1beta1/txs/${upper}` };
  }
  const query = encodeURIComponent(`ethereum_tx.ethereumTxHash='${hash.toLowerCase()}'`);
  return {
    explorer: carrier ? `${EXPLORER}/tx/${carrier.toUpperCase()}` : null,
    json: `${REST_PUBLIC}/cosmos/tx/v1beta1/txs?query=${query}`,
  };
}

export function addressLink(address: string): string {
  return `${EXPLORER}/address/${address}`;
}

/**
 * Project and recorded accounts. A guest that derives to one of these is discarded, and the page never
 * sends from one: `spike` (deployer and relayer for every Haven entry), the recorded owners, the public
 * /app/try demo identities, and the contracts.
 */
const PROJECT = [
  "0xac52f45e6787c08e3b22f45e7f35803fc13e7396", // spike
  "0xf09cc23e992a4591a456836d7223655399d0bb90", // steward-vendor
  "0x5f704d258733e4cc8a776ec8306144c84f1ebacf", // courier-carol
  "0xce6840d95403021943d705bc9c3131a5476c60b0", // courier-demo-vendor
  "0x5d03d1cbbf02398bfcbd0ad2eab9b473a65e5fb7", // courier-demo-client
  DIRECTORY,
  DELIVERY_RECEIPTS,
  "0x0fef978df64a5516e9f52ba1f4b2bbea6b7bd98c", // MemoPay
].map((address) => address.toLowerCase());

const PROJECT_COSMOS = ["qor143f0ghn8slqguwez73087dvq8lqnuuukqdu9fl", "qor1ee5ypk25qvppjs7hqk7fcvf354rkcc9sqcak0u", "qor1t5parjalqguchl9aptfw4wd5wwn9uhahusfkdu"];

export function isProjectAccount(address: string): boolean {
  const lower = address.toLowerCase();
  return PROJECT.includes(lower) || PROJECT_COSMOS.includes(lower);
}
