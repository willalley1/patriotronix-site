# jose (JWT/JWKS library) · project notes

- **Retrieved:** 2026-12-21 · **Version in project:** `jose ^6.3.1` (`package.json`)
- **Source:** `upstream-readme.md` ←
  <https://raw.githubusercontent.com/panva/jose/main/README.md>
  SHA-256 `900DE0744E6DB225721FCCFDF55B4692A6AA691E82E05D502CB8E4D28107E92A`
  (upstream `main`; the pinned major in this repo is v6 — check the v6 docs/tag
  before relying on `main`-only APIs.)

## How this project uses it

Single use: Cloudflare Access JWT verification in
`src/lib/store/admin-auth.ts` — `createRemoteJWKSet(url)` +
`jwtVerify(token, jwks, { issuer, audience, algorithms: ["RS256"] })`.
See `Documentation/Cloudflare/Access/project-notes.md`.

## Notes

- Not used for app sessions/cookies (admin identity is the Access cookie/JWT;
  cart cookie is an opaque ID, not a JWT).
- Remote JWKS means key rotation by Cloudflare needs no redeploy; the library
  caches keys per its own policy — do not hand-roll JWKS parsing instead.
