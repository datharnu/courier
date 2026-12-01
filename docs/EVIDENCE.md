# Courier: evidence and design detail

The long evidence sections moved here from the [README](../README.md) so the README stays short. Every hash below is also in `deployments/*.json`; `npm run evidence` re-checks the deploys, bundle publishes, renewals, payment, group receipt and the demo identities' funding and bundle publish with no keys (**51 passed, 0 failed** on 1 December 2026); the rest can be opened through the explorer and JSON links. Clickable explorer and JSON links for the main rows are in the README's [Proof table](../README.md#proof-table).

## Contents

1. [Evidence: testnet addresses](#evidence-testnet-addresses)
2. [Evidence: directory, exchange, MemoPay, group, and Escrow carry](#evidence-directory-exchange-memopay-group-and-escrow-carry)
3. [Evidence: Courier invoice paid by Steward](#evidence-courier-invoice-paid-by-steward)
4. [Evidence: bundle renewal calendar through judging](#evidence-bundle-renewal-calendar-through-judging)
5. [Evidence: /app/try demo identities](#evidence-apptry-demo-identities)
6. [Evidence: /app/try/live guest run in detail](#evidence-apptrylive-guest-run-in-detail)
7. [Where each attack or failure stops](#where-each-attack-or-failure-stops)
8. [Evidence: design decisions and cost breakdown](#evidence-design-decisions-and-cost-breakdown)
9. [Protocol detail](#protocol-detail)

---

## Evidence: testnet addresses

Network: `qorechain-diana` (EVM chain ID `9800`).

| Contract / Account | Address |
| --- | --- |
| `PrekeyDirectory` | `0x3d9a5821d0a24220a5f244a63a4a641d2acd9c2d` |
| `MemoPay` | `0x0fef978df64a5516e9f52ba1f4b2bbea6b7bd98c` |
| `DeliveryReceipts` | `0x06b52afc4a151b0efa260e2adcdf2d477632cb56` |
| fUSD (ERC-20, 6 decimals) | `0x97143B771D34ddb9130b807b135Ae675A5a963CA` |
| `spike` (deployer & group admin) | `qor143f0ghn8slqguwez73087dvq8lqnuuukqdu9fl` / `0xaC52f45E6787c08E3B22f45e7f35803Fc13e7396` |
| `steward-vendor` | `qor17zwvy05e9fzerfzksdkhygm92wvapwusvh4zfv` / `0xf09cc23e992A4591A456836D7223655399D0BB90` |
| `courier-carol` (removed in group run) | `qor1tacy6fv8x0jveznhdmyrqc2yep83awk07v3tf4` / `0x5f704d258733e4cc8a776ec8306144c84f1ebacf` |
| `courier-demo-vendor` (`/app/try`, public demo keys) | `qor1ee5ypk25qvppjs7hqk7fcvf354rkcc9sqcak0u` / `0xce6840d95403021943d705bc9c3131a5476c60b0` |
| `courier-demo-client` (`/app/try`, public demo keys) | `qor1t5parjalqguchl9aptfw4wd5wwn9uhahusfkdu` / `0x5d03d1cbbf02398bfcbd0ad2eab9b473a65e5fb7` |

Contract deployments (explorer links open the Cosmos transaction that carries each EVM deploy):

| Deploy | Transaction | Open |
| --- | --- | --- |
| `PrekeyDirectory` deploy | `0x68e262aad138342bf1f299d28b4cd2fa01724c6fce69e2c6c4f9f65f11830d76` | [explorer](https://explore.qore.network/tx/4CD2FF971B4EB9C8EC53F4D568AECE5F9812D10151D2D8990482D411B9634C81) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x68e262aad138342bf1f299d28b4cd2fa01724c6fce69e2c6c4f9f65f11830d76%27) |
| `MemoPay` deploy | `0x09200f2613ea03f0b72a4c96a197ce511e170be268af66ceae9ae0f636919145` | [explorer](https://explore.qore.network/tx/C2841C80A03CEC27C057CF3C3183CF71E51634E263D10917ECB0E43D4CBDCF1F) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x09200f2613ea03f0b72a4c96a197ce511e170be268af66ceae9ae0f636919145%27) |
| `DeliveryReceipts` deploy | `0x5a337df9f24a0e8cae648c3fe2d145f4ce4182a3602184efcb172f8f86e1bc07` | [explorer](https://explore.qore.network/tx/CC4597924409A5D2AE1E2A1F3BEC9C793EB3262BC5B6D0BE442123841BFA52F2) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x5a337df9f24a0e8cae648c3fe2d145f4ce4182a3602184efcb172f8f86e1bc07%27) |

First published bundle hashes (each since renewed; bundles last at most 7 days, so the current hash and expiry are read live with `npm run renew` or on [/app/receipt](https://courier-fawn-psi.vercel.app/app/receipt)):

- Vendor: `0x9306826eb46977b32639a004ad992c868c5614d703fbb9a8e8cc08309b13e79f`, published in `0x1d38945c94ea384f8d0f4c1338d858d6edc7d34fd54cf2cf251242e44e61555e`; renewed 25 Nov 2026 to `0x5df4ee055b5ab3adbd04d383546c52779142167d745a2ff24f2a2cd0f24eccd9` in `0x62486d34f2f4d2d4e7e1e8f2e0da87dc1d65d3eacbb84c6f9f7e7955c2fc20dd`, and 1 Dec 2026 to `0x448d386acd1a4b61cdca483d3b662c533b614beb8f9dae449552ca56f7478728` in `0xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c`.
- Carol: `0x157c35bd5c1ffd5eb7606d33bc93183096184fc438155048e5d5bd5f07dbf6f0`, published in `0x994a39fc67a0082ac29cb0932ce95e1e4d8f1df0893325b808d4fb89b835adf0`; renewed 25 Nov 2026 to `0xd54ddb687fa6728bd98f348fc057969cefb879b83b3a91c5d37f7e2e36d84c57` in `0xebd5a0781f0e16a4f81b25fc2e7e02035fdc4127a44cca4aac81b828e511f41b`, and 1 Dec 2026 to `0xbf15fdb571f4200b5fbd9ade0d197719f6acfcda2bcb2afee0f0530eb3232282` in `0xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b`.
- Demo vendor (`/app/try`): `0x0f13517a19a3a1df5a333553b0bff2384cb577cd076deac06a988a6fee4a4175`, published in `0x823fea9cbc7db2deac4fbbad47871f10766a378d1447f700aeaa8c21d6d7b08d`; renewed 28 Nov 2026 to `0x8355e5b35f5092975c3afb1432358e69110ee073505f34e13e152aaf44db9079` in `0xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b`.

Clickable links: the README's [Proof table](../README.md#proof-table).

---

## Evidence: directory, exchange, MemoPay, group, and Escrow carry

A lying relay that substituted another valid prekey bundle was refused locally (`BUNDLE_HASH`) before any byte was sealed. `MemoPay` sent 10,000 fUSD base units to the vendor with 0 bytes of plaintext memo on chain (only ciphertext hash `0x588d5e73…44e1eb6b`, distinct from plaintext hash `0x72e49759…86f9430`). In the 3-member group (`0x4d3a0e94…fe3314c0`), removing Carol caused both Spike and the vendor to refuse Carol's next post (`refused GROUP`). In the Haven Escrow cross-app carry, Courier sealed a file, `DeliveryReceipts` recorded ciphertext hash `0x7d0cf82a…58fb05b74`, and Haven Escrow released 100,000 fUSD base units to the stored freelancer.

| Step | Hash | Gas used | Notes |
| --- | --- | ---: | --- |
| Deploy `PrekeyDirectory` | `0x68e262aad138342bf1f299d28b4cd2fa01724c6fce69e2c6c4f9f65f11830d76` | 383,084 | First attempt with 1 uqor cap refused before broadcast (gas needed 43,097 uqor) |
| Vendor publish (20 one-time entries) | `0x1d38945c94ea384f8d0f4c1338d858d6edc7d34fd54cf2cf251242e44e61555e` | 280,769 | Flipped-byte `eth_call` reverted `SignatureInvalid` (`0x37e8456b`) beforehand |
| Carol publish | `0x994a39fc67a0082ac29cb0932ce95e1e4d8f1df0893325b808d4fb89b835adf0` | 280,805 | `live = true` read back |
| Deploy `MemoPay` | `0x09200f2613ea03f0b72a4c96a197ce511e170be268af66ceae9ae0f636919145` | 429,809 | Invariant: contract never holds tokens |
| Pool 2 swap for fUSD | `89BC9AABF4F23F63D5D5A2BB3E651BF5DCEF20DA843C8EEB36C2320A9AE1C38D` | — | Spent ≤400,000 uqor |
| Convert fUSD (`MsgConvertCoin`) | `576ACFBDE5A8AB4288F6043A15B5CABE18F71D33DFF74FB1E5D00A705767EBCC` | — | Hybrid PQC |
| Approve 10,000 fUSD | `0xb417daf32271680307666daa7d80d745a8acddac3c6d6857eadedc56dcf5777f` | — | To `MemoPay` |
| `MemoPay.pay` (10,000 fUSD) | `0xad3500fd93af8d5b95e51da69fe683382d2679c4291871ada7d7f06a31e245c4` | — | Ciphertext hash `0x588d5e7381c6e9412ab5b37063931fbc57ce930c26c1cfbc0d26d5d344e1eb6b`; timestamp `1795122861` |
| Group delivery receipt (`DeliveryReceipts`) | `0x3dfdb6bdf8a11a81792129083642f706a9b4547a62d4d8ebbe3eceb645566a89` | 288,262 | `recordedAt` `1795176375`; duplicate `record` reverted; flipped-byte `eth_call` reverted `0x37e8456b` |
| Escrow carry receipt (`DeliveryReceipts`) | `0x95a37e72f573830a73e491de42d0f7da7ad33713c80ed35d8626103c90391452` | — | For Haven Escrow `0x14312980702C0e2c9b85f3478ba9396e59054706`; ciphertext `0x7d0cf82a1ba8b2bddbf7b4c2f2cd356c877771494be8ac2181c1cd758fb05b74` |

Live exchange (`deployments/live-exchange.json`, 19 Nov 2026 20:47 UTC): conversation `0xea94595b…798d3fcd`, file `INV-0007.json` (84 bytes, hash `0x4a37b897…2662ca2a` matched), one-time entry 1 secrets erased. Used one-time entries across runs: vendor `0, 1, 2, 3`, Carol `0`.

---

## Evidence: Courier invoice paid by Steward

On 30 November 2026 a real Courier exchange (Courier's own client, relay and `signInvoice`, keys read from chain, relay in process on `127.0.0.1`, no transaction) delivered a vendor-signed invoice into Steward's drop directory, with an ML-DSA-87 delivery receipt from the owner's device (conversation `0x71f58ecbdb0e4c8f716b248568538e8327afc8e4fc040b8321cd686e2aa2db5e`, message `0xf44f3424a80d9b60f3f9e9bbdd471e645d5b8f670580fbe0a6d8316244a16280`). Steward's `CourierInboxAdapter` re-verified the invoice, checked it had not already been paid through Courier's `MemoPay` or used in `PayGate`, and Steward's agent paid it (150 fUSD base units) through its spending rule and `PayGate`:

- Steward payment `0FF90DCE0C7BFB0E8BCD2ED9642C3EFDBDAFBB7C2D7865574F14091C497998E8` ([explorer](https://explore.qore.network/tx/0FF90DCE0C7BFB0E8BCD2ED9642C3EFDBDAFBB7C2D7865574F14091C497998E8) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/0FF90DCE0C7BFB0E8BCD2ED9642C3EFDBDAFBB7C2D7865574F14091C497998E8)).
- Record: [`steward/deployments/courier-delivery.json`](https://github.com/datharnu/steward/blob/main/deployments/courier-delivery.json); Steward's own `npm run evidence` checks that the payment calldata is exactly the delivered invoice. Courier's `npm run evidence` does not re-check this Steward transaction.

---

## Evidence: bundle renewal calendar through judging

`PrekeyDirectory` enforces a 7-day maximum bundle lifetime, and accepts a new publish at any time, so project bundles are renewed before they expire rather than after.

`npm run renew` (`scripts/renew-bundles.ts`) reads `PrekeyDirectory.current(owner)` for the vendor, Carol, and the `/app/try` demo vendor (`courier-demo-vendor`, keys in `apps/web/fixtures/demo/identities.json`) and their uqor balances, using read-only calls and no keys, and prints which bundles expire within the window (default 48 hours, `--within <hours>`). It sends nothing unless given `--send`:

```bash
npm run renew                  # dry run: shows what is due, sends nothing
npm run renew -- --send        # publishes a fresh bundle for each owner inside the window (needs ~/.haven/ keys)
```

On 23 November 2026 at 09:31 UTC (chain time) the dry run reported the vendor at 82.7 hours left and Carol at 98.2 hours left, so nothing was due inside 48 hours. With `--within 120` it reported that the vendor would first be funded from `spike` (vendor balance 378,413 uqor, below the script's 600,000 uqor minimum).

Each renewal costs 360,000 uqor for the window open and close plus EVM gas (the first publishes used about 281,000 gas). A renewal is appended to `deployments/renewals.json`, which `npm run evidence` then re-checks with the rest, so each renewal adds to its count (51 passed, 0 failed on 1 December 2026, with all five renewals). The recorded first publishes in `deployments/prekey-directory.json` and `deployments/prekeys-courier-carol.json` are not rewritten. The new public bundle replaces `deployments/bundles/<owner>.json` (the previous one is kept in `deployments/bundles/archive/`), and the new prekey secrets replace `~/.haven/courier/<owner>.prekeys.json`. A running relay and live devices need the new bundle published to them again.

Cadence: each `--send` republishes a bundle for 7 days, so a bundle falls inside the 48-hour window about 5 days after its last renewal. Run the dry run first each time; when nothing is due it prints `Run again after <time>`. The bundles are renewed on that cadence through judging, and the live pages read `current()` from chain, so they always show the latest renewal rather than a date written here.

Renewals recorded before submission. Later renewals happen on chain after the repository is frozen; `npm run renew` (dry run) or `/app/receipt` shows the current ones. (All below are in `deployments/renewals.json`, re-checked by `npm run evidence`; each publish was preceded by a flipped-byte `eth_call` that reverted `SignatureInvalid`):

| Date (UTC) | Owner | New bundle | Publish transaction |
| --- | --- | --- | --- |
| 25 Nov 2026 20:14 | `steward-vendor` | `0x5df4ee055b5ab3adbd04d383546c52779142167d745a2ff24f2a2cd0f24eccd9` | `0x62486d34f2f4d2d4e7e1e8f2e0da87dc1d65d3eacbb84c6f9f7e7955c2fc20dd` |
| 25 Nov 2026 20:14 | `courier-carol` | `0xd54ddb687fa6728bd98f348fc057969cefb879b83b3a91c5d37f7e2e36d84c57` | `0xebd5a0781f0e16a4f81b25fc2e7e02035fdc4127a44cca4aac81b828e511f41b` |
| 28 Nov 2026 14:33 | `courier-demo-vendor` (`/app/try`) | `0x8355e5b35f5092975c3afb1432358e69110ee073505f34e13e152aaf44db9079` | `0xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b` |
| 1 Dec 2026 00:37 | `steward-vendor` | `0x448d386acd1a4b61cdca483d3b662c533b614beb8f9dae449552ca56f7478728` | `0xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c` |
| 1 Dec 2026 00:37 | `courier-carol` | `0xbf15fdb571f4200b5fbd9ade0d197719f6acfcda2bcb2afee0f0530eb3232282` | `0xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b` |

The 1 December renewals were each published for 7 days and are followed by further renewals on chain after submission; the previous public bundles are kept in `deployments/bundles/archive/` (`steward-vendor-5df4ee05.json`, `courier-carol-d54ddb68.json`).

The earlier renewals also have clickable links:

| Renewal | Publish transaction | Open |
| --- | --- | --- |
| 25 Nov 2026, vendor | `0x62486d34f2f4d2d4e7e1e8f2e0da87dc1d65d3eacbb84c6f9f7e7955c2fc20dd` | [explorer](https://explore.qore.network/tx/FB662EEF75BDCCE1C3DC9864E5FC2C52095979FC53F068DFE4E831C9B2C2977E) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x62486d34f2f4d2d4e7e1e8f2e0da87dc1d65d3eacbb84c6f9f7e7955c2fc20dd%27) |
| 25 Nov 2026, Carol | `0xebd5a0781f0e16a4f81b25fc2e7e02035fdc4127a44cca4aac81b828e511f41b` | [explorer](https://explore.qore.network/tx/E9EF00B4966D572B48171B77B1BAA27123CC000A156CA4E850386042D5CB5F3E) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xebd5a0781f0e16a4f81b25fc2e7e02035fdc4127a44cca4aac81b828e511f41b%27) |
| 28 Nov 2026, `/app/try` demo vendor (same public prekeys) | `0xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b` | [explorer](https://explore.qore.network/tx/24615A9AFC851047FE6C7CF49CCBFE9C3CB1F99BC7BC08724702771CC91F855D) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b%27) |

The 1 December renewals are in the README's [Proof table](../README.md#proof-table).

---

## Evidence: /app/try demo identities

`/app/try` puts a client and a vendor in one browser page with a relay between them that also runs in the page, so it can be told to lie. It runs the real protocol files (`bytes`, `crypto`, `bundle`, `handshake`, `session`, `file`); `npm run web:sync` copies them from `src/ts` into `apps/web/lib/protocol`, dropping only the `.js` suffix on relative imports (Next's Turbopack does not map `./x.js` to `x.ts`), and `test/ts/web-protocol.test.ts` fails CI if a copy drifts. They import only pure-JavaScript packages (`@qorechain/pqc`, `qoreseal`, `qoresign`, `@noble/*`, viem), so no Node polyfill is needed. `chain.ts`, `relay.ts`, `relay-store.ts` (`node:fs`), and `client.ts` are not used by the page.

- Chain reads, on every page load: `PrekeyDirectory.current(courier-demo-vendor)` and `pqcKeyStatus` for both demo accounts over the public EVM RPC, as `/app/receipt` does, and the vendor's registered ML-KEM-1024 key from the chain's KEM registry (`/qorechain/pqc/v1/kem/{address}`). The REST API sends no CORS headers, so the page reads that one route through a same-origin, read-only Next rewrite (`/chain-rest/kem/{qor1 address}` in `apps/web/next.config.ts`); no other REST path is exposed and no key is held. The client compares the bundle's identity ML-KEM key with the registry key (refused `IDENTITY_KEM` if they differ, or if the registry cannot be read; the page never falls back to the demo file), and the vendor checks the client's first-message signature against the client's on-chain ML-DSA-87 key.
- The X25519 key: QoreChain does not store X25519 keys. The vendor's X25519 key travels in its QoreSeal recipient card, which the relay hands over; the client accepts it only if the card's signature verifies under the vendor's on-chain ML-DSA-87 key and the card names the registry ML-KEM key by its SHA3-256 (refused `CARD` otherwise). The card was signed offline with the public demo keys (`npm run demo:identities -- --card`); nothing was broadcast for it.
- Honest relay: handshake (3 X25519 + ML-KEM-1024), first message, `INV-0007.json` sealed with its own file key, the key in ratchet message 1, then the vendor's reply carrying a 1,568-byte ML-KEM-1024 ciphertext (the KEM step is set to every 2 messages here; the default is 20).
- Lying relay, two ways: it hands over a bundle it generated itself (the client refuses with `BUNDLE_HASH` and shows both hashes and 0 bytes sealed), or the vendor's card with its own X25519 key swapped in (refused with `CARD`). The page shows each comparison: chain says / relay sent. Tamper toggle: one flipped byte in the file-key message is refused with `AEAD` by the vendor.
- Demo keys are public on purpose. `courier-demo-vendor` and `courier-demo-client` have their mnemonics and secret keys committed in `apps/web/fixtures/demo/identities.json`. They hold nothing; anyone can sign as them. A real Courier device never ships its secret keys.
- One-time prekeys: every run uses the vendor's last-resort ML-KEM prekey. The keys are public and each page load starts a fresh vendor, so a one-time prekey could not stay one-time; the last-resort prekey is the one the protocol already reuses, and each run still has a fresh ephemeral X25519 key and a fresh encapsulation. One-time prekeys (erased on open, reuse refused) are covered by the CLI tests and the recorded exchange.
- Fixed demo prekeys: renewal republishes the same demo prekeys with a new expiry, so the page needs no redeploy after `npm run renew -- --send`. Because the keys are public, anyone could publish a different hash for the demo vendor; the page then says the chain holds a bundle that is not the demo vendor's, and a renewal restores it.

How the identities were set up on testnet (run on 23 November 2026; report in `deployments/demo-identities.json`):

```bash
npm run demo:identities                 # plan: reads balances and registrations, prints each step and its cost, sends nothing
npm run demo:identities -- --broadcast  # funds both from spike, registers ML-DSA-87 (proof of possession) for both,
                                        # registers the vendor's ML-KEM-1024 key, publishes the vendor's bundle hash
npm run renew                           # from then on the dry run lists courier-demo-vendor with the other bundles
```

The plan printed six steps (about 2.76 QOR from `spike`: 0.4 and 2.0 QOR moved to the client and vendor plus two 0.18 QOR fees; then the demo accounts paid their own fees), and `--broadcast` ran all six:

| Step | Hash |
| --- | --- |
| Fund `courier-demo-client` | `A92E99F3843BC5DF61E74057A1778AA1CA674BE3BC072C6EE2AD20EAF4953CF0` |
| Register the client's ML-DSA-87 key (proof of possession) | `5AAF1F86A33B6F4C136B43A5560AA502635CA99C341D5B56BA313AC17E6356BD` |
| Fund `courier-demo-vendor` | `7B2BE7A6C5685DBF882E18C2C89754BA545D63B2F943E701AEC3B76D1605D955` |
| Register the vendor's ML-DSA-87 key (proof of possession) | `9D4C276F2CFBE056359FDAF679859313498FE0D99503013B0645A3929CBE207E` |
| Register the vendor's ML-KEM-1024 identity key | `9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E` |
| Publish the vendor's bundle `0x0f13517a19a3a1df5a333553b0bff2384cb577cd076deac06a988a6fee4a4175` (280,781 gas; a flipped-byte `eth_call` reverted `SignatureInvalid` first) | `0x823fea9cbc7db2deac4fbbad47871f10766a378d1447f700aeaa8c21d6d7b08d` |

That first publish set an expiry of `1796041377` (30 November 2026, 12:22 UTC); it has been renewed since, as every bundle is. Like every bundle, the demo bundle lasts at most 7 days: `npm run renew` lists `courier-demo-vendor` with the other bundles, and `npm run renew -- --send` republishes it with the same public prekeys and a new expiry once it is inside the 48-hour window. It was renewed on 28 November 2026 (`0xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b`, recorded in `deployments/renewals.json`); see the [renewal record](#evidence-bundle-renewal-calendar-through-judging). `/app/try` reads `current()` from chain on every load, so no redeploy is needed after a renewal.

---

## Evidence: /app/try/live guest run in detail

[/app/try/live](https://courier-fawn-psi.vercel.app/app/try/live) is the same protocol as `/app/try`, but the visitor's side is a real account and every step lands on QoreChain Diana. Every transaction is signed in the browser by a guest account the page makes; no server holds a key or pays a fee, and the page refuses to send from `spike`, the recorded owners, or the demo identities (`isProjectAccount` in `apps/web/lib/guest/plan.ts`).

| Step | What happens | Transactions (signed in the browser) | Cost shown first |
| --- | --- | --- | --- |
| 1. Guest account | A 24-word phrase made in the page; the account, ML-DSA-87, ML-KEM-1024 and X25519 keys derived from it. Kept in `localStorage`; Back up (download), Show phrase, Forget. | none | — |
| 2. Fund | Send from QoreX (`qorexSignAndBroadcast` of a `MsgSend`; QoreX shows and signs it) or paste the `qor1` address into the dashboard faucet. The page reads the balance and stops any step the balance cannot cover. | QoreX `MsgSend` (from the visitor's own wallet) | suggested 1.5 QOR |
| 3. Register keys | ML-DSA-87 with proof of possession (classical-signed, as the chain requires), then the ML-KEM-1024 identity key (hybrid-signed). | 2 Cosmos transactions | 0.18 QOR each |
| 4. Publish bundle | A fresh bundle (20 one-time entries) is made in the page; `(9800, directory, you, hash, expiry)` is signed with ML-DSA-87. First a flipped-byte copy goes to `eth_call` and must be refused `SignatureInvalid`. | hybrid window open, `PrekeyDirectory.publish`, hybrid window close | about 0.393 QOR (up to 0.56) |
| 5. Receive | The public demo vendor (played by the page) reads **your** `current()`, KEM registry key and ML-DSA-87 key from chain and seals `INV-0042` to your one-time entry 0; you open it with secrets only your browser holds, and that entry's secrets are wiped. Relay can be set to Lying: refused `BUNDLE_HASH` or `CARD`. | none | free |
| 6. Receipt | You sign `(courier.receipt.v1, 9800, conversation, 0, keccak256(ciphertext), you)` with ML-DSA-87. Flipped byte refused `SignatureInvalid` in `eth_call`; after recording, `receipt()` is read back and a second record is refused `AlreadyRecorded`. | hybrid window open, `DeliveryReceipts.record`, hybrid window close | about 0.393 QOR (up to 0.56) |

What is real: every transaction above and every refusal (the contracts' own answers to `eth_call`); the guest's bundle and one-time prekeys, which are private to the browser and so stay one-time (unlike `/app/try`, which always uses the public last-resort prekey); the handshake, which is `src/ts` code. What the page plays: the sender (the public demo vendor, whose first-message signature is still checked against its on-chain ML-DSA-87 key) and the relay (in the page). No payment is made.

Code: `apps/web/lib/guest/` (`plan.ts` costs and links, `store.ts` local storage, `exchange.ts` protocol steps, `chain.ts` reads, broadcasts and the scoped window, `run.ts` step order, `qorex.ts` QoreX), `apps/web/components/guest-run.tsx`. The browser chain code is adapted from Haven Escrow's practice desk (same author). Tests: `apps/web/lib/guest/guest.test.ts` (vitest: costs, storage, the full seal/open/replay/receipt loop, lying-relay refusals), `apps/web/e2e/try-guest.spec.ts` (Playwright: the whole run against a stateful mocked chain that verifies each ML-DSA-87 signature with `pqVerify`), `apps/web/e2e/try-guest-live.spec.ts` (live chain, reads only, `COURIER_LIVE=1`).

---

## Where each attack or failure stops

- Relay swaps a recipient's bundle for another valid bundle: refused locally with `BUNDLE_HASH` against `PrekeyDirectory.current(owner)` before anything is sealed.
- Attacker flips a byte on a directory publish or delivery receipt signature: reverted on chain with `SignatureInvalid` (`0x37e8456b`).
- Attacker replays an already-recorded delivery receipt: second `record` call reverts on chain.
- Attacker steals a device key after a one-time handshake opened: one-time prekey secrets were already erased on open; past handshakes cannot be re-opened.
- Removed group member posts a new message: every remaining device refuses the post with `refused GROUP`.
- Stranger posts to a user's inbox: refused unless signed or valid under the conversation's AEAD; reading an inbox requires SIWQ + ML-DSA-87 sign-in.
- Observer inspects `MemoPay` calldata for invoice details: calldata is 132 bytes containing only `keccak256(ciphertext)`, never plaintext or plaintext hash.
- Restarted relay tries to hand out an already-used one-time prekey: `npm run relay` keeps handed-out entries in its state file across restarts; a relay that lost its state gets a fresh instance ID, and the owner signs the `spent` list on re-publish.
- Relay drops, reorders, duplicates, or replays a ratchet message, or flips a byte of its ciphertext, nonce, or header: refused with `COUNTER` or `AEAD`, and the session does not move, so the genuine message still opens (`test/ts/ratchet-refusals.test.ts`).


---

## Evidence: design decisions and cost breakdown

| Decision | Why |
| --- | --- |
| Identity KEM key is never an encapsulation target | Prevents a single long-term key compromise from decrypting historical handshakes |
| Separate ratchet root per direction | A KEM rekey in one direction never invalidates in-flight replies from the other |
| Store `keccak256(ciphertext)` on `MemoPay`, never plaintext | Prevents on-chain calldata from leaking invoice contents or matching plaintext hashes |
| No skipped-message keys | Keeps key state minimal; a dropped message stalls instead of holding old keys |
| Admin-signed group state on devices | Avoids on-chain membership leaks; removal stops future keys without claiming history deletion |

Measured costs on `qorechain-diana` (protocol fee: 0):

- Native window open + close: 180,000 uqor each (360,000 uqor per EVM action).
- `PrekeyDirectory` deploy: 383,084 gas (43,097 uqor).
- Bundle publish: 280,769 gas (vendor) / 280,805 gas (Carol).
- `MemoPay` deploy: 429,809 gas.
- `DeliveryReceipts.record`: 288,262 gas.

---

## Protocol detail

The full specification is [`protocol.md`](protocol.md); the threat model is [`THREAT_MODEL.md`](../THREAT_MODEL.md).

- `PrekeyDirectory` (`src/PrekeyDirectory.sol`): stores one current canonical bundle hash (`keccak256`) per owner with an expiry (max 7 days). `publish` checks an ML-DSA-87 signature over `(chainid, directory, owner, hash, expiry)` via `pqcVerify`.
- Post-quantum handshake and ratchet: four X25519 agreements plus ML-KEM-1024 encapsulation to a one-time prekey (or the last-resort prekey when none remain). The long-term identity ML-KEM key is never an encapsulation target. Each direction keeps its own ratchet root; every 20 messages (or on suspected device copy), a fresh ML-KEM key is offered.
- Files: each file is encrypted with a random 32-byte key that travels inside the ratchet message.
- Groups and receipts (`src/DeliveryReceipts.sol`): admin-signed group membership on each device; removing a member stops future keys and refuses their later posts. Recipients sign a delivery receipt with ML-DSA-87 over the ciphertext hash and record it on `DeliveryReceipts`.
- `MemoPay` (`src/MemoPay.sol`): transfers fUSD in one call (holding 0 tokens itself) and stores `keccak256(ciphertext)`: 132 bytes of calldata, zero plaintext memo on chain.
- Why not an existing messenger: Signal already adds ML-KEM to its handshake (PQXDH) and has a post-quantum ratchet, so harvest-now, decrypt-later is not the difference. The difference is who vouches for the keys. Signal-style messengers authenticate identity keys with classical signatures and hand out keys from the operator's key server, which users trust unless they compare safety numbers. Courier binds each recipient's prekey bundle to their QoreChain address on chain with ML-DSA-87, so there is no key server to trust and a relay cannot swap a key without being refused.

### Roadmap

1. Renew the vendor, Carol and demo-vendor bundles on schedule through judging.
2. Let two guests message each other on `/app/try/live` (a guest as the sender too) through a hosted relay.
3. Durable relay: replace the single local state file with hosted, replicated queues.
4. External audit of `PrekeyDirectory`, `MemoPay`, `DeliveryReceipts`, and the TypeScript ratchet before mainnet use.
