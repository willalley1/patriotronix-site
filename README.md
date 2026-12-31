# Patriotronix site

The standalone marketing and commerce site for **patriotronix.com**. It is a separate repo from
`meridian-trading`; the plan it is built from lives there at
`docs/website/patriotronix-website-plan.md`.

Local checkouts on the owner's machine: this repo at `A:\patriotronix-site`, Meridian at
`A:\Trading bot`. The Meridian path has a space in it, so quote it in every command.

Next.js 16 (App Router) · React 19 · Tailwind 4 for layout · CSS Modules for the design system.

Files under `docs/` and `Documentation/` are private working notes. This README and the code mention
them, but they are not in the public repository.

## Run

```bash
npm install
npm run dev          # http://127.0.0.1:3000
npm run tokens:check
npm run typecheck
npm test             # vitest: store, Meridian, forms, analytics, admin and route tests
npm run test:proxy   # node:test for the host / indexing proxy
npm run build
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, `tokens:check`, `typecheck`, both test suites and `build` on every pull request
and every push to `main`, so token drift fails there instead of shipping silently. This repository is public, and so are its
workflow logs: never print customer data, signed URLs or secrets in a workflow.

`DEV_ALLOWED_ORIGIN` (comma-separated) is only needed when the dev server is previewed through a
hostname other than localhost. Public switches live in `.env.example`; server secrets live in
`.dev.vars.example`. Both are listed below.

## Cloudflare Workers preview

The site builds for Cloudflare Workers through `@opennextjs/cloudflare` (plan §11). The Worker
config is `wrangler.jsonc`, the adapter config is `open-next.config.ts`.

```bash
npm run cf:build     # next build, then the Worker bundle in .open-next/
npm run cf:preview   # build, then wrangler dev (prints its URL; normally port 8787)
npm run cf:deploy    # build, then wrangler deploy - needs a Cloudflare login
```

`wrangler.jsonc` names the Worker `patriotronix-site`, binds D1 as `DB` and R2 as `MEDIA`, and
carries the real D1 id: the `patriotronix-store` database exists with migrations 0001–0005 applied
remotely (the deploy log is private; local development uses the `.wrangler/state` copy). Production
hosts are the custom domains in `wrangler.jsonc` (`patriotronix.com`, `www`, `store.`); the
`workers.dev` preview stays available and noindexed.

The storefront, home shelf, product and collection pages, catalog search, checkout, webhook,
public-record route, events route and admin pages are request-time dynamic (`await connection()`).
There is still no ISR incremental cache: add `incrementalCache` (R2) and the queue to
`open-next.config.ts` only when a page starts revalidating. Worker Free limits are 100k
requests/day and 10 ms CPU per invocation; D1 and R2 have their own free quotas (see
`docs/store-operations.md`). The storefront stays cheap by using indexed D1 reads per request.

A host that starts with `www.` is 301-redirected to the apex (the same path and query) before
any other host check. Only `patriotronix.com` and `www.patriotronix.com` may be indexed, and the
redirect means the www host never serves a page. Every other host — the workers.dev preview URL
included — gets `X-Robots-Tag: noindex, nofollow` from `src/proxy.ts`, so a preview cannot be
crawled or compete with the real site. Do not add a preview host to that allowlist.

Next 16 runs `proxy.ts` on the Node runtime, which the adapter still marks experimental. The header
is checked against the built Worker, so re-check it after upgrading Next or the adapter:
`npm run cf:preview`, then `curl -sI -H 'Host: preview.example' http://localhost:8787/`.

CI runs `npm run cf:build` and then `wrangler deploy --dry-run` as a separate job. It has no
Cloudflare credentials and deploys nothing; it proves the Worker bundle builds and that
`wrangler.jsonc` parses and resolves its assets.

## Store (in-house on D1 + R2 + Stripe, no Shopify)

The store is part of this app: D1 for the catalog, inventory, carts, discounts, orders and
cookieless events; R2 for images and datasheets; Stripe Checkout + Tax for payment; Resend for
email; Cloudflare Access for the admin. The decision and its trade-offs are in
`docs/adr/0001-store-without-shopify.md`; setup, migration notes and daily operation are in
`docs/store-operations.md`.

