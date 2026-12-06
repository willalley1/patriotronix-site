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
| `/store` | Collections and promises; nothing is listed or for sale |
| `/about` | Principles and boundaries |
| `/contact` | Email route with what to include |
| `/legal` | Index of the five documents; all drafts pending counsel |
| `/waitlist/confirm` | Double opt-in landing page for Meridian's redirect |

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
