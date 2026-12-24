# Postmark Email API · project notes (Meridian edge)

- **Retrieved:** 2026-12-21 · **Status in Meridian: implemented alternative, not the configured default** (`WAITLIST_EMAIL_PROVIDER=resend` in `edge/wrangler.toml`).
- **Source:** `upstream-email-api.html` ← <https://postmarkapp.com/developer/api/email-api>
  (verbatim official HTML; Postmark publishes no `.md` source for this page)
  SHA-256 `2DEC43C9FDF9FF8670D678984A9E71CA6C749E0699E458539132CEF4137C6513`

## How Meridian uses it

- `edge/src/waitlistEmail.ts` — `PostmarkWaitlistEmailSender`, selected only when
  `WAITLIST_EMAIL_PROVIDER=postmark` and a key is present
  (`createWaitlistEmailSender` falls back `RESEND_API_KEY` → `WAITLIST_EMAIL_API_KEY`;
  the sender is agnostic about which env supplied the key).
- Wire: `POST https://api.postmarkapp.com/email` with header
  `x-postmark-server-token: <key>`, JSON `{From, To, Subject, TextBody}` for the
  waitlist confirmation email (confirm + unsubscribe URLs as plain text).
- Provider selection: `disabled` (default when no key/template) | `resend` | `postmark`.
  Resend (with template support + idempotency-key + retry/backoff) is the
  configured path today — see Resend topic’s Meridian section.

## Notes

- Postmark sender has **no retry logic** (single attempt, `sent: resp.ok`) unlike the Resend sender’s 429/5xx backoff — another reason Resend is default.
- Server token is a Worker secret (`wrangler secret`); never commit. Switching provider is an env change (`WAITLIST_EMAIL_PROVIDER` + key), no code change.
- patriotronix-site does not use Postmark.
