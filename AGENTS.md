# Patriotronix site: rules for coding agents

The standalone marketing site for **patriotronix.com**. It is not part of `meridian-trading`, and the
engine repo is **read-only** from here: never edit, commit or copy changes into it.

## Source of truth

The plan is `deliverables/patriotronix-website-plan.md` in the Meridian checkout (on the owner's
machine, `A:\Trading bot`). If this repo and the plan disagree, the plan wins — fix the code, or note
the gap. Do not invent copy to fill a hole.

## Non-negotiables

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
  except `patriotronix.com` and `www.patriotronix.com`. Never widen that allowlist to a preview
  host, and never deploy a preview without the header.
- **Search settings live in `src/lib/pages.ts`.** Never set `robots` or `openGraph` in a page or add a
  sitemap entry by hand. The owner chose to index `/meridian` as a pre-launch teaser. `/legal` stays
  `indexed: false` while its documents are drafts. `/legal` states Meridian's search status and the
  lack of analytics: if either changes, change its wording in the same commit.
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
