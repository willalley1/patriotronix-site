# ADR 0001: run the store in-house instead of Shopify

- **Status:** Accepted (owner decision, 2026-12-10)
- **Supersedes:** the Shopify decisions in `meridian-trading/docs/website/patriotronix-website-plan.md`
  §2 (store engine), §8.1 (division of responsibility) and §11 (commerce data / database / files).
- **Related:** `docs/store-operations.md`, `migrations/0001_store.sql`.

## Context

The approved website plan used Shopify for product records, inventory, payments, tax and
fulfilment, with this site as a headless storefront. The owner asked for the store to be fully
functional without an outside commerce platform, on free infrastructure where possible.

Two constraints cannot be designed away:

1. Card payments always carry a per-transaction fee from a regulated processor. There is no free
   card processing. Stripe has no monthly fee: 2.9% + 30c for domestic cards, ACH 0.8% capped at $5
   (stripe.com/pricing, checked 2026-12-10).
2. Dropshipping means an outside supplier ships. What can be provider-free is the workflow: the
   admin records suppliers, emails purchase orders and stores tracking.

## Decision

Replace Shopify with a commerce layer inside this Next.js app on Cloudflare Workers:

- **D1** for catalog, inventory, carts, reservations, orders, suppliers, purchase orders and
  discounts.
- **R2** for product images, datasheets and database exports.
- **Stripe Checkout** (hosted) plus **Stripe Tax** for payment and tax. Stripe is a payment
  processor, not a storefront: it holds no catalog.
- **Resend** for transactional email.
- **Cloudflare Access** for admin identity, with the JWT verified in the Worker.
- Admin at `/admin` for products, variants, specs, media, inventory, orders, suppliers,
  purchase orders, discounts, shipping rates and settings.

## Consequences

- No monthly platform fee. Stripe's percentage, postage, inventory and tax remain real costs.
- The owner is the merchant of record: chargebacks, sales tax registration, refunds and shipping
  promises are ours. Shopify used to carry part of that.
- Free-tier limits apply (Workers 100k requests/day and 10 ms CPU; D1 5M reads and 100k writes a
  day; R2 10 GB; Resend 3,000 emails/month). Workers Paid is $5/month if CPU becomes the limit.
- Fulfilment supports self-shipped orders and manual supplier-direct orders. Automated
  dropshipping integrations are deliberately out of scope.
- Checkout remains Stripe-hosted, so card data never touches this app (SAQ A).
