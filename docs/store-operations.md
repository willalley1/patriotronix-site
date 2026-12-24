# Store operations

How the in-house store runs: Cloudflare D1 + R2, Stripe Checkout and Tax, Resend, Cloudflare
Access and Turnstile. The decision is in `docs/adr/0001-store-without-shopify.md`.

## 1. One-time infrastructure

All commands run from this repo.

```bash
# Database (free tier). Paste the returned id into wrangler.jsonc.
npx wrangler d1 create patriotronix-store

# Media bucket (free tier).
npx wrangler r2 bucket create patriotronix-media

# Apply the schema locally and to the deployed database.
npm run db:migrate:local
npm run db:migrate:remote
```

The D1 binding is `DB`, the R2 binding is `MEDIA` (`wrangler.jsonc`). Local data lives under
`.wrangler/state` and is the owner's local database; do not reset or edit it for previews unless
you intend to change it.

### Migration notes (0001-0003)

- `0001_store.sql` creates the catalog, carts, reservations, orders, inventory audit, suppliers,
  discounts, notify requests, shipping rates, settings and the six empty collection shelves.
- `0002_cart_checkout.sql` links a cart to its single open Stripe Checkout Session.
- `0003_store_complete.sql` adds product data-standard fields (`box_contents`,
  `compatibility_notes`, `country_of_origin`, `hs_code`, `featured`), `orders.discount_code`,
  `bundle_items`, `discount_holds`, `rate_limits` and `analytics_events`. It is additive; existing
  rows get empty defaults / `featured = 0` / no discount code.
- Local: `npm run db:migrate:local` (uses `.wrangler/state`). Remote: export or let D1 Time Travel
  protect the database, then `npm run db:migrate:remote`. Verify with
  `npx wrangler d1 migrations list DB --remote` before applying.
- Existing Active products are not auto-demoted by 0003. Before editing them in the admin, fill
  the new fields or save them as Draft; the admin refuses to save a product as Active until it
  meets the full data standard (description, 5+ specs, 3+ images, datasheet PDF, variant weight,
  box contents, compatibility notes, country of origin and HS code).

## 2. Secrets and settings

Copy `.dev.vars.example` to `.dev.vars` for local development (it is gitignored), then set the
same secret names on the deployed Worker with `wrangler secret put <NAME>`:

| Name | Kind | Where it comes from |
|---|---|---|
| `STRIPE_SECRET_KEY` | secret | Stripe dashboard, test mode first (`sk_test_…`) |
| `STRIPE_WEBHOOK_SECRET` | secret | The webhook endpoint's signing secret (`whsec_…`) |
| `RESEND_API_KEY` | secret | Resend API key (`re_…`) |
| `ACCESS_TEAM_DOMAIN` | secret/var | Cloudflare Zero Trust team domain (`https://<team>.cloudflareaccess.com`) |
| `ACCESS_AUD` | secret/var | Access application AUD tag |
| `TURNSTILE_SECRET_KEY` | secret | Cloudflare Turnstile secret for server verification |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | public | Cloudflare Turnstile site key |
| `MERIDIAN_API_ORIGIN` | var | Optional; defaults to `https://meridian.patriotronix.com` |
| `NEXT_PUBLIC_SITE_ORIGIN` | public | Public origin for Stripe URLs and restock links |
| `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` | public | Optional Cloudflare Web Analytics beacon token |
| `NEXT_PUBLIC_PUBLIC_RECORD` | public switch | Keep `off` until prerequisites below exist |
| `NEXT_PUBLIC_WAITLIST_ENABLED` | public switch | Keep `off` until prerequisites below exist |
| `NEXT_PUBLIC_CONTACT_FORM_ENABLED` | public switch | Keep `off` until prerequisites below exist |

`ADMIN_DEV_EMAIL` is local-only: in `next dev`, and only while Access is unconfigured, it stands
in for an Access identity. It is ignored in a production build, so it cannot open the admin on a
deployed Worker.

`NEXT_PUBLIC_*` values are public and are read at build time for client bundles and at runtime on
the server. Set them in the build environment (for example the CI/`cf:build` environment or
`.env.production`) before building for deployment, and in `.dev.vars` for local previews. Secrets
are never placed in `.env.example` or committed.

## 3. Cloudflare Access (admin login)

1. Zero Trust dashboard -> Access -> Applications -> Add an application, self-hosted.
2. Hostname: the site domain, path `/admin` (a preview hostname can get its own app if wanted).
3. Policy: allow the owner's email (or an identity provider group).
4. Copy the AUD tag and team domain into the Worker secrets above.

