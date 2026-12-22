# Cloudflare Turnstile · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site (site forms)
  **and** Meridian edge forms (stricter, fail-closed — see Meridian section).
- **Source:** `upstream-server-side-validation.md` ←
  <https://developers.cloudflare.com/turnstile/get-started/server-side-validation/index.md>
  SHA-256 `AF7BA368977D70AE6C0A6D519E9BAD5A79161E219D6F175328F45F957D9F33D8`

## How this project uses it

- Server verification only, raw HTTP (no SDK):
  `src/lib/turnstile.ts` `verifyTurnstile()` POSTs form-encoded
  `secret` + `response` (+ optional `remoteip`) to
  `https://challenges.cloudflare.com/turnstile/v0/siteverify`, 5 s timeout.
  Returns `{ok:true, skipped:true}` when the secret is missing/placeholder so
  local dev and closed forms still work; `missing_token` / `rejected` /
  `unavailable` otherwise. **One-time use:** never verify the same token twice.
- Client widget: `src/components/store/TurnstileWidget.tsx`, key from
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (public, build-time).
- Secrets: `TURNSTILE_SECRET_KEY` server secret (`.dev.vars` / `wrangler secret put`).
- Used on: store restock-notify form; waitlist/contact forms when their
  `NEXT_PUBLIC_*_ENABLED` switches are turned on (closed today — see
  `docs/store-operations.md` §11; Meridian edge must verify server-side for those).

## Notes

- Token validation must happen on the server handling the submit, before any
  state change; the widget alone proves nothing.
- The widget script is loaded from Cloudflare (`challenges.cloudflare.com`) —
  the only third-party script in this flow; CSP/headers live in `next.config.ts`.

## Meridian edge Turnstile (fail-closed variant)

- `edge/src/env.ts` `verifyTurnstileToken()`: same `siteverify` endpoint, but
  **missing secret ⇒ reject** (the site’s skip-when-unconfigured behaviour is
  deliberately not copied), response zod-parsed, and `hostname` must be present
  and match optional `TURNSTILE_EXPECTED_HOSTNAME`. Used by waitlist + contact
  handlers before any D1 write (with IP+route rate limiting in D1).
