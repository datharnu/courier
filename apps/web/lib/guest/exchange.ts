/**
 * The exchange half of the guest run, with no network: the guest's bundle and recipient card, the
 * demo vendor sealing an invoice to the guest's bundle as the chain names it, the guest opening it,
 * and the delivery receipt the guest signs. Everything here is Courier's protocol code
 * (`../protocol`, a byte-for-byte copy of `src/ts`).
 *
 * Who plays whom:
 *  - the guest is the visitor: its keys came from a phrase made in this browser and are private to it;
 *  - the sender is `courier-demo-vendor`, the public demo identity behind /app/try (its secret keys are
 *    committed on purpose, so the page can play it); it signs the first message with its ML-DSA-87 key,
 *    which the guest checks against the key the chain holds for it;
 *  - the relay runs in this page and can be told to lie.
 *
 * Unlike /app/try's simulated run, the guest's bundle is private: its one-time prekeys stay one-time.
 */
import { randomBytes } from "@noble/ciphers/utils.js";
import { signRecipientCard, verifyRecipientCard, x25519PublicKey, type RecipientCard, type SealKeyPair } from "@qorechain/qoreseal";
import { classicalKeyFromPrivate, pqSign } from "@qorechain/qoresign";
import { bytesToHex, hexToBytes, keccak256, type Address, type Hex } from "viem";
import { encodeReceipt } from "../check";
import { CourierError, utf8 } from "../protocol/bytes";
import { bundleHash, createBundle, type Bundle, type BundleSecrets } from "../protocol/bundle";
import { acceptHandshake, conversationOf, startHandshake, type HandshakeMessage } from "../protocol/handshake";
import { bytesOf, type DemoFixture } from "../try/demo-keys";
import { CHAIN } from "./plan";
import type { SavedBundle } from "./store";

export type GuestRelayMode = "honest" | "lying" | "lying-card";

/** What the page read from the chain for the guest and the demo vendor. Null keys mean the chain holds none. */
export type GuestChainView = {
  /** PrekeyDirectory.current(guest). */
  hash: string;
  expiry: number;
  live: boolean;
  now: number;
  guestMldsa: Uint8Array | null;
  guestRegistryKem: string | null;
  vendorMldsa: Uint8Array | null;
  vendorRegistryKem: string | null;
};

export type Line = { tone: "check" | "refused" | "sent" | "received"; text: string };

export type Sealed =
  | { ok: true; handshake: HandshakeMessage; relayHash: string; lines: Line[]; sealedBytes: number }
  | { ok: false; code: string; reason: string; relayHash: string; lines: Line[]; sealedBytes: 0 };

export type GuestKeys = { cosmos: string; evm: string; privateKey: Hex; mldsaSecret: Uint8Array; seal: SealKeyPair };

const HEX = (bytes: Uint8Array) => bytesToHex(bytes).toLowerCase();

export function short(hex: string): string {
  return hex.length > 14 ? `${hex.slice(0, 10)}…${hex.slice(-6)}` : hex;
}

/** A fresh bundle for the guest's ML-KEM-1024 identity key: 20 one-time entries, a signed prekey, a last-resort prekey. */
export function makeGuestBundle(identityKem: Uint8Array, expiry: number): SavedBundle {
  const { bundle, secrets } = createBundle(identityKem, expiry);
  return {
    bundle,
    hash: bundleHash(bundle),
    secrets: {
      signedPrekey: HEX(secrets.signedPrekey),
      lastResortKem: HEX(secrets.lastResortKem),
      oneTime: secrets.oneTime.map((entry) => ({ kem: HEX(entry.kem), x25519: HEX(entry.x25519) })),
    },
    used: [],
  };
}

export function savedSecrets(saved: SavedBundle): BundleSecrets {
  return {
    signedPrekey: bytesOf(saved.secrets.signedPrekey),
    lastResortKem: bytesOf(saved.secrets.lastResortKem),
    oneTime: saved.secrets.oneTime.map((entry) => ({ kem: bytesOf(entry.kem), x25519: bytesOf(entry.x25519) })),
  };
}

/** The first one-time entry not yet used, or null (then the last-resort prekey is used). */
export function nextOneTime(saved: SavedBundle): number | null {
  for (let i = 0; i < saved.bundle.oneTime.length; i++) if (!saved.used.includes(i)) return i;
  return null;
}

/** The guest's recipient card: its X25519 key and the SHA3-256 of its ML-KEM key, signed classically and with ML-DSA-87. */
export function guestCard(keys: GuestKeys): RecipientCard {
  return signRecipientCard({
    chainId: CHAIN,
    address: keys.cosmos,
    keys: keys.seal,
    classicalKey: classicalKeyFromPrivate(hexToBytes(keys.privateKey), "eth_secp256k1"),
    pqKey: { secretKey: keys.mldsaSecret },
  });
}

