<p align="center">
  <img src="docs/logo.svg" width="72" alt="Courier logo" />
</p>
<h1 align="center">Courier</h1>
<p align="center"><strong>Encrypted invoices and documents between QoreChain addresses, with every recipient key bound on chain by ML-DSA-87.</strong></p>
<p align="center">
  <a href="https://build.qorechain.io/p/courier"><img src="https://build.qorechain.io/badge/courier.svg" alt="Built on QoreChain" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-Apache--2.0-blue" alt="Licence: Apache-2.0" /></a>
  <a href="https://github.com/datharnu/courier/actions/workflows/test.yml"><img src="https://github.com/datharnu/courier/actions/workflows/test.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/network-qorechain--diana%20testnet-2dd4bf" alt="Network: qorechain-diana testnet" />
</p>
<p align="center"><a href="https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view">Demo video (2:32)</a> · <a href="https://courier-fawn-psi.vercel.app">Live demo</a> · <a href="https://courier-fawn-psi.vercel.app/app/try">Try it: catch a lying relay</a> · <a href="https://courier-fawn-psi.vercel.app/app/try/live">Your own testnet transactions</a> · <a href="#check-it-in-2-minutes">Check it in 2 minutes</a> · <a href="#proof-table">Proof table</a></p>

<p align="center">
  <a href="https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view"><img src="docs/video-cover.jpg" width="880" alt="Watch the Courier demo" /></a>
  <br />
  <sub><a href="https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view">▶ Watch demo (2:32)</a></sub>
</p>

**Courier delivers encrypted invoices and documents between QoreChain addresses and ties each one to its payment and its delivery receipt on chain. Before sealing anything, it checks the recipient's keys against the chain, so a relay can't quietly swap in its own key.**

What is already proven on QoreChain Diana testnet:

