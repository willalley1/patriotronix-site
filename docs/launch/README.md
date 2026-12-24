# Launch packets — remaining work, agent-executable

Everything that was left after the 2026-12-20/21 cutover, rewritten so an
agent can execute it end to end. Each packet separates **agent steps** (code,
config, checks, commands) from **owner inputs** (facts, credentials, legal
decisions an agent must never invent). Secrets are always handled by name
only (`wrangler secret put NAME` entered locally) — never pasted into chat,
docs, or git.

| Packet | Covers | Agent can finish alone? |
|---|---|---|
| [1 — Store activation](1-store-activation.md) | Catalog, shipping, Stripe test→live, Resend, checkout switch, first orders | All steps except owner-supplied product facts/accounts |
| [2 — Feature switches](2-feature-switches.md) | Public record, waitlist, contact, Turnstile, analytics token; Signal Board Path B packet | Site-side flips yes; Meridian-side inputs via change requests |
| [3 — Legal & indexing](3-legal-and-indexing.md) | Counsel packet, `[TO CONFIRM]` clearance, `NEXT_PUBLIC_LEGAL_INDEXED` flip | Mechanics yes; legal values/sign-off are counsel's |
| [4 — Cleanup log](4-cleanup-log.md) | Agent-completed leftovers + remaining doc/tooling items | Yes (except Mouser re-pull needs a paired browser) |

## Global rules for every packet

1. Run the pre-commit gate before any deploy: `npm run tokens:check`,
   `npm run typecheck`, `npm test`, `npm run build` (AGENTS.md).
2. Run `npm run preflight` first; it verifies the live surface (apex/www/store,
   admin Access, Meridian status + waitlist/contact CORS) and local secret
   *names* (values never printed).
3. `NEXT_PUBLIC_*` switches are **build-time**: set them in the build
   environment, then `npm run cf:build` + deploy. Exact value `"on"` enables;
   anything else is off. Rollback for every switch = set back to `off`, rebuild, redeploy.
4. Deploys/secrets need Cloudflare credentials — only the credentialed lane
   runs `wrangler deploy` / `wrangler secret put` / remote migrations
   (see `docs/parallel-plan-2026-12-20.md` ground rule 7). Other agents prepare
   and verify locally, then hand off with preflight output.
5. Never invent facts (no prices, stock, entity details, claims, dates).
   Where a packet says "owner input", stop and ask — then execute verbatim.