The Worker verifies `Cf-Access-Jwt-Assertion` (RS256, issuer, audience) on every admin request.
Access protects a hostname; the JWT check is what protects `/admin` on `workers.dev`.

## 4. Stripe

1. Create the account, add business details and a bank account.
2. Test mode first: copy the secret key into `.dev.vars`.
3. Developers -> Webhooks -> Add endpoint:
   - URL: `https://patriotronix.com/api/stripe/webhook`
   - Events: `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`
   - Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.
4. Tax: enable Stripe Tax and add registrations (Settings -> Tax). Without registrations Stripe
   computes $0 tax even though the session requests it.
5. Enable the payment methods you want (cards are on by default; ACH and wallets are optional).
6. When ready, swap the test keys for live keys and create a live webhook endpoint.

Test a checkout with card `4242 4242 4242 4242`, any future expiry and any CVC. Stripe CLI
(`stripe listen`) can forward webhooks locally.

Checkout behavior implemented in this repo:

- Stock is held per cart while a Checkout Session is open; a cart's own hold is excluded from its
  own availability, so resuming an open checkout is not blocked by itself. Reservations last 30
  minutes; a double submit reuses or replaces the open session instead of creating two payable
  sessions.
- Discounts reserve one use in `discount_holds` at checkout with an atomic guarded insert; the use
  is consumed once when payment completes and released on cancel/expiry. Stripe coupon ids include
  a fingerprint of the discount terms, so changing a discount creates a fresh coupon.
- Paid orders decrement stock once (`stock_committed`); refunds return stock once (`restocked`).
  Bundles move component stock on sale and refund, never the bundle variant's own stock.
- Stripe webhook failures are mapped to safe responses; raw signatures are verified before trust.

## 5. Resend

1. Create the account and verify the sending domain (DNS records in Cloudflare).
2. Put the API key in `RESEND_API_KEY`.
3. In Admin -> Settings set the **from** address (must be on the verified domain) and the owner
   address for order notices.

Order receipts, shipping notices, supplier POs and restock alerts go through Resend. Failures are
reported in the admin but never lose an order. Restock alerts send one email per waiting address
when its variant becomes available again, set `notified_at`, and leave failed sends pending for a
later stock change (they are retried when stock changes again, not on a separate cron).

## 6. Turnstile

