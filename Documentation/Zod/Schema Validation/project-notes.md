# Zod (schema validation) · project notes

- **Retrieved:** 2026-12-21 · **Version:** `zod 4.6.7` (site `package.json`;
  Meridian edge/dashboard also pin `^4.6.7`).
- **Source:** `upstream-readme.md` ←
  <https://raw.githubusercontent.com/colinhacks/zod/main/packages/zod/README.md>
  SHA-256 `B5651740A66D68E8C55C4FDEA2DF8B00448F99A0433008FEF99A54F859024039`
  (v4-era README; prefer the v4 docs at <https://zod.dev/> for API detail —
  this repo’s pinned major is what matters, not `main`.)

## How this project uses it

- **Site:** strict schemas for the server-side Meridian public-record payload
  (`src/lib/meridian.ts`: envelope + per-record-type schemas, zod `z` import)
  and the Signal Board fixture data (`src/components/signal-board/schemas.ts`).
  Admin actions validate FormData with zod (see `docs/store-operations.md` §13).
- **Meridian:** edge API payload schemas (waitlist/contact/push strict schemas)
  and dashboard/`shared/schemas` — the shared-schema contract between site and
  Meridian is why both pin the same major.
- Rule of thumb in both repos: parse at the boundary, reject unknown fields —
  untrusted JSON never flows into state unvalidated.

## Notes

- Internal/first-party payloads (Meridian public-record, push fan-out) are
  documented by their schemas in code, not by an online vendor doc; Zod is the
  tool that enforces them. Meridian-side details: see Meridian topics when filed.
