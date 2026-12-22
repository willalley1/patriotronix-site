# Web Push VAPID (RFC 8292) · project notes (Meridian edge)

- **Retrieved:** 2026-12-21 · **Standard:** RFC 8292 (IETF), verbatim text saved here.
- **Source:** `upstream-rfc8292.txt` ← <https://www.rfc-editor.org/rfc/rfc8292.txt>
  SHA-256 `2165418A7737A041133D3BB51CAF1B5EB0421A19BF1E2CE847C0D6BC9FD49B04`
- **Encryption companion:** `Documentation/Web Push/Message Encryption/project-notes.md` (RFC 8291/8188).

## How Meridian uses it

Hand-rolled on WebCrypto (edge has **no web-push library** — only `zod` runtime dep):

- `edge/src/push.ts` — `createVapidAuthorizationHeader()`: ES256 JWT
  `{typ:JWT, alg:ES256}` / `{aud: endpoint-origin, exp, sub: VAPID_SUBJECT}` signed
  with the P-256 private key (`crypto.subtle.sign`), emitted as
  `Authorization: vapid t=<jwt>, k=<public-key>` against each subscription’s HTTPS endpoint.
- Keys: `VAPID_PUBLIC_KEY` (var, 65-byte uncompressed point, base64url — also served to the PWA via the push public-key endpoint), `VAPID_PRIVATE_KEY` (secret, 32-byte scalar), `VAPID_SUBJECT` (`mailto:ops@patriotronix.com`) — `wrangler.toml`/`edge/src/env.ts`. Generate/rotate via `infra/Generate-VapidKeys.ps1`; rotating invalidates existing subscriptions.
- Fan-out: owner PWA subscriptions in D1 (`push_subscriptions`), categories/quiet-hours filtering, bounded retries/backoff, 3,072-byte payload cap, timeouts — all in `push.ts`; watchdog cron triggers alerts (`watchdog_missed`, kill switch, risk, fills…).

## Notes

- Endpoints are browser-vendor push services (FCM/Mozilla/Apple per subscription) — the RFC is the contract; there is no single vendor API key beyond VAPID.
- Never log subscription endpoints/keys (edge redacts to origin + SHA-256 in admin list).
