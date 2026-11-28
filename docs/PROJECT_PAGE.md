# Courier: project page (build.qorechain.io)

Form-ready text for the project page, in the order of the form. Every address, hash and count below is copied from `README.md`, `docs/kits.md` and `deployments/*.json` (checked 24 November 2026). Track: **Encrypted Apps**.

## 1. Project name and tagline

**Project name:** Courier

**Tagline:** Encrypted invoices and documents that get paid, with recipient keys bound on chain by ML-DSA-87.

## 2. Description

When two QoreChain accounts exchange an invoice or a document, a relay has to carry it, and an untrusted relay can swap in its own key or store ciphertext to decrypt later. Courier delivers encrypted invoices and documents between QoreChain addresses and ties each one to its payment and delivery receipt on chain. Each recipient binds a prekey bundle to their address in `PrekeyDirectory` with an ML-DSA-87 signature; before encrypting, the sender checks the bundle against the chain, so a swapped key is refused before a byte is sealed. Files are sealed on the device with ML-KEM-1024 plus X25519 and a double ratchet. `MemoPay` pays the invoice in fUSD and stores only the ciphertext hash; `DeliveryReceipts` checks the recipient's ML-DSA-87 receipt on chain. Try it with no wallet: https://courier-fawn-psi.vercel.app/app/try. Switch the relay to Lying and watch the refusal (public demo keys that hold nothing).

## 3. How it's made

**Contracts.** `PrekeyDirectory` stores one ML-DSA-87-bound bundle hash per owner (7-day maximum expiry); `DeliveryReceipts` records one signed receipt per ciphertext hash; `MemoPay` moves fUSD and stores `keccak256(ciphertext)` only (132-byte calldata, never holds tokens).

**Post-quantum.** The handshake is four X25519 terms plus ML-KEM-1024 encapsulation to a one-time prekey, never to the long-term identity key, then a double ratchet with an ML-KEM step. `publish` and `record` call `pqcVerify` (`0x…0a01`) and check key status with `pqcKeyStatus` (`0x…0a02`) through `PqAuth` from haven-pq-kit. The client also checks the bundle's ML-KEM key against the chain's KEM registry (`IDENTITY_KEM`) and the X25519 key against a card signed by the registered ML-DSA-87 key (`CARD`).

**QoreChain pieces.** QoreSeal (cards, KEM registry), QoreSign (receipts, SIWQ inbox sign-in), deploys and publishes in EVM windows opened by hybrid ML-DSA-87 transactions, keys registered with proof of possession, MCP in `npm run evidence`, QoreScan in `npm run cbom:check`.

**Web.** Next.js: `/app/try` runs the real protocol in the browser and reads the registered ML-KEM key through a read-only same-origin proxy; `/app/receipt` verifies recorded signatures live.

**Testing.** 66 TypeScript and 40 Foundry tests; `npm run evidence` 45 passed, 0 failed on 28 November 2026 (each bundle renewal adds its transactions, so the count rises).

**Limits.** No hosted relay (it can still drop traffic), bundles must be renewed every 7 days, no external audit.

README: "Judge it in 5 minutes", "Where the PQC checks are (for jurors)", "Credits".

## 4. Kits & SDKs to tick

Ticked (each is in a dependency file and imported):

- ✅ **QoreChain SDK**: `@qorechain/sdk` 0.14.0; `scripts/lib/chain.ts` (`EthNativeSigner`, window messages), `src/ts/chain.ts` (`evmToQor`).
- ✅ **qorechain-pqc**: `@qorechain/pqc` 0.2.3; `mlkem1024` in `src/ts/handshake.ts`, `session.ts`, `bundle.ts`; `mldsa87.verify` in `apps/web/lib/check.ts`.
- ✅ **QoreSeal**: `@qorechain/qoreseal` 0.1.0; recipient cards in `src/ts/client.ts`, `x25519Agree` in `src/ts/handshake.ts`, `fetchKemKey` in `scripts/deploy-directory.ts`.
- ✅ **QoreSign**: `@qorechain/qoresign` 0.1.0; `pqSign`/`pqVerify` in `src/ts/receipt.ts`, `handshake.ts`; `verifySiwq` in `src/ts/relay.ts`.
- ✅ **MCP + qore CLI**: `@qorechain/mcp` 0.1.1; `scripts/evidence.ts` (`get_transaction`, `get_pq_status`). MCP only; the qore CLI is not used.
- ✅ **QoreScan**: `@qorechain/qorescan` 0.1.0 (dev); `scripts/cbom.ts`, CI step `npm run cbom:check`.

