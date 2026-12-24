# 2 — Feature switches (agent SOP per switch)

Global: every switch below is build-time (`NEXT_PUBLIC_*`) except checkout
(Admin setting, packet 1). Flip = set env in the build environment → gate
(`npm run tokens:check && npm run typecheck && npm test && npm run build`) →
`npm run cf:build` → deploy (credentialed lane) → `npm run preflight` + the
per-switch verification. Rollback = set to `off`, rebuild, redeploy.

Verified live baseline (2026-12-22, `npm run preflight`): Meridian status
endpoint returns `200 pre_live`; waitlist/contact CORS preflight returns
`204` with `access-control-allow-origin: https://patriotronix.com`. The
remaining blockers are the owner inputs named per switch — not missing code.

## A. Public record panel (`NEXT_PUBLIC_PUBLIC_RECORD`)

Prereqs: ✅ production `GET /api/public/status` exists (strict envelope);
✅ site client + `/api/public-record` proxy built and tested.
Remaining owner/Meridian inputs:

1. **Real live date.** The endpoint still returns
   `Live track record begins on <date>.` Send the Meridian change request:
   > In `edge` public status, replace the `<date>` placeholder in the pre_live
   > message with the owner-approved live date (or keep "to be announced" until
   > set). No other payload change. Confirm `publish_delay_s >= 1800` still holds.
2. **Counsel approval** of `/meridian` (packet 3 — the panel and the index gate
   share the same sign-off).
3. Run the Meridian test suite there (`pnpm --filter @meridian/edge test`) and
   confirm the strict envelope against `src/lib/meridian.ts` schemas by preview.

Flip: `NEXT_PUBLIC_PUBLIC_RECORD=on` at build → deploy → verify panel states:
pre_live shows the headline with **no numbers** and the disclaimer; simulate
unreachable upstream only in preview (`MERIDIAN_API_ORIGIN` to an invalid
origin locally) and confirm the `unavailable` state renders. Board itself
stays fixtures + ILLUSTRATIVE overlay regardless.

## B. Waitlist (`NEXT_PUBLIC_WAITLIST_ENABLED=on`)

Prereqs: ✅ edge `POST /api/waitlist` + confirm/unsubscribe routes live;
✅ CORS for both site origins; ✅ D1 rate limiting. Remaining:

1. **Turnstile both sides:** site key `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in the
   build env; matching secret on the edge Worker (`TURNSTILE_SECRET_KEY`) and
   this site's Worker. Create/confirm the widget for `patriotronix.com` (and
   `www`) origins in the Cloudflare dashboard.
2. **Confirmation email actually sends:** edge provider is Resend
   (`WAITLIST_EMAIL_PROVIDER=resend`, template id var, sending key secret;
   Postmark sender exists as fallback). Verify the Resend domain + template,
   or switch provider vars on the edge (Meridian lane).
3. Flip site env → deploy → **test matrix with an owner-controlled inbox only**:
   valid signup → confirmation email → confirm link lands on
   `/waitlist/confirm`; unsubscribe link works; duplicate signup doesn't
   resurrect an unsubscribed/confirmed row; Turnstile failure rejected;
   rate-limit response after burst; expired confirm token message.
   Never test with a third party's real address.

## C. Contact form (`NEXT_PUBLIC_CONTACT_FORM_ENABLED=on`)

Same shape as B: edge `POST /api/contact` live, CORS live, D1 rate limit.
Remaining: Turnstile both sides (shared widget/keys with B), flip, test matrix
(valid message incl. 10–4000 char bounds, Turnstile fail, rate limit, 503 path).
Retention/privacy routing is Meridian's (confirm 24-month retention statement
in packet 3's privacy review matches edge behaviour).

## D. Turnstile for the restock form (no switch — keys only)

Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (build env) + confirm
`TURNSTILE_SECRET_KEY` Worker secret → rebuild/redeploy → verify the widget
renders on a sold-out product page and a tokenless submit is rejected
server-side. Until the site key exists the widget simply doesn't render —
that part is already handled in code.

## E. Cloudflare Web Analytics token (optional)

Owner creates the site in Cloudflare Web Analytics → set
`NEXT_PUBLIC_CF_ANALYTICS_TOKEN` at build → redeploy. First-party cookieless
events work without it; nothing else depends on this.

## F. Signal Board Path B (live board) — packet, do not start early

Gate: explicit owner decision + Meridian payload change (full text in
`docs/signal-board-meridian-wiring.md` §5). Until both exist, agents must not
build a mapper — the public payload lacks per-gate/venue fields and inventing
them is prohibited. When the gate opens, the site steps are §5 items 1–5 of
the wiring doc (server-side `/api/board`, `remoteBoardSource`, overlay copy
rules, ULID/UUIDv7 schema union). Prepare-by: keep fixtures/tests green;
no code today.
