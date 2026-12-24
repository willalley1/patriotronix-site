# Cloudflare Workers + Wrangler + OpenNext · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site runtime (OpenNext)
  **and** Meridian edge Worker (plain Worker, see Meridian section below).
- **Sources saved here:**
  - `upstream-overview.md` ← <https://developers.cloudflare.com/workers/index.md>
    SHA-256 `C17EE24CD253E43E1203D57D739A526A158CFCB0CFADEB89758E851D01BEB608`
  - `upstream-wrangler.md` ← <https://developers.cloudflare.com/workers/wrangler/index.md>
    SHA-256 `AA362720EC48C46DFC20793F9C6C0431B4454B013F9D26F66AD15B37CBCD31A7`
  - `upstream-opennext-get-started.html` ← <https://opennext.js.org/cloudflare/get-started>
    (verbatim official HTML; OpenNext publishes no `.md` for this page)
    SHA-256 `2FD9A5C6169D2DE7223D1DE834E73B66E6C4B03F6D74EC8C781056AD275F4BD2`

## How this project uses it

- **Runtime:** Next.js app adapted to Workers via `@opennextjs/cloudflare`
  `1.20.20` (`open-next.config.ts`: `defineCloudflareConfig({})` — default cache,
  no ISR/R2 incremental cache yet; routes render per-request from D1/R2).
  Build/preview/deploy: `npm run cf:build|cf:preview|cf:deploy`.
  `next.config.ts` calls `initOpenNextCloudflareForDev()` **only** in
  development so `next dev` gets the wrangler bindings.
- **Wrangler** `4.171.0` with `wrangler.jsonc`: Worker `patriotronix-site`,
  entry `.open-next/worker.js`, `ASSETS` binding, compat flags
  `nodejs_compat` + `global_fetch_strictly_public`, compat date `2026-12-01`,
  custom-domain routes for `patriotronix.com` / `www.` / `store.` (never
  wildcards), `workers_dev: true` (noindexed preview), observability on.
- **Secrets:** local `.dev.vars` (gitignored), deployed via
  `wrangler secret put <NAME>`. Bindings (D1 `DB`, R2 `MEDIA`, `ASSETS`) come
  from `wrangler.jsonc`, read per-request via `getCloudflareContext()`
  (`src/lib/store/env.ts`) — never `process.env` for bindings.
- **Workers constraints that shape code:** Fetch HTTP client for Stripe
  (`Stripe.createFetchHttpClient()`), SubtleCrypto webhook verification,
  10 ms CPU free-tier budget — see `docs/store-operations.md` §12.

## Notes

- Deploying a preview must keep the `X-Robots-Tag: noindex` behaviour in
  `src/proxy.ts` — never widen its host allowlist to a preview host (`AGENTS.md`).
- Meridian’s edge Worker uses Wrangler directly (no OpenNext, no Next.js);
  do not copy OpenNext assumptions there.

## Meridian edge Worker (plain Workers, no OpenNext)

- `A:\Trading bot\edge` — Worker `meridian-edge` (`wrangler.toml`, compat date
  `2025-05-01`), entry `src/index.ts`, TypeScript with `@cloudflare/workers-types`,
  only runtime dep `zod`. Bindings: D1 `DB`, KV `PUBLIC_CACHE`; cron trigger
  `* * * * *` (watchdog probe/alerts). Secrets via `wrangler secret put`
  (`TURNSTILE_SECRET_KEY`, `CORE_INGEST_BEARER_TOKEN`, `PUSH_ADMIN_BEARER_TOKEN`,
  `MERIDIAN_WATCHDOG_KEY`, `VAPID_PRIVATE_KEY`) — listed in the wrangler.toml header.
- Routes: public API (delayed records), waitlist/contact capture, push
  subscribe/fan-out, watchdog probe, owner PWA APIs behind Cloudflare Access.
  Hand-rolled crypto (WebCrypto VAPID/push sealing, Access JWT verify) because
  there is no framework — see Web Push / Access topics.
