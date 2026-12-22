# Cloudflare Access (admin login) · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site `/admin`
  **and** Meridian owner planes (edge + core — different implementations, below).
- **Source:** `upstream-validating-json.md` ←
  <https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/index.md>
  SHA-256 `3BE6A41D0BFFF4D0FA906729F3FDA05D6B8BC074EA9492CEBB060CC972B58352`
- **JWT library:** see `Documentation/jose/JWT Verification/project-notes.md`.

## How this project uses it

- `src/lib/store/admin-auth.ts` verifies the `Cf-Access-Jwt-Assertion` header
  on **every** admin request with `jose`: remote JWKS at
  `{ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`, `jwtVerify` with
  `issuer = ACCESS_TEAM_DOMAIN`, `audience = ACCESS_AUD`, `algorithms: ["RS256"]`.
  Identity = `payload.email`. Access protects the hostname, but this check is
  the real boundary (the Worker also answers on `workers.dev`).
- Env/secrets: `ACCESS_TEAM_DOMAIN` (`https://<team>.cloudflareaccess.com`) and
  `ACCESS_AUD` (Access application AUD tag) — `.dev.vars.example` / Worker secrets.
- `ADMIN_DEV_EMAIL` bypass exists **only** when `NODE_ENV !== "production"`;
  never set it on the deployed Worker.
- Setup/runbook: `docs/store-operations.md` §3 (Zero Trust → Access → self-hosted
  app for the site hostname, path `/admin`).

## Notes

- Fail-closed: missing/invalid token, missing email claim, or unconfigured
  Access (outside local dev bypass) ⇒ `AdminAuthError`, no admin access.
- No Access application config lives in this repo (`wrangler.jsonc` has no
  Access binding) — it is dashboard-managed; this folder records only the
  Worker-side verification contract.

## Meridian variants (same contract, different verifiers)

- **Edge (`edge/src/access.ts`):** hand-rolled WebCrypto verification — **no
  `jose`** (edge’s only runtime dep is zod). Accepts RS256 **and** ES256,
  JWKS fetched from `{ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs` with a 5-minute
  module cache + 5 s fetch timeout, 60 s clock-skew allowance, zod-parsed
  header/payload/JWK shapes; token from `cf-access-jwt-assertion` header or the
  `CF_Authorization` cookie. Env: `ACCESS_TEAM_DOMAIN`, `ACCESS_AUDIENCE`,
  `ACCESS_OWNER_SUBJECT` (owner-subject pinning beyond standard aud/iss checks).
- **Core (`core/crates/api`, Rust):** owner plane verifies Access JWTs in the
  host (`verify_request` in `owner.rs`, JWKS refresh kept off the request hot
  path) configured by `MERIDIAN_ACCESS_TEAM_DOMAIN` /
  `MERIDIAN_ACCESS_AUDIENCE` / `MERIDIAN_ACCESS_OWNER_SUBJECT`
  (`infra/.env.core.example`). Dashboard/control hostnames protected this way:
  `control.patriotronix.com` (RP ID for passkeys too).
- Fail-closed everywhere: no dev bypass equivalent on deployed Meridian planes.
