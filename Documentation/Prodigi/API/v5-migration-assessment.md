# Prodigi Print API v4 -> v5 Migration Assessment

- **Assessed:** 2026-12-21
- **Decision:** **Stay on verified-working API v4.0** for initial launch; migrate to v5 only when draft-first orders, paused-order editing, or API mockup generation are needed, or if Prodigi announces a v4 sunset date.
- **Upstream reference saved verbatim:** `upstream-migrate-v4-to-v5.html` <- <https://www.prodigi.com/blog/how-to-migrate-from-api-v4-to-v5/> (published 2026-11-02, SHA-256 `9F18A94D0BF1907532070D64488A3887CF2860B02B5F10CE6F927A2A63CAFEDE`)

## Live v4.0 verification (2026-12-21)

Tested live against `https://api.prodigi.com/v4.0` using the store's live `PRODIGI_API_KEY` (merchant 400587, `sandbox: false`):

- `GET /v4.0/products/GLOBAL-FAP-A4` -> **HTTP 200** (`outcome: "Ok"`, returned EMA A4 product + variants)
- `GET /v4.0/orders?top=1` -> **HTTP 200** (`outcome: "Ok"`, `orders: []`)

Conclusion: v4.0 is live, healthy, and un-broken with current production keys.

## Diff: current v4 adapter (`src/lib/suppliers/adapters/prodigi.ts`) vs Prodigi API v5

| Area | Current v4.0 Adapter | Prodigi API v5 | Migration Effort |
|---|---|---|---|
| **Base URL** | `api.prodigi.com/v4.0` (prod) / `api.sandbox.prodigi.com/v4.0` (sandbox) | Single base URL `https://api.prodigi.com/v5` | Low |
| **API Keys** | Separate prod vs sandbox keys on different hosts | Prefixed keys: `sandbox_...` vs `live_...` on the same host (unprefixed keys rejected) | Low (secret rotation) |
| **Order Creation** | Immediate create-and-submit `POST /orders` | Draft-first by default; pass `submit: true` to keep one-shot create-and-submit | Low |
| **Item Quantity** | `copies` field | `quantity` (`copies` still accepted as deprecated alias) | Low |
| **Order IDs** | `ord_...` prefixed IDs | Numeric order IDs without `ord_` prefix; callbacks still include prefixed IDs (requires normalization when matching) | Medium |
| **Order Statuses** | v4 stage/status strings | New lowercase enum: `draft`, `pending_submission`, `submitted`, `in_production`, `on_hold`, `paused`, `partially_shipped`, `shipped`, `completed`, `cancelled`, `failed` | Medium |
| **Response Envelope** | `{ outcome, order/product/orders }` | Individual resources wrapped in `{ data }`; lists return `{ data, total, limit, offset }` (max page size 100) | Medium |
| **Error Shape** | `{ outcome: "ValidationFailed", failures: { ... } }` | `{ type, message, issues: [{ field, code, message }] }` | Low |
| **Idempotency** | App-level dedupe | Native `Idempotency-Key` header on order creation | Low |
| **Callbacks / Webhooks** | `x-prodigi-signature` HMAC-SHA256 | Callback format unchanged per Prodigi v4->v5 guide | None |
| **SKUs** | Existing Prodigi SKUs (e.g. `GLOBAL-FAP-A4`) | Same SKUs supported unchanged | None |

## Recommendation

No code changes required today. The existing v4.0 adapter passes all unit tests and live API checks. When v5 migration is triggered, implement behind the existing `SupplierAdapter` interface in `prodigi.ts` using a `sandbox_` key first, normalizing numeric vs `ord_`-prefixed order IDs on webhook reconciliation, and running full repo gates before cutover.
