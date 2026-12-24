# CJ Dropshipping API · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site store suppliers only.
- **Sources saved here** (verbatim official HTML; CJ publishes no `.md` source):
  - `upstream-introduction.html` ← <https://developers.cjdropshipping.com/en/api/introduction.html>
    SHA-256 `03445A579844E041D041F79450F3483677D50A50353817E66A20B39F2CEE268C`
  - `upstream-get-access-token.html` ← <https://developers.cjdropshipping.com/en/api/start/token.html>
    SHA-256 `A49A646B2A085F606E0A74C2C5245879831473CD8843F767692D0EE067AE00FB`
  - `upstream-webhook.html` ← <https://developers.cjdropshipping.com/en/api/start/webhook.html>
    SHA-256 `8ED10BF76C044827D3B33E2917B894AF9CF8253C86965F19BF0844A2361653C4`
  Full endpoint reference lives under
  <https://developers.cjdropshipping.com/en/api/api2/api/> (product/shopping/logistic/…).

## How this project uses it

Raw HTTP REST (no SDK), adapter `src/lib/suppliers/adapters/cjdropshipping.ts`:

- Base `https://developers.cjdropshipping.com/api2.0/v1`.
- Two-step auth: `POST /authentication/getAccessToken` with `{apiKey}` →
  `CJ-Access-Token`, cached in-memory until expiry, sent as the
  `CJ-Access-Token` request header thereafter (one retry after re-exchange on
  auth failure). Key from `CJ_API_KEY` secret.
- Endpoints called: `GET /product/list`, `GET /product/stock/queryByVid?vid=`,
  `POST /logistic/freightCalculate`, `POST /shopping/order/createOrderV2`.
  Supplier config flag `us_warehouse_only` filters to US-warehouse stock first.
- Webhook: `x-cj-signature` HMAC-SHA256 verified with `CJ_WEBHOOK_SECRET`.

## Notes / gaps

- CJ upstream advises refreshing API knowledge monthly (interfaces change) —
  re-pull these pages on the same cadence as other topics; hashes above make
  drift visible.
- The saved pages are the start/auth/webhook guides; per-endpoint fields for
  product/shopping/logistic are in the linked api2 reference, not fully saved
  here. Pull those section pages verbatim before changing payload shapes.
