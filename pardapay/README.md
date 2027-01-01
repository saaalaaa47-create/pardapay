# PardaPay — Rate private, payment pakka

**BNB Chain Privacy Hackathon · AnomaPay track “Onchain Privacy Made Easy” ($10,000)**
Deadline: **15 January 2027, 23:59 UTC** · Submit on HackQuest
(codebase link + app website + X post + video pitch)

**Live demo:** https://pardapay-counter.netlify.app ·
**Code:** https://github.com/saaalaaa47-create/pardapay/tree/main/pardapay

![PardaPay home — real screenshot of the running site](assets/screenshot-home.png)
![Payer view with public-vs-private preview](assets/screenshot-payer.png)
![In-browser Pay Address creation via the official SDK](assets/screenshot-sdk-create.png)

Demo Pay Address in screenshots is a spec-shaped test fixture — never send
funds to it.

## The problem, from real life

A wedding videographer in Assam quotes ₹40,000 to one family and ₹25,000 to
another. A Guwahati café pays a supplier. A freelancer takes a brand advance.
On a public chain, every one of those payments is a permanent public rate
card: competitors, fans, scammers and relatives can read who paid whom, and
how much, forever.

AnomaPay already solves the hard cryptography — shielded transfers of
existing assets on BNB Smart Chain. What a small vendor still lacks is the
**counter**: a payment request they can send on WhatsApp, a way for the
customer to check the address is real, and a receipt they can show family or
an accountant *without* revealing the amount.

PardaPay is that counter.

## What works today (no fake anything)

| Feature | Status |
|---|---|
| Private payment-request link (invoice inside URL fragment, never sent to a server) | ✅ real |
| Payer view: amount, memo, “public sees / cannot see” preview | ✅ real |
| Pay Address validation: 135-byte structure + CRC32 checksum, Base58 **and** Base64URL, from the official spec | ✅ real, tested |
| Selective-disclosure record (choose revealed fields, SHA-256 tamper-evident hash) — **self-issued, not proof of payment** unless linked to a verifiable AnomaPay proof | ✅ real, tested |
| WhatsApp share, Hindi/English toggle | ✅ real |
| Shielded settlement | In **AnomaPay app** (live on BNB Smart Chain) — PardaPay copies the verified Pay Address and deep-links there |
| In-page keyring creation via official SDK | ✅ real — official `@anomaorg/anoma-app-sdk@2.0.1` (Apache-2.0, provenance publish) bundled with esbuild (`vendor/sdk/bundle.js` + ARM WASM), lazy-loaded on button click; creates a real keyring + Pay Address in the browser, password-encrypted keyring backup download (AES-256-GCM/PBKDF2, plaintext never saved); verified in `test-sdk.mjs` and a real headless-Chrome run (`assets/screenshot-sdk-create.png`) |
| QR code | Roadmap (v2) — deliberately not via a third-party QR API, which would leak the invoice link |

No funds move on this page. No transaction hash is ever displayed or faked.
Deposit/withdraw edges are public and we say so in the UI — only the
shielded middle is private.

## Why this fits the track

The brief: *“Use AnomaPay to make onchain privacy easier to use or
understand. Technical builds, LLM-assisted projects and non-code entries are
welcome.”* PardaPay makes privacy usable for the exact people public chains
hurt most — small vendors whose price is their livelihood — in their own
language (Hindi/English), on the chat app they already use (WhatsApp).

## Try the demo (60 seconds, no account, no funds)

1. Open https://pardapay-counter.netlify.app
2. **Create a Pay Address in your browser** (official SDK, keys never leave
   the device) — or paste one from anomapay.app. Download the keyring backup
   and keep it secret; it cannot be recovered.
3. Fill vendor, service, amount → **Create link** → share on WhatsApp.
   The invoice lives in the URL fragment (`#…`), which browsers never send
   to a server.
4. Open the link as the payer: amount, memo, and a plain “public chain sees /
   cannot see” preview. Settlement happens in the AnomaPay app.
