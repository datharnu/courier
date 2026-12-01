# Courier: project page (build.qorechain.io)

Form-ready text for the project page, in the order of the form. Every address, hash and count below is copied from `README.md`, `docs/kits.md` and `deployments/*.json` (checked 1 December 2026). Track: **Encrypted Apps**.

## 1. Project name and tagline

**Project name:** Courier

**Tagline:** Encrypted invoices and documents that get paid, with recipient keys bound on chain by ML-DSA-87.

## 2. Description

When two QoreChain accounts exchange an invoice or a document, a relay has to carry it, and an untrusted relay can swap in its own key or store ciphertext to decrypt later. Courier delivers encrypted invoices and documents between QoreChain addresses and ties each one to its payment and delivery receipt on chain. Each recipient binds a prekey bundle to their address in `PrekeyDirectory` with an ML-DSA-87 signature; before encrypting, the sender checks the bundle against the chain, so a swapped key is refused before a byte is sealed. Files are sealed on the device with ML-KEM-1024 plus X25519 and a double ratchet. `MemoPay` pays the invoice in fUSD and stores only the ciphertext hash; `DeliveryReceipts` checks the recipient's ML-DSA-87 receipt on chain. Try it with no wallet: https://courier-fawn-psi.vercel.app/app/try. Switch the relay to Lying and watch the refusal (public demo keys that hold nothing). Then do it for real: https://courier-fawn-psi.vercel.app/app/try/live makes a guest account in your browser, you fund it with test QOR from QoreX or the faucet, and it registers your ML-DSA-87 and ML-KEM-1024 keys, publishes your own bundle hash, receives an invoice sealed to it, and records your ML-DSA-87 delivery receipt on chain, every transaction signed in the browser.

## 3. How it's made

**Contracts.** `PrekeyDirectory` stores one ML-DSA-87-bound bundle hash per owner (7-day maximum expiry); `DeliveryReceipts` records one signed receipt per ciphertext hash; `MemoPay` moves fUSD and stores `keccak256(ciphertext)` only (132-byte calldata, never holds tokens).

**Post-quantum.** The handshake is four X25519 terms plus ML-KEM-1024 encapsulation to a one-time prekey, never to the long-term identity key, then a double ratchet with an ML-KEM step. `publish` and `record` call `pqcVerify` (`0x…0a01`) and check key status with `pqcKeyStatus` (`0x…0a02`) through `PqAuth` from haven-pq-kit. The client also checks the bundle's ML-KEM key against the chain's KEM registry (`IDENTITY_KEM`) and the X25519 key against a card signed by the registered ML-DSA-87 key (`CARD`).

**QoreChain pieces.** QoreSeal (cards, KEM registry), QoreSign (receipts, SIWQ inbox sign-in), deploys and publishes in EVM windows opened by hybrid ML-DSA-87 transactions, keys registered with proof of possession, MCP in `npm run evidence`, QoreScan in `npm run cbom:check`.

**Web.** Next.js: `/app/try` runs the real protocol in the browser and reads the registered ML-KEM key through a read-only same-origin proxy; `/app/try/live` signs real registrations, a bundle publish and a delivery receipt from a guest account in the browser (QoreX funds it); `/app/receipt` verifies recorded signatures live.

**Testing.** 66 TypeScript, 40 Foundry and 19 web (`vitest`) tests; `npm run evidence` 51 passed, 0 failed on 1 December 2026 (each bundle renewal adds its transactions, so the count rises).

**Limits.** No hosted relay (it can still drop traffic; the relay runs in the page), bundles must be renewed every 7 days, no external audit. In `/app/try/live` the sender is the public demo vendor played by the page, and QoreX funds the guest but cannot sign Courier's ML-DSA-87 messages.

README: "Check it in 2 minutes", "Where the PQC checks are (for jurors)", "Credits".

## 4. Kits & SDKs to tick

Ticked (each is in a dependency file and imported):