/** What the in-page relay hands the vendor. Lying: a bundle the relay made, or the guest's card with the relay's own X25519 key. */
export function relayOffer(mode: GuestRelayMode, saved: SavedBundle, card: RecipientCard, identityKem: string): { bundle: Bundle; card: RecipientCard } {
  if (mode === "lying") return { bundle: createBundle(bytesOf(identityKem), saved.bundle.expiry).bundle, card };
  if (mode === "lying-card") return { bundle: saved.bundle, card: { ...card, x25519PublicKey: bytesToHex(x25519PublicKey(randomBytes(32))).slice(2) } };
  return { bundle: saved.bundle, card };
}

/**
 * The demo vendor seals the invoice to the guest. Every check is against the chain: the bundle hash
 * against PrekeyDirectory.current(guest), its identity key against the chain's KEM registry, the card
 * against the guest's registered ML-DSA-87 key. A refusal seals nothing.
 */
export function vendorSeals(input: {
  fixture: DemoFixture;
  vendorMldsaSecret: Uint8Array;
  guest: { cosmos: string; evm: string };
  chain: GuestChainView;
  offered: { bundle: Bundle; card: RecipientCard };
  oneTimeIndex: number | null;
  invoiceText: string;
}): Sealed {
  const { chain, offered } = input;
  const lines: Line[] = [];
  const chainHash = chain.hash.toLowerCase();
  const relayHash = bundleHash(offered.bundle);
  const refuse = (code: string, reason: string): Sealed => {
    lines.push({ tone: "refused", text: `Refused ${code}: ${reason}. Nothing was sealed.` });
    return { ok: false, code, reason, relayHash, lines, sealedBytes: 0 };
  };
  lines.push({ tone: "check", text: `Relay sent your bundle hashing to ${short(relayHash)}. PrekeyDirectory.current(you) says ${short(chainHash)}.` });
  if (!chain.live || chain.expiry <= chain.now) return refuse("BUNDLE_EXPIRED", "your bundle is not live on chain");
  if (relayHash !== chainHash) return refuse("BUNDLE_HASH", "the bundle the relay sent is not the one you published");
  const registryKem = chain.guestRegistryKem?.toLowerCase() ?? null;
  if (!registryKem) return refuse("IDENTITY_KEM", "the chain's KEM registry has no ML-KEM-1024 key for you");
  if (offered.bundle.identityKem !== registryKem) return refuse("IDENTITY_KEM", "the bundle's identity key is not the key in the chain's KEM registry");
  lines.push({ tone: "check", text: `Bundle identity ML-KEM-1024 key matches your key in the chain's KEM registry (${short(registryKem)}).` });
  if (!chain.guestMldsa) return refuse("CARD", "you have no registered ML-DSA-87 key on chain to check your card against");
  let guestX25519: Uint8Array;
  try {
    const verified = verifyRecipientCard({
      card: offered.card,
      chainId: CHAIN,
      address: input.guest.cosmos,
      pqPublicKey: chain.guestMldsa,
      mlkemPublicKey: bytesOf(registryKem),
    });
    if (!verified.x25519PublicKey) throw new Error("the card has no X25519 key");
    guestX25519 = verified.x25519PublicKey;
  } catch (error) {
    return refuse("CARD", `your recipient card does not verify under your on-chain keys (${error instanceof Error ? error.message : "refused"})`);
  }
  lines.push({ tone: "check", text: `Your card's X25519 key ${short(`0x${offered.card.x25519PublicKey}`)} is signed by your on-chain ML-DSA-87 key.` });
  try {
    const { handshake } = startHandshake({
      sender: {
        address: input.fixture.vendor.evm,
        mldsaSecret: input.vendorMldsaSecret.slice(),
        identityX25519Secret: bytesOf(input.fixture.vendor.identityX25519Secret),
      },
      recipient: { address: input.guest.evm, identityX25519Public: guestX25519 },
      bundle: offered.bundle,
      chainHash,
      registryKem,
      oneTimeIndex: input.oneTimeIndex,
      now: chain.now,
      plaintext: utf8(input.invoiceText),
    });
    const sealedBytes = (handshake.ciphertext.length - 2) / 2 + (handshake.kemCiphertext.length - 2) / 2;
    lines.push({
      tone: "sent",
      text: `Sealed ${utf8(input.invoiceText).length} bytes: 4 X25519 terms + ML-KEM-1024 to ${input.oneTimeIndex === null ? "your last-resort prekey" : `your one-time entry ${input.oneTimeIndex}`}, signed with the vendor's ML-DSA-87 key.`,
    });
    return { ok: true, handshake, relayHash, lines, sealedBytes };
  } catch (error) {
    if (error instanceof CourierError) return refuse(error.code, error.message);
    throw error;
  }
}

