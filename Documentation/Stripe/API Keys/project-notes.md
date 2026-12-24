# Stripe API keys — project notes

How Stripe's API-key documentation (`upstream-keys.md` and friends) connects to
this codebase. This file is **our** notes; the upstream text itself is in the
`upstream-*.md` files in this folder, unedited.

- **Retrieved:** 2026-12-21
- **Supplied URL:** `https://docs.stripe.com/keys.md?dycon_surface_group=insight_notice&dycon_stable_id=combined_sk_and_rk_insight_api_keys_list`
  (the `dycon_*` query params are Stripe insight/tracking parameters; the
  canonical document is `https://docs.stripe.com/keys.md`.)
- **Applies to:** `A:\patriotronix-site\` store only (see §7 for Meridian).

## 0. Sources saved in this folder

| File | Canonical source | SHA-256 at retrieval |
|---|---|---|
| `upstream-keys.md` | <https://docs.stripe.com/keys.md> | `8BFF987777A15D52CD86B1B9BA95A5E3F46B0FF8B58C96E04E17E88AD058218E` |
| `upstream-keys-best-practices.md` | <https://docs.stripe.com/keys-best-practices.md> | `11F6AAB7E0C69FD60AD2212C2E9A46DEA6BD8F17422E002672FB03C3420D3266` |
| `upstream-permissions-reference.md` | <https://docs.stripe.com/keys/permissions-reference.md> | `137697F4FB7D21DA85049AC5B65A8B8D33EA156152D58CCFAE2CB9DBEE560011` |

To refresh: re-download the `.md` URL, compare hashes / diff, update the date
and hash here. A changed hash with no doc change usually means Stripe edited
the page — treat the new text as authoritative and re-check §4 (permissions).

## 1. TL;DR

- The site is a **server-side-only** Stripe integration: hosted Checkout
  redirect + webhook. It uses **one secret key** (`STRIPE_SECRET_KEY`, accepted
  prefixes `sk_` / `rk_`) and **one webhook signing secret**
  (`STRIPE_WEBHOOK_SECRET`, prefix `whsec_`). There is **no publishable key**
  anywhere in the site — no Stripe.js, Elements, or client SDK.
- Stripe's current recommendation, and the one already adopted in spirit by
  `docs/store-operations.md` ("Use a restricted Stripe key if you can"), is a
  **least-privilege restricted key (`rk_live_…` / `rk_test_…`)** instead of a
  full-access `sk_…`. The code already accepts `rk_` (§3).
- Based on the actual SDK calls in this repo, the candidate minimal permission
  set is **Checkout Sessions: Write** + **Coupons: Write** (§4). Verify in a
  sandbox against request logs before going live — do not grant by template
  alone without checking what the template includes.
- **Never put a real key in this folder, in git, in chat/email, or in the
  Meridian repo.** Local: `.dev.vars` (gitignored). Deployed:
  `wrangler secret put STRIPE_SECRET_KEY`.

## 2. Key inventory for this site

| Credential | Prefix | Where it lives | Used by | Client-exposable? |
|---|---|---|---|---|
| Secret key (full-access) | `sk_test_…` / `sk_live_…` | Sandbox auto-created; live only if deliberately created | Fallback only — prefer restricted (§4) | **No. Server only.** |
| Restricted secret key | `rk_test_…` / `rk_live_…` | Same secret storage as below | **Preferred** `STRIPE_SECRET_KEY` value | **No. Server only.** |
| Publishable key | `pk_test_…` / `pk_live_…` | — | **Not used.** Hosted Checkout needs no client key | Yes, but we have no use for it today |
| Webhook signing secret | `whsec_…` | `STRIPE_WEBHOOK_SECRET` (`.dev.vars` / `wrangler secret put`) | Verifying webhook signatures in `src/app/api/stripe/webhook/route.ts` | **No.** Separate per webhook endpoint **and per mode** (sandbox vs live) |
| Organization key | `sk_org_test_…` / `sk_org_live_…` | — | Not used; single Stripe account. Note `stripeConfigured()` would incidentally pass it (`startsWith("sk_")`), but do not adopt org keys without a code review | No |

Sandbox vs live (upstream §"Sandbox versus live mode"): test and live objects
never mix. A `sk_test_`/`rk_test_` key + sandbox webhook endpoint for
development; swap **both** the API key and create a live webhook endpoint (new
`whsec_…`) when going live. The site currently follows this:
`.dev.vars.example` carries placeholders and checkout stays closed until real
values replace them (`docs/store-operations.md` §2, §4, §11).

## 3. How the site uses the key (code map, verified 2026-12-21)

SDK: `stripe` npm package `^23.3.0` (`package.json`), initialised for
Cloudflare/OpenNext with the Fetch HTTP client — the key is passed once at
client construction, exactly as upstream describes.

| File | What it does with keys |
|---|---|
| `src/lib/store/stripe.ts` | `stripeConfigured(env)` — true only if `STRIPE_SECRET_KEY` is set, not a placeholder, and starts with `sk_` or `rk_`. `webhookConfigured()` — `STRIPE_WEBHOOK_SECRET` starts with `whsec_`. `getStripe()` — `new Stripe(key, { httpClient: Stripe.createFetchHttpClient() })`. `getStripeWebCrypto()` — async SubtleCrypto provider for webhook verification on Workers. |
| `src/lib/store/env.ts` | Declares `STRIPE_SECRET_KEY?` / `STRIPE_WEBHOOK_SECRET?` on `StoreEnv`; secrets arrive via `.dev.vars` locally / `wrangler secret put` deployed. `isPlaceholder()` rejects `placeholder` / `example.com` / `changeme`, so the example values in `.dev.vars.example` (`sk_test_placeholder`, `whsec_placeholder`) keep checkout closed by design. |
| `src/app/api/checkout/route.ts` | The only place making paid API calls, all server-side: `checkout.sessions.create/retrieve/expire`, `coupons.retrieve/create`. Refuses to start unless `stripeConfigured()` and admin `checkout_enabled` are both on. |
| `src/app/api/stripe/webhook/route.ts` | Verifies the raw body against `STRIPE_WEBHOOK_SECRET` (`constructEventAsync`) **before** trusting anything; handles `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`. Handlers are idempotent (Stripe retries). |
| `src/app/admin/page.tsx`, `src/app/admin/settings/page.tsx`, `src/app/store/page.tsx`, `src/app/store/cart/page.tsx` | Call only the boolean checks `stripeConfigured()` / `webhookConfigured()` to show readiness. The key value is **never rendered**. |
| `src/lib/store/orders.ts`, `src/lib/store/types.ts`, `migrations/*` | Store Stripe **object IDs** (`stripe_session_id`, `stripe_payment_intent`) in D1 — these are not credentials and are safe to store/display in admin. |

Notably **absent** (searched 2026-12-21): no `pk_` publishable key, no
`NEXT_PUBLIC_STRIPE_*` var, no Stripe.js/Elements, no `customers.*`,
`subscriptions.*`, `paymentIntents.*`, `charges.*`, `refunds.*`, `products.*`
or `prices.*` SDK calls. Prices are sent inline as `price_data` on the
Checkout Session; refunds are issued from the Stripe Dashboard and only
*observed* via the `charge.refunded` webhook (`docs/store-operations.md` §8).

Data flow:

```
Browser ─POST /api/checkout (server route)─▶ getStripe(STRIPE_SECRET_KEY)
        ─▶ coupons.retrieve/create (only with a discount code)
        ─▶ checkout.sessions.create { automatic_tax, price_data, discounts? }
        ─▶ 303 redirect to hosted Checkout page (card data never touches us)

Stripe ─POST /api/stripe/webhook─▶ verify signature with STRIPE_WEBHOOK_SECRET (whsec_…)
        ─▶ checkout.session.completed → markOrderPaid + fulfilment + email
        ─▶ checkout.session.expired  → cancelPendingOrder
        ─▶ charge.refunded           → restock once + restock alerts
```

## 4. Least-privilege permissions — derived from the code

Upstream rule: grant the fewest permissions the integration needs; Write
includes Read; audit with Dashboard **View request logs** (Workbench) after
testing in a sandbox. Mapping every SDK call in `src/app/api/checkout/route.ts`
through `upstream-permissions-reference.md`:

| SDK call in this repo | API endpoint | Permission code |
|---|---|---|
| `stripe.checkout.sessions.create(...)` | `POST /v1/checkout/sessions` | `checkout_session_write` |
| `stripe.checkout.sessions.retrieve(id)` | `GET /v1/checkout/sessions/{id}` | `checkout_session_read` (covered by Write) |
| `stripe.checkout.sessions.expire(id)` | `POST /v1/checkout/sessions/{id}/expire` | `checkout_session_write` |
| `stripe.coupons.retrieve(id)` | `GET /v1/coupons/{id}` | `coupon_read` (covered by Write) |
| `stripe.coupons.create(...)` | `POST /v1/coupons` | `coupon_write` |

**Candidate minimal set: Checkout Sessions = Write, Coupons = Write.** (In the
Dashboard permission picker these appear as the “Checkout Sessions” and
“Coupons” resources; confirm exact labels when creating the key.)

Explicitly **not** needed by today's code — do not grant without a new code
path: Products/Prices (inline `price_data`), Customers, Subscriptions/Billing,
PaymentIntents/Charges direct API, Refunds (Dashboard-initiated), Tax
Calculations/Transactions direct API (`automatic_tax: true` rides on the
Checkout Session), Balance/Payouts/Transfers/Top-ups, Treasury, Issuing,
Connect, Radar, Identity, API-keys/IAM administration. Several of those are
“elevated risk” upstream (money movement, card issuing, account control,
credential management, sensitive identity data) — a leaked key must not be
able to pay money out or mint new keys.

Caveats / verify in sandbox before live:

1. Run a full test checkout **with a discount code and with an expiring
   session** using a sandbox restricted key scoped as above, then check the
   key's request logs for permission errors (upstream: invalid key →
   invalid-request error; expired key → authentication error; missing
   permission → permission error). Add only what the logs prove necessary.
2. A curated template such as “One-time payments” may grant more than the two
   permissions above (e.g. PaymentIntents/Charges). Prefer **Custom
   permissions** with the table above; if a template is used, record what it
   actually granted here.
3. The webhook route constructs the client but makes no authenticated API
   calls to verify signatures — verification uses the `whsec_…` signing
   secret, not the API key's permissions.

## 5. Access policies — Cloudflare caveat

Upstream recommends attaching an access policy to every live-mode key
(IP allowlist, or Advanced: ASN / country / blocked sources). For this site,
**do not apply the fixed-IP policy type blindly**: the key is used from a
Cloudflare Worker whose egress addresses are not a single fixed IP we control.
An Advanced policy (e.g. allow Cloudflare's ASN + US, block Tor/VPN/proxy
sources) may fit, but the exact ASN/country combination must be verified
against real sandbox request logs first — a wrong policy fails closed and
takes checkout down. Status: **open TODO for the owner before live mode**;
record the chosen policy here once decided.

## 6. Rotation & compromise runbook (site-tailored)

Normal rotation (also proves nobody else is using the key):

1. Stripe Dashboard → API keys → **Rotate key** (old + new both work up to
   7 days grace). Copy the new value immediately — live keys are shown once.
2. `wrangler secret put STRIPE_SECRET_KEY` for the deployed Worker; update the
   local `.dev.vars` the same day. (Never paste the value into this folder,
   git, chat, or email.)
3. Place a sandbox/live test checkout; watch Workbench request logs for the
   **old** key until its volume is zero, then let it expire.

Suspected exposure/compromise (upstream best practices): treat any exposure as
compromise — rotate **immediately** (expire-now if needed), audit request logs
for unauthorised calls, and check orders in D1 against Stripe. Stripe may also
detect and deactivate exposed keys and notify the account owner.

Agent-tagged keys: if an AI agent is ever given Stripe access (e.g. refunds),
create a **separate** agent-tagged restricted key with only that job's
permissions — approval rules then gate sensitive actions behind a designated
reviewer. Never hand an agent the site's checkout key, and never reuse the
site key for a differently-scoped job (upstream: one secret key per service
or use case). Currently: no agent holds a Stripe key for either project.

## 7. Meridian trading bot (`A:\Trading bot`) — not applicable

Verified 2026-12-21: Meridian has **no Stripe dependency and no Stripe keys**
(no `stripe` package in any `package.json`, no SDK imports). The only
`sk_live_…`-shaped strings in that repo are a **fake value in a redaction
test** (`edge/test/push.test.ts`, the push-notification secret-sanitiser test,
plus exact-fingerprint gitleaks ignores for historical copies of that test).
They are not credentials and must never be copied anywhere as if they were.

Rules that follow:

- Do not put this site's `STRIPE_SECRET_KEY` (or any Stripe credential) into
  the Meridian repo, and do not copy Meridian secrets into this site. The two
  projects share infrastructure patterns (Cloudflare) but not credentials.
- If Meridian ever needs payments/subscriptions (out of scope today; the site
  also never implies Meridian trades for a customer), it gets its **own**
  restricted key under its own service — per upstream's one-key-per-service
  rule — and a new topic folder in this library.

## 8. Open questions / TODO before live mode

- [ ] Create live restricted key (`rk_live_…`) with §4 permissions; verify in
      sandbox first via request logs (including discount + session-expire paths).
- [ ] Decide and sandbox-test an access policy (§5), or explicitly accept the
      no-policy risk in writing here.
- [ ] Confirm Dashboard behaviour when the account is created fresh: sandbox
      keys are auto-created full-access; live secret keys must be created
      deliberately. Ensure no `sk_live_…` full-access key is left enabled
      “just in case” — expire what the site does not use.
- [ ] Re-check `stripeConfigured()` prefix logic if key types change
      (e.g. adopting `sk_org_…` organization keys would pass the `sk_` check
      incidentally — review before any such adoption).

## 9. Related upstream docs (not saved here yet)

Saved because the keys doc links to them and §4 depends on them:
`keys-best-practices.md`, `keys/permissions-reference.md`.

Worth adding when the topic comes up: Checkout Sessions API, Coupons API,
Webhooks (`docs.stripe.com/webhooks`), Stripe Tax setup, and the OpenNext
Cloudflare Stripe how-to already cited in `src/lib/store/stripe.ts`.
