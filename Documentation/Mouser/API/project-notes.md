# Mouser Electronics API - project notes

- **Retrieved:** 2026-12-21
- **Applies to:** patriotronix-site store suppliers (components) only.
- **Upstream specs saved verbatim:**
  - `upstream-swagger-v1.json` <- <https://api.mouser.com/api/docs/V1> (Swagger 2.0, 53,676 bytes, SHA-256 `F63DF10088385256962D49BB73C58164DC4118F34F17FBF6B2FD7F73F8384C5B`)
  - `upstream-swagger-v2.json` <- <https://api.mouser.com/api/docs/V2> (Swagger 2.0, 11,257 bytes, SHA-256 `DF5E51E8EE00748AA200EDD55C63DFA2F2FA87BDC5D11CB847752D188B2B4184`)
  - Swagger UI entry point: <https://api.mouser.com/api/docs/ui/index>

## Marketing/portal docs note

The marketing/hub pages on `www.mouser.com` (<https://www.mouser.com/apihome>,
<https://www.mouser.com/api-hub/>, <https://www.mouser.com/electronic-component-search-api/>)
remain behind Akamai bot protection (returns an Access Denied HTML page to non-browser
fetchers). However, Mouser's official machine-readable OpenAPI/Swagger 2.0 specifications
on `api.mouser.com` are publicly accessible and are now saved verbatim above.

## How this project uses it (verified against upstream Swagger V1 + adapter code)

Raw HTTP POST (no SDK), adapter `src/lib/suppliers/adapters/mouser.ts`:

- Base `https://api.mouser.com/api/v1`.
- Auth: `apiKey` **query parameter** - separate keys per capability:
  `MOUSER_SEARCH_API_KEY` (search) and `MOUSER_ORDER_API_KEY`
  (order options/create; pending Mouser approval). Approval-gated upstream; live-only (no sandbox).
- Verified V1 Swagger paths used by adapter:
  - `POST /api/v{version}/search/partnumber`
  - `POST /api/v{version}/search/keyword`
  - `POST /api/v{version}/order/options/query`
  - `POST /api/v{version}/order` (note: V1 Swagger defines `/api/v{version}/order` and `/api/v{version}/order/CreateFromOrder`; verify exact order-create path once `MOUSER_ORDER_API_KEY` is approved)
- V2 Swagger adds manufacturer-filtered search endpoints:
  `/api/v2/search/keywordandmanufacturer`, `/api/v2/search/partnumberandmanufacturer`, `/api/v2/search/manufacturerlist`.
- Webhooks: **none** - Mouser adapter's webhook verifier returns null;
  order state is reconciled by polling/admin action, not push events.

## Notes

- Query-string keys end up in URLs/logs - keep them server-side only
  (adapter runs in the Worker), never log full request URLs, never commit keys.
