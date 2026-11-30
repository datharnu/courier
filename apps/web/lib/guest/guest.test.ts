import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pqVerify } from "@qorechain/qoresign";
import { bytesToHex, decodeErrorResult, encodeErrorResult, hexToBytes, type Address, type Hex } from "viem";
import { describe, expect, it } from "vitest";
import { directoryAbi, receiptsAbi } from "../check";
import { parseDemoFixture } from "../try/demo-keys";
import { chooseSequence, revertName, SIGNATURE_INVALID } from "./chain";
import { flipSignature, guestCard, guestOpens, makeGuestBundle, nextOneTime, relayOffer, signGuestReceipt, vendorSeals, type GuestChainView } from "./exchange";
import { STEPS, isProjectAccount, parseQor, qor, remainingReserve, shortfall, suggestedFundingUqor, txLinks } from "./plan";
import { QOREX_LIMITS } from "./qorex";
import { createGuest, deriveGuest } from "./run";
import { addTx, backupText, forgetGuest, loadGuest, markDone, parseRecord, restoreText, saveGuest, STORAGE_KEY } from "./store";

const fixture = parseDemoFixture(JSON.parse(readFileSync(join(process.cwd(), "fixtures/demo/identities.json"), "utf8")));
const NOW = 1_800_000_000;

function memoryStorage() {
  const map = new Map<string, string>();
  return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k), map };
}

const hex = (bytes: Uint8Array) => bytesToHex(bytes).toLowerCase();

