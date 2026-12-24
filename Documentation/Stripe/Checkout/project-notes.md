# Stripe Checkout + Node SDK · project notes

- **Retrieved:** 2026-12-21 · **Applies to:** patriotronix-site store.
  Key permissions for these calls: see `Documentation/Stripe/API Keys/project-notes.md` §4.
- **Sources saved here:**
  - `upstream-checkout.md` ← <https://docs.stripe.com/checkout.md>
    SHA-256 `EFFDC76F73574FD0D85CD192B354903CB9B48758DFB1F03F376A2AA25B5AD9EB`
  - `upstream-checkout-sessions-create.md` ← <https://docs.stripe.com/api/checkout/sessions/create.md>
    SHA-256 `A8A46C3FD464C4216BB997D929673A54D9D1CBB809F84C31EE0A7D351EA504A9`
  - `upstream-stripe-node-readme.md` ← <https://raw.githubusercontent.com/stripe/stripe-node/master/README.md>
    SHA-256 `9FC17268D2F59487C4AB695558B36C7EFD14D7529BBDBE3699AE487F1D3CC0AA`

## How this project uses it

- SDK `stripe ^23.3.0`, initialised once per request on Workers with the Fetch
  HTTP client (`src/lib/store/stripe.ts` `getStripe()`); key from
  `STRIPE_SECRET_KEY` secret. Hosted Checkout only — no PaymentIntents API, no
  Stripe.js/Elements, no publishable key.
- `src/app/api/checkout/route.ts` server-side calls:
  `coupons.retrieve/create` only when a discount code is present (coupon IDs are
  deterministic, fingerprinted from discount terms), then
  `checkout.sessions.create({ mode:"payment", line_items:[{price_data}],
  automatic_tax:{enabled:true}, shipping_options (US, physical carts),
  discounts?, success_url …/checkout/success?session_id={CHECKOUT_SESSION_ID},
  cancel_url, metadata {cart_id, order_id} })`, redirecting (303) to
  `session.url`. Open sessions are resumed via `sessions.retrieve`, stale ones
  ended via `sessions.expire` — one payable session per cart.
- Prices/tax codes come from D1/settings, never the browser; stock reservation
  and discount holds wrap session creation (`docs/store-operations.md` §4).

## Notes / gaps

- Not used: Payment Links, Customer Portal, subscriptions, SetupIntent,
  direct charges/refunds API (refunds are Dashboard-initiated; see Webhooks notes).
- Stripe Tax requires Tax registrations in the Dashboard or tax computes $0
  despite `automatic_tax` — setup step, not a code setting.
