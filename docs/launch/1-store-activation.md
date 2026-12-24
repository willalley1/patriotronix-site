# 1 — Store activation (agent SOP)

Goal: from the deployed-but-closed store (deploy log 2026-12-21: 0 active
products, 0 shipping rates, `checkout_enabled = 0`, `from_email = ""`) to a
verified first live order. Companion: `docs/store-operations.md` §§2,4,7,11.

## Step 0 — Preflight

```bash
npm run preflight
npm run tokens:check && npm run typecheck && npm test && npm run build
```

All HTTP checks should PASS (admin Access WARN is fine locally). Fix code/config
issues before touching data.

## Step 1 — Catalog data (owner facts, agent entry)

Source of truth, in order: (a) owner-supplied product sheets/photos/datasheets,
(b) supplier Draft Import (below), (c) nothing else. **Never invent** prices,
stock, specs, weights, origin, HS codes, or compliance claims.

For each product, the admin requires this data standard before `Active`
(drafts may be incomplete):

- description; **5+ specs**; **3+ images**; **datasheet PDF** (R2 `MEDIA` via admin upload)
- per variant: SKU, price, cost, opening stock, weight (g), fulfilment kind, supplier + `supplier_sku` when supplier-fulfilled, `is_digital` for digital-r2 items (0 g allowed)
- `box_contents`, `compatibility_notes`, `country_of_origin`, `hs_code`
- collection assignment (department-aware after migration 0004); featured flag if merchandised

Supplier-fulfilled products: use `/admin/suppliers` **Test Connection**, then
Draft Import from the supplier catalog, then review every imported field
against the supplier's own listing before completing the data standard.
Printful/Printify/Prodigi/Mouser/CJ mechanics: `docs/supplier-adapters.md` +
`Documentation/<Vendor>/API/project-notes.md`. Note Prodigi: adapter is v4.0,
upstream promotes v5 — verify the key works (`sandbox: false` for live) before importing.

Activation order: complete drafts → set Active → assign to a collection →
activate its department in `/admin/departments` (a department with no active
products 404s by design). Verify `/store`, `/<department>`, product page, and
`sitemap.xml` on the store host after each batch.

## Step 2 — Shipping rates

In `/admin/shipping`, add rates whose gram ranges cover every physical
variant's weight (digital-only carts skip shipping). A cart with no covering
rate cannot check out — that is intentional. Use only owner-confirmed carrier
rates; do not copy supplier shipping quotes into customer rates without the
owner's margin decision.

## Step 3 — Stripe, sandbox first (exact sequence)

Restricted-key permissions (least privilege, from
`Documentation/Stripe/API Keys/project-notes.md` §4 — **custom permissions,
not a broad template**): **Checkout Sessions: Write** and **Coupons: Write**.
Nothing else (no Payouts/Transfers/Treasury/Issuing/Connect/API-keys admin).

1. **Sandbox:** Dashboard (sandbox mode) → API keys → create restricted key
   named e.g. `patriotronix-site-checkout-test` with the two permissions above.
   Put its value in local `.dev.vars` as `STRIPE_SECRET_KEY`; create a sandbox
   webhook endpoint `https://patriotronix.com/api/stripe/webhook` with events
   `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`;
   put its `whsec_…` in `.dev.vars` as `STRIPE_WEBHOOK_SECRET`.
   (Or `stripe listen --forward-to localhost:3000/api/stripe/webhook` locally.)
2. In local Admin → Settings: set a test `tax_code` if applicable; enable checkout.
3. **Test matrix (sandbox, card `4242 4242 4242 4242`, future expiry, any CVC):**
   physical order end-to-end; digital-only order (no shipping, download email
   contains the signed link); discount-code order (hold consumed once);
   double-submit/reload resume (reuses open session); cancel at Checkout
   (cart/holds released); session expiry; refund in Dashboard (stock returns
   once, restock alert if configured); out-of-stock after sale.
   Record pass/fail per case in the launch handoff. Check the key's
   Dashboard request logs for permission errors — add nothing the logs don't prove.
4. **Live:** create the live restricted key (same permissions, name
   `patriotronix-site-checkout-live`), then — locally, never in chat/git —
   `wrangler secret put STRIPE_SECRET_KEY`. Create the **live** webhook
   endpoint (same URL/events), `wrangler secret put STRIPE_WEBHOOK_SECRET`.
   Enable Stripe Tax + registrations (Settings → Tax in Dashboard) with the
   owner's real registrations; enable intended payment methods.
5. Confirm no full-access `sk_live_…` key is left enabled unused — expire it.

## Step 4 — Resend

1. Verify the sending domain in Resend (use the SPF/DKIM values Resend shows;
   DNS edits are credentialed-lane work). Never invent DNS values.
2. `wrangler secret put RESEND_API_KEY` (sending key) if not already set.
3. Admin → Settings: set `from_email` on the verified domain + owner notice address.
4. Send a test order receipt + shipping notice; failures must surface in admin
   without losing the order (built-in behaviour — verify, don't assume).

## Step 5 — Flip checkout & verify live

1. Admin → Settings → enable checkout (`checkout_enabled`).
2. `npm run preflight` + one **live** small order (owner-approved test product),
   then refund it once to prove restock. Verify: order in `/admin/orders`,
   stock decremented once, emails arrived, taxes present (non-zero where a
   registration applies), supplier PO flow if supplier-fulfilled.
3. **Rollback:** disable checkout in Admin → Settings. No deploy needed.

## Agent boundaries in this packet

- Agents may: enter owner-supplied data, run imports/drafts, run test orders
  in sandbox, run preflight/tests/builds, prepare DNS/secret *names*.
- Owner/credentialed lane only: creating Stripe/Resend accounts and keys,
  entering key values via `wrangler secret put`, tax registrations,
  carrier rates/margins, approving live go/no-go.
