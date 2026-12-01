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
<p align="center"><a href="https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view">Demo video (2:32)</a> · <a href="https://courier-fawn-psi.vercel.app">Live demo</a> · <a href="https://courier-fawn-psi.vercel.app/app/try">Try it: catch a lying relay</a> · <a href="https://courier-fawn-psi.vercel.app/app/try/live">Your own testnet transactions</a> · <a href="#judge-it-in-5-minutes">Judge in 5 minutes</a> · <a href="#proof-table">Proof table</a></p>

<p align="center">
  <a href="https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view"><img src="docs/video-cover.jpg" width="880" alt="Watch the Courier demo" /></a>
  <br />
  <sub><a href="https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view">▶ Watch demo (2:32)</a></sub>
</p>

**Courier delivers encrypted invoices and documents between QoreChain addresses, and ties each one to its payment and its delivery receipt on chain. It checks the recipient's key bundle on chain before encrypting, so a relay can't quietly swap in its own key.**

Courier delivers the invoice; the payment goes through `MemoPay`, which stores only `keccak256(ciphertext)`; the recipient's ML-DSA-87 delivery receipt is checked on chain by `DeliveryReceipts`. Two other Haven apps use what Courier delivers: Steward's `CourierInboxAdapter` reads and re-verifies the vendor-signed invoices a Courier device opened, and in the recorded Haven Escrow carry the escrow released 100,000 fUSD base units after the client's Courier receipt was recorded on `DeliveryReceipts` (the escrow page read `receipt()`; the escrow contract itself does not call it). Every recipient key bundle is bound on chain by an ML-DSA-87 signature, and every message and file is sealed client-side with ML-KEM-1024 and a double ratchet. Messages work the same way; invoices and documents are what Courier is for.

Tola sends a confidential invoice (`INV-0007.json`, 84 bytes) to a vendor through an untrusted relay. When the relay tries to swap in a different prekey bundle, Courier catches the mismatch and refuses before sealing a single byte — and when the invoice is paid, only a 32-byte ciphertext hash touches the chain, never the text.

| Tested on QoreChain Diana | Result |
| --- | --- |
| Lying relay swaps a recipient's prekey bundle | Refused locally with `BUNDLE_HASH` before anything was sealed |
| Directory publish or delivery receipt with one flipped signature byte | Reverted on chain with `SignatureInvalid` |
| One-time handshake, reply, and 84-byte invoice file | Delivered and verified end to end; one-time prekey secrets erased after use |
| Three-person group message, file, receipt, and member removal | Removed member's next post refused (`refused GROUP`) by all remaining devices |

Why not an existing messenger or plain encrypted chat? Harvest-now, decrypt-later is not the difference: Signal already adds ML-KEM to its handshake (PQXDH) and has added a post-quantum ratchet. The difference is who vouches for the keys. Signal-style messengers authenticate identity keys with classical signatures and hand out keys from the operator's central key server, which users trust unless they compare safety numbers. Courier binds each recipient's prekey bundle to their QoreChain address on chain with ML-DSA-87, so there is no key server to trust and the relay cannot swap a key without being refused. Messages, files, and invoices also tie into on-chain delivery receipts and payments (`MemoPay`, Haven Escrow), which a general chat app is not built for.

