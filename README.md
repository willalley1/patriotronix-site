# Patriotronix site

The standalone marketing and commerce site for **patriotronix.com**. It is a separate repo from
`meridian-trading`; the plan it is built from lives there at
`deliverables/patriotronix-website-plan.md`.

Local checkouts on the owner's machine: this repo at `A:\patriotronix-site`, Meridian at
`A:\Trading bot`. The Meridian path has a space in it, so quote it in every command.

Next.js 16 (App Router) · React 19 · Tailwind 4 for layout · CSS Modules for the design system.

## Run

```bash
npm install
npm run dev          # http://127.0.0.1:3000
npm run typecheck
npm run build
```

CI (`.github/workflows/ci.yml`) runs `npm ci`, `tokens:check`, `typecheck` and `build` on every push
and pull request, so token drift fails there instead of shipping silently.

`DEV_ALLOWED_ORIGIN` (comma-separated) is only needed when the dev server is previewed through a
hostname other than localhost. See `.env.example`.

## Cloudflare Workers preview

The site builds for Cloudflare Workers through `@opennextjs/cloudflare` (plan §11). The Worker
config is `wrangler.jsonc`, the adapter config is `open-next.config.ts`.

```bash
npm run cf:build     # next build, then the Worker bundle in .open-next/
npm run cf:preview   # build, then wrangler dev (prints its URL; normally port 8787)
npm run cf:deploy    # build, then wrangler deploy - needs a Cloudflare login
```

`wrangler.jsonc` names the Worker `patriotronix-site`; the first deploy publishes
`https://patriotronix-site.<account>.workers.dev`. A custom domain is attached later, not by this
repo (plan §12).

The Worker runs on the **Workers Free plan** and is deployed at
`https://patriotronix-site.49s9tsx44g.workers.dev`. Only free features are used: no R2 bucket, no
Queues, no Durable Objects and no Worker Builds. Every page is prerendered, so the adapter needs no
incremental cache; add R2 plus a queue to `open-next.config.ts` only when a page starts revalidating
(OpenNext then also wants a `WORKER_SELF_REFERENCE` binding). Free-plan limits are 100k requests/day
and 10 ms CPU per invocation, so keep server work per request small: `/waitlist/confirm`
(`Cache-Control: private`) is the only request-time render, and it must stay a lookup plus a render.

Only `patriotronix.com` and `www.patriotronix.com` may be indexed. Every other host — the
workers.dev preview URL included — gets `X-Robots-Tag: noindex, nofollow` from `src/proxy.ts`, so a
preview cannot be crawled or compete with the real site. Do not add a preview host to that
allowlist.

Next 16 runs `proxy.ts` on the Node runtime, which the adapter still marks experimental. The header
is checked against the built Worker, so re-check it after upgrading Next or the adapter:
`npm run cf:preview`, then `curl -sI -H 'Host: preview.example' http://localhost:8787/`.

CI runs `npm run cf:build` and then `wrangler deploy --dry-run` as a separate job. It has no
Cloudflare credentials and deploys nothing; it proves the Worker bundle builds and that
`wrangler.jsonc` parses and resolves its assets.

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
`tokens/meridian.lock.json` matches on every clone, Windows included.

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
| `/` | Homepage: three arms, Meridian strip, store shelf, services, proof, capture |
| `/meridian` | Story, illustrative Signal Board, process, safety, engineering, FAQ, waitlist |
| `/software` | Six service lines, process, engagements, representative work |
| `/software/*` | One page per service line; copy in `src/lib/services.ts` |
| `/store` | Collections and promises; nothing is listed or for sale |
| `/about` | Principles and boundaries |
| `/contact` | Email route with what to include |
| `/legal` | Index of the five documents; all drafts pending counsel |
| `/waitlist/confirm` | Double opt-in landing page for Meridian's redirect |

## Search and link previews

`src/lib/pages.ts` holds each page's title, description, `indexed` flag and preview image. The page's
robots tag and the sitemap are both built from `indexed`, so they cannot disagree.

| In search | Kept out (`noindex`, not in the sitemap) |
|---|---|
| `/`, `/meridian` (pre-launch teaser), `/store`, `/software` and its six service pages, `/about`, `/contact` | `/legal` while the documents are drafts, `/waitlist/confirm` |

`/legal` tells readers whether Meridian is indexed, so change that row in the same commit as
Meridian's flag. `robots.txt` blocks nothing: a crawler has to fetch a page to see its
`noindex`.

Preview images are committed in `public/og/`. They repeat the page's kicker and heading; after
changing those in `pages.ts`, run `npm run og:build` (Node 22.18+, downloads two fonts) and commit
the PNGs. Previews point at `patriotronix.com`, so they show only once that domain serves this build.

The site runs no analytics, and `/legal` says so. Update that sentence in the same change that adds
any, including Cloudflare Web Analytics switched on from the dashboard.

## Deliberately not wired yet

- **Waitlist form.** Meridian's edge Worker needs the route, CORS for the two site origins and a
  confirmation email before a form can complete (plan §7.4). The page says so instead of taking an
  address it cannot use.
- **Contact form.** Same Turnstile dependency; email is the working route.
- **Store products.** Needs a Shopify store and a Storefront API token. No product data is invented.
- **Public Meridian records.** `GET /api/public/records` exists in Meridian's edge Worker but has
  no browser CORS and no pipeline stream; the board runs on labelled fixtures until that lands.

## Claims

No performance figures before live trading. No client names without permission. Placeholder copy is
labelled. The Signal Board carries a permanent `ILLUSTRATIVE — NOT CONNECTED TO ANY VENUE` overlay
and must keep it.