```bash
npm run db:migrate:local     # apply migrations 0001-0006 to the local D1
npm run db:migrate:remote    # apply them to the deployed database
npm run dev                  # /store is empty until /admin adds products
```

Migration `0003_store_complete.sql` adds the product data-standard fields
(`box_contents`, `compatibility_notes`, `country_of_origin`, `hs_code`, `featured`), the order
discount snapshot (`orders.discount_code`), `bundle_items`, `discount_holds`, `rate_limits` and
`analytics_events`. It is additive and safe on existing rows; existing Active products keep their
status until edited, and any edit must then meet the full data standard. Back up or export D1
before the remote migration; local data is under `.wrangler/state` and must not be changed unless
you intend to migrate it.

What the store does now:

- **Data standard before Active:** description, 5+ specs, 3+ images, datasheet PDF, variant
  weight, box contents, compatibility notes, country of origin and HS code. Draft and Archived
  products may be incomplete.
- **Stock safety:** existing variant stock is read-only in the product editor; stock moves through
  `/admin/inventory` (audited deltas) or paid orders/refunds. A cart's own checkout hold is not
  counted against it, so resuming checkout works.
- **Discounts:** atomic `max_uses` holds per pending order, one consumption on payment, release
  on cancel/expiry, and versioned Stripe coupon ids so changed terms never reuse a stale coupon.
- **Bundles:** `/admin/bundles` attaches stocked component variants to a bundle variant. Bundle
  availability is derived from component stock; sales consume and refunds return component stock.
- **Restock alerts:** the notify form is Turnstile-checked and rate-limited when keys exist. When
  a variant becomes available and Resend is configured, each waiting address gets one email and
  `notified_at` is set; failed sends stay pending for a later stock change.
- **Storefront:** `/store` and the home shelf read D1 with honest empty states; collection pages
  filter by brand, price and in-stock, sort featured/newest/price and page 24 per URL query;
  product pages show box contents, compatibility, shipping/returns draft note, supplier of record,
  country of origin, HS code, Product JSON-LD and share metadata.
- **Discovery and capture:** header cart link, command palette (pages, collections, products),
  404 search, `/store/search`, and the mobile capture bar only when the waitlist switch is on.
- **Analytics:** cookieless, allow-listed events (`waitlist_view`, `waitlist_submit`,
  `waitlist_confirm`, `store_product_view`, `notify_submit`, `contact_submit`,
  `checkout_handoff`) go to `/api/events` with path sanitized, host-only referrer and short UTM
  tokens. No email, name, free text or full URL is stored. Rows are deleted after 90 days;
  Cloudflare Web Analytics is loaded only when `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` is set.

## Meridian, forms and closed switches

The Signal Board stays on fixtures with its permanent `ILLUSTRATIVE — NOT CONNECTED TO ANY VENUE`
overlay. Path A from `docs/signal-board-meridian-wiring.md` adds the typed Meridian client
(`src/lib/meridian.ts`), the server-side `/api/public-record` route and the `PublicRecordPanel`
under the board on `/meridian`.

Every switch is off unless it is exactly `"on"` (or, for checkout, enabled in Admin -> Settings
with Stripe configured):