What is the biggest risk? Published prekey bundles expire after at most 7 days on chain and must be renewed (`npm run renew`), the relay can still drop or withhold traffic (its state now survives a restart, but availability is not protected), and one-way messages do not rekey until the peer replies (see [Known limits](#known-limits)).

How can a judge try it right now? Open [courier-fawn-psi.vercel.app/app/try](https://courier-fawn-psi.vercel.app/app/try): a client and a vendor in one page send a message and an invoice file through an in-page relay, running Courier's real handshake and ratchet in the browser against the demo vendor's bundle hash on chain. Switch the relay to lying and the client refuses with `BUNDLE_HASH` before sealing anything. The two identities on that page are public demo keys (committed on purpose; they hold nothing), and that page sends nothing. To produce real transaction hashes from the browser, open [/app/try/live](https://courier-fawn-psi.vercel.app/app/try/live): it makes a guest account in the page, you fund it with test QOR (QoreX or the faucet), and it registers the guest's ML-DSA-87 and ML-KEM-1024 keys, publishes the guest's own bundle hash to `PrekeyDirectory`, receives an invoice sealed to that bundle, and records the guest's ML-DSA-87 delivery receipt on `DeliveryReceipts`, all signed in the browser ([details](#the-apptrylive-guest-run-real-transactions-from-the-browser)). Or open [courier-fawn-psi.vercel.app/app/receipt](https://courier-fawn-psi.vercel.app/app/receipt) and click Verify all to check the vendor bundle, Carol's bundle, and the recorded delivery receipt live against QoreChain Diana with no wallet, or clone the repo and run `npm test` and `npm run evidence` (51 checks on 1 December 2026, 0 keys).

## Proof table

The on-chain artefacts behind the results above, on QoreChain Diana testnet (`qorechain-diana`, EVM chain ID `9800`). Every other hash is in the [evidence sections](#evidence-testnet-addresses).

**How to open these.** The explorer starts on mainnet: if a link says "Transaction not found", press **Testnet** once in its header (it reloads the same page and remembers the choice). Each **JSON** link reads the same record straight from the Diana REST API and needs no switch. EVM (`0x…`) transactions travel inside a Cosmos transaction and the explorer indexes only that carrier, so their **explorer** link opens the carrier (a different hash, holding one `MsgEthereumTx`), while the **JSON** link finds it by the `0x` hash. `npm run evidence` re-checks every row with no keys, and [/app/receipt](https://courier-fawn-psi.vercel.app/app/receipt) (**Verify all**) checks the current bundles and the recorded receipt in the browser.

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
| **Success. Browser guest run (`/app/try/live`, 30 November 2026).** A guest account made in a visitor's browser (`0xf8fccf57cf68075862f07dfe3fa238de4d993b66`) registered its ML-DSA-87 key with proof of possession and its ML-KEM-1024 key, published its own bundle hash to `PrekeyDirectory` (block 11029631) and recorded its own ML-DSA-87 delivery receipt on `DeliveryReceipts` (block 11029647); both contract calls checked by `pqcVerify`, each in a scoped EVM window opened and closed by the browser | ML-DSA-87 registration `EB693CD42DB500BFCC51F406DE6B0C9AA20DED9B59AE3FCC794FB3E836238FA3`<br>ML-KEM-1024 registration `59BA77CC40427949A9912DFADCFEBFA276942FBEDC0A3B3E56D50A913E4F8334`<br>`PrekeyDirectory.publish` `0xd4d5c9890b15f241f33eba47125b60d801a1fdde1fdc898a5be4e3bb9f34dc49`<br>`DeliveryReceipts.record` `0x697c3bef8dd12aaff9527210e8868c05d9da04f69f9537c399f464a9b697a955` | [explorer](https://explore.qore.network/tx/EB693CD42DB500BFCC51F406DE6B0C9AA20DED9B59AE3FCC794FB3E836238FA3) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/EB693CD42DB500BFCC51F406DE6B0C9AA20DED9B59AE3FCC794FB3E836238FA3)<br>[explorer](https://explore.qore.network/tx/59BA77CC40427949A9912DFADCFEBFA276942FBEDC0A3B3E56D50A913E4F8334) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/59BA77CC40427949A9912DFADCFEBFA276942FBEDC0A3B3E56D50A913E4F8334)<br>[explorer](https://explore.qore.network/tx/BB2D86612D4DF55C5E5F3DFAFAA08887F0D0449D708605784B39B242823896ED) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xd4d5c9890b15f241f33eba47125b60d801a1fdde1fdc898a5be4e3bb9f34dc49%27)<br>[explorer](https://explore.qore.network/tx/12DCB5229A086E6133C957B019B1549CD368539A0013CED33262F0566DD50E68) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270x697c3bef8dd12aaff9527210e8868c05d9da04f69f9537c399f464a9b697a955%27) |
| **Renewal, 28 Nov 2026.** `/app/try` demo vendor republished with the same public prekeys (bundle `0x8355e5b35f5092975c3afb1432358e69110ee073505f34e13e152aaf44db9079`) | `0xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b` | [explorer](https://explore.qore.network/tx/24615A9AFC851047FE6C7CF49CCBFE9C3CB1F99BC7BC08724702771CC91F855D) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b%27) |
| **Renewal, 1 Dec 2026 (last one recorded before submission).** Vendor and Carol republished for 7 days; renewed again on chain about every 5 days through judging (bundles `0x448d386a…8728`, `0xbf15fdb5…2282`) | vendor `0xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c`<br>Carol `0xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b` | vendor [explorer](https://explore.qore.network/tx/1323CD410236A596083E3B1C104FC0AA174D219AFBAE3D2522C748B384CBCC4D) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c%27)<br>Carol [explorer](https://explore.qore.network/tx/14A63541A3F0B39BBA79FDF9517F49F3DCEBA69D2FF415DD3A9DFD5742EBFBE3) · [JSON](https://api-testnet.qore.host/cosmos/tx/v1beta1/txs?query=ethereum_tx.ethereumTxHash%3D%270xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b%27) |

Courier's refusals have no transaction hash by design: a swapped bundle is refused on the device with `BUNDLE_HASH` before anything is sealed, and a publish or receipt with one flipped signature byte reverts `SignatureInvalid` (`0x37e8456b`) in `eth_call` before broadcast. Reproduce them live on [/app/try](https://courier-fawn-psi.vercel.app/app/try) (switch the relay to Lying). Bundles last at most 7 days and are renewed with `npm run renew -- --send`; the live pages read `current()` from chain, so the current bundle and expiry are whatever the latest renewal set ([renewal record](#evidence-bundle-renewal-calendar-through-judging)).

---

## Contents

1. [The problem](#the-problem)
2. [How it works](#how-it-works)
3. [Hardest technical decision](#hardest-technical-decision)
4. [Judge it in 5 minutes](#judge-it-in-5-minutes)
5. [Where each attack or failure stops](#where-each-attack-or-failure-stops)
6. [Rubric and track mapping](#rubric-and-track-mapping)
7. [What works today](#what-works-today)
8. [Known limits](#known-limits)
9. [The /app/try demo (public demo keys)](#the-apptry-demo-public-demo-keys)
10. [The /app/try/live guest run (real transactions from the browser)](#the-apptrylive-guest-run-real-transactions-from-the-browser)
11. [Run locally](#run-locally)
12. [Repository map](#repository-map)
13. [Roadmap](#roadmap)
14. [Built during the hackathon](#built-during-the-hackathon)
15. [Credits](#credits)
16. [AI disclosure](#ai-disclosure)
17. [Evidence: testnet addresses](#evidence-testnet-addresses)
18. [Evidence: directory, exchange, MemoPay, group, and Escrow carry](#evidence-directory-exchange-memopay-group-and-escrow-carry)
19. [Evidence: bundle renewal calendar through judging](#evidence-bundle-renewal-calendar-through-judging)
20. [Evidence: design decisions and cost breakdown](#evidence-design-decisions-and-cost-breakdown)

---

## The problem

When two QoreChain accounts exchange a message, a deliverable file, or an invoice, they need a relay for delivery — and an untrusted relay can substitute a fake public key to intercept the handshake or archive ciphertext for harvest-now, decrypt-later decryption.

Courier makes the chain the root of key trust (`PrekeyDirectory` with ML-DSA-87 binding) and seals every message and file client-side with ML-KEM-1024 so the relay sees only ciphertext and never holds a valid key.

---

## How it works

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

- `PrekeyDirectory` (`src/PrekeyDirectory.sol`): stores one current canonical bundle hash (`keccak256`) per owner with an expiry (max 7 days). `publish` checks an ML-DSA-87 signature over `(chainid, directory, owner, hash, expiry)` via `pqcVerify`.
- Post-quantum handshake and ratchet: four X25519 agreements plus ML-KEM-1024 encapsulation to a one-time prekey (or the last-resort prekey when none remain). The long-term identity ML-KEM key is never an encapsulation target. Each direction keeps its own ratchet root; every 20 messages (or on suspected device copy), a fresh ML-KEM key is offered.
- Files: each file is encrypted with a random 32-byte key that travels inside the ratchet message.
- Groups and receipts (`src/DeliveryReceipts.sol`): admin-signed group membership on each device; removing a member stops future keys and refuses their later posts. Recipients sign a delivery receipt with ML-DSA-87 over the ciphertext hash and record it on `DeliveryReceipts`.
- `MemoPay` (`src/MemoPay.sol`): transfers fUSD in one call (holding 0 tokens itself) and stores `keccak256(ciphertext)` — 132 bytes of calldata, zero plaintext memo on chain.

---

## Hardest technical decision

Never encapsulating to the identity ML-KEM key, and refusing skipped-message keys.

Encrypting directly to a long-term identity KEM key makes implementation trivial, but any later compromise of that key unlocks every past message. Courier instead forces encapsulation to one-time prekeys (erased immediately after opening) or a rotating last-resort prekey, and refuses out-of-order/skipped message counters rather than caching old message keys. That costs recovery on dropped packets (that direction must restart) in exchange for a smaller key-exposure surface and simpler state guarantees.

---

## Judge it in 5 minutes

Everything below runs on QoreChain Diana (`qorechain-diana`, EVM chain ID `9800`) using test fUSD. If the live testnet RPC is unreachable, the replay still loads and displays `"Could not reach the testnet"` rather than a false pass (see [Known limits](#known-limits)).

1. Browser lying-relay demo (no wallet, no setup): open [courier-fawn-psi.vercel.app/app/try](https://courier-fawn-psi.vercel.app/app/try), click Send message and invoice, then switch the relay to Lying and send again. The page reads `PrekeyDirectory.current(courier-demo-vendor)` and the demo client's ML-DSA-87 key from QoreChain Diana; everything else runs in the page. If the demo bundle has expired, the page says so and the client refuses with `BUNDLE_EXPIRED`. See [The /app/try demo](#the-apptry-demo-public-demo-keys).

   *What it can't show:* the two identities are public demo keys that anyone can sign as, the relay runs inside the page rather than as a hosted service, every run uses the vendor's last-resort prekey (one-time prekeys are covered by the CLI tests and the recorded exchange), and no transaction is sent.

   **Do it for real (about 1.5 test QOR, about 5 minutes):** open [/app/try/live](https://courier-fawn-psi.vercel.app/app/try/live), click Create a guest account, fund the shown `qor1` address from QoreX (Send from QoreX) or the [QoreChain dashboard faucet](https://dashboard.qorechain.io/faucet), then click through steps 3 to 6. Each step shows its cost first, each refusal the contract gives in `eth_call` (`SignatureInvalid` for a flipped signature byte, `AlreadyRecorded` for a repeated receipt), and each transaction hash with explorer and JSON links. Switch its relay to Lying in step 5 to see `BUNDLE_HASH` or `CARD` against your own bundle. See [the guest run](#the-apptrylive-guest-run-real-transactions-from-the-browser) for what is real and what the page plays.
2. Browser replay and live signature verification (no wallet, no setup): open [courier-fawn-psi.vercel.app/app/receipt](https://courier-fawn-psi.vercel.app/app/receipt) and click Verify all to check the vendor bundle publish, Carol's bundle publish, and delivery receipt `0x3dfdb6bd…566a89` directly against QoreChain Diana without calling the relay or holding a key.

   *What it can't show:* it checks the recorded bundles and receipt; delivering and receipting a new message needs the local relay (step 5).
3. One-command hash verification from a clone (no keys):
   ```bash
   git clone --recurse-submodules https://github.com/datharnu/courier
   cd courier
   npm ci
   npm run evidence
   ```
   On 23 November 2026 `npm run evidence` printed 35 passed, 0 failed (30 on 21 November; the 5 added checks are the `/app/try` demo accounts in `deployments/demo-identities.json`). On 30 November 2026 it printed 45 passed, 0 failed, with the three bundle renewals in `deployments/renewals.json`; on 1 December 2026 it printed 51 passed, 0 failed, with all five renewals.
4. Offline contract, protocol, lying-relay, and CBOM tests (no chain, no keys):
   ```bash
   npm test          # runs npm run test:ts (lying relay, ratchet, groups) + forge test
   npm run cbom:check
   ```
5. Local replay UI and local relay:
   ```bash
   npm ci --prefix apps/web   # once: installs the web app's own dependencies
   npm run web       # replays the recorded group run (sends nothing)
   npm run relay     # local relay on 127.0.0.1:8787 reading qorechain-diana; state saved to .relay-state.json
   ```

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

## Rubric and track mapping

### Judging rubric (official weights)

The [builder FAQ](https://build.qorechain.io/faq) scores every track on the same five criteria; jurors check the [track requirements](#track-requirements) under them. Each row points to evidence that already exists and can be checked in about a minute.

| Criterion (weight) | Where to check it (in about a minute) | Honest limit |
| --- | --- | --- |
| **Works as described (25%)** | Open [/app/try](https://courier-fawn-psi.vercel.app/app/try), click Send message and invoice, then switch the relay to Lying: refused with `BUNDLE_HASH`, 0 bytes sealed. Open [/app/receipt](https://courier-fawn-psi.vercel.app/app/receipt) and click Verify all. From a clone, `npm run evidence` prints **51 passed, 0 failed** (no keys; 1 December 2026, and each bundle renewal adds its transactions) and `npm test` runs 66 TypeScript tests and 40 Foundry tests, 0 failed (the web app's `vitest` suite adds 19). [/app/try/live](https://courier-fawn-psi.vercel.app/app/try/live) produces your own testnet transactions from the browser (register, publish, receipt), after you fund a guest account with about 1.5 test QOR. Full path: [Judge it in 5 minutes](#judge-it-in-5-minutes). | The relay runs in the page (`/app/try`) or on `127.0.0.1`; there is no hosted relay. Bundles last at most 7 days, so live `current()` checks depend on renewals: each bundle is republished with `npm run renew -- --send` before it expires, and the live pages read `current()` from chain ([renewal record](#evidence-bundle-renewal-calendar-through-judging)). |
| **QoreChain tech usage (25%)** | `PrekeyDirectory` `0x3d9a…9c2d`, `DeliveryReceipts` `0x06b5…cb56` and `MemoPay` `0x0fef…d98c` ([addresses](#evidence-testnet-addresses)). `pqcVerify` / `pqcKeyStatus` call sites: [Where the PQC checks are](#where-the-pqc-checks-are-for-jurors). ML-DSA-87 key registration with proof of possession (`5AAF1F86…`, `9D4C276F…`) and an ML-KEM-1024 key in the chain's KEM registry (`9D191E8D…`), both read live by `/app/try`. Deploys, bundle publishes and the payment run in EVM windows opened by hybrid ML-DSA-87 transactions; fUSD paid through `MemoPay.pay` (`0xad3500fd…`). In the browser, [/app/try/live](https://courier-fawn-psi.vercel.app/app/try/live) signs the same kinds of transaction from a guest account (`EthNativeSigner` from `@qorechain/sdk`: classical registration with proof of possession, hybrid `MsgRegisterKEMKey`, hybrid scoped-window open and close) and funds it through QoreX (`@qorechain/qorex-types`, `qorexSignAndBroadcast` of a `MsgSend`). QoreSeal and QoreSign in `src/ts/`, Sign In With QoreChain on the relay inbox (`src/ts/relay.ts`), `@qorechain/mcp` in `npm run evidence`, QoreScan in `npm run cbom:check`. Hashes: [Evidence](#evidence-directory-exchange-memopay-group-and-escrow-carry), [demo identities](#the-apptry-demo-public-demo-keys). | All of this is on the Diana testnet. The pool 2 swap (`89BC9AAB…`) only bought fUSD for the `MemoPay` run, and SIWQ is an off-chain check. The deployer `spike` is shared by all four Haven entries, so a project-page badge proven by its transactions (for example smart accounts, which Courier does not use) does not by itself mean Courier uses that feature. |
| **Post-quantum correctness and security (20%)** | Handshake: four X25519 terms plus ML-KEM-1024 encapsulation to a one-time prekey, never to the long-term identity KEM key ([How it works](#how-it-works), `docs/protocol.md`). Bundle hashes are bound by ML-DSA-87 on chain; a flipped signature byte reverts `SignatureInvalid` (`0x37e8456b`). The bundle's identity ML-KEM key must match the chain registry (`IDENTITY_KEM`), and the X25519 key must come in a card signed by the registered ML-DSA-87 key (`CARD`). Reordered, duplicated, replayed or tampered ratchet messages are refused with `COUNTER` or `AEAD` (`test/ts/ratchet-refusals.test.ts`). `npm run cbom:check` passes (no `ecrecover`; its self-test catches the fixture). [`THREAT_MODEL.md`](THREAT_MODEL.md), [Where each attack or failure stops](#where-each-attack-or-failure-stops). | Hybrid design: X25519 and XChaCha20-Poly1305 are classical parts. No external audit. One-way traffic does not rekey until the peer replies; when all one-time prekeys are used (and on every `/app/try` run) the last-resort prekey is reused; no skipped-message recovery. The relay can still drop or withhold traffic. See [Known limits](#known-limits). |
| **Originality (15%)** | Recipient prekey bundles are bound to QoreChain addresses on chain with ML-DSA-87, so there is no operator key server to trust. The registered ML-KEM-1024 key is checked against the chain's registry in the browser before anything is sealed. Anyone can switch the relay to Lying on `/app/try` and watch the refusal. Delivery receipts and `MemoPay`'s ciphertext-hash-only payments tie a message to its payment, and in the recorded Haven Escrow carry the release followed the client's Courier receipt on `DeliveryReceipts`. | The handshake and ratchet follow published designs (X3DH/PQXDH, Double Ratchet, sparse post-quantum ratchet; see [Credits](#credits)). The new part is where the keys are vouched for and what the message is tied to, not a new primitive. |
| **Clarity, UX and documentation (15%)** | [Demo video (2:32)](https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view); [Judge it in 5 minutes](#judge-it-in-5-minutes); `/app/try` shows each comparison as "chain says / relay sent"; [`THREAT_MODEL.md`](THREAT_MODEL.md), `docs/protocol.md`, [Repository map](#repository-map), [Known limits](#known-limits). | The video is a motion-graphics explainer with synthetic narration; since 30 November 2026 it also includes an unedited recording of the live site, `/app/try` (an honest delivery, then the lying relay refused with `BUNDLE_HASH`), with waits trimmed and labelled. The `/app/try` identities are public demo keys (on purpose). `/app/try/live` publishes a visitor's own bundle from the browser (a funded run from a visitor's browser is in the [Proof table](#proof-table)), but its sender is still the public demo vendor played by the page. |

### Track requirements

Built for Build Before Q-Day (`https://build.qorechain.io/`), category bounty Encrypted Apps ("Build an application using post-quantum encryption for QoreChain-addressed recipients"; example projects include private messaging and document sharing). Deadline: 2 December 2026 at 23:59 UTC.

| Requirement (exact hackathon wording) | Where Courier proves it | Honest limit |
| --- | --- | --- |
| ML-KEM-1024 encryption | Handshake encapsulates with ML-KEM-1024 to a one-time prekey (or last-resort prekey); file keys travel inside ratchet messages, never sealed to a long-term key. | Identity KEM key is published only for card checks; ratchet limits are in [Known limits](#known-limits). |
| Registered recipient keys | `PrekeyDirectory` stores `keccak256` of canonical bundles; `current(owner)` is verified on chain before sealing ([addresses](#evidence-testnet-addresses)). The bundle's identity ML-KEM-1024 key must equal the key in the chain's KEM registry, and the X25519 key must come in a card signed by the account's registered ML-DSA-87 key. `/app/try` reads `current(owner)`, the registered ML-DSA-87 keys and the vendor's registered ML-KEM-1024 key from the chain on every load, and refuses with `BUNDLE_HASH`, `IDENTITY_KEM` or `CARD` on a mismatch (no fallback to the demo file). | 7-day max bundle lifetime; see [renewal calendar](#evidence-bundle-renewal-calendar-through-judging). The browser reads the KEM registry through a read-only same-origin rewrite because the REST API sends no CORS headers. |
| ML-DSA key binding | `PrekeyDirectory.publish` and `DeliveryReceipts.record` verify ML-DSA-87 signatures via `pqcVerify`; flipped signature bytes revert `SignatureInvalid` (`0x37e8456b`). | Binding covers bundle hashes and receipt ciphertext hashes; message contents never touch the chain. |
| Client-side encryption and decryption | Clients seal and open all messages, files, and invoices locally; relay holds ciphertext only; `MemoPay` stores only `keccak256(ciphertext)` (132-byte calldata). | Safety numbers use SHA-256 (not Signal SHA-512); groups have no on-chain membership contract. |
| Public GitHub repository under MIT or Apache-2.0 | `https://github.com/datharnu/courier`, Apache-2.0 (`LICENSE`). | No QCAI dashboard audit has been run (not required for Encrypted Apps). |
| README, testnet addresses, and video (up to 3 min) | This single-file `README.md` holds all addresses, hashes, and limits; shot list in `docs/DEMO.md`. | [Demo video](https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view) (2:32). Motion-graphics explainer built from the recorded evidence, with synthetic narration (ElevenLabs), plus an unedited, labelled recording of the live `/app/try` page (added 30 November 2026). |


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

**Shared deployer.** `spike` (`qor143f0ghn8slqguwez73087dvq8lqnuuukqdu9fl`) deploys and relays for all four Haven entries (Courier, Haven Escrow, Haven Ledger, Steward). Project-page badges proven by its transactions do not by themselves mean this project uses that feature; `docs/kits.md` and this README say what this project uses.

---

## What works today

### Observed

- Deployed `PrekeyDirectory`, `MemoPay`, and `DeliveryReceipts` on `qorechain-diana` with two live bundles (vendor and Carol), and completed the live exchange, `MemoPay` payment, three-member group run, and Haven Escrow file carry ([full hashes and details](#evidence-directory-exchange-memopay-group-and-escrow-carry)).
- Live browser verification at `https://courier-fawn-psi.vercel.app/app/receipt` passed on 21 November 2026 at 390px and 1440px (0 horizontal overflow, 0 RPC errors).
- `/app/try` against the live chain, no mocks (`COURIER_LIVE=1 npx playwright test e2e/try-live.spec.ts` in `apps/web`, on a local build, 23 November 2026): the page read `current(courier-demo-vendor)` = `0x0f13517a19a3a1df5a333553b0bff2384cb577cd076deac06a988a6fee4a4175` and the demo client's registered ML-DSA-87 key; the honest run delivered the message, `INV-0007.json`, and the vendor's reply with a 1,568-byte ML-KEM ratchet ciphertext; the lying relay was refused with `BUNDLE_HASH` (0 bytes sealed); a flipped byte was refused with `AEAD`.
- CLI checks passed on 21 November 2026: `npm run evidence` (30 passed, 0 failed; 35 passed, 0 failed on 23 November with the `/app/try` demo accounts; 45 passed on 30 November and 51 passed on 1 December with the bundle renewals), `npm run cbom:check`, and `npm test` (Foundry + `node:test` lying-relay suite).

- Browser guest run, `/app/try/live` (30 November 2026): a funded run on QoreChain Diana from a visitor's browser registered the guest's ML-DSA-87 key (proof of possession, `EB693CD4…`) and ML-KEM-1024 key (`59BA77CC…`), published its own bundle hash with `PrekeyDirectory.publish` `0xd4d5c989…` (block 11029631) in a scoped EVM window, opened an invoice sealed to that bundle, and recorded its own delivery receipt with `DeliveryReceipts.record` `0x697c3bef…` (block 11029647); all succeeded (see the [Proof table](#proof-table)). The same flow is tested end to end against a stateful mocked chain that checks every ML-DSA-87 signature with `pqVerify` (`apps/web/e2e/try-guest.spec.ts`), and its read path against the live chain with nothing sent (`COURIER_LIVE=1 npx playwright test e2e/try-guest-live.spec.ts`).
- Bundle renewals: all five renewals in `deployments/renewals.json` (25 Nov, 28 Nov and 1 Dec 2026) read back `live = true`; `npm run renew` (dry run) prints the current expiry of every bundle at any time.

### Deliberately absent

- Durable hosted relay: the relay runs on `127.0.0.1` for local demos, and inside the page on `/app/try` and `/app/try/live`; `npm run relay` keeps its state in one local JSON file, not a hosted, replicated queue.
- Skipped-message key storage: dropped messages stall that direction rather than caching old keys.
- Retroactive history erasure on group removal: removed members retain messages and files they already decrypted.
- QCAI dashboard audit: not run on Courier contracts.
- Steward `PayGate` integration inside `MemoPay`: kept deliberately separate so `MemoPay` never holds tokens or modifies `PayGate` state.

---

## Known limits

- 7-day bundle expiry: `PrekeyDirectory` caps bundle lifetime at 7 days. Bundles last at most 7 days, and they are renewed on chain about every 5 days through the end of judging (16 December 2026). Renewals are transactions, not code changes, so they continue after the repository is frozen on 2 December; the live pages read each bundle and its current expiry from the chain on every load, so check [/app/try](https://courier-fawn-psi.vercel.app/app/try) or [/app/receipt](https://courier-fawn-psi.vercel.app/app/receipt) for the live status, or run `npm run renew` (dry run, no keys) to print every current expiry. If a renewal were ever missed, `/app/try` says plainly that the bundle has expired; it never shows a false pass.
- Relay storage and availability: `npm run relay` saves bundles, handed-out one-time entries, cards, inboxes, and files to `.relay-state.json` (set `RELAY_STATE_FILE` to move it, or `RELAY_STATE_FILE=memory` for the old in-memory behaviour), writing a temporary file and renaming it, so a restart keeps undelivered messages. Sign-in tokens are not saved, so clients sign in again. The whole file is rewritten on every change (fine for a demo, not for volume), inbox items are never pruned (each inbox stops at 1,000 items), and availability is still not protected: a relay can drop, withhold, or delete traffic.
- One-way talking without replies: no ML-KEM ratchet step completes until the peer replies; until then, messages rely on the symmetric chain.
- Last-resort prekey exposure: if all 20 one-time prekeys are exhausted, handshakes fall back to the last-resort prekey until the next bundle rotation.
- No skipped-message recovery: counters must match strictly; one lost message requires restarting that direction.
- `/app/try/live` guest run: the guest's recovery phrase and prekey secrets are kept in the browser's `localStorage` (download a backup, or Forget); anyone with access to that browser can spend its test QOR. The sender is the public demo vendor played by the page, and the relay runs in the page. The guest needs about 1.5 test QOR (QoreX or the faucet); no server pays. The page reads and broadcasts through same-origin rewrites (`/qore-rest/…` for the guest's account, balance, PQC status, EVM window and transactions; `/qore-rpc` for `broadcast_tx_sync`) because the REST and Tendermint RPC endpoints send no CORS headers.
- QoreX: QoreX funds the guest and identifies the visitor, but it cannot make Courier's signatures. Its injected API (`listAccounts`, `connectProofPicksAccount`, `executeRequest`, `signAndBroadcast`) offers no arbitrary-bytes ML-DSA-87 signing, which `PrekeyDirectory.publish` and `DeliveryReceipts.record` need for `pqcVerify`; its EVM provider is a classical secp256k1 signer that answers some methods "not yet supported" (code 4200) and does not open a scoped EVM window; and a wallet does not hold Courier's ML-KEM-1024 and X25519 device secrets. So those steps are signed by the guest keys in the browser.
- Forwarded invoices: a vendor's signature binds the payee, not the messenger sender, so a forwarded invoice still verifies (payout stays locked to the signed payee).
- Safety numbers: SHA-256 based; not compatible with Signal's SHA-512 safety numbers.

---

## The /app/try demo (public demo keys)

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

## The /app/try/live guest run (real transactions from the browser)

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

## Run locally

Prerequisites: Node 22 and Foundry (`forge`).

```bash
git clone --recurse-submodules https://github.com/datharnu/courier
cd courier
npm ci
npm test              # TypeScript protocol + lying-relay tests, then forge test
npm run cbom:check    # verifies no ecrecover and only PQC precompiles
npm run evidence      # re-checks every recorded testnet hash (51 on 1 Dec 2026; no keys)
npm run relay         # relay on 127.0.0.1:8787, state in .relay-state.json
npm run renew         # dry run: which project bundles (incl. the /app/try demo vendor) expire within 48 h (sends nothing)
npm ci --prefix apps/web   # once, before npm run web: the web app has its own dependencies
npm run web           # local replay UI (sends nothing)
```

Live scripts (`npm run live`, `npm run deploy:directory`, `npm run deploy:memopay`, `npm run deploy:receipts`, `npm run pay:memo`, `npm run live:group`) require `~/.haven/` keys and should not be re-run over recorded evidence.

---

## Repository map

| Path | Responsibility |
| --- | --- |
| `src/PrekeyDirectory.sol` | On-chain canonical bundle hash registry with ML-DSA-87 verification and 7-day max expiry |
| `src/MemoPay.sol` | Transfers fUSD and stores `keccak256(ciphertext)` (never holds tokens) |
| `src/DeliveryReceipts.sol` | Records one ML-DSA-87-signed delivery receipt per ciphertext hash |
| `src/BundleSpike.sol` | Earlier signed-bundle spike contract |
| `src/ts/` | X25519 + ML-KEM-1024 handshake, double ratchet, client, groups, invoices, safety numbers |
| `scripts/` | Local relay (file-backed), live exchange, live group, deploy, `renew-bundles.ts`, `evidence.ts` (51 checks on 1 Dec 2026), `cbom.ts` |
| `apps/web/` | Next.js replay, live browser receipt/bundle verifier, and the `/app/try` lying-relay demo (`https://courier-fawn-psi.vercel.app`) |
| `apps/web/lib/guest/`, `apps/web/components/guest-run.tsx` | The `/app/try/live` guest run: guest account, QoreX funding, browser-signed registration, publish and receipt |
| `apps/web/lib/protocol/` | Copies of the six browser-safe `src/ts` protocol files (`npm run web:sync`, checked in CI) |
| `apps/web/fixtures/demo/identities.json` | The two public demo identities for `/app/try` (secret keys public on purpose) |
| `test/` & `test/ts/` | Foundry unit + invariant tests (`PrekeyDirectory`, `MemoPay`, `DeliveryReceipts`) and `node:test` protocol, ratchet-refusal, lying-relay, and relay-persistence tests |
| `deployments/` | Recorded testnet JSON reports and bundle snapshots |
| `vectors/protocol.json` | Pinned protocol byte vectors |

---

## Roadmap

1. Renew the vendor, Carol and demo-vendor bundles on schedule through judging. The [demo video](https://drive.google.com/file/d/1W8V97sZYxlGKS9SIkWBia1adGM0utpY2/view) (2:32) is done.
2. Browser guest flow: `/app/try/live` lets a visitor publish their own bundle and record their own receipt from the browser; a funded run is recorded in the Proof table; next, let two guests message each other (a guest as the sender too) through a hosted relay.
3. Durable relay: replace the single local state file with hosted, replicated queues.
4. External audit: audit `PrekeyDirectory`, `MemoPay`, `DeliveryReceipts`, and the TypeScript ratchet before mainnet use.

---

## Built during the hackathon

Built during Build Before Q-Day (November 2026; deadline 2 December 2026 at 23:59 UTC). First commit: `97c05cc` on 19 November 2026 (`Add the Courier README.`). Licence: Apache-2.0 (`LICENSE`).

Open-source libraries, kits and design references are credited in [Credits](#credits).

---

## Credits

Built from the repository's dependency files: `package.json`, `apps/web/package.json` (versions as resolved in each `package-lock.json`) and `git submodule status`. Licences are taken from each package's own `package.json`. Transitive dependencies are not listed.

**QoreChain kits and network packages**
- `@qorechain/sdk` 0.14.0 (Apache-2.0)
- `@qorechain/pqc` 0.2.3 (Apache-2.0), root and web app
- `@qorechain/qoreseal` 0.1.0 (Apache-2.0), root and web app
- `@qorechain/qoresign` 0.1.0 (Apache-2.0), root and web app
- `@qorechain/mcp` 0.1.1 (Apache-2.0), used by `npm run evidence`
- `@qorechain/qorescan` 0.1.0 (Apache-2.0, dev), used by `npm run cbom:check`
- viem 2.47.6 (MIT), root and web app
- `@cosmjs/stargate` 0.39.0 (Apache-2.0)
- Web app (`/app/try/live`): `@qorechain/sdk` 0.14.0, `@qorechain/evm` 0.14.0, `@qorechain/qorex-types` 0.1.0 (Apache-2.0), `cosmjs-types` 0.9.0 (Apache-2.0)

**Post-quantum and crypto libraries**
- `haven-pq-kit` v0.1.0 (Apache-2.0): git submodule `lib/haven-pq-kit` at commit `9fe7ac289f512e39bce6a2d5e31baeb98195519c`, and the npm dependency `github:datharnu/haven-pq-kit#v0.1.0` ([repository](https://github.com/datharnu/haven-pq-kit)). Its `PqAuth` interface follows the public design of [`qore-pq-kit`](https://github.com/Adityaakr/qore-pq-kit) by Adityaakr, Apache-2.0.
- `@noble/ciphers` 2.4.0 (MIT), root and web app
- `@noble/hashes` 2.4.0 (MIT), root and web app

**Contracts toolchain**
- Foundry (`forge`), Solidity 0.8.28 (`foundry.toml`: optimizer 200 runs, `via_ir`)
- `forge-std` v1.17.0 (MIT OR Apache-2.0): git submodule `lib/forge-std` at commit `f3dae6e6ee381f25eb6a246f7da9b85c91a68219` ([repository](https://github.com/foundry-rs/forge-std))

**Web app frameworks and UI** (`apps/web`)
- Next.js (`next`) 16.4.6 (MIT), React and React DOM 19.1.1 (MIT)
- Tailwind CSS 4.1.17 and `@tailwindcss/postcss` 4.1.17 (MIT, dev)
- `framer-motion` 14.14.0 (MIT), `lucide-react` 1.77.0 (ISC)
- Fonts: `@fontsource/familjen-grotesk`, `@fontsource/fragment-mono`, `@fontsource/newsreader` 5.3.0 (OFL-1.1)

**Testing and tooling**
- TypeScript 5.6.3 (Apache-2.0), `tsx` 4.19.4 (MIT), `@types/node` 22.19.1 (MIT)
- Node's built-in `node:test` runner (`npm run test:ts`)
- Vitest 3.2.4 (MIT), `@playwright/test` 1.65.1 (Apache-2.0), `@types/react` 19.1.16 and `@types/react-dom` 19.1.9 (MIT), all dev dependencies of `apps/web`

**Design references and prior work**
- The handshake is modelled on Signal's [PQXDH](https://signal.org/docs/specifications/pqxdh/) with the same four X25519 terms as [X3DH](https://signal.org/docs/specifications/x3dh/); the message ratchet follows the [Double Ratchet](https://signal.org/docs/specifications/doubleratchet/) shape, and the ML-KEM ratchet step is modelled on Signal's [sparse post-quantum ratchet](https://signal.org/blog/spqr/) (`docs/protocol.md`). The code was written fresh for QoreChain; no Signal code is used.
- Demo video (not in this repository): built in Remotion; narration by an ElevenLabs synthetic voice; background track "Vastness" from Mixkit (see [AI disclosure](#ai-disclosure)).

---

## AI disclosure

Written across Cursor agent sessions (Claude, including Claude Opus 5.5 on 20 Nov 2026) under human direction, with the human approving every network transaction, commit, and push; later README restructuring used Antigravity. The `/app/try` page, the demo identity and publish scripts, and the copy repositioning were written with Claude Opus 5.5 on 23 November 2026 under the same rule: no transaction was sent. Human decisions included fail-closed rules, strict counter matching (no skipped-message keys), keeping `MemoPay` separate from Steward's `PayGate`, using `haven-pq-kit` v0.1.0, and adding `courier-carol` for the group run. Bugs caught and fixed during development included signing the `spent` prekey list on republish, adding relay instance IDs for restart detection, and routing the swapped-key test through the real REST proxy.

The `/app/try/live` guest run (30 November 2026) was written with Claude Code (Claude Opus 5.5) under the same rule: no transaction was sent while building it; its tests use a mocked chain or read the live chain only.

The demo video (23 November 2026) was built in Remotion with Claude Code (Claude Opus 5.5) from this README's recorded evidence, and the human reviewed and approved every script. Its narration is a synthetic ElevenLabs voice; the background track is Mixkit's "Vastness". The 30 November 2026 cut adds a live-site recording of `/app/try` (an honest delivery, then the lying relay refused with `BUNDLE_HASH`), captured in headless Chromium and labelled "Live site · recorded 30 Nov 2026 · unedited".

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

First published bundle hashes (each since renewed; bundles last at most 7 days, so the current hash and expiry are read live with `npm run renew` or on [/app/receipt](https://courier-fawn-psi.vercel.app/app/receipt)):

- Vendor: `0x9306826eb46977b32639a004ad992c868c5614d703fbb9a8e8cc08309b13e79f`, published in `0x1d38945c94ea384f8d0f4c1338d858d6edc7d34fd54cf2cf251242e44e61555e`; renewed 25 Nov 2026 to `0x5df4ee055b5ab3adbd04d383546c52779142167d745a2ff24f2a2cd0f24eccd9` in `0x62486d34f2f4d2d4e7e1e8f2e0da87dc1d65d3eacbb84c6f9f7e7955c2fc20dd`, and 1 Dec 2026 to `0x448d386acd1a4b61cdca483d3b662c533b614beb8f9dae449552ca56f7478728` in `0xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c`.
- Carol: `0x157c35bd5c1ffd5eb7606d33bc93183096184fc438155048e5d5bd5f07dbf6f0`, published in `0x994a39fc67a0082ac29cb0932ce95e1e4d8f1df0893325b808d4fb89b835adf0`; renewed 25 Nov 2026 to `0xd54ddb687fa6728bd98f348fc057969cefb879b83b3a91c5d37f7e2e36d84c57` in `0xebd5a0781f0e16a4f81b25fc2e7e02035fdc4127a44cca4aac81b828e511f41b`, and 1 Dec 2026 to `0xbf15fdb571f4200b5fbd9ade0d197719f6acfcda2bcb2afee0f0530eb3232282` in `0xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b`.
- Demo vendor (`/app/try`): `0x0f13517a19a3a1df5a333553b0bff2384cb577cd076deac06a988a6fee4a4175`, published in `0x823fea9cbc7db2deac4fbbad47871f10766a378d1447f700aeaa8c21d6d7b08d`; renewed 28 Nov 2026 to `0x8355e5b35f5092975c3afb1432358e69110ee073505f34e13e152aaf44db9079` in `0xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b`.

Clickable links: [Proof table](#proof-table).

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

## Evidence: bundle renewal calendar through judging

`PrekeyDirectory` enforces a 7-day maximum bundle lifetime, and accepts a new publish at any time, so project bundles are renewed before they expire rather than after.

`npm run renew` (`scripts/renew-bundles.ts`) reads `PrekeyDirectory.current(owner)` for the vendor, Carol, and the `/app/try` demo vendor (`courier-demo-vendor`, keys in `apps/web/fixtures/demo/identities.json`) and their uqor balances, using read-only calls and no keys, and prints which bundles expire within the window (default 48 hours, `--within <hours>`). It sends nothing unless given `--send`:

```bash
npm run renew                  # dry run: shows what is due, sends nothing
npm run renew -- --send        # publishes a fresh bundle for each owner inside the window (needs ~/.haven/ keys)
```

On 23 November 2026 at 09:31 UTC (chain time) the dry run reported the vendor at 82.7 hours left and Carol at 98.2 hours left, so nothing was due inside 48 hours. With `--within 120` it reported that the vendor would first be funded from `spike` (vendor balance 378,413 uqor, below the script's 600,000 uqor minimum).

Each renewal costs 360,000 uqor for the window open and close plus EVM gas (the first publishes used about 281,000 gas). A renewal is appended to `deployments/renewals.json`, which `npm run evidence` then re-checks with the rest, so its count rises above 35. The recorded first publishes in `deployments/prekey-directory.json` and `deployments/prekeys-courier-carol.json` are not rewritten. The new public bundle replaces `deployments/bundles/<owner>.json` (the previous one is kept in `deployments/bundles/archive/`), and the new prekey secrets replace `~/.haven/courier/<owner>.prekeys.json`. A running relay and live devices need the new bundle published to them again.

Cadence: each `--send` republishes a bundle for 7 days, so a bundle falls inside the 48-hour window about 5 days after its last renewal. Run the dry run first each time; when nothing is due it prints `Run again after <time>`. The bundles are renewed on that cadence through the judging period (6–15 December 2026), and the live pages read `current()` from chain, so they always show the latest renewal rather than a date written here.

Renewals recorded before submission. Later renewals happen on chain after the repository is frozen; `npm run renew` (dry run) or `/app/receipt` shows the current ones. (All below are in `deployments/renewals.json`, re-checked by `npm run evidence`; each publish was preceded by a flipped-byte `eth_call` that reverted `SignatureInvalid`):

| Date (UTC) | Owner | New bundle | Publish transaction |
| --- | --- | --- | --- |
| 25 Nov 2026 20:14 | `steward-vendor` | `0x5df4ee055b5ab3adbd04d383546c52779142167d745a2ff24f2a2cd0f24eccd9` | `0x62486d34f2f4d2d4e7e1e8f2e0da87dc1d65d3eacbb84c6f9f7e7955c2fc20dd` |
| 25 Nov 2026 20:14 | `courier-carol` | `0xd54ddb687fa6728bd98f348fc057969cefb879b83b3a91c5d37f7e2e36d84c57` | `0xebd5a0781f0e16a4f81b25fc2e7e02035fdc4127a44cca4aac81b828e511f41b` |
| 28 Nov 2026 14:33 | `courier-demo-vendor` (`/app/try`) | `0x8355e5b35f5092975c3afb1432358e69110ee073505f34e13e152aaf44db9079` | `0xf76aa9576b8e0530a70e63c0430df6819e2f07bd780603bab8c8a8769a29048b` |
| 1 Dec 2026 00:37 | `steward-vendor` | `0x448d386acd1a4b61cdca483d3b662c533b614beb8f9dae449552ca56f7478728` | `0xb66fd807acc54947360d06dcc2695c24806911ac4386d0cecde7c42eed43717c` |
| 1 Dec 2026 00:37 | `courier-carol` | `0xbf15fdb571f4200b5fbd9ade0d197719f6acfcda2bcb2afee0f0530eb3232282` | `0xab34b03fd0894e93804b5e6bced0bc7ab51fc42f4e66127cccb146029a86af8b` |

The 1 December renewals each ran for 7 days and are followed by further renewals on chain after submission; the previous public bundles are kept in `deployments/bundles/archive/` (`steward-vendor-5df4ee05.json`, `courier-carol-d54ddb68.json`).

Clickable explorer and JSON links for these: [Proof table](#proof-table).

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