Unticked:

- ❌ **QoreX integrations**, **Wallet adapter**: not in any `package.json`; the site sends nothing from a wallet (`docs/kits.md`).
- ❌ **create-qorechain-dapp**: not used (and never auto-verifies).
- ❌ **RDK**, **Asset Kit**, **Chain bridge**, **Custody kit**, **Handles**, **PQ light client**: not referenced.

## 5. Network features to tick

| Feature | Tick | How it verifies | Evidence |
| --- | --- | --- | --- |
| EVM window (incl. scoped) | ✅ | Auto | `withEvmWindow` in `scripts/lib/chain.ts`; directory deploy open `CF5B4B70…1122` (`deployments/prekey-directory.json`) |
| Hybrid ML-DSA-87 transactions | ✅ | Auto | Window opens/closes; `MsgConvertCoin` `576ACFBD…EBCC` (`deployments/memo-payment.json`) |
| PQC key registration with proof of possession | ✅ | Auto | Demo client `5AAF1F86…56BD`, demo vendor `9D4C276F…207E` (`deployments/demo-identities.json`) |
| QoreSeal and the encryption key registry | ✅ | Auto | Demo vendor ML-KEM-1024 registration `9D191E8D…A58E` (`deployments/demo-identities.json`), read by `/app/try`; `21C0F931…3790` (`deployments/spike-seal.json`) |
| MCP server or qore CLI | ✅ | Auto | `scripts/evidence.ts` uses `@qorechain/mcp` tools in-process |
| QoreScan | ✅ | Auto | `scripts/cbom.ts`, CI `npm run cbom:check` |
| Test tokens fUSD/fETH/fBTC | ✅ | Declared, may need a hand check (fUSD was bought on pool 2, not claimed from the faucet) | `MemoPay.pay` 10,000 fUSD base units `0xad3500fd…45c4` (`deployments/memo-payment.json`) |
| AMM pools | ✅ (funding step only) | Auto | Pool 2 swap `89BC9AAB…C38D` to buy fUSD for `MemoPay` (`scripts/pay-memo.ts`, `deployments/memo-payment.json`) |
| Sign In With QoreChain | ✅ | Declared, **checked by hand** (off-chain) | Relay inbox sign-in: `src/ts/relay.ts` `/auth/verify` checks the SIWQ message, a single-use nonce and the on-chain ML-DSA-87 key; `signIn()` in `src/ts/client.ts` |
| Solidity PQC key status | ✅ | Declared, **checked by hand** | `src/PrekeyDirectory.sol:37`, `src/DeliveryReceipts.sol:64` → `PqAuth._loadKey` → `0x…0a02`; `src/BundleSpike.sol` calls it directly |
| Solidity PQC signature check | ✅ | Declared, **checked by hand** | `PqAuth.verify` → `0x…0a01`; flipped byte reverts `SignatureInvalid` (`0x37e8456b`) |
| Smart accounts and spending rules | ❌ | — | No smart-account code in Courier |
| Cross-VM EVM to Native, Approved Native contracts | ❌ | — | Not used |

**Shared deployer caveat.** `spike` (`qor143f0…u9fl`) deploys and relays for all four Haven entries, so **Smart accounts and spending rules** may show Verified from Steward's agent link (`E1796894…`). Leave it unticked/declared-off. Suggested line for the page: "Some badges show Verified because our shared deployer `spike` also serves our other Haven entries. Courier does not use smart accounts."

## 6. Addresses to list on the page

Network `qorechain-diana`, EVM chain ID 9800.

