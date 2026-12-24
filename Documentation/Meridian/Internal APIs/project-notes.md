# Meridian internal APIs (first-party) · project notes

No upstream vendor file exists for these — they are **our own** contracts, so
this topic intentionally has no `upstream-*` file. Sources of truth live in the
Meridian repo (`A:\Trading bot`, read-only from here); this file maps who talks
to whom so both projects’ developers have one picture.

## 1. Core API (Rust/Axum) — `core/crates/api`

- Contract: `core/crates/api/openapi.json` + JSON Schemas under
  `shared/schemas/**` (schema IDs `https://schemas.meridian.patriotronix.com/...`
  are identifiers, files are in-repo). Dashboard client/types are **generated**
  from the OpenAPI by `dashboard/scripts/codegen.mjs` — regenerate, never edit.
- Planes: read API for the dashboard; owner control plane (Access JWT +
  optional passkey step-up); host tasks (public venue discovery, watchdog
  heartbeat sender `MERIDIAN_WATCHDOG_URL` → edge `/api/watchdog/probe`).
- Consumers: dashboard (generated client), operator tooling. The public site
  does **not** call core directly.

## 2. Edge Worker public/internal API — `edge/src/index.ts` (routes verified 2026-12-21)

| Route | Who calls / auth |
|---|---|
| `GET /api/public/status`, `GET /api/public/records` | Public, delayed/filtered records (min 1800 s). **patriotronix-site** consumes status server-side via `src/lib/meridian.ts` → `/api/public-record` proxy (never browser→edge directly). |
| `POST /api/public/records` (ingest) | Core only, `Authorization: Bearer CORE_INGEST_BEARER_TOKEN` (constant-time compare, fail-closed). |
| `POST /api/waitlist`, `GET /api/waitlist/confirm`, `GET /api/waitlist/unsubscribe` | Site forms (CORS allow-list: patriotronix.com + www) + email links; Turnstile + D1 rate-limit; double opt-in via Resend/Postmark (see email topics). |
| `POST /api/contact` | Site contact form; same CORS/Turnstile/rate-limit posture; stored in D1. |
| `POST /api/watchdog/heartbeat`, `POST /api/watchdog/probe`, `GET /api/watchdog/status` | Core heartbeats/probes (dedicated `MERIDIAN_WATCHDOG_KEY`); cron watchdog alerts via push fan-out. |
| `GET /api/push/vapid-public-key`, `POST/DELETE /api/push/subscribe|unsubscribe`, `GET /api/push/subscriptions`, `POST /api/push/fanout`, `POST /api/push/test` | Owner PWA push management (`PUSH_ADMIN_BEARER_TOKEN` / Access); fan-out ingests are core→edge bearer-authed. |

## 3. Patterns both projects share

- Strict zod validation at every boundary (site: public-record schemas;
  edge: waitlist/contact/push schemas; dashboard: generated schemas).
- Secrets are env/Worker-secret names only in code/docs; values via
  `.dev.vars` / `wrangler secret put` / sops-rendered files — never git.
- `patriotronix.com` (site) never holds core/edge ingest or watchdog secrets;
  it only reads the delayed public edge endpoints.
- Firmware (`firmware/`) has **no** live transport yet (authenticated WS is
  future work) — see ESP-IDF topic.

## TODO / watch-outs

- Site waitlist/contact switches stay **off** until edge routes+CORS+email are
  confirmed live in production (site `docs/store-operations.md` §11) — the
  routes above exist in code; production readiness is an ops check, not a doc claim.
- If edge routes change, update this table + the site’s `src/lib/meridian.ts` schemas together.