- **A visitor's browser wrote real transactions.** On 30 November 2026 a guest account made in a visitor's browser on [/app/try/live](https://courier-fawn-psi.vercel.app/app/try/live) registered its ML-DSA-87 key (`EB693CD4…`) and ML-KEM-1024 key (`59BA77CC…`), published its own bundle hash to `PrekeyDirectory` (`0xd4d5c989…`), opened an invoice sealed to that bundle, and recorded its own ML-DSA-87 delivery receipt on `DeliveryReceipts` (`0x697c3bef…`). Every transaction was signed in the browser; no server held a key. Full hashes are in the [Proof table](#proof-table).
- **Recipient keys are bound on chain with ML-DSA-87, and the browser checks the registered key before sealing.** `PrekeyDirectory.publish` accepts a bundle hash only with the owner's ML-DSA-87 signature (`pqcVerify`). Before it seals anything, the browser checks three things against the chain: the bundle hash, the bundle's ML-KEM-1024 key against the chain's KEM registry, and the X25519 key's card against the registered ML-DSA-87 key. On a mismatch it refuses with `BUNDLE_HASH`, `IDENTITY_KEM` or `CARD`. Try it at [/app/try](https://courier-fawn-psi.vercel.app/app/try).
- **Invoices are tied to payment and delivery receipt, and one was paid by another app.** `MemoPay` pays fUSD and stores only `keccak256(ciphertext)`, never the invoice text. `DeliveryReceipts` stores the recipient's ML-DSA-87 receipt. On 30 November 2026 a vendor-signed invoice delivered by Courier was paid by Steward's agent (150 fUSD base units, Steward tx `0FF90DCE…`, [details](docs/EVIDENCE.md#evidence-courier-invoice-paid-by-steward)).

Messages and files are sealed in the client with ML-KEM-1024 and a double ratchet; the relay sees only ciphertext. Limits are listed in [Known limits](#known-limits).

**Shared deployer.** One account, `spike`, deploys contracts and pays fees for all four Haven entries (Courier, Haven Escrow, Haven Ledger, Steward), so a project-page badge earned by `spike`'s transactions does not by itself mean Courier uses that feature.

<a id="judge-it-in-5-minutes"></a>

## Check it in 2 minutes

> 1. **Catch a lying relay (no wallet).** Open [/app/try](https://courier-fawn-psi.vercel.app/app/try) and click Send message and invoice. Then switch the relay to **Lying** and send again. The client refuses with `BUNDLE_HASH` (or `CARD`) and seals 0 bytes. The page reads the demo vendor's bundle hash and keys from chain on every load.
> 2. **Make your own on-chain transactions (about 1.5 test QOR).** Open [/app/try/live](https://courier-fawn-psi.vercel.app/app/try/live), create a guest account, and fund it from QoreX or the [faucet](https://dashboard.qorechain.io/faucet). Then register keys, publish your bundle, receive an invoice and record your receipt. Each step shows its cost first and gives you explorer and JSON links.
> 3. **Re-check the recorded hashes (no keys).** Run `git clone --recurse-submodules https://github.com/datharnu/courier && cd courier && npm ci && npm run evidence`. It printed **51 passed, 0 failed** on 1 December 2026. Then compare with the [Proof table](#proof-table).
>
> To go further: [/app/receipt](https://courier-fawn-psi.vercel.app/app/receipt) has a **Verify all** button that checks the current bundles and the recorded receipt live. `npm test` runs 66 TypeScript and 40 Foundry tests (all passing in CI) and `npm run cbom:check` checks for classical crypto. If the testnet RPC is unreachable, the pages say "Could not reach the testnet" rather than showing a false pass.

## Proof table

These are the on-chain records behind the claims above, on QoreChain Diana testnet (`qorechain-diana`, EVM chain ID `9800`). Every other hash, including earlier renewals, the group run and the demo-identity setup, is in [docs/EVIDENCE.md](docs/EVIDENCE.md). <a id="evidence-testnet-addresses"></a>All addresses are listed in [testnet addresses](docs/EVIDENCE.md#evidence-testnet-addresses).

**How to open these.** The explorer opens on mainnet: if it says "Transaction not found", press **Testnet** once. **JSON** links read the Diana REST API directly. For EVM (`0x…`) hashes the explorer link opens the carrying Cosmos transaction (a different hash); the JSON link finds the `0x` hash.

| What it proves | Full hash or address | Open |
| --- | --- | --- |
| `PrekeyDirectory` deployed: one ML-DSA-87-bound bundle hash per owner, 7-day maximum expiry | address `0x3d9a5821d0a24220a5f244a63a4a641d2acd9c2d` | [explorer](https://explore.qore.network/address/0x3d9a5821d0a24220a5f244a63a4a641d2acd9c2d) · [JSON](https://api-testnet.qore.host/cosmos/evm/vm/v1/account/0x3d9a5821d0a24220a5f244a63a4a641d2acd9c2d) |
| `MemoPay` deployed: moves fUSD and stores only `keccak256(ciphertext)` | address `0x0fef978df64a5516e9f52ba1f4b2bbea6b7bd98c` | [explorer](https://explore.qore.network/address/0x0fef978df64a5516e9f52ba1f4b2bbea6b7bd98c) · [JSON](https://api-testnet.qore.host/cosmos/evm/vm/v1/account/0x0fef978df64a5516e9f52ba1f4b2bbea6b7bd98c) |
| `DeliveryReceipts` deployed: stores a receipt only after the recipient's ML-DSA-87 signature passes `pqcVerify` (also read by Haven Escrow V2) | address `0x06b52afc4a151b0efa260e2adcdf2d477632cb56` | [explorer](https://explore.qore.network/address/0x06b52afc4a151b0efa260e2adcdf2d477632cb56) · [JSON](https://api-testnet.qore.host/cosmos/evm/vm/v1/account/0x06b52afc4a151b0efa260e2adcdf2d477632cb56) |
| **Success.** Vendor bundle published (20 one-time entries), ML-DSA-87 signature checked on chain | `0x1d38945c94ea384f8d0f4c1338d858d6edc7d34fd54cf2cf251242e44e61555e` | [explorer](https://explore.qore.network/tx/7D16A91E1C6375945330D4295BB0D3D34CC2734CB5D665604C81C1DBAA3BFA1B) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x1d38945c94ea384f8d0f4c1338d858d6edc7d34fd54cf2cf251242e44e61555e%27) |
| **Success.** `MemoPay.pay` sent 10,000 fUSD base units to the vendor; only ciphertext hash `0x588d5e7381c6e9412ab5b37063931fbc57ce930c26c1cfbc0d26d5d344e1eb6b` on chain, 0 bytes of memo text | `0xad3500fd93af8d5b95e51da69fe683382d2679c4291871ada7d7f06a31e245c4` | [explorer](https://explore.qore.network/tx/E63E367669DBF6BDABD93F62430CA0A7AF47484A62A77A5A5158F37EC3CDA9D6) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xad3500fd93af8d5b95e51da69fe683382d2679c4291871ada7d7f06a31e245c4%27) |
| **Success.** Group delivery receipt recorded on `DeliveryReceipts` | `0x3dfdb6bdf8a11a81792129083642f706a9b4547a62d4d8ebbe3eceb645566a89` | [explorer](https://explore.qore.network/tx/E7AB0FB344E1814794117F033CE5A28B1E53A973FDCA1328CF14866BFE588029) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x3dfdb6bdf8a11a81792129083642f706a9b4547a62d4d8ebbe3eceb645566a89%27) |
| **Success.** Haven Escrow carry: the client's Courier receipt recorded, before the escrow released 100,000 fUSD base units | `0x95a37e72f573830a73e491de42d0f7da7ad33713c80ed35d8626103c90391452` | [explorer](https://explore.qore.network/tx/AF5EBFBA9345F9CC472F0121039A9D2DA9A95A8ED6E8C7C53A27D3509776A062) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x95a37e72f573830a73e491de42d0f7da7ad33713c80ed35d8626103c90391452%27) |
| `/app/try` demo vendor registers its ML-KEM-1024 identity key (the key `/app/try` compares the bundle against) | `9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E` | [explorer](https://explore.qore.network/tx/9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/9D191E8D705D00650A733B4E82657472B25516694A90A5EDEA50F29CB258A58E) |
| **Success. Browser guest run (`/app/try/live`, 30 November 2026).** Guest account `0xf8fccf57cf68075862f07dfe3fa238de4d993b66`, made in a visitor's browser, registered its ML-DSA-87 key (proof of possession) and ML-KEM-1024 key, published its bundle hash (block 11029631) and recorded its delivery receipt (block 11029647); both contract calls checked by `pqcVerify` | ML-DSA-87 registration `EB693CD42DB500BFCC51F406DE6B0C9AA20DED9B59AE3FCC794FB3E836238FA3`<br>ML-KEM-1024 registration `59BA77CC40427949A9912DFADCFEBFA276942FBEDC0A3B3E56D50A913E4F8334`<br>`PrekeyDirectory.publish` `0xd4d5c9890b15f241f33eba47125b60d801a1fdde1fdc898a5be4e3bb9f34dc49`<br>`DeliveryReceipts.record` `0x697c3bef8dd12aaff9527210e8868c05d9da04f69f9537c399f464a9b697a955` | [explorer](https://explore.qore.network/tx/EB693CD42DB500BFCC51F406DE6B0C9AA20DED9B59AE3FCC794FB3E836238FA3) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/EB693CD42DB500BFCC51F406DE6B0C9AA20DED9B59AE3FCC794FB3E836238FA3)<br>[explorer](https://explore.qore.network/tx/59BA77CC40427949A9912DFADCFEBFA276942FBEDC0A3B3E56D50A913E4F8334) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/59BA77CC40427949A9912DFADCFEBFA276942FBEDC0A3B3E56D50A913E4F8334)<br>[explorer](https://explore.qore.network/tx/BB2D86612D4DF55C5E5F3DFAFAA08887F0D0449D708605784B39B242823896ED) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xd4d5c9890b15f241f33eba47125b60d801a1fdde1fdc898a5be4e3bb9f34dc49%27)<br>[explorer](https://explore.qore.network/tx/12DCB5229A086E6133C957B019B1549CD368539A0013CED33262F0566DD50E68) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x697c3bef8dd12aaff9527210e8868c05d9da04f69f9537c399f464a9b697a955%27) |
| **Renewal, 1 Dec 2026 (last one recorded before submission).** Vendor and Carol republished for 7 days; renewed again on chain about every 5 days through judging (bundles `0x448d386a…8728`, `0xbf15fdb5…2282`) | vendor `0xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c`<br>Carol `0xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b` | vendor [explorer](https://explore.qore.network/tx/1323CD410236A596083E3B1C104FC0AA174D219AFBAE3D2522C748B384CBCC4D) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c%27)<br>Carol [explorer](https://explore.qore.network/tx/14A63541A3F0B39BBA79FDF9517F49F3DCEBA69D2FF415DD3A9DFD5742EBFBE3) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b%27) |
| **Success. Courier-delivered invoice paid by Steward (30 November 2026).** A vendor-signed invoice delivered by a real Courier exchange was re-verified by Steward's `CourierInboxAdapter` (double-pay check against `MemoPay` and `PayGate`) and paid, 150 fUSD base units, through Steward's spending rule and `PayGate` | `0FF90DCE0C7BFB0E8BCD2ED9642C3EFDBDAFBB7C2D7865574F14091C497998E8` | [explorer](https://explore.qore.network/tx/0FF90DCE0C7BFB0E8BCD2ED9642C3EFDBDAFBB7C2D7865574F14091C497998E8) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/0FF90DCE0C7BFB0E8BCD2ED9642C3EFDBDAFBB7C2D7865574F14091C497998E8) |

Courier's refusals have no transaction hash by design. A swapped bundle is refused on the device (`BUNDLE_HASH`) before anything is sealed, and a publish or receipt with one flipped signature byte reverts with `SignatureInvalid` (`0x37e8456b`) in `eth_call`, before anything is broadcast. Reproduce both on [/app/try](https://courier-fawn-psi.vercel.app/app/try). `npm run evidence` re-checks the deploys, bundle publishes and renewals, the `MemoPay` payment and the group receipt. Check the KEM registration, the Escrow carry receipt, the browser guest run and the Steward payment through their links. Steward's own `npm run evidence` also checks the Steward payment.

---

## How it works

When two QoreChain accounts exchange a message, a file or an invoice, they need a relay to carry it. An untrusted relay could hand out a fake public key to intercept the handshake. Courier makes the chain the root of key trust and seals everything in the client, so the relay only carries ciphertext.

```mermaid
flowchart LR
    B[Recipient device] -->|ML-DSA-87 signed hash| D[PrekeyDirectory on QoreChain]
    A[Sender device] -->|reads current hash| D
    A -->|fetches bundle, checks hash| R[Untrusted Relay]
    A -->|X25519 x4 + ML-KEM-1024 + XChaCha20-Poly1305| R
    R -->|ciphertext only| B
    B -->|ML-DSA-87 receipt| DR[DeliveryReceipts on QoreChain]
    A -->|fUSD + keccak256 ciphertext| MP[MemoPay on QoreChain]
```

- `PrekeyDirectory` stores one bundle hash per owner, valid for at most 7 days. Each publish needs the owner's ML-DSA-87 signature, checked with `pqcVerify`.
- The handshake combines four X25519 agreements with ML-KEM-1024 encapsulation to a one-time prekey (or to the last-resort prekey once those run out). After that, a double ratchet runs with a fresh ML-KEM step every 20 messages. Each file gets its own random key, sent inside a ratchet message.
- `DeliveryReceipts` records the recipient's ML-DSA-87-signed receipt over the ciphertext hash. `MemoPay` pays fUSD and stores only `keccak256(ciphertext)`.
- Why not Signal? Signal already uses post-quantum crypto, so harvest-now-decrypt-later is not the difference. The difference is who vouches for the keys. Signal hands out keys from the operator's key server. Courier checks each key against the chain, where the recipient bound it with ML-DSA-87.

More detail: [protocol detail](docs/EVIDENCE.md#protocol-detail), [`docs/protocol.md`](docs/protocol.md), [`THREAT_MODEL.md`](THREAT_MODEL.md), [where each attack stops](docs/EVIDENCE.md#where-each-attack-or-failure-stops).

---

## Hardest technical decision

The hardest call was never encrypting to the identity ML-KEM key, and refusing skipped-message keys.

Encrypting straight to a long-term identity KEM key is the easy option, but a later compromise of that key would unlock every past message. Courier instead encapsulates only to one-time prekeys, which are erased right after opening, or to a rotating last-resort prekey. It also refuses out-of-order or skipped message counters instead of caching old message keys. The cost: if a message is dropped, that direction has to restart. The gain: less key material exposed and simpler state guarantees.

---

## Rubric and track mapping

### Judging rubric (official weights)

The [builder FAQ](https://build.qorechain.io/faq) scores every track on the same five criteria.

| Criterion (weight) | Where to check it | Honest limit |
| --- | --- | --- |
| **Works as described (25%)** | [Check it in 2 minutes](#check-it-in-2-minutes); `npm run evidence` 51 passed, 0 failed; `npm test` 66 TypeScript + 40 Foundry tests, passing in CI. | No hosted relay: it runs in the page or on `127.0.0.1`. Bundles must be renewed about every 5 days. |
| **QoreChain tech usage (25%)** | `PrekeyDirectory`, `DeliveryReceipts`, `MemoPay` ([Proof table](#proof-table)); `pqcVerify` and `pqcKeyStatus` ([call sites](#where-the-pqc-checks-are-for-jurors)); ML-DSA-87 key registration with proof of possession and the chain's ML-KEM key registry, both read live; hybrid scoped EVM windows. In the browser: `@qorechain/sdk` `EthNativeSigner` and QoreX funding. Also QoreSeal, QoreSign, SIWQ, `@qorechain/mcp` and QoreScan ([kits](docs/kits.md)). | Testnet only. SIWQ is an off-chain check. The pool 2 swap only bought fUSD. See the shared-deployer note above. |
| **Post-quantum correctness (20%)** | ML-KEM-1024 to one-time prekeys, never to the identity key. Bundle hashes bound with ML-DSA-87 on chain (a flipped byte reverts with `SignatureInvalid`). Refusals `IDENTITY_KEM`, `CARD`, `COUNTER`, `AEAD` (`test/ts/ratchet-refusals.test.ts`). `npm run cbom:check` finds no `ecrecover`. | Hybrid design: X25519 and XChaCha20-Poly1305 are classical. No external audit. See [Known limits](#known-limits). |
| **Originality (15%)** | Prekey bundles are bound to QoreChain addresses with ML-DSA-87, so there is no key server to trust. The registered ML-KEM key is checked in the browser before sealing. Messages are tied to payment (`MemoPay`) and to receipts that other Haven apps use (Steward paid a Courier invoice; Escrow released funds after a Courier receipt). | The handshake and ratchet follow published designs (PQXDH, Double Ratchet, SPQR; see [Credits](#credits)). |
| **Clarity (15%)** | [Demo video (2:32)](https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view); `/app/try` shows "chain says / relay sent" for each comparison; [docs/EVIDENCE.md](docs/EVIDENCE.md), [`THREAT_MODEL.md`](THREAT_MODEL.md). | The video is a motion-graphics explainer with synthetic narration, plus an unedited, labelled recording of the live `/app/try`. |

### Track requirements

Built for Build Before Q-Day (`https://build.qorechain.io/`), Encrypted Apps track: "Build an application using post-quantum encryption for QoreChain-addressed recipients". Deadline: 2 December 2026, 23:59 UTC.

| Requirement | Where Courier proves it |
| --- | --- |
| ML-KEM-1024 encryption | The handshake encapsulates to a one-time (or last-resort) ML-KEM-1024 prekey. File keys travel inside ratchet messages. |
| Registered recipient keys | `PrekeyDirectory.current(owner)` is checked before sealing. The bundle's ML-KEM key must match the chain's KEM registry (`IDENTITY_KEM`), and the X25519 key must be in a card signed by the registered ML-DSA-87 key (`CARD`). The browser reads the KEM registry through a read-only same-origin rewrite, because the REST API sends no CORS headers. |
| ML-DSA key binding | `PrekeyDirectory.publish` and `DeliveryReceipts.record` verify ML-DSA-87 signatures through `pqcVerify`. |
| Client-side encryption and decryption | All sealing and opening happens on the device. The relay holds only ciphertext, and `MemoPay` stores only `keccak256(ciphertext)`. |
| Public repository, MIT or Apache-2.0 | `https://github.com/datharnu/courier`, Apache-2.0 (`LICENSE`). |
| README, testnet addresses, video (up to 3 min) | This README, [testnet addresses](docs/EVIDENCE.md#evidence-testnet-addresses), [video (2:32)](https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view); shot list in `docs/DEMO.md`. |

### Where the PQC checks are (for jurors)

The two Solidity PQC items (`pqcVerify`, `pqcKeyStatus`) are checked by hand, so here is every call site.

| Contract | What the ML-DSA-87 check protects | Call site |
| --- | --- | --- |
| `PrekeyDirectory` | Only the owner's ML-DSA-87 key can publish its prekey bundle hash | [`src/PrekeyDirectory.sol` L37](src/PrekeyDirectory.sol#L37) → `PqAuth.verify` |
| `DeliveryReceipts` | Only the recipient's ML-DSA-87 key can record a delivery receipt in its name | [`src/DeliveryReceipts.sol` L64](src/DeliveryReceipts.sol#L64) → `PqAuth.verify` |

All ML-DSA-87 checks go through the vendored kit `haven-pq-kit` (git submodule `lib/haven-pq-kit`, pinned at `9fe7ac2`; GitHub shows submodules only as a link, so the lines are linked here):

- Precompile addresses: [`PqAuth.sol` L8–9](https://github.com/datharnu/haven-pq-kit/blob/9fe7ac289f512e39bce6a2d5e31baeb98195519c/src/PqAuth.sol#L8-L9) — `pqcVerify` `0x…0a01`, `pqcKeyStatus` `0x…0a02`.
- `pqcVerify` call: [`PqAuth.verify`, L75–84](https://github.com/datharnu/haven-pq-kit/blob/9fe7ac289f512e39bce6a2d5e31baeb98195519c/src/PqAuth.sol#L75-L84); `pqcKeyStatus` call: [`PqAuth._status`, L95–105](https://github.com/datharnu/haven-pq-kit/blob/9fe7ac289f512e39bce6a2d5e31baeb98195519c/src/PqAuth.sol#L95-L105), used by [`_loadKey`, L86](https://github.com/datharnu/haven-pq-kit/blob/9fe7ac289f512e39bce6a2d5e31baeb98195519c/src/PqAuth.sol#L86) (registered, ML-DSA-87, possession proven, 2,592-byte key; fails closed).
- Single-signer authorization (nonce, deadline, domain-separated message): [`PqAuth.authorize`, L45](https://github.com/datharnu/haven-pq-kit/blob/9fe7ac289f512e39bce6a2d5e31baeb98195519c/src/PqAuth.sol#L45).


---

## What works today

### Observed

- Contracts deployed and used on `qorechain-diana`: `PrekeyDirectory`, `MemoPay` and `DeliveryReceipts`, plus the live exchange, a `MemoPay` payment, a three-member group run with member removal, and the Haven Escrow file carry ([details](docs/EVIDENCE.md#evidence-directory-exchange-memopay-group-and-escrow-carry)).
- Browser guest run on `/app/try/live` (30 November 2026): register, publish and receipt, all signed in a visitor's browser ([Proof table](#proof-table)). The same flow is tested end to end against a mocked chain that verifies each ML-DSA-87 signature (`apps/web/e2e/try-guest.spec.ts`).
- A Courier-delivered invoice was paid by Steward (30 November 2026, `0FF90DCE…`).
- `/app/try` against the live chain, no mocks (`e2e/try-live.spec.ts`, 23 November 2026): honest delivery, lying relay refused `BUNDLE_HASH`, flipped byte refused `AEAD`.
- `npm run evidence`: 51 passed, 0 failed (1 December 2026). All five bundle renewals so far read back `live = true`.
- CI (GitHub Actions `test.yml`) passes on `main`. The latest run (1 December 2026) passed: 66 TypeScript tests, 40 Foundry tests, `npm run cbom:check`.

### Deliberately absent

- No hosted relay. The relay runs in the page or on `127.0.0.1`, and `npm run relay` keeps its state in one local JSON file.
- No skipped-message key storage; no erasing of history on group removal; no QCAI audit; `MemoPay` stays separate from Steward's `PayGate` and never holds tokens.

---

## Known limits

- **Bundle renewal.** Bundles last at most 7 days on chain. They are renewed about every 5 days through judging, and the live pages read the current expiry from chain. `npm run renew` (a dry run that needs no keys) prints every current expiry. If a renewal were missed, `/app/try` would say the bundle has expired instead of showing a false pass.
- **Relay availability.** State survives a restart (`.relay-state.json`), but a relay can still drop, withhold or delete traffic.
- **Ratchet.** One-way traffic is not rekeyed until the peer replies. Once all 20 one-time prekeys are used, the last-resort prekey is reused. Counters must match exactly, so one lost message means restarting that direction.
- **`/app/try`** uses public demo keys and the last-resort prekey on every run, and sends no transaction. On **`/app/try/live`**, the guest's secrets stay in `localStorage`, the sender is the public demo vendor played by the page, and the relay runs in the page.
- **QoreX** funds the guest but cannot make Courier's ML-DSA-87 signatures or open a scoped EVM window, so those steps are signed by the guest's keys in the browser.
- A forwarded invoice still verifies, because the vendor's signature binds the payee, not the sender. Safety numbers use SHA-256, so they don't match Signal's SHA-512 ones.

---

## The /app/try demo (public demo keys)

[/app/try](https://courier-fawn-psi.vercel.app/app/try) runs Courier's real protocol files (`src/ts`, drift-checked in CI) with a client, a vendor and a relay in one page. Each load reads the demo vendor's `current()`, both accounts' ML-DSA-87 keys and the vendor's ML-KEM-1024 registry key from chain. Honest relay: message and `INV-0007.json` delivered, reply with an ML-KEM ratchet step. Lying relay: refused `BUNDLE_HASH` or `CARD`; flipped byte: `AEAD`. The two identities are public demo keys committed on purpose (`apps/web/fixtures/demo/identities.json`); they hold nothing. Setup transactions and details: [docs/EVIDENCE.md](docs/EVIDENCE.md#evidence-apptry-demo-identities).

## The /app/try/live guest run (real transactions from the browser)

[/app/try/live](https://courier-fawn-psi.vercel.app/app/try/live) runs the same protocol with a real guest account made in the page. The guest registers its ML-DSA-87 and ML-KEM-1024 keys, publishes its own bundle, receives an invoice sealed to it, and records its own receipt. Each step shows its cost first, a flipped-byte copy must be refused `SignatureInvalid` before each contract call, and no server holds a key or pays a fee. Step table, costs and code: [docs/EVIDENCE.md](docs/EVIDENCE.md#evidence-apptrylive-guest-run-in-detail).

---

## Run locally

Prerequisites: Node 22 and Foundry (`forge`).

```bash
git clone --recurse-submodules https://github.com/datharnu/courier
cd courier
npm ci
npm test              # TypeScript protocol + lying-relay tests, then forge test
npm run cbom:check    # verifies no ecrecover and only PQC precompiles
npm run evidence      # re-checks the recorded testnet hashes (51 passed on 1 Dec 2026; no keys)
npm run relay         # relay on 127.0.0.1:8787, state in .relay-state.json
npm run renew         # dry run: which bundles (incl. the /app/try demo vendor) expire within 48 h (sends nothing)
npm ci --prefix apps/web   # once, before npm run web: the web app has its own dependencies
npm run web           # local replay UI (sends nothing)
```

The live scripts (`npm run live`, `deploy:*`, `pay:memo`, `live:group`) need keys in `~/.haven/` and should not be re-run over the recorded evidence.

---

## Repository map

| Path | Responsibility |
| --- | --- |
| `src/PrekeyDirectory.sol`, `src/MemoPay.sol`, `src/DeliveryReceipts.sol` | Bundle-hash registry (ML-DSA-87, 7-day max), ciphertext-hash payments, ML-DSA-87 delivery receipts |
| `src/ts/` | Handshake, double ratchet, client, groups, invoices, safety numbers |
| `scripts/` | Relay, live runs, deploys, `renew-bundles.ts`, `evidence.ts`, `cbom.ts` |
| `apps/web/` | Next.js site: replay, `/app/receipt`, `/app/try`, `/app/try/live` (`lib/guest/`, `lib/protocol/`) |
| `test/`, `test/ts/` | Foundry unit and invariant tests; protocol, ratchet-refusal, lying-relay and relay tests |
| `deployments/`, `vectors/`, `docs/` | Recorded testnet reports, protocol byte vectors, [evidence](docs/EVIDENCE.md), [protocol](docs/protocol.md), [kits](docs/kits.md) |

---

## Credits

Taken from `package.json`, `apps/web/package.json` (versions as resolved in each `package-lock.json`) and `git submodule status`. Transitive dependencies are not listed.

- **QoreChain kits and packages:** `@qorechain/sdk` 0.14.0, `@qorechain/evm` 0.14.0 (web), `@qorechain/pqc` 0.2.3, `@qorechain/qoreseal` 0.1.0, `@qorechain/qoresign` 0.1.0, `@qorechain/mcp` 0.1.1 (`npm run evidence`), `@qorechain/qorescan` 0.1.0 (dev, `npm run cbom:check`), `@qorechain/qorex-types` 0.1.0 (web), `@cosmjs/stargate` 0.39.0, `cosmjs-types` 0.9.0 (all Apache-2.0); viem 2.47.6 (MIT).
- **Post-quantum and crypto:** `haven-pq-kit` v0.1.0 (Apache-2.0), git submodule `lib/haven-pq-kit` at `9fe7ac289f512e39bce6a2d5e31baeb98195519c` and npm `github:datharnu/haven-pq-kit#v0.1.0` ([repository](https://github.com/datharnu/haven-pq-kit)); its `PqAuth` interface follows the public design of [`qore-pq-kit`](https://github.com/Adityaakr/qore-pq-kit) by Adityaakr (Apache-2.0). `@noble/ciphers` 2.4.0 and `@noble/hashes` 2.4.0 (MIT).
- **Contracts:** Foundry (`forge`), Solidity 0.8.28 (optimizer 200 runs, `via_ir`); `forge-std` v1.17.0 (MIT OR Apache-2.0), submodule `lib/forge-std` at `f3dae6e6ee381f25eb6a246f7da9b85c91a68219` ([repository](https://github.com/foundry-rs/forge-std)).
- **Web app:** Next.js 16.4.6, React and React DOM 19.1.1, Tailwind CSS and `@tailwindcss/postcss` 4.1.17, `framer-motion` 14.14.0 (MIT); `lucide-react` 1.77.0 (ISC); `@fontsource/familjen-grotesk`, `@fontsource/fragment-mono`, `@fontsource/newsreader` 5.3.0 (OFL-1.1).
- **Testing and tooling:** TypeScript 5.6.3 (Apache-2.0), `tsx` 4.19.4, `@types/node` 22.19.1, Vitest 3.2.4, `@types/react` 19.1.16, `@types/react-dom` 19.1.9 (MIT), `@playwright/test` 1.65.1 (Apache-2.0), Node's `node:test`.
- **Design references:** the handshake is modelled on Signal's [PQXDH](https://signal.org/docs/specifications/pqxdh/) with the four X25519 terms of [X3DH](https://signal.org/docs/specifications/x3dh/); the ratchet follows the [Double Ratchet](https://signal.org/docs/specifications/doubleratchet/), with the ML-KEM step modelled on Signal's [sparse post-quantum ratchet](https://signal.org/blog/spqr/). The code was written fresh for QoreChain; no Signal code is used.
- **Demo video** (not in this repository): Remotion; ElevenLabs synthetic narration; music "Vastness" from Mixkit (see [AI disclosure](#ai-disclosure)).

---

## AI disclosure

The full account is in [`AI_USAGE.md`](AI_USAGE.md). In short: Courier was written in Cursor agent sessions (Claude, including Claude Opus 5.5) and Claude Code (Claude Opus 5.5), under human direction. A human approved every network transaction, commit and push. A later README restructuring used Antigravity. The `/app/try` page (23 November 2026) and the `/app/try/live` guest run (30 November 2026) were written under the same rule: no transaction was sent while building them, and their tests use a mocked chain or only read the live chain. The human decided the fail-closed rules, the strict counter matching, keeping `MemoPay` separate from Steward's `PayGate`, using `haven-pq-kit` v0.1.0, and adding `courier-carol` for the group run. The demo video was built in Remotion with Claude Code, with every script reviewed by the human. Its narration is a synthetic ElevenLabs voice, the music is Mixkit's "Vastness", and the 30 November cut adds an unedited, labelled recording of the live `/app/try`.

---

## Built during the hackathon

| | |
| --- | --- |
| Event | Build Before Q-Day, November 2026; deadline 2 December 2026, 23:59 UTC |
| First commit | `97c05cc` on 19 November 2026 (`Add the Courier README.`) |
| How it was built | [`AI_USAGE.md`](AI_USAGE.md) (AI tools, what the human decided) |
| Licence | Apache-2.0 (`LICENSE`); open-source libraries in [Credits](#credits) |
