/**
 * The guest account, kept in this browser's localStorage and nowhere else. The page never sends the
 * recovery phrase or a secret key anywhere: keys are derived from the phrase in the page, and every
 * transaction is signed in the page. "Back up" downloads this record; "Forget" deletes it.
 *
 * A guest is a throwaway testnet account. Anyone who reads this browser's storage can spend its test QOR.
 */
import type { Bundle } from "../protocol/bundle";
import type { StepId, TxKind } from "./plan";

export const STORAGE_KEY = "courier.guest.v1";

export type GuestTx = { step: StepId | "fund"; label: string; kind: TxKind; hash: string; carrier?: string | null; at: string };

export type SavedBundle = {
  bundle: Bundle;
  hash: string;
  secrets: { signedPrekey: string; lastResortKem: string; oneTime: { kem: string; x25519: string }[] };
  /** One-time entries already used: their secrets are wiped here too. */
  used: number[];
};

export type SavedDelivery = {
  conversationId: string;
  counter: number;
  ciphertextHash: string;
  oneTimeIndex: number | null;
  invoiceText: string;
  sender: string;
  at: string;
};

export type GuestRecord = {
  v: 1;
  mnemonic: string;
  cosmos: string;
  evm: string;
  createdAt: string;
  backedUp: boolean;
  done: Partial<Record<StepId, true>>;
  txs: GuestTx[];
  bundle?: SavedBundle;
  delivery?: SavedDelivery;
};

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function storage(given?: StorageLike): StorageLike | null {
  if (given) return given;
  return typeof localStorage === "undefined" ? null : localStorage;
}

const WORDS = /^[a-z]+( [a-z]+){11}$|^[a-z]+( [a-z]+){23}$/;
const QOR = /^qor1[02-9ac-hj-np-z]{38}$/;
const EVM = /^0x[0-9a-f]{40}$/;
const HASH = /^(0x)?[0-9a-fA-F]{64}$/;

/** The record, or null when there is none or it is not in the expected shape (never a partial one). */
export function parseRecord(value: unknown): GuestRecord | null {
  const record = value as GuestRecord;
  if (!record || typeof record !== "object" || record.v !== 1) return null;
  if (typeof record.mnemonic !== "string" || !WORDS.test(record.mnemonic)) return null;
  if (!QOR.test(record.cosmos ?? "") || !EVM.test(record.evm ?? "")) return null;
  if (!Array.isArray(record.txs) || record.txs.some((tx) => !tx || !HASH.test(tx.hash ?? ""))) return null;
  if (typeof record.done !== "object" || record.done === null) return null;
  return { ...record, backedUp: record.backedUp === true };
}

export function loadGuest(given?: StorageLike): GuestRecord | null {
  const store = storage(given);
  if (!store) return null;
  const raw = store.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return parseRecord(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveGuest(record: GuestRecord, given?: StorageLike): void {
  storage(given)?.setItem(STORAGE_KEY, JSON.stringify(record));
}

export function forgetGuest(given?: StorageLike): void {
  storage(given)?.removeItem(STORAGE_KEY);
}

export function addTx(record: GuestRecord, tx: Omit<GuestTx, "at">, at = new Date().toISOString()): GuestRecord {
  return { ...record, txs: [...record.txs, { ...tx, at }] };
}

export function markDone(record: GuestRecord, step: StepId): GuestRecord {
  return { ...record, done: { ...record.done, [step]: true } };
}

/** The backup file: the whole record, pretty-printed, with a warning line on top. */
export function backupText(record: GuestRecord): string {
  return `${JSON.stringify(
    {
      warning: "Courier guest account on QoreChain testnet. This file holds the recovery phrase and prekey secrets: anyone with it controls the account.",
      ...record,
    },
    null,
    2,
  )}\n`;
}

/** Restores a backup file's text. Null when it is not a guest record. */
export function restoreText(text: string): GuestRecord | null {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    delete parsed.warning;
    return parseRecord(parsed);
  } catch {
    return null;
  }
}