| Switch | Default | What must be true before switching on |
|---|---|---|
| `NEXT_PUBLIC_WAITLIST_ENABLED` | off | Meridian's `POST /api/waitlist`, CORS for the two site origins, confirmation email, Turnstile site key/secret and rate limiting are live. |
| `NEXT_PUBLIC_CONTACT_FORM_ENABLED` | off | Meridian's `POST /api/contact`, matching CORS, Turnstile and rate limiting are live. |
| `NEXT_PUBLIC_PUBLIC_RECORD` | off | Production `GET https://meridian.patriotronix.com/api/public/status` exists and returns the strict envelope; counsel has approved the Meridian page. |
| Store `checkout_enabled` setting | off | Stripe keys/webhook, shipping rates, tax registrations, verified Resend sender and a test order are done. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` | empty | Cloudflare Turnstile widget is created for the production site origin. |
| `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` | empty | Cloudflare Web Analytics token exists; cookieless events already work without it. |
| `NEXT_PUBLIC_LEGAL_INDEXED` | off | Counsel sign-off recorded in `docs/launch/legal-signoff-record.md`; all `[TO CONFIRM]` fields filled (`npm run legal:check` passes). See `docs/launch/3-legal-and-indexing.md`. |

Switch-on steps and exact local/remote variable placement are in `docs/store-operations.md`.
The waitlist and contact forms are not enabled by this repo; until Meridian's routes, CORS and
email exist, the site shows the closed or email-first state and collects nothing. With
`NEXT_PUBLIC_PUBLIC_RECORD` off, `PublicRecordPanel` renders nothing and the Meridian page is
unchanged. The public-record route maps upstream 4xx/5xx, timeouts, invalid JSON and schema
mismatches to `{ state: "unavailable" }` with `Cache-Control: no-store`; pre-live displays the
approved "date to be announced" wording and no numbers.

`NEXT_PUBLIC_*` values are public and read at build time for client bundles and at runtime on the
server; set them in the build environment for deployed builds (or `.env.production`), and in
`.dev.vars` for local previews. `TURNSTILE_SECRET_KEY` and other secrets are runtime Worker
secrets (`wrangler secret put`), never committed.

## Design tokens come from Meridian

`src/app/meridian-tokens.css` is **generated**. It is Meridian's
`shared/design-tokens/tokens.css` at a pinned commit, and `tokens/meridian.lock.json` records the
commit and the SHA-256.

```bash
MERIDIAN_REPO="A:/Trading bot" \
MERIDIAN_COMMIT=$(git -C "A:/Trading bot" rev-parse HEAD) \
npm run tokens:sync

