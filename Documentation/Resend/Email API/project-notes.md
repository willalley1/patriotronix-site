# Resend — Email API · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site store
  **and** Meridian edge waitlist email (see Meridian section).
- **Source:** `upstream-send-email.md` ← <https://resend.com/docs/api-reference/emails/send-email.md>
  SHA-256 `A2FADF0F40B6E67C4E96904AC16C4A1B051B675F0F701E88CAD39994EE1FFD54`

## How this project uses it

Raw HTTP API, **no SDK** (`resend` npm package is not a dependency):

- `src/lib/store/email.ts` — `sendEmail()` POSTs `https://api.resend.com/emails`
  with `Authorization: Bearer ${RESEND_API_KEY}`, JSON body
  `{ from, to: [one recipient], subject, text }` (text-only, no HTML).
  Failures are **returned, never thrown** — an email outage must not lose an order.
- `emailConfigured()` requires a non-placeholder `RESEND_API_KEY`
  (`.dev.vars`/Worker secret, see `.dev.vars.example`) **and** a `from_` address
  from D1 settings (Admin → Settings). The from-domain must be verified in Resend.
- Callers (`src/lib/store/notifications.ts`): order receipts + owner notice
  (`sendOrderNotifications`), shipping notices (`sendShippingNotification`),
  restock alerts (`sendRestockAlerts`, one email per waiting address).

## Notes / not used

- No Resend SDK, no templates, no attachments, no batch API, no inbound,
  no webhooks consumed. Adding HTML mail or the SDK is a code change, not a config flip.
- Plain-text bodies are built in `email.ts` (`orderConfirmationText`,
  `shippingNotificationText`) — keep them free of invented claims/prices;
  copy rules in `AGENTS.md` apply to email text too.
- Never store `RESEND_API_KEY` value in this folder or git.

## Meridian edge (waitlist confirmation)

- `edge/src/waitlistEmail.ts` — `ResendWaitlistEmailSender`: same
  `POST https://api.resend.com/emails`, but uses Resend **templates**
  (`WAITLIST_EMAIL_TEMPLATE_ID`, variables `confirm_url`/`unsubscribe_url`) when
  configured, plain-text fallback otherwise; sends `Idempotency-Key` and retries
  only 429/5xx (≤3 attempts, `Retry-After`-aware). Keys: `RESEND_API_KEY`
  (sending-only) Worker secret; from: `WAITLIST_EMAIL_FROM`
  (default `Patriotronix <hello@mail.patriotronix.com>`).
- Provider selection (`WAITLIST_EMAIL_PROVIDER`): `resend` (configured default) |
  `postmark` (implemented alternative — see Postmark topic) | `disabled`
  (no key ⇒ signups stay pending, nothing emailed). Signups never block on email.