5. Flip one character of a Pay Address in the checker → rejected by checksum.
6. Download a selective-disclosure record with the amount hidden. It is self-issued and does not prove payment; link a real AnomaPay proof/reference in the record when evidence is needed.

## Architecture

Static site, zero build, zero backend, zero tracking:

```
index.html + styles.css + app.js     UI, Hindi/English, WhatsApp share
lib/payaddress.js                    135-byte Pay Address + CRC32 validator
                                     (Base58 + Base64URL, official spec)
lib/invoice.js                       invoice link encode/decode (fragment),
                                     privacy preview, SHA-256 receipt
lib/sdk-adapter.js                   lazy-loads the official SDK bundle
lib/sdk-entry.js                     bundle entry (npm run build:sdk)
vendor/sdk/bundle.js                 @anomaorg/anoma-app-sdk@2.0.1 (Apache-2.0)
generated/web/wasm-bindgen/*.wasm    @anomaorg/arm-bindings@2.0.0 (Apache-2.0)
test.mjs / test-sdk.mjs              11 + 7 tests, all passing
```

Flow: vendor creates request locally → link carries the invoice in its
fragment → payer opens, sees privacy preview, pays inside AnomaPay's
shielded pool on BNB Smart Chain → vendor issues a selective-disclosure
receipt. PardaPay never holds funds, keys, or invoice data.

## Run it

```bash
# any static server, e.g.
npx serve .
# tests (Node >= 18)
npm test        # ALL 11 TESTS PASS + ALL 7 SDK TESTS PASS (Node >= 22, after npm install)
# rebuild the browser SDK bundle after changing lib/sdk-entry.js:
npm run build:sdk
```

No build step, no backend, no account, no tracking.

## How the Pay Address check works

Official spec (`docs.anoma.net/key-management`): a Pay Address is 135 bytes —
authority, discovery and encryption public keys (33 B each, compressed
secp256k1), a 32-byte nullifier key commitment, and a 4-byte CRC32 checksum
over the first 131 bytes. Docs describe Base64URL encoding (180 chars); the
published SDK 2.0.1 uses Base58. `lib/payaddress.js` accepts and verifies
both, checks the 02/03 key prefixes, and shows a short fingerprint for
out-of-band confirmation. CRC32 catches copying mistakes; it is not
cryptographic security, and the UI never claims otherwise.

## Roadmap to 15 Jan and beyond

1. ✅ In-page keyring creation via the official SDK (done 2026-12-31,
   approved after the execution-risk warning; backup download included).
   Next: password-encrypted backup option.
2. QR code generated locally (no third-party leak).
3. Request Heliax backend/indexer credentials for true in-page
   mint → shielded transfer → burn on BNB Smart Chain.
4. Assamese language pack; vendor templates (wedding advance, café supplier,
   tuition fee).

## Sources

- BNB Chain hackathon announcement: https://www.bnbchain.org/en/blog/introducing-the-bnb-chain-privacy-hackathon-with-65-000-in-base-prizes
- AnomaPay introduction: https://docs.anoma.net/anoma-pay-introduction
- Architecture: https://docs.anoma.net/anoma-pay-architecture
- Transfers (mint/transfer/burn): https://docs.anoma.net/transfers
- Getting started / SDK: https://docs.anoma.net/getting-started
- Key management / Pay Address spec: https://docs.anoma.net/key-management
- Official Anoma YouTube (full-watched 2026-12-31): “Introducing AnomaPay:
  Private Payments Made Easy”, “Paying a Friend Privately Onchain with
  AnomaPay”, “Making Private Business Payments Onchain With AnomaPay”

AI-assisted build, disclosed. Independent project; not affiliated with Anoma
or BNB Chain. No KYC, no paid tools, no fake users or transactions.

## Licence

PardaPay's own code: **MIT** (see `LICENSE`). The bundled Anoma SDK
(`vendor/sdk/bundle.js`, `generated/web/wasm-bindgen/index_bg.wasm`) is
**Apache-2.0**, Copyright the Anoma contributors, redistributed with its
licence text in `LICENSES/Apache-2.0.txt` — not relicensed.
