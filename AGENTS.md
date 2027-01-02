# Patriotronix site: rules for coding agents

The standalone marketing site for **patriotronix.com**. It is not part of `meridian-trading`, and the
engine repo is **read-only** from here: never edit, commit or copy changes into it.

## This repository is public

- `docs/` and `Documentation/` are private and gitignored, but still required reading: every `docs/...`
  path below points there. Never commit them, force-add them, or paste them into a commit, PR or issue.
- On the owner's machine, if either folder is missing after a pull, copy it back from `.private-docs/`.
  After editing a file in either folder, copy the change to `.private-docs/` too.
- In a fresh clone they do not exist. Ask the owner for the file you need; do not guess what it says.
- Deploy history goes in `docs/deploys.md`, not in the README.

## Source of truth

The plan is `docs/website/patriotronix-website-plan.md` in the Meridian checkout (on the owner's
machine, `A:\Trading bot`; moved from `deliverables/` on 2026-12-16). If this repo and the plan disagree, the plan wins — fix the code, or note
the gap. Do not invent copy to fill a hole.

**Store override (owner decision 2026-12-10):** `docs/adr/0001-store-without-shopify.md` supersedes
the Shopify decisions in plan §2, §8.1 and §11. The store is built in this repo on D1 + R2 + Stripe
Checkout/Tax + Resend, with the admin behind Cloudflare Access. For those sections, the ADR wins over
the plan; the Meridian checkout stays read-only.

## Non-negotiables

- **American, never partisan** (owner, 2026-12-18): "a patriotic AMERICAN company, not red or blue,
  r or d, north or south, American." Copy, imagery, product choices and partners stay nonpartisan.
  The American flag and plain patriotic language are fine. Party names, candidates, slogans, colors
  used as a party signal, regional or Civil-War symbols, and political commentary are never fine.
  When unsure, leave it out and ask the owner.
- **Defense content follows `docs/defense-mission.md`.** Mission only: no product concept, design,
  specification or capability claim for anything in development. Store defense items are passive and
  protective only, shipped only to US states that allow each item.
- **No invented facts.** No performance figures, client names, testimonials, stock, prices or product
  data. Placeholder copy stays visibly labelled.
- **No copy trading, ever.** The site never implies Meridian trades for a customer.
- **The Signal Board is illustrative.** It runs on labelled fixtures behind the permanent
  `ILLUSTRATIVE — NOT CONNECTED TO ANY VENUE` overlay. Do not remove the overlay, add P&L, a win rate
  or equity, or connect it to a venue without the wiring brief below and an owner decision.
- **Design tokens are generated.** `src/app/meridian-tokens.css` is Meridian's
  `shared/design-tokens/tokens.css` at the commit recorded in `tokens/meridian.lock.json`. Never edit
  it by hand and never add a site-only token; ask Meridian for the token, then `npm run tokens:sync`.
- **The waitlist stays closed** until Meridian's edge Worker has the route, CORS for this site and a
  confirmation email (plan §7.4). Do not enable a form that cannot deliver an address anywhere.
- **Previews are noindex.** `src/proxy.ts` sends `X-Robots-Tag: noindex, nofollow` to every host
  except `patriotronix.com` and `www.patriotronix.com` (and `store.patriotronix.com` once
  `docs/store-departments.md` lands; owner-approved 2026-12-18; and `blog.patriotronix.com`,
  owner-requested 2026-12-31). Never widen that allowlist to a
  preview host, and never deploy a preview without the header.
- **Search settings live in `src/lib/pages.ts`.** Never set `robots` or `openGraph` in an apex page or
  add its sitemap entry by hand. `/legal/**` waits for counsel's sign-off. `/meridian` is indexed
  ahead of it (owner's decision, 2026-12-22); the legal pages state this, so change both together.
- **LF line endings** — `.gitattributes` pins them because `tokens:check` hashes file bytes.

## Before you commit

```bash
npm run tokens:check
npm run typecheck
npm run build
```

Wiring the board to Meridian's live records: `docs/signal-board-meridian-wiring.md`.

---

<!-- The blocks below are written and re-added by `next dev`; leave them in place. -->

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