1. Create a Turnstile widget for the production site origin and any local test origin.
2. Put the site key in `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (public/build-time).
3. Put the secret in `TURNSTILE_SECRET_KEY` (`wrangler secret put` / `.dev.vars`).
4. Without a real secret, verification is skipped so local development and closed forms work; the
   restock notify form still has a hashed-IP fixed-window rate limit in D1 (`rate_limits`) that
   requires no key.

## 7. First store setup

1. Open `/admin` (through Access, or with `ADMIN_DEV_EMAIL` in local dev).
2. Settings: from email, owner email, optional tax code (for example `txcd_99999999`).
3. Shipping: add at least one rate with a weight range that covers the first product (grams).
4. Products: create a product, 5+ specs, variants (SKU, price, cost, opening stock, weight,
   fulfilment), 3+ images and a datasheet PDF, plus box contents, compatibility notes, country of
   origin and HS code. Set it Active only when all are present.
5. Suppliers: add any supplier-fulfilled variant's supplier.
6. Bundles (optional, only with real stock and a real price): `/admin/bundles`, pick the variant
   customers buy as the bundle, add stocked component variants and quantities. Do not create
   sample bundle products. A bundle variant's availability is derived from component stock.
7. Discounts (optional): `/admin/discounts`. Set `max_uses` if the code is limited; holds are
   tracked per pending order.
8. Check the overview checklist, then turn on **checkout** in Settings.
9. Place a test order end to end, including a refund, before advertising the store.

## 8. Daily operations

- **Orders:** `/admin/orders`. Paid orders show buyer, address, items and totals.
- **Self-fulfilled:** buy the label (Pirate Ship / USPS), then enter carrier and tracking in the
  order; the buyer gets a shipping email.
- **Supplier-fulfilled (dropship):** create the purchase order on the order, then email it from the
  PO row. Record tracking when the supplier replies.
- **Refunds:** refund in the Stripe dashboard. The `charge.refunded` webhook marks the order
  refunded and returns stock exactly once (full refunds only), including component stock for
  bundles. A restock alert may send for waiting addresses after stock returns.
- **Stock:** `/admin/inventory` is the only place to change stock for an existing variant. Every
  change is an audited delta in `inventory_movements` with the admin email as actor. The product
  editor shows existing stock read-only and ignores submitted stock values; opening stock is used
  only when a variant is first created. This prevents a product edit from overwriting a sale.
- **Discounts:** `/admin/discounts`. Codes are validated in D1 and mirrored to a versioned Stripe
  coupon at checkout; `used` increases once on payment.
- **Notify list:** buyers can ask for one restock email per variant. Pending and sent rows live
  in D1 `notify_requests`; `notified_at` prevents duplicate sends. There is no separate notify
  admin page yet.

## 9. Storefront behavior

- `/store` and the home shelf read D1 per request. With no products they show an honest empty
  state and no hard-coded launch counts.
- Collections show brand/price/in-stock filters, sort (featured, newest, price low/high) and
  24-per-page paging all in URL query parameters, so views are server-rendered and shareable.
- Product pages require the data standard to be Active; drafts and archived products stay hidden.
  Product pages show box contents, compatibility notes, shipping/returns draft note, supplier of
  record, country of origin, HS code, datasheet if supplied, live availability, bundle components
  (if a bundle) and Product JSON-LD.
- Sold-out variants show a restock notify form instead of a buy button. The notify form includes
  Turnstile when configured and is rate-limited (hashed daily IP bucket).
- Cart holds and bundle availability are computed live; checkout stays closed until payments and
  settings are configured. Cart errors return to `/store/cart` with a readable message.

## 10. Cookieless analytics and retention

- First-party events are allow-listed in `src/lib/analytics-shared.ts`: `waitlist_view`,
  `waitlist_submit`, `waitlist_confirm`, `store_product_view`, `notify_submit`, `contact_submit`,
  `checkout_handoff`. `POST /api/events` accepts JSON up to 2 KB, ignores unknown event names,
  sanitizes the path (strips query/fragment), reduces referrer to a host and UTM values to short
  tokens, and rate-limits by a daily hash of the IP. No email, name, free text, full URL or raw IP
  is stored.
- `analytics_events` rows are kept for **90 days**; `cleanupOldAnalytics(db)` deletes older rows.
  The scheduled `.github/workflows/analytics-cleanup.yml` (weekly) runs the same DELETE remotely
  (`created_at < now - 90 days`, epoch ms, on the `created_at` index) — it needs the
  `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` repo secrets and skips with a notice until
  they are set.
- Cloudflare Web Analytics is loaded only when `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` is configured;
  it is cookieless. The only first-party cookie in the store is the essential HTTP-only cart cookie
  (`ptrx_cart`, 30 days).
- There is no analytics admin page yet; query `analytics_events` directly or add one later.
  Events and cleanup are server-side only, and no endpoint returns stored personal data.

## 11. Closed switches and exact switch-on steps

No switch below is enabled by this repo. Keep them closed until every prerequisite is true.
Agent-executable step packets (with owner inputs named): `docs/launch/1-store-activation.md`,
`docs/launch/2-feature-switches.md`; run `npm run preflight` before flipping anything.

### Checkout (`settings.checkout_enabled`)

1. Complete sections 3-6 above with real values.
2. Confirm D1 migrations 0001-0005 are applied remotely and the D1 id in `wrangler.jsonc` is real
   (done at the 2026-12-20/21 deploys — verify with `wrangler d1 migrations list DB --remote`).
3. Add at least one active shipping rate in `/admin/shipping` and a verified `from_email` plus
   owner email in `/admin/settings`.
4. Add real products that meet the full data standard (do not invent prices or stock).
5. Place a test order in Stripe test mode including refund and restock, then switch to live keys
   and a live webhook endpoint.
6. In `/admin/settings`, enable checkout.

### Restock alerts and Turnstile

1. Verify the Resend sending domain and set `RESEND_API_KEY` plus Admin from email.
2. Create a Turnstile widget for the site origin; set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` in the
   build environment and `TURNSTILE_SECRET_KEY` as a Worker secret.
3. Rebuild/ redeploy. Existing notify rows remain pending until stock becomes available.

### Waitlist (`NEXT_PUBLIC_WAITLIST_ENABLED=on`)

1. Meridian's edge Worker must have `POST /api/waitlist` live with strict payload
   `{email, consent: true, turnstile_token, notes?}`, CORS for `https://patriotronix.com` and
   `https://www.patriotronix.com`, Turnstile verification and double opt-in confirmation email.
2. Confirm the confirmation redirect target `/waitlist/confirm` and its purge/retention behavior
   (unconfirmed rows purged after 30 days).
