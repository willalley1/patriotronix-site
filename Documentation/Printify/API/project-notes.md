# Printify API · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site store suppliers only.
- **Source:** `upstream-openapi.json` ← <https://developers.printify.com/openapi.json>
  (official OpenAPI 3.0.3 spec, “Printify Public API” v1.0.0; rendered docs at
  <https://developers.printify.com/docs>)
  SHA-256 `2E5647C9AEFF3F279B42D1EB04CF300E50B18C4527ED323682E0979BD8B8458B`

## How this project uses it

Raw HTTP REST (no SDK), adapter `src/lib/suppliers/adapters/printify.ts`:

- Base `https://api.printify.com/v1`.
- Auth: personal access token `Authorization: Bearer ${PRINTIFY_API_TOKEN}`
  (single-merchant model; upstream OAuth 2.0 platform model is **not** used).
  `shop_id` comes from supplier config (upstream: discover via `GET /shops.json`).
- Endpoints called: `GET /shops.json`, `GET /shops/{shop_id}/products.json`,
  `POST /shops/{shop_id}/orders/shipping.json`, `POST /shops/{shop_id}/orders.json`.
- Webhook: `x-pfy-signature` HMAC-SHA256 verified with `PRINTIFY_WEBHOOK_SECRET`.

## Notes / gaps

- Upstream limits (600 req/min global per account, separate Catalog limit,
  429s) — orders/shipping calls here are low-volume admin-triggered; still
  treat 429 as retry-with-backoff, never tight-loop.
- Personal tokens expire after one year upstream — calendar the rotation;
  token is shown once at creation. Never store it in D1/git.
- Printify now also documents Printful Enterprise brands on the same API
  surface; this adapter targets the Printify brand base URL only.
