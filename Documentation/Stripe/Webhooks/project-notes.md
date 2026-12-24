# Stripe Webhooks · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site store.
- **Source:** `upstream-webhooks.md` ← <https://docs.stripe.com/webhooks.md>
  SHA-256 `9A9D64FB06BA0D29615E2F9EF9FBC3672DD6E46904D54345D9FFD706C7A72A5C`

## How this project uses it

- Endpoint: `POST https://patriotronix.com/api/stripe/webhook`
  (`src/app/api/stripe/webhook/route.ts`). Dashboard registers exactly three
  events: `checkout.session.completed`, `checkout.session.expired`,
  `charge.refunded` (setup in `docs/store-operations.md` §4).
- Verification first: raw body + `stripe-signature` header verified with
  `STRIPE_WEBHOOK_SECRET` (`whsec_…`, per-endpoint/per-mode secret — **not** an
  API key) via `stripe.webhooks.constructEventAsync(…, Stripe.createSubtleCryptoProvider())`
  for Workers. Unverified/invalid ⇒ 400, nothing trusted.
- Handlers (idempotent — Stripe retries): paid `checkout.session.completed`
  commits stock once, dispatches fulfilment before buyer email;
  `checkout.session.expired` cancels the pending order/releases holds;
  `charge.refunded` (full refund only) restocks once + restock alerts.
- Local testing: Stripe CLI `stripe listen --forward-to …` with a sandbox
  signing secret; test card `4242 4242 4242 4242` (see store-operations §4).

## Notes / gaps

- Secrets stay server-side: `STRIPE_WEBHOOK_SECRET` in `.dev.vars` locally,
  `wrangler secret put` deployed. Rotating an endpoint secret only affects
  verification — update the Worker secret to match.
- No other event types are subscribed; adding one needs Dashboard + handler +
  idempotency reasoning together (stock/email side-effects are guarded).