3. Set `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
4. Set `NEXT_PUBLIC_WAITLIST_ENABLED=on` in the build environment, rebuild and deploy. The mobile
   capture bar turns on only with this flag.
5. Test every state: validation errors, Turnstile failure, rate limit, 503 email down, double
   opt-in success and expired confirmation link. Until then the site shows "Nothing is being
   collected yet."

### Contact form (`NEXT_PUBLIC_CONTACT_FORM_ENABLED=on`)

1. Meridian's edge Worker must have `POST /api/contact` live with strict payload
   `{email, name?, subject?, message (10-4000), turnstile_token}`, CORS and rate limiting.
2. Confirm the 24-month retention and privacy routing.
3. Set the Turnstile keys as above and `NEXT_PUBLIC_CONTACT_FORM_ENABLED=on` in the build
   environment, then rebuild and deploy. Until then email is the working route.

### Public-record panel (`NEXT_PUBLIC_PUBLIC_RECORD=on`)

1. Confirm `GET https://meridian.patriotronix.com/api/public/status` exists in production and
   returns the strict envelope (`ok`, `status`, optional `message`, `mode`, `disclaimer`). The site
   fetches server-side only via `/api/public-record`; browser CORS is not needed.
2. Confirm the strict schema matches the live response (mode record, 1800 s minimum delay, strict
   data allow-list) by running `npm test` and a preview against the real endpoint.
3. Get counsel sign-off for the Meridian page and claims; keep `/meridian` noindex until then.
4. Set `NEXT_PUBLIC_PUBLIC_RECORD=on` in the build environment, rebuild and deploy. The panel
   polls at most once per minute, pauses when hidden or off-screen, renders `pre_live` with the
   approved date (or "to be announced"), `live` fields verbatim, and `unavailable` with no
   numbers. Keep the Signal Board on fixtures and its illustrative overlay regardless.

### Legal and Meridian indexing

Full packet: `docs/launch/3-legal-and-indexing.md`. Summary:

1. `npm run legal:todo` generates the counsel checklist; counsel fills every `[TO CONFIRM]` field
   and approves all six drafts plus the claims register. Record sign-off in
   `docs/launch/legal-signoff-record.md` (template in the packet).
2. Agents apply counsel's values verbatim and confirm `npm run legal:check` passes (no markers left).
3. Set `NEXT_PUBLIC_LEGAL_INDEXED=on` in the **build** environment and rebuild/redeploy. The gate
   (`src/lib/indexing.ts`) flips robots metadata, DRAFT labels and sitemap inclusion for
   `/legal/**` + `/meridian` together — no per-page `robots` edits. Preview hosts stay noindex
   via `src/proxy.ts` regardless. Rollback: build with the var off.
4. Until then this repo keeps all legal pages and `/meridian` noindex and out of the sitemap by default.

### Cookieless analytics (optional CF beacon)

1. First-party events already record when visitors trigger tracked actions; no token needed.
2. Create a Cloudflare Web Analytics site for patriotronix.com, copy the token into
   `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` in the build environment, rebuild and deploy.
3. Optionally schedule `cleanupOldAnalytics` (90-day retention) as an ops cron.

## 12. Backups and limits

- D1 Time Travel keeps 7 days of history on the free plan.
- Nightly export: `.github/workflows/backup.yml` (when configured) runs `wrangler d1 export` and
  stores the dump in R2. It needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repo secrets.
- Free limits: Workers 100k requests/day and 10 ms CPU; D1 5M rows read and 100k written per day,
  5 GB; R2 10 GB, 1M Class A and 10M Class B operations; Resend 3,000 emails/month, 100/day.
  Workers Paid is $5/month if CPU becomes the limit.
- Storefront pages are dynamic but each request is a small set of indexed D1 reads; only cart,
  checkout, notify, webhook, events and admin actions write.

## 13. Security notes

- No card data touches this app: Stripe Checkout is hosted.
- The webhook verifies the raw-body signature before trusting anything.
- Admin actions all call `requireAdmin()` first and validate FormData with zod. Stock on existing
  variants is never written by the product editor.
- Prices are always read from D1, never from the browser.
- Bundle membership is validated by the admin action (no self-inclusion, no nested bundles, no
  duplicate components).
- Turnstile is verified server-side when configured; notify endpoints are fixed-window rate
  limited using a daily IP hash (no raw IP stored).
- Analytics accepts only allow-listed event names and sanitized fields; no PII is accepted.
- Use a restricted Stripe key if you can; never commit secrets.
- `public/_headers` covers static assets only; HTML security headers are set in `next.config.ts`.
