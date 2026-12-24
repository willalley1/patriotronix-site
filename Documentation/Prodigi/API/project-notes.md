# Prodigi Print API · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site store suppliers only.
- **Source:** `upstream-api-v4.html` ← <https://www.prodigi.com/print-api/docs/v4/>
  (verbatim official v4 HTML reference; Prodigi publishes no `.md` source)
  SHA-256 `2527BC823F3FAC6EB54803BFEB0776FA9FE403E599958938C9F79823AF67172F`
  Landing page: <https://www.prodigi.com/print-api/>

## ⚠️ Version mismatch to resolve

This site’s adapter talks to **API v4.0**, while Prodigi's current landing page
<https://www.prodigi.com/print-api/> promotes **API v5** (`api.prodigi.com/v5/...`,
with draft-order/edit/pause flows) and links a v4→v5 migration guide. The v4
docs above remain published, but **before relying on v4 long-term, verify its
support/deprecation status** and plan the adapter migration. Don’t silently
mix v5 endpoints into the v4 adapter.

## How this project uses it (v4 adapter today)

Raw HTTP REST (no SDK), adapter `src/lib/suppliers/adapters/prodigi.ts`:

- Base: prod `https://api.prodigi.com/v4.0`, sandbox
  `https://api.sandbox.prodigi.com/v4.0` (supplier config `sandbox` flag).
- Auth: `X-API-Key: ${PRODIGI_API_KEY}` header on every call.
- Endpoints called: `GET /orders?top=1` (connection test),
  `GET /products/{sku}`, `POST /quotes`, `POST /orders`.
- Webhook: `x-prodigi-signature` HMAC-SHA256 (hex + base64 variants) verified
  with `PRODIGI_WEBHOOK_SECRET`.

## Notes

- Sandbox keys/base URL exist for testing — same discipline as Stripe test mode:
  never point sandbox orders at live buyers or vice versa.
- `docs.prodigi.com` no longer resolves (checked 2026-12-21); the canonical
  docs now live under `prodigi.com/print-api/docs/`.
