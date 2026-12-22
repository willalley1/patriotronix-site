# Cloudflare KV · project notes (Meridian edge)

- **Retrieved:** 2026-12-21 · **Applies to:** Meridian edge Worker (`A:\Trading bot\edge`).
- **Source:** `upstream-overview.md` ← <https://developers.cloudflare.com/kv/index.md>
  SHA-256 `73AD52783148A3D281FB278F04CE4DBC0DA1571AA09A3DE5EDD576B7FA2E8660`

## How Meridian uses it

- Binding `PUBLIC_CACHE` (namespace id in `edge/wrangler.toml`, `kv_namespaces`).
  Read-mostly cache for watchdog heartbeat + public status/age checks
  (`edge/src/watchdog.ts`: `PUBLIC_CACHE.put/get(WATCHDOG_KV_KEY)`), with D1 as the durable fallback (heartbeat rows also written to D1 `watchdog_heartbeats`-style tables).
- The public-record payloads themselves live in **D1** and are filtered/delayed at read (`publisherFilter.ts`, min 1800 s publish delay) — KV is not the store of record.

## Notes

- KV is eventually consistent — never rely on KV for one-time tokens (waitlist confirm/unsubscribe tokens live in D1 with expiries) or rate-limit counters (D1 `rate_limits`).
- patriotronix-site does not use KV (D1+R2 only).
