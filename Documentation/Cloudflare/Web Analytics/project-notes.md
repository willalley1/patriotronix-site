# Cloudflare Web Analytics · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site (optional beacon).
- **Source:** `upstream-overview.md` ← <https://developers.cloudflare.com/web-analytics/index.md>
  SHA-256 `9D25D3ACD6C1C482B6CCAF14DB1E2049516F75E5310320F1C60944A946C7C217`

## How this project uses it

- Optional cookieless beacon: `src/components/Analytics.tsx` renders
  `https://static.cloudflareinsights.com/beacon.min.js` with
  `data-cf-beacon={token}` **only** when `NEXT_PUBLIC_CF_ANALYTICS_TOKEN`
  (public, build-time env) is set; omit it and no script renders.
- Separate from first-party cookieless events: allow-listed events POST to the
  site’s own `/api/events` sink → D1 `analytics_events`, 90-day retention
  (`docs/store-operations.md` §10). The CF beacon is aggregate page analytics,
  not a replacement for the event sink.

## Notes

- No consent banner needed for the beacon by design (cookieless); do not add
  trackers that identify visitors. Token is public — never put secrets here.
