# Cloudflare R2 · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site media + digital downloads.
- **Source:** `upstream-overview.md` ← <https://developers.cloudflare.com/r2/index.md>
  SHA-256 `756C982AF8E9381ED7587BA3DD740654278B8ABB698CB133D5462EBC635CF819`

## How this project uses it

- Binding `MEDIA` → bucket `patriotronix-media` (`wrangler.jsonc` `r2_buckets`).
- Product images + datasheet PDFs: admin upload writes objects, public serving
  route `src/app/media/[...key]/route.ts` reads via `env.MEDIA.get(key)`
  (`src/app/admin/actions.ts` uses `put`/`delete`).
- Digital products: `src/lib/suppliers/adapters/digital-r2.ts` stores files in
  `MEDIA`; signed, expiring download links are served by
  `src/app/api/downloads/[token]/route.ts` (`env.MEDIA.get(entitlement.r2_key)`),
  gated by `DIGITAL_DOWNLOAD_SECRET` (Worker secret, never in D1/git).
- Nightly database exports target R2 when the backup workflow is configured
  (`docs/store-operations.md` §12).

## Notes

- Objects are served **through the Worker**, not a public bucket URL — keys stay
  private and routes can enforce draft/entitlement checks.
- Note the naming trap: OpenNext’s optional incremental-cache also uses R2 in
  other setups; this repo does **not** use it today (see Workers notes).