| Role | qor1 | 0x |
| --- | --- | --- |
| `PrekeyDirectory` | — | `0x3d9a5821d0a24220a5f244a63a4a641d2acd9c2d` |
| `MemoPay` | — | `0x0fef978df64a5516e9f52ba1f4b2bbea6b7bd98c` |
| `DeliveryReceipts` | — | `0x06b52afc4a151b0efa260e2adcdf2d477632cb56` |
| fUSD (ERC-20, 6 decimals) | — | `0x97143B771D34ddb9130b807b135Ae675A5a963CA` |
| `spike` (deployer & group admin) | `qor143f0ghn8slqguwez73087dvq8lqnuuukqdu9fl` | `0xaC52f45E6787c08E3B22f45e7f35803Fc13e7396` |
| `steward-vendor` (invoice recipient) | `qor17zwvy05e9fzerfzksdkhygm92wvapwusvh4zfv` | `0xf09cc23e992A4591A456836D7223655399D0BB90` |
| `courier-carol` (removed in group run) | `qor1tacy6fv8x0jveznhdmyrqc2yep83awk07v3tf4` | `0x5f704d258733e4cc8a776ec8306144c84f1ebacf` |
| `courier-demo-vendor` (`/app/try`, public demo keys) | `qor1ee5ypk25qvppjs7hqk7fcvf354rkcc9sqcak0u` | `0xce6840d95403021943d705bc9c3131a5476c60b0` |
| `courier-demo-client` (`/app/try`, public demo keys) | `qor1t5parjalqguchl9aptfw4wd5wwn9uhahusfkdu` | `0x5d03d1cbbf02398bfcbd0ad2eab9b473a65e5fb7` |

The two demo accounts prove key registration with proof of possession and the KEM registry entry; their keys are committed on purpose in `apps/web/fixtures/demo/identities.json` and they hold nothing.

### Key transactions

| What | Hash |
| --- | --- |
| Vendor bundle publish (ML-DSA-87 checked by `pqcVerify`) | `0x1d38945c94ea384f8d0f4c1338d858d6edc7d34fd54cf2cf251242e44e61555e` |
| `MemoPay.pay`, 10,000 fUSD base units, only the ciphertext hash on chain | `0xad3500fd93af8d5b95e51da69fe683382d2679c4291871ada7d7f06a31e245c4` |
| Group delivery receipt on `DeliveryReceipts` | `0x3dfdb6bdf8a11a81792129083642f706a9b4547a62d4d8ebbe3eceb645566a89` |
| Haven Escrow carry receipt on `DeliveryReceipts` | `0x95a37e72f573830a73e491de42d0f7da7ad33713c80ed35d8626103c90391452` |
| `/app/try` demo vendor ML-KEM-1024 registration | `9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E` |
| `/app/try` demo vendor bundle publish (bundle `0x0f13517a…4175`, expires 30 Nov 2026 12:22 UTC unless renewed) | `0x823fea9cbc7db2deac4fbbad47871f10766a378d1447f700aeaa8c21d6d7b08d` |

## 7. Links

- Repository (Apache-2.0): https://github.com/datharnu/courier
- Live demo: https://courier-fawn-psi.vercel.app/app/try (catch a lying relay) · https://courier-fawn-psi.vercel.app/app/receipt (Verify all, live signatures) · https://courier-fawn-psi.vercel.app (home)
- Video (2:32): https://drive.google.com/file/d/1P5WucUYNApsJwSpqOjGl3RPNHud-PMBK/view
- For judges:
  - Judge it in 5 minutes: https://github.com/datharnu/courier#judge-it-in-5-minutes
  - Where the PQC checks are: https://github.com/datharnu/courier#where-the-pqc-checks-are-for-jurors
  - Judging rubric: https://github.com/datharnu/courier#judging-rubric-official-weights
  - The /app/try demo: https://github.com/datharnu/courier#the-apptry-demo-public-demo-keys
  - Credits: https://github.com/datharnu/courier#credits
  - Testnet addresses: https://github.com/datharnu/courier#evidence-testnet-addresses

## 8. Discord summary

> **Courier** (Encrypted Apps): encrypted invoices and documents that get paid, between QoreChain addresses.
> Each recipient's prekey bundle is bound on chain with ML-DSA-87 (`PrekeyDirectory`, checked by `pqcVerify`), so a relay that swaps in its own key is refused before a byte is sealed. Files are sealed on the device with ML-KEM-1024 + X25519 and a double ratchet; `MemoPay` pays in fUSD and stores only the ciphertext hash; `DeliveryReceipts` checks the recipient's ML-DSA-87 receipt.
> Try it, no wallet: https://courier-fawn-psi.vercel.app/app/try. Switch the relay to Lying and get `BUNDLE_HASH`; the page reads the registered ML-KEM key from chain (`IDENTITY_KEM`, `CARD`, `AEAD` refusals too). Public demo keys, hold nothing.
> `npm run evidence` 35/35 · 66 TS + 40 Foundry tests
> Repo: https://github.com/datharnu/courier · Video: https://drive.google.com/file/d/1P5WucUYNApsJwSpqOjGl3RPNHud-PMBK/view
