# Printful API · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site store suppliers only.
- **Source:** `upstream-openapi.json` ← <https://developers.printful.com/docs/openapi.json>
  (official OpenAPI 3.0 spec, info version `1.0`, rendered at
  <https://developers.printful.com/docs/>)
  SHA-256 `5496588A4195ED9DCD8732EF1226EB6A6FBBEAA225FB6851A2894D9B9A72811E`
  Human-readable portal: <https://www.printful.com/docs>

## How this project uses it

Raw HTTP REST (no SDK), adapter `src/lib/suppliers/adapters/printful.ts`:

- Base `https://api.printful.com` (overridable via supplier `base_url_override` config).
- Auth: `Authorization: Bearer ${PRINTFUL_API_TOKEN}` **plus** `X-PF-Store-Id`
  (from `PRINTFUL_STORE_ID` env or supplier config). Secrets in
  `.dev.vars`/`wrangler secret put`; never in D1/git (see `docs/supplier-adapters.md`).
- Endpoints called: `GET /stores` (fallback `/store`), `GET /store/products?search=`,
  `GET /store/products/:id`, `POST /shipping/rates`, `POST /orders?confirm=…`.
- Webhook: `POST /api/webhooks/suppliers/printful` verifies HMAC-SHA256 signature
  (`x-pf-webhook-signature`/`x-printful-signature`, `PRINTFUL_WEBHOOK_SECRET`) and
  handles `package_shipped`, `order_failed`, `order_canceled`, `order_put_hold`,
  `order_updated` (tracking emails / order state).

## Notes / gaps

- Response envelope `{code, result}`; rate limit 120/min general with
  `X-RateLimit-*` headers and 429 + `Retry-After` — adapter failures surface to
  admin; avoid retry loops on order creation (duplicate-order risk).
- Private-token vs Public-App/OAuth models exist upstream; this site is a
  single-store private integration (`Authorization` bearer + store header).
  Timestamps are Unix integers upstream — adapter converts, don’t assume ISO.