npm run tokens:check   # exits 1 if the local copy drifts
```

`MERIDIAN_REPO` is any Meridian checkout; `.gitattributes` pins LF so the hash in
`tokens/meridian.lock.json` matches on every clone, Windows included. The default share image in
`src/lib/og-image.tsx` mirrors the generated palette values; update both together if tokens change.

Rules:

- Never edit `meridian-tokens.css` by hand.
- Never add a site-only token. Tokens are a contract; ask Meridian for a new one (plan §4.3).
- Bumping the pin is a deliberate commit: run `tokens:sync`, review the CSS diff, commit both the
  CSS and the lock.

Fonts are self-hosted through `next/font/google`; `globals.css` only re-points Meridian's
`--font-family-*` stacks at the generated families.

## Routes

| Route | State |
|---|---|
| `/` | Homepage: three arms, Meridian strip, live D1 store shelf, services, capture |
| `/meridian` | Story, illustrative Signal Board, gated public-record panel, process, safety, engineering, FAQ, gated waitlist. Indexed as a pre-launch teaser |
| `/software` | Six service lines, process, engagements, the Meridian build |
| `/software/*` | One page per service line; copy in `src/lib/services.ts` |
| `/store` | Storefront from D1: collections, featured/latest stock, trust row, honest empty state |
| `/store/collections/[handle]` | Collection browse: URL filters (brand, min/max price, in stock), sort and 24-per-page paging |
| `/store/products/[handle]` | Product detail: gallery, variants, stock, box, compatibility, specs, facts, supplier, shipping/returns draft note, datasheet, notify, Product JSON-LD |
| `/store/search` | Server-rendered catalog search |
| `/store/cart` | Cart, discount code, availability and checkout handoff when checkout is open |
| `/checkout/success`, `/checkout/cancel` | Post-checkout confirmation lookup and cancelled state |
| `/api/search` | Product and collection search for the command palette |
| `/api/events` | Cookieless allow-listed event sink (204, rate-limited, no PII) |
| `/api/public-record` | Server-side Meridian status proxy; narrowed, 30 s cache only when live/pre-live |
| `/api/checkout`, `/api/stripe/webhook` | Checkout session creation and signed webhook |
| `blog.patriotronix.com` | Public blog host. Apex `/blog/**` 301s here |
| `/blog` | Internal blog index; served at `/` on the blog host |
| `/blog/[slug]` | One published entry, Markdown renderer, OG cover when set |
| `/blog/rss.xml` | RSS of published entries; `/rss.xml` on the blog host |
| `/admin` | Access-protected back office: products, bundles, orders, inventory, suppliers, POs, discounts, shipping, settings, blog |
| `/admin/blog` | Access-protected blog editor: drafts, media upload, preview, publish |
| `/api/blog/posts` | Muse API: list and create drafts (Bearer `BLOG_API_TOKEN`) |
| `/api/blog/posts/[slug]` | Muse API: update a draft |
| `/api/blog/posts/[slug]/publish` | Publish. Muse is refused unless `BLOG_MUSE_PUBLISH=on` |
| `/api/blog/media` | Muse API: upload image, video or audio; returns a URL |
| `/about` | Principles and boundaries; live claims only |
| `/contact` | Email-first route; contact form gated off by default |
| `/legal` | Index of the six draft documents plus this index; all pending counsel, noindex |
| `/legal/privacy` | Privacy draft (includes CCPA/CPRA section `#ccpa`) |
| `/legal/terms` | Website terms draft |
| `/legal/store` | Terms of sale draft |
| `/legal/accessibility` | Accessibility statement draft |
| `/legal/meridian` | Meridian disclosure draft |
| `/legal/claims` | Claims register draft |
| `/waitlist/confirm` | Double opt-in landing page for Meridian's redirect |
| `/sitemap.xml` | Dynamic from active products and collections; apex pages from `src/lib/pages.ts`; legal drafts excluded |
| `/opengraph-image`, `/twitter-image` | Generated default 1200×630 share image (store pages and fallback) |

## SEO and indexing

The sitemap is generated per request from active products and collections; if D1 is unavailable it
falls back to the base public routes. Every `/legal` page is `noindex` and stays out
of the sitemap until counsel approves it. `/meridian` is indexed ahead of counsel's review (owner's
decision, 2026-12-22); `/legal`, `/legal/claims` and `/legal/meridian` say so, so change their wording
with it.

`src/lib/pages.ts` holds the title, description, `indexed` setting and preview image of every apex
page. The robots tag, the sitemap and the link preview are all built from it. Preview images are
committed in `public/og/` and repeat the page's kicker and heading; after changing those in
`pages.ts`, run `npm run og:build` (Node 22.18+, downloads two fonts) and commit the PNGs.
`robots.txt` blocks nothing, because a crawler has to fetch a page to see its `noindex`.

Root metadata includes Organization JSON-LD,
canonical handling, Open Graph/Twitter metadata and the default share image; product pages add
Product JSON-LD with live variants and offers. The workspace preview hosts are noindex through
`src/proxy.ts`.

## Deliberately not wired yet (outside this repo)

- **Waitlist form:** needs Meridian's Worker route, CORS and confirmation email.
- **Contact form:** same dependency; email remains the working route.
- **Public record feed:** Meridian's production status route must be confirmed; the panel stays
  off until then. Path B (live board) still needs an owner decision and Meridian payload changes.
- **Store payments:** checkout stays closed until Stripe keys, shipping rates, tax registrations,
  Resend sender and a live test order are configured. No products, prices, stock or bundles exist
  until the owner enters real data in `/admin`.
- **Legal indexing:** pending counsel sign-off.

## Claims

No performance figures before live trading. No client names without permission. No hard-coded
launch counts, no stale "opens soon" stock copy and no unapproved returns promise. No placeholder
cards: the proof section on `/` and the client examples on `/software` stay off the site until the
owner supplies approved facts and permission. The Signal Board carries a permanent
`ILLUSTRATIVE — NOT CONNECTED TO ANY VENUE` overlay and must keep it. `/legal/claims` is the
working claims register.

## License

The code is under the [MIT License](LICENSE). The brand, site content, design tokens and documents
are not; see [NOTICE.md](NOTICE.md).
