# Cloudflare D1 · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site store database
  **and** Meridian edge database (separate databases, same binding name `DB`).
- **Source:** `upstream-overview.md` ← <https://developers.cloudflare.com/d1/index.md>
  SHA-256 `E0B3BC1D10BAE9084886B6FE1119A97C9D1654042164F63508693CF1A8808E0D`
  (entry page; binding/migration specifics below are from this repo's config.)

## How this project uses it

- Binding `DB` → database `patriotronix-store` in `wrangler.jsonc`
  (`d1_databases`, `migrations_dir: migrations`).
- Access per request: `src/lib/store/db.ts` — `getDb()` returns
  `(await getEnv()).DB` (`D1Database`); typed helpers `allRows()` / `firstRow()`
  wrap `prepare().all<T>()` / `.first<T>()`. All SQL is bound-parameterised.
- Local dev bindings come from `initOpenNextCloudflareForDev()` (see Workers notes).
- Migrations: `npm run db:migrate:local` / `db:migrate:remote`
  (`wrangler d1 migrations apply DB --local|--remote`). Schema history and
  migration notes: `docs/store-operations.md` §1.
- Data held: catalog, variants, carts/reservations, orders, inventory audit,
  discounts/holds, notify requests, shipping rates, settings, analytics events,
  rate limits. **No secrets in D1** (keys are Worker secrets; see Stripe notes).

## Notes

- Free-tier limits matter daily (reads/writes per day, 7-day Time Travel):
  `docs/store-operations.md` §12. Storefront reads are indexed and small by design.
- Backups: D1 Time Travel + nightly `wrangler d1 export` to R2 (workflow when configured).

## Meridian edge D1

- Separate database `meridian-edge-db` (binding `DB`, `edge/wrangler.toml`,
  migrations in `edge/migrations/`): published public records, waitlist signups
  (pending/confirmed/unsubscribed + token expiries), contact submissions,
  push subscriptions + deliveries, watchdog heartbeats, rate-limit buckets.
- Access is always `env.DB.prepare(...).bind(...)` in `edge/src/*` — no ORM.
  The 30-minute minimum publish delay is enforced in app code
  (`publisherFilter.ts`), not by D1.