describe("guest plan", () => {
  it("prices every step before it is sent, and suggests enough to run them all", () => {
    expect(STEPS.map((s) => s.id)).toEqual(["register-mldsa", "register-kem", "publish", "receipt"]);
    const total = STEPS.reduce((sum, s) => sum + s.reserveUqor, 0n);
    expect(total).toBe(1_480_000n);
    expect(suggestedFundingUqor()).toBe(1_500_000n);
    expect(remainingReserve(new Set(["register-mldsa", "register-kem"]))).toBe(1_120_000n);
    expect(shortfall("publish", 559_999n)).toMatch(/up to 0.56 QOR/);
    expect(shortfall("publish", 560_000n)).toBeNull();
    for (const step of STEPS) expect(step.expectUqor <= step.reserveUqor).toBe(true);
  });

  it("formats and parses QOR without floating point", () => {
    expect(qor(1_500_000n)).toBe("1.5");
    expect(qor(180_000n)).toBe("0.18");
    expect(qor(2_000_000n)).toBe("2");
    expect(parseQor("1.5")).toBe(1_500_000n);
    expect(parseQor("0.000001")).toBe(1n);
    for (const bad of ["", "-1", "1e3", "1.0000001", "abc"]) expect(parseQor(bad)).toBeNull();
  });

  it("links a Cosmos hash directly and an EVM hash by query until its carrier is known", () => {
    const cosmos = txLinks("cosmos", "9d191e8d705d00650a733b4e82657472b25516694a90a5edea50f29cb258a58e");
    expect(cosmos.explorer).toBe("https://explore.qore.network/tx/9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E");
    expect(cosmos.json).toBe("https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E");
    const evmHash = `0x${"ab".repeat(32)}`;
    expect(txLinks("evm", evmHash).explorer).toBeNull();
    expect(txLinks("evm", evmHash).json).toContain("ethereum_tx.ethereumTxHash%3D'0x");
    expect(txLinks("evm", evmHash, "c0ffee").explorer).toBe("https://explore.qore.network/tx/C0FFEE");
  });

  it("never treats spike, the recorded owners or the demo identities as a guest", () => {
    expect(isProjectAccount("0xAC52F45E6787C08E3B22F45E7F35803FC13E7396")).toBe(true);
    expect(isProjectAccount("qor143f0ghn8slqguwez73087dvq8lqnuuukqdu9fl")).toBe(true);
    expect(isProjectAccount(fixture.vendor.evm)).toBe(true);
    expect(isProjectAccount(fixture.client.cosmos)).toBe(true);
    expect(isProjectAccount("0x1111111111111111111111111111111111111111")).toBe(false);
  });

  it("states what QoreX cannot sign", () => {
    expect(QOREX_LIMITS).toMatch(/cannot sign Courier's ML-DSA-87/);
    expect(QOREX_LIMITS).toMatch(/scoped EVM window/);
  });
});

describe("guest store", () => {
  it("keeps the record in local storage, backs it up, restores it, and forgets it", async () => {
    const store = memoryStorage();
    const record = await createGuest(new Date("2026-11-30T00:00:00Z"));
    expect(record.mnemonic.split(" ")).toHaveLength(24);
    saveGuest(record, store);
    expect(loadGuest(store)).toEqual(record);
    const next = markDone(addTx(record, { step: "register-mldsa", label: "x", kind: "cosmos", hash: "AB".repeat(32) }, "t"), "register-mldsa");
    expect(next.done["register-mldsa"]).toBe(true);
    expect(next.txs).toHaveLength(1);
    expect(restoreText(backupText(next))).toEqual(next);
    expect(backupText(next)).toMatch(/anyone with it controls the account/);
    forgetGuest(store);
    expect(store.map.has(STORAGE_KEY)).toBe(false);
    expect(loadGuest(store)).toBeNull();
  });

  it("refuses a malformed or partial record instead of half-loading it", async () => {
    const record = await createGuest();
    expect(parseRecord({ ...record, mnemonic: "one two" })).toBeNull();
    expect(parseRecord({ ...record, cosmos: "cosmos1abc" })).toBeNull();
    expect(parseRecord({ ...record, txs: [{ hash: "nope" }] })).toBeNull();
    expect(parseRecord({ ...record, v: 2 })).toBeNull();
    expect(restoreText("not json")).toBeNull();
  });
});

describe("guest exchange (protocol code, mocked chain view)", async () => {
  const guestRecord = await createGuest();
  const guest = await deriveGuest(guestRecord.mnemonic);
  const vendor = await deriveGuest(fixture.vendor.mnemonic);
  const saved = makeGuestBundle(guest.keys.seal.mlkemPublicKey, NOW + 3 * 24 * 3600);
  const card = guestCard(guest.keys);
  const view: GuestChainView = {
    hash: saved.hash,
    expiry: saved.bundle.expiry,
    live: true,
    now: NOW,
    guestMldsa: guest.account.pqc.publicKey,
    guestRegistryKem: hex(guest.keys.seal.mlkemPublicKey),
    vendorMldsa: hexToBytes(fixture.vendor.mldsaPublic as Hex),
    vendorRegistryKem: fixture.vendor.identityKem,
  };
  const seal = (mode: "honest" | "lying" | "lying-card", chain = view, bundle = saved) =>
    vendorSeals({
      fixture,
      vendorMldsaSecret: vendor.account.pqc.secretKey,
      guest: guestRecord,
      chain,
      offered: relayOffer(mode, bundle, card, hex(guest.keys.seal.mlkemPublicKey)),
      oneTimeIndex: nextOneTime(bundle),
      invoiceText: "INV-0042",
    });

  it("the demo vendor's key derivation matches the key the fixture says the chain holds", () => {
    expect(hex(vendor.account.pqc.publicKey)).toBe(fixture.vendor.mldsaPublic);
  });

  it("seals to the guest's bundle, the guest opens it once, and its one-time secrets are wiped", () => {
    const sealed = seal("honest");
    expect(sealed.ok).toBe(true);
    if (!sealed.ok) return;
    expect(sealed.handshake.oneTimeIndex).toBe(0);
    expect(sealed.relayHash).toBe(saved.hash);
    const opened = guestOpens({ fixture, handshake: sealed.handshake, saved, guestX25519Secret: guest.keys.seal.x25519SecretKey.slice(), chain: view });
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.text).toBe("INV-0042");
    expect(opened.saved.used).toEqual([0]);
    expect(opened.saved.secrets.oneTime[0].kem).toMatch(/^0x(00)+$/);
    expect(opened.saved.secrets.oneTime[1].kem).toBe(saved.secrets.oneTime[1].kem);
    expect(nextOneTime(opened.saved)).toBe(1);
    // A replay of the same first message is refused.
    const again = guestOpens({ fixture, handshake: sealed.handshake, saved: opened.saved, guestX25519Secret: guest.keys.seal.x25519SecretKey.slice(), chain: view });
    expect(again.ok ? "opened" : again.code).toBe("ONE_TIME_REUSED");

    // The receipt the guest signs verifies under its ML-DSA-87 key over the bytes DeliveryReceipts checks; one flipped byte does not.
    const args = { conversationId: opened.conversationId, counter: 0, ciphertextHash: opened.ciphertextHash, recipient: guestRecord.evm as Address };
    const signed = signGuestReceipt(guest.keys.mldsaSecret, args);
    expect(pqVerify(guest.account.pqc.publicKey, hexToBytes(signed.message), hexToBytes(signed.signature))).toBe(true);
    expect(pqVerify(guest.account.pqc.publicKey, hexToBytes(signed.message), hexToBytes(flipSignature(signed.signature)))).toBe(false);
    expect(hexToBytes(signed.signature)).toHaveLength(4627);
  });

  it("a lying relay that swaps the guest's bundle is refused BUNDLE_HASH, nothing sealed", () => {
    const sealed = seal("lying");
    expect(sealed.ok).toBe(false);
    if (sealed.ok) return;
    expect(sealed.code).toBe("BUNDLE_HASH");
    expect(sealed.sealedBytes).toBe(0);
    expect(sealed.relayHash).not.toBe(saved.hash);
  });

  it("a lying relay that swaps the guest's card key is refused CARD", () => {
    const sealed = seal("lying-card");
    expect(sealed.ok ? "sealed" : sealed.code).toBe("CARD");
  });

  it("refuses when the chain has no live bundle, no registry key, or a different ML-DSA-87 key", () => {
    expect(((r) => (r.ok ? "sealed" : r.code))(seal("honest", { ...view, live: false }))).toBe("BUNDLE_EXPIRED");
    expect(((r) => (r.ok ? "sealed" : r.code))(seal("honest", { ...view, guestRegistryKem: null }))).toBe("IDENTITY_KEM");
    expect(((r) => (r.ok ? "sealed" : r.code))(seal("honest", { ...view, guestRegistryKem: fixture.vendor.identityKem }))).toBe("IDENTITY_KEM");
    expect(((r) => (r.ok ? "sealed" : r.code))(seal("honest", { ...view, guestMldsa: vendor.account.pqc.publicKey }))).toBe("CARD");
  });

  it("the guest refuses a first message whose sender key is not the vendor's on-chain key", () => {
    const sealed = seal("honest");
    if (!sealed.ok) throw new Error("sealed");
    const opened = guestOpens({ fixture, handshake: sealed.handshake, saved, guestX25519Secret: guest.keys.seal.x25519SecretKey.slice(), chain: { ...view, vendorMldsa: guest.account.pqc.publicKey } });
    expect(opened.ok ? "opened" : opened.code).toBe("CARD");
  });
});

describe("guest chain helpers", () => {
  it("names the contract refusals the page shows", () => {
    expect(SIGNATURE_INVALID).toBe("0x37e8456b");
    expect(revertName(SIGNATURE_INVALID)).toBe("SignatureInvalid");
    const already = encodeErrorResult({ abi: receiptsAbi, errorName: "AlreadyRecorded", args: [`0x${"11".repeat(32)}`] });
    expect(revertName(already)).toBe("AlreadyRecorded");
    const keyless = encodeErrorResult({ abi: directoryAbi, errorName: "KeyNotRegistered", args: ["0x1111111111111111111111111111111111111111"] });
    expect(decodeErrorResult({ abi: directoryAbi, data: keyless }).errorName).toBe("KeyNotRegistered");
    expect(revertName(keyless)).toBe("KeyNotRegistered");
    expect(revertName(undefined)).toBe("no revert data");
  });

  it("signs with the highest of the REST sequence, the pending EVM nonce and what the page already used", () => {
    expect(chooseSequence(3n, 5n, null)).toBe(5n);
    expect(chooseSequence(7n, 5n, null)).toBe(7n);
    expect(chooseSequence(null, 5n, 9n)).toBe(9n);
  });
});