export type Opened =
  | { ok: true; text: string; conversationId: Hex; ciphertextHash: Hex; saved: SavedBundle; lines: Line[] }
  | { ok: false; code: string; reason: string; lines: Line[] };

/**
 * The guest opens the vendor's first message: the vendor's card is checked against the vendor's
 * on-chain keys, the handshake signature against the vendor's on-chain ML-DSA-87 key, and the one-time
 * entry's secrets are wiped and marked used in the returned record.
 */
export function guestOpens(input: {
  fixture: DemoFixture;
  handshake: HandshakeMessage;
  saved: SavedBundle;
  guestX25519Secret: Uint8Array;
  chain: GuestChainView;
}): Opened {
  const lines: Line[] = [];
  const refuse = (code: string, reason: string): Opened => {
    lines.push({ tone: "refused", text: `Refused ${code}: ${reason}.` });
    return { ok: false, code, reason, lines };
  };
  const { chain, fixture } = input;
  if (!chain.vendorMldsa) return refuse("SIGNATURE", "the demo vendor has no registered ML-DSA-87 key on chain");
  if (!chain.vendorRegistryKem) return refuse("CARD", "the chain's KEM registry has no key for the demo vendor");
  let vendorX25519: string;
  try {
    const verified = verifyRecipientCard({
      card: fixture.vendor.card,
      chainId: CHAIN,
      address: fixture.vendor.cosmos,
      pqPublicKey: chain.vendorMldsa,
      mlkemPublicKey: bytesOf(chain.vendorRegistryKem),
    });
    if (!verified.x25519PublicKey) throw new Error("no X25519 key");
    vendorX25519 = HEX(verified.x25519PublicKey);
  } catch (error) {
    return refuse("CARD", `the vendor's card does not verify under its on-chain keys (${error instanceof Error ? error.message : "refused"})`);
  }
  const secrets = savedSecrets(input.saved);
  const used = new Set(input.saved.used);
  const registryKem = chain.guestRegistryKem?.toLowerCase() ?? "";
  try {
    const opened = acceptHandshake({
      handshake: input.handshake,
      bundle: input.saved.bundle,
      secrets,
      recipientIdentityX25519Secret: input.guestX25519Secret,
      senderMldsaPublic: chain.vendorMldsa,
      senderCardX25519: vendorX25519,
      chainHash: chain.hash.toLowerCase(),
      registryKem,
      now: chain.now,
      used,
    });
    lines.push({ tone: "check", text: "The vendor's ML-DSA-87 signature on the first message verifies under the key the chain holds for it." });
    const index = input.handshake.oneTimeIndex;
    if (index !== null) lines.push({ tone: "check", text: `One-time entry ${index}'s secrets were wiped on open; a replay of this message is refused ONE_TIME_REUSED.` });
    const text = new TextDecoder().decode(opened.plaintext);
    lines.push({ tone: "received", text });
    const saved: SavedBundle = {
      ...input.saved,
      used: [...used].sort((a, b) => a - b),
      secrets: {
        signedPrekey: input.saved.secrets.signedPrekey,
        lastResortKem: input.saved.secrets.lastResortKem,
        oneTime: secrets.oneTime.map((entry) => ({ kem: HEX(entry.kem), x25519: HEX(entry.x25519) })),
      },
    };
    const conversationId = conversationOf(input.handshake.sender, input.handshake.recipient, chain.hash.toLowerCase(), input.handshake.ephemeralPublic) as Hex;
    return { ok: true, text, conversationId, ciphertextHash: keccak256(input.handshake.ciphertext as Hex), saved, lines };
  } catch (error) {
    if (error instanceof CourierError) return refuse(error.code, error.message);
    throw error;
  }
}

/** The receipt the guest signs: `(domain, 9800, conversationId, 0, keccak256(ciphertext), guest)`, the bytes DeliveryReceipts checks. */
export function signGuestReceipt(mldsaSecret: Uint8Array, args: { conversationId: Hex; counter: number; ciphertextHash: Hex; recipient: Address }): { message: Hex; signature: Hex } {
  const message = encodeReceipt(args.conversationId, BigInt(args.counter), args.ciphertextHash, args.recipient);
  return { message, signature: bytesToHex(pqSign(mldsaSecret, hexToBytes(message))) };
}

/** The same signature with one byte flipped: DeliveryReceipts and PrekeyDirectory must refuse it with SignatureInvalid. */
export function flipSignature(signature: Hex): Hex {
  const bytes = hexToBytes(signature);
  bytes[100] ^= 0x01;
  return bytesToHex(bytes);
}