- ✅ **QoreChain SDK**: `@qorechain/sdk` 0.14.0; `scripts/lib/chain.ts` (`EthNativeSigner`, window messages), `src/ts/chain.ts` (`evmToQor`).
- ✅ **qorechain-pqc**: `@qorechain/pqc` 0.2.3; `mlkem1024` in `src/ts/handshake.ts`, `session.ts`, `bundle.ts`; `mldsa87.verify` in `apps/web/lib/check.ts`.
- ✅ **QoreSeal**: `@qorechain/qoreseal` 0.1.0; recipient cards in `src/ts/client.ts`, `x25519Agree` in `src/ts/handshake.ts`, `fetchKemKey` in `scripts/deploy-directory.ts`.
- ✅ **QoreSign**: `@qorechain/qoresign` 0.1.0; `pqSign`/`pqVerify` in `src/ts/receipt.ts`, `handshake.ts`; `verifySiwq` in `src/ts/relay.ts`.
- ✅ **MCP + qore CLI**: `@qorechain/mcp` 0.1.1; `scripts/evidence.ts` (`get_transaction`, `get_pq_status`). MCP only; the qore CLI is not used.
- ✅ **QoreScan**: `@qorechain/qorescan` 0.1.0 (dev); `scripts/cbom.ts`, CI step `npm run cbom:check`.

Unticked:

- ✅ **QoreX integrations**: `@qorechain/qorex-types` 0.1.0 in `apps/web/package.json`; `apps/web/lib/guest/qorex.ts` (`qorexSignAndBroadcast` of a `MsgSend` funds the `/app/try/live` guest; `getKey` names the visitor). Tick only once a funded QoreX run is recorded, or describe it as declared.
- ❌ **Wallet adapter**: not used (no MetaMask path; `docs/kits.md`).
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

The README [Proof table](https://github.com/datharnu/courier#proof-table) has the main rows with links; every other hash is in [docs/EVIDENCE.md](https://github.com/datharnu/courier/blob/main/docs/EVIDENCE.md).

**How to open these.** The explorer starts on mainnet: if a link says "Transaction not found", press **Testnet** once in its header (it reloads the same page and remembers the choice). Each **JSON** link reads the same record straight from the Diana REST API and needs no switch. EVM (`0x…`) transactions travel inside a Cosmos transaction and the explorer indexes only that carrier, so their **explorer** link opens the carrier (a different hash, holding one `MsgEthereumTx`), while the **JSON** link finds it by the `0x` hash. `npm run evidence` re-checks the deploys, bundle publishes, renewals, `MemoPay` payment and group receipt with no keys; open the links for the KEM registration, the Escrow carry receipt and the browser guest run.

| What it proves | Full hash or address | Open |
| --- | --- | --- |
| `PrekeyDirectory` deployed: one ML-DSA-87-bound bundle hash per owner, 7-day maximum expiry | address `0x3d9a5821d0a24220a5f244a63a4a641d2acd9c2d`<br>deploy `0x68e262aad138342bf1f299d28b4cd2fa01724c6fce69e2c6c4f9f65f11830d76` | address [explorer](https://explore.qore.network/address/0x3d9a5821d0a24220a5f244a63a4a641d2acd9c2d) · [JSON](https://api-testnet.qore.host/cosmos/evm/vm/v1/account/0x3d9a5821d0a24220a5f244a63a4a641d2acd9c2d)<br>deploy [explorer](https://explore.qore.network/tx/4CD2FF971B4EB9C8EC53F4D568AECE5F9812D10151D2D8990482D411B9634C81) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x68e262aad138342bf1f299d28b4cd2fa01724c6fce69e2c6c4f9f65f11830d76%27) |
| `MemoPay` deployed: moves fUSD and stores only `keccak256(ciphertext)` | address `0x0fef978df64a5516e9f52ba1f4b2bbea6b7bd98c`<br>deploy `0x09200f2613ea03f0b72a4c96a197ce511e170be268af66ceae9ae0f636919145` | address [explorer](https://explore.qore.network/address/0x0fef978df64a5516e9f52ba1f4b2bbea6b7bd98c) · [JSON](https://api-testnet.qore.host/cosmos/evm/vm/v1/account/0x0fef978df64a5516e9f52ba1f4b2bbea6b7bd98c)<br>deploy [explorer](https://explore.qore.network/tx/C2841C80A03CEC27C057CF3C3183CF71E51634E263D10917ECB0E43D4CBDCF1F) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x09200f2613ea03f0b72a4c96a197ce511e170be268af66ceae9ae0f636919145%27) |
| `DeliveryReceipts` deployed: stores a receipt only after the recipient's ML-DSA-87 signature passes `pqcVerify` (also read by Haven Escrow V2) | address `0x06b52afc4a151b0efa260e2adcdf2d477632cb56`<br>deploy `0x5a337df9f24a0e8cae648c3fe2d145f4ce4182a3602184efcb172f8f86e1bc07` | address [explorer](https://explore.qore.network/address/0x06b52afc4a151b0efa260e2adcdf2d477632cb56) · [JSON](https://api-testnet.qore.host/cosmos/evm/vm/v1/account/0x06b52afc4a151b0efa260e2adcdf2d477632cb56)<br>deploy [explorer](https://explore.qore.network/tx/CC4597924409A5D2AE1E2A1F3BEC9C793EB3262BC5B6D0BE442123841BFA52F2) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x5a337df9f24a0e8cae648c3fe2d145f4ce4182a3602184efcb172f8f86e1bc07%27) |
| **Success.** Vendor bundle published (20 one-time entries), ML-DSA-87 signature checked on chain | `0x1d38945c94ea384f8d0f4c1338d858d6edc7d34fd54cf2cf251242e44e61555e` | [explorer](https://explore.qore.network/tx/7D16A91E1C6375945330D4295BB0D3D34CC2734CB5D665604C81C1DBAA3BFA1B) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x1d38945c94ea384f8d0f4c1338d858d6edc7d34fd54cf2cf251242e44e61555e%27) |
| **Success.** `MemoPay.pay` sent 10,000 fUSD base units to the vendor; only ciphertext hash `0x588d5e7381c6e9412ab5b37063931fbc57ce930c26c1cfbc0d26d5d344e1eb6b` on chain, 0 bytes of memo text | `0xad3500fd93af8d5b95e51da69fe683382d2679c4291871ada7d7f06a31e245c4` | [explorer](https://explore.qore.network/tx/E63E367669DBF6BDABD93F62430CA0A7AF47484A62A77A5A5158F37EC3CDA9D6) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xad3500fd93af8d5b95e51da69fe683382d2679c4291871ada7d7f06a31e245c4%27) |
| **Success.** Group delivery receipt recorded on `DeliveryReceipts` | `0x3dfdb6bdf8a11a81792129083642f706a9b4547a62d4d8ebbe3eceb645566a89` | [explorer](https://explore.qore.network/tx/E7AB0FB344E1814794117F033CE5A28B1E53A973FDCA1328CF14866BFE588029) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x3dfdb6bdf8a11a81792129083642f706a9b4547a62d4d8ebbe3eceb645566a89%27) |
| **Success.** Haven Escrow carry: the client's Courier receipt recorded, before the escrow released 100,000 fUSD base units | `0x95a37e72f573830a73e491de42d0f7da7ad33713c80ed35d8626103c90391452` | [explorer](https://explore.qore.network/tx/AF5EBFBA9345F9CC472F0121039A9D2DA9A95A8ED6E8C7C53A27D3509776A062) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x95a37e72f573830a73e491de42d0f7da7ad33713c80ed35d8626103c90391452%27) |
| `/app/try` demo vendor registers its ML-KEM-1024 identity key (the key `/app/try` compares the bundle against) | `9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E` | [explorer](https://explore.qore.network/tx/9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E) |
| `/app/try` demo vendor's first bundle publish (`0x0f13517a19a3a1df5a333553b0bff2384cb577cd076deac06a988a6fee4a4175`) | `0x823fea9cbc7db2deac4fbbad47871f10766a378d1447f700aeaa8c21d6d7b08d` | [explorer](https://explore.qore.network/tx/F95C6BE6BF5C90CE8124D90ABFE919D081749D356DF6C8459792E58C0C7B079A) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x823fea9cbc7db2deac4fbbad47871f10766a378d1447f700aeaa8c21d6d7b08d%27) |
| **Renewal, 25 Nov 2026.** Vendor and Carol republished for 7 days (bundles `0x5df4ee05…ccd9`, `0xd54ddb68…4c57`) | vendor `0x62486d34f2f4d2d4e7e1e8f2e0da87dc1d65d3eacbb84c6f9f7e7955c2fc20dd`<br>Carol `0xebd5a0781f0e16a4f81b25fc2e7e02035fdc4127a44cca4aac81b828e511f41b` | vendor [explorer](https://explore.qore.network/tx/FB662EEF75BDCCE1C3DC9864E5FC2C52095979FC53F068DFE4E831C9B2C2977E) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x62486d34f2f4d2d4e7e1e8f2e0da87dc1d65d3eacbb84c6f9f7e7955c2fc20dd%27)<br>Carol [explorer](https://explore.qore.network/tx/E9EF00B4966D572B48171B77B1BAA27123CC000A156CA4E850386042D5CB5F3E) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xebd5a0781f0e16a4f81b25fc2e7e02035fdc4127a44cca4aac81b828e511f41b%27) |
| **Renewal, 28 Nov 2026.** `/app/try` demo vendor republished with the same public prekeys (bundle `0x8355e5b35f5092975c3afb1432358e69110ee073505f34e13e152aaf44db9079`) | `0xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b` | [explorer](https://explore.qore.network/tx/24615A9AFC851047FE6C7CF49CCBFE9C3CB1F99BC7BC08724702771CC91F855D) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b%27) |
| **Renewal, 1 Dec 2026 (last one recorded before submission).** Vendor and Carol republished for 7 days; renewed again on chain about every 5 days through judging (bundles `0x448d386a…8728`, `0xbf15fdb5…2282`) | vendor `0xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c`<br>Carol `0xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b` | vendor [explorer](https://explore.qore.network/tx/1323CD410236A596083E3B1C104FC0AA174D219AFBAE3D2522C748B384CBCC4D) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c%27)<br>Carol [explorer](https://explore.qore.network/tx/14A63541A3F0B39BBA79FDF9517F49F3DCEBA69D2FF415DD3A9DFD5742EBFBE3) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b%27) |

**Browser guest run (30 November 2026, from a visitor's browser).** https://courier-fawn-psi.vercel.app/app/try/live: ML-DSA-87 registration `EB693CD42DB500BFCC51F406DE6B0C9AA20DED9B59AE3FCC794FB3E836238FA3` · ML-KEM-1024 registration `59BA77CC40427949A9912DFADCFEBFA276942FBEDC0A3B3E56D50A913E4F8334` · `PrekeyDirectory.publish` `0xd4d5c9890b15f241f33eba47125b60d801a1fdde1fdc898a5be4e3bb9f34dc49` (block 11029631) · `DeliveryReceipts.record` `0x697c3bef8dd12aaff9527210e8868c05d9da04f69f9537c399f464a9b697a955` (block 11029647). All succeeded; both contract calls checked by `pqcVerify`.

Courier's refusals (`BUNDLE_HASH` on the device, flipped-byte `SignatureInvalid` in `eth_call`) happen before broadcast and have no hash; reproduce them at https://courier-fawn-psi.vercel.app/app/try. Bundles last at most 7 days and are renewed with `npm run renew -- --send`; https://courier-fawn-psi.vercel.app/app/receipt reads the current bundles from chain.

## 7. Links

- Repository (Apache-2.0): https://github.com/datharnu/courier
- Live demo: https://courier-fawn-psi.vercel.app/app/try (catch a lying relay) · https://courier-fawn-psi.vercel.app/app/try/live (do it for real, your own testnet transactions) · https://courier-fawn-psi.vercel.app/app/receipt (Verify all, live signatures) · https://courier-fawn-psi.vercel.app (home)
- Video (2:32): https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view
- For judges:
  - Check it in 2 minutes: https://github.com/datharnu/courier#check-it-in-2-minutes
  - Where the PQC checks are: https://github.com/datharnu/courier#where-the-pqc-checks-are-for-jurors
  - Judging rubric: https://github.com/datharnu/courier#judging-rubric-official-weights
  - The /app/try demo: https://github.com/datharnu/courier#the-apptry-demo-public-demo-keys
  - Credits: https://github.com/datharnu/courier#credits
  - Testnet addresses: https://github.com/datharnu/courier/blob/main/docs/EVIDENCE.md#evidence-testnet-addresses

## 8. Discord summary

> **Courier** (Encrypted Apps): encrypted invoices and documents that get paid, between QoreChain addresses.
> Each recipient's prekey bundle is bound on chain with ML-DSA-87 (`PrekeyDirectory`, checked by `pqcVerify`), so a relay that swaps in its own key is refused before a byte is sealed. Files are sealed on the device with ML-KEM-1024 + X25519 and a double ratchet; `MemoPay` pays in fUSD and stores only the ciphertext hash; `DeliveryReceipts` checks the recipient's ML-DSA-87 receipt.
> Try it, no wallet: https://courier-fawn-psi.vercel.app/app/try. Do it for real (guest account in your browser, fund with QoreX or the faucet): https://courier-fawn-psi.vercel.app/app/try/live. Switch the relay to Lying and get `BUNDLE_HASH`; the page reads the registered ML-KEM key from chain (`IDENTITY_KEM`, `CARD`, `AEAD` refusals too). Public demo keys, hold nothing.
> `npm run evidence` 51/51 · 66 TS + 40 Foundry tests
> Repo: https://github.com/datharnu/courier · Video: https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view
