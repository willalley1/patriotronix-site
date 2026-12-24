# Parallel plan — 2026-12-20 review

> **Status 2026-12-22: superseded as a task list.** R1–R10 below were completed
> by the 2026-12-20 cutover and the 2026-12-21 supplier-adapters deploy (see
> README **Deploys** for evidence). This file is retained as the historical lane
> plan — do not re-execute prompts A–E. Remaining launch work lives in
> `docs/launch/` (packets 1–4).

Source of truth: `docs/website/patriotronix-website-plan.md` in `A:\Trading bot` (moved from `deliverables/` on 2026-12-16). For store sections §2, §8.1, §11 the override is `docs/adr/0001-store-without-shopify.md`. Non-negotiables are in `AGENTS.md`.

## 1) Where the repo is (verified 2026-12-20)

**Last committed history** (via `git.exe log --oneline HEAD`, `GIT_CONFIG safe.directory`):

```
0088bb6 feat(site): 301 the www host to the apex before the index check
c30cd52 build(site): build and preview the site on Cloudflare Workers
517110c ci(site): check the token lock, types and build on push and PRs
dd72a53 chore(site): drop the stale token example and unused binary rules
db9e99b docs(agents): carry the site's rules into its own repo
13d1567 feat(site): import the patriotronix.com site as its own repo
```

All work after that is **uncommitted in the worktree** (26 modified + ~60 untracked). The diff is the full in-house store + public-record Path A, not yet committed or pushed.

**What the committed base had:** marketing pages (`/`, `/meridian`, `/software`, `/about`, `/contact`, `/legal/*`), `SignalBoard` on fixtures with permanent overlay, `src/proxy.ts` host gate, `src/app/meridian-tokens.css` generated, Cloudflare Workers scaffold.

**What the uncommitted work adds (already on disk, needs to be committed):**

- Migrations `migrations/0001_store.sql`, `0002_cart_checkout.sql`, `0003_store_complete.sql` (catalog, carts, reservations, orders, bundles, discount holds, rate limits, analytics_events — additive, safe).
- `src/lib/store/**` (catalog, cart, discounts, availability, shipping, validate, money, rate-limit, admin-auth, email, orders, stripe, analytics) + tests (`cart.test.ts`, `catalog.test.ts`, `discounts.test.ts`, `money.test.ts`, `validate.test.ts`, `rate-limit.test.ts`, `store-core.test.ts`, `analytics-shared.test.ts`).
- Admin: `src/app/admin/**` (overview, products, bundles, inventory, orders, shipping, discounts, suppliers, settings) + `src/app/admin/actions.ts` + `src/components/admin/**`.
- Storefront: `src/app/store/**` (`/store`, `/store/collections/[handle]`, `/store/products/[handle]`, `/store/search`, `/store/cart`, actions), `src/components/store/**`, `src/app/checkout/**`, `src/app/api/checkout`, `src/app/api/stripe/webhook`, `src/app/api/events`, `src/app/api/search`, `src/app/media/[...key]`.
- Public-record Path A: `src/lib/meridian.ts`, `src/app/api/public-record/route.ts`, `src/components/PublicRecordPanel.tsx` (gated by `NEXT_PUBLIC_PUBLIC_RECORD=on`, 30s server cache, 60s poll, hidden/off-screen pause).
- SEO/legal: dynamic `src/app/sitemap.ts`, `src/app/opengraph-image.tsx`, `src/app/twitter-image.tsx`, six legal drafts, `/legal/claims`, `/waitlist/confirm`, `src/lib/site.ts` + footer/header updates.
- Ops docs: `docs/store-operations.md`, `docs/domain-cutover.md`, `docs/defense-mission.md`, `docs/store-departments.md` (brief only), `docs/adr/0001-store-without-shopify.md`.
- Infra: `wrangler.jsonc` (D1 `DB` placeholder id `000…`, R2 `MEDIA`), `next.config.ts` security headers, `open-next.config.ts` (no ISR yet), CI `checks` + `workers` jobs.

**Modified-but-uncommitted files (the 26):** `.env.example`, `.github/workflows/ci.yml`, `AGENTS.md`, `README.md`, `next.config.ts`, `open-next.config.ts`, `package-lock.json`, `package.json`, `src/app/about/page.tsx`, `src/app/contact/page.tsx`, `src/app/layout.tsx`, `src/app/legal/page.tsx`, `src/app/meridian/page.tsx`, `src/app/not-found.tsx`, `src/app/page.module.css`, `src/app/page.tsx`, `src/app/sitemap.ts`, `src/app/software/page.tsx`, `src/app/store/page.tsx`, `src/app/waitlist/confirm/page.tsx`, `src/components/Footer.tsx`, `src/components/Header.module.css`, `src/components/Header.tsx`, `src/components/WaitlistCapture.tsx`, `src/lib/site.ts`, `wrangler.jsonc`.

**Node toolchain:** cursor-bundled `node v24.24.0` at `M:\cursor\resources\app\resources\helpers\node.exe`; no standalone `npm` on PATH in this sandbox. CI uses `npm ci` + `tokens:check` + `typecheck` + `test:proxy` + `test` + `build` + `cf:build` + `wrangler deploy --dry-run`. Local `npm run tokens:check / typecheck / build` must pass before commit (AGENTS.md).

## 2) Roadmap (plan order, not agent order)

1. **Commit the store base** — the uncommitted batch is the product. Don't start new features on a dirty tree; land it as 1–2 commits (code + docs) and keep `AGENTS.md` / `README.md` in sync.
2. **Store departments** (`docs/store-departments.md` §3) — migration `0004_departments.sql`, 10 departments (hidden), collection→department assignment, store host routing, 301s, department pages, sitemap + canonical, cart host scope, admin department selector.
3. **Mission page** (`docs/defense-mission.md` §2) — `patriotronix.com/mission` (only non-store, indexable when owner approves), `AGENTS.md`-compliant copy, footer/about linkage, no product concept/spec/claim, `founder@patriotronix.com` anti-scrape.
4. **Domain cutover repo prep** (`docs/domain-cutover.md` §4) — `wrangler.jsonc` `routes` block (patriotronix.com, www, store), no wildcard, fix stale `deliverables/` refs, D1/R2 existence checks, `INDEXABLE_HOSTS` update for `store.patriotronix.com`, `NEXT_PUBLIC_SITE_ORIGIN` wiring.
5. **Signal board Path A hardening** (`docs/signal-board-meridian-wiring.md` §4) — already wired; verify polling, cache headers, `unavailable` mapping, schema strictness, tests, and keep `MeridianBoard.tsx` on fixtures.
6. **Legal / indexing gates** — keep `/legal/*` + `/meridian` `noindex` until counsel; don't add preview hosts to `INDEXABLE_HOSTS`.
7. **Switch-on checklists** (`docs/store-operations.md` §11) — checkout, Turnstile, waitlist/contact, public record — all stay `off`; infra steps are owner-gated, not agent-gated.

## 3) Remaining tasks (what is NOT done yet)

| # | Area | File / route | Status |
|---|---|---|---|
| R1 | Departments migration | `migrations/0004_departments.sql` (not on disk) | Not started — brief exists, no table, no dept rows |
| R2 | Department routing + 301 | `src/proxy.ts`, `src/app/store/**` / new store host routes | Not started — `store.patriotronix.com` has no record yet by design |
| R3 | Host-aware sitemap/canonical | `src/app/sitemap.ts`, `src/app/layout.tsx` metadata | Not started — still lists only `/store` tree |
| R4 | Admin department UI | `src/app/admin/**` (collections + departments) | Not started — no dept selector/status toggle |
| R5 | Cart cookie host scope | `src/lib/store/cart.ts`, `src/app/api/checkout/route.ts` | Not started — must be `store.patriotronix.com` host-only |
| R6 | Mission page | `src/app/mission/page.tsx` (+ `src/components/mission/*`) | Not started — no route, footer/about not linked |
| R7 | Domain cutover `routes` | `wrangler.jsonc` `routes` + `workers_dev:true` | Not started — still no `routes` array |
| R8 | Stale plan path refs | Any `deliverables/patriotronix-website-plan.md` | Partially fixed (`AGENTS.md` updated 2026-12-18); grep remaining |
| R9 | Commit & CI green | All uncommitted work | Blocked — `tokens:check`, `typecheck`, `test`, `build`, `cf:build` not yet run in this sandbox (no npm on PATH) |
| R10 | D1 id + R2 bucket | `wrangler.jsonc` `database_id`, `wrangler r2 bucket list` | Placeholder id; needs `wrangler d1 create` + `r2 bucket create` before first remote deploy |
| R11 | Signal board ULID/UUID gap | `src/components/signal-board/schemas.ts` (§31 note) | Known divergence — fix only when Path B is owner-approved |

Out of scope for this repo (owner + Meridian): `control.patriotronix.com`, `home.patriotronix.com`, `meridian.patriotronix.com` (OpenTofu), mail/DNS zone settings, Meridian `POST /api/waitlist` / `/api/contact`, Stripe live keys.

## 4) Non-negotiables every agent must obey

- American, never partisan. No party/regional symbols, no political copy — even in product choices.
- Defense: `docs/defense-mission.md` only. Mission page states mission, not product concept/spec/claim. Store defense = passive/protective only, US-only, per-item `allowed_states`, hidden until counsel signs.
- No invented facts, prices, stock, performance, testimonials. Placeholder stays labelled.
- Signal Board keeps `ILLUSTRATIVE — NOT CONNECTED TO ANY VENUE`. No P&L/win-rate/equity, no mapper that invents gates/venues.
- Tokens: never hand-edit `src/app/meridian-tokens.css`; `npm run tokens:check` must pass; new tokens come from Meridian then `tokens:sync`.
- Waitlist stays closed (`NEXT_PUBLIC_WAITLIST_ENABLED !== "on"` shows closed state).
- Previews stay `noindex` — only `patriotronix.com` / `www` are indexable today; `store.patriotronix.com` will be the third and only owner-approved addition.
- LF line endings (`.gitattributes`).
- Meridian repo is read-only — never write to `A:\Trading bot`.

## 5) Parallel prompts — five lanes, same worktree, no overlap (antigravity is the only deployer)

### Ground rules (all agents)

1. Same worktree `A:\patriotronix-site`. Read `AGENTS.md`, `docs/store-departments.md`, `docs/defense-mission.md`, `docs/domain-cutover.md`, `docs/signal-board-meridian-wiring.md` before editing.
2. File ownership below is exclusive **by default**. If you need a file outside your lane, don't edit it — note it in the handoff and assign it to its owner.
3. **Owner override:** when the owner explicitly says "go ahead" (also "override", "ignore ownership", "ignore lanes", "cross lanes" — exact phrase match, not implied) in this chat or in a `LANE-OVERRIDE:` line in the prompt, lane ownership is suspended for that instruction. The agent that received the go-ahead may edit any file the instruction names, even outside its lane. Rules 4–6 below and `AGENTS.md` non-negotiables still apply — override never authorizes a preview host in `INDEXABLE_HOSTS`, a hand-edit of `meridian-tokens.css`, invented products/prices/stock, or a write to `A:\Trading bot`.
4. Never edit `src/app/meridian-tokens.css` or `tokens/meridian.lock.json` by hand (even under override).
5. Never add a preview host to `INDEXABLE_HOSTS` or remove the `X-Robots-Tag` fallback (even under override).
6. Keep placeholder copy labelled. No invented products/prices/stock.
7. **Deploy exclusivity:** only **antigravity** has Cloudflare credentials (the `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` from Meridian's sops store, per `docs/domain-cutover.md` §3 B). Only antigravity may run `wrangler deploy`, `wrangler d1 create`, `wrangler d1 migrations apply --remote`, `wrangler r2 bucket create`, or edit Zone DNS / Workers Custom Domains / Access. All other agents (Opencode, freebuff, Kilocode, Muse) may run only local checks: `tokens:check`, `typecheck`, `test`, `test:proxy`, `build`, `cf:build`, `wrangler deploy --dry-run`. Never `wrangler secret put` or paste a token. If you need a deploy, note it for antigravity.
8. After your lane, run (via cursor helpers node `M:\cursor\resources\app\resources\helpers\node.exe` if `npm` is missing on PATH):
   `npm run tokens:check`, `npm run typecheck`, `npm test`, `npm run test:proxy`, `npm run build`, `npm run cf:build`.
   Report which passed and paste the failing lines if any. No `wrangler deploy` outside antigravity.
9. Commit nothing — leave the worktree dirty for review. One agent will not `git checkout --` another lane's files.
10. When you act under override, log it: prepend `LANE-OVERRIDE: <owner phrase> → <files touched>` to your handoff/PR description so the next agent and reviewer can see which lanes were crossed.

### Lane ownership map

| Agent | Label | Owns (may edit) | Must NOT touch |
|---|---|---|---|
| **A — Opencode** | Departments | `migrations/0004_departments.sql`, `src/lib/store/departments.ts`, `src/lib/store/catalog.ts`, `src/lib/store/types.ts` (dept types only), `src/app/admin/departments/**`, `src/app/admin/collections/**`, `src/app/store/**` (dept/collection pages), tests under `src/lib/store/departments.test.ts` | `src/proxy.ts`, `wrangler.jsonc`, `src/app/sitemap.ts`, `src/app/mission/**`, `src/components/PublicRecordPanel.tsx`, `src/lib/meridian.ts`; never deploy |
| **B — freebuff** | Mission | `src/app/mission/**`, `src/components/mission/**` (if needed), `src/lib/site.ts` (add `investorEmail` const only), `src/components/Footer.tsx` (mission link only), `src/app/about/page.tsx` (mission link only) | `migrations/*`, `src/proxy.ts`, `wrangler.jsonc`, `src/app/sitemap.ts`, `src/lib/store/**`, `src/app/admin/**`; never deploy |
| **C — Kilocode** | Cutover routing | `src/proxy.ts`, `src/proxy.test.ts`, `wrangler.jsonc`, `src/app/sitemap.ts`, `next.config.ts`, `open-next.config.ts` (only if `incrementalCache` comment), `docs/domain-cutover.md` (read-only check, do not rewrite) | `migrations/*`, `src/lib/store/**`, `src/app/admin/**`, `src/app/mission/**`, `src/lib/meridian.ts`; never deploy (dry-run only) |
| **D — Muse** | Hardening & gate | `src/lib/meridian.ts`, `src/components/PublicRecordPanel.tsx`, `src/components/MeridianBoard.tsx`, `src/components/signal-board/**`, `src/app/meridian/page.tsx`, `src/app/api/public-record/**`, `src/lib/store/availability.ts`, `src/lib/store/validate.ts`, `src/lib/analytics-shared.ts` | `migrations/*`, `src/app/mission/**`, `wrangler.jsonc`, `src/proxy.ts`; never deploy (dry-run only) |
| **E — antigravity** | Deploys only | `.cutover/**` (snapshots), `wrangler.jsonc` `database_id` (paste real id only), Cloudflare API (DNS, Custom Domains, D1/R2) | No code lanes unless owner says `LANE-OVERRIDE: antigravity …`; never edit store/mission/board code except the `routes`/`database_id` already owned by C |

`E — antigravity` is the **only** agent that may run with `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` and may execute `wrangler deploy`, `wrangler d1 create`, `d1 migrations apply --remote`, `r2 bucket create`, and `wrangler secret put`. All other lanes do local-only checks. See `docs/domain-cutover.md` §§3/5–7.

---

### Prompt A — Opencode (Departments — lane A)

```
You are Agent A (Opencode) on patriotronix-site at A:\patriotronix-site.

Goal: implement docs/store-departments.md §3 on a local D1, everything hidden.

Read first: AGENTS.md, docs/store-departments.md, docs/defense-mission.md §3, docs/store-operations.md §§1-2/7/9, migrations/0001_store.sql, src/lib/store/catalog.ts, src/lib/store/types.ts, src/lib/store/db.ts, src/proxy.ts (read-only).

Owns (you may edit): migrations/0004_departments.sql, src/lib/store/departments.ts, src/lib/store/catalog.ts, src/lib/store/types.ts (dept types only), src/app/admin/departments/**, src/app/admin/collections/** (dept selector), src/app/store/** department/collection pages, tests src/lib/store/departments.test.ts.
Do NOT touch (unless the prompt contains "LANE-OVERRIDE:" or the owner says "go ahead" / "override" / "ignore ownership" / "ignore lanes" / "cross lanes" for the named file): src/proxy.ts, wrangler.jsonc, src/app/sitemap.ts, src/app/mission/**, src/components/PublicRecordPanel.tsx, src/lib/meridian.ts. If you need them without a go-ahead, note the gap in your handoff; with a go-ahead, edit and log LANE-OVERRIDE: <phrase> → <files>.

Tasks:
1. Create migrations/0004_departments.sql (never edit 0001):
   - departments(id TEXT PK, handle TEXT UNIQUE NOT NULL, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'hidden' CHECK(status IN('hidden','active')))
   - ALTER TABLE collections ADD COLUMN department_id TEXT REFERENCES departments(id)
   - ALTER TABLE products ADD COLUMN allowed_states TEXT NOT NULL DEFAULT '[]', export_note TEXT NOT NULL DEFAULT '', manufacturer TEXT, country_of_origin TEXT (if missing from 0003)
   - Insert the 10 departments from §2, all hidden, sort 1..10
   - Assign the 6 existing collections to Electronics/Maker Lab per §2, insert new collections (unique handle within dept), add down-comment (D1 has no auto rollback)
2. Add src/lib/store/departments.ts: list/get department, active-with-products check, product-count helpers.
3. Extend src/lib/store/catalog.ts + types: department-aware listActiveProducts / listCollectionsWithCounts, show-only-what-can-be-bought (dept 404 if hidden or zero active products).
4. Admin: src/app/admin/departments/** (status toggle, sort), and add department selector to src/app/admin/collections/** (new + [id] form). Guard with requireAdmin().
5. Store pages under src/app/store/**: department grid at /store (when Agent C has wired the host, your pages are host-agnostic), /[department] page (collections + featured), /[department]/[collection] (filters/sort/paging 24, URL-driven), canonical stays /store-host-agnostic until Agent C sets the origin — don't set canonical to workers.dev.
6. Cart/checkout: don't change cookies/Stripe URLs — note them for Agent C if you touch checkout.
7. Tests: src/lib/store/departments.test.ts (migration on fake D1, hidden→404, empty dept→404, active dept with product→200, sitemap shape placeholder).
8. Validate: npm run tokens:check, npm run typecheck, npm test, npm run cf:build (use M:\cursor\resources\app\resources\helpers\node.exe if npm not on PATH). Report results. Commit nothing.
```

### Prompt B — freebuff (Mission — lane B)

```
You are Agent B (freebuff) on patriotronix-site at A:\patriotronix-site.

Goal: build the public mission page per docs/defense-mission.md §2, nonpartisan and mission-only.

Read first: AGENTS.md, docs/defense-mission.md (entire file), docs/store-departments.md §5, src/lib/site.ts, src/components/Footer.tsx, src/app/about/page.tsx, src/app/layout.tsx.

Owns (you may edit): src/app/mission/page.tsx (+ route group), src/components/mission/** (if you need one), src/lib/site.ts (add a single investorEmail constant only), src/components/Footer.tsx (add mission link only), src/app/about/page.tsx (link to /mission only).
Do NOT touch (unless the prompt contains "LANE-OVERRIDE:" or the owner says "go ahead" / "override" / "ignore ownership" / "ignore lanes" / "cross lanes" for the named file): migrations/*, src/proxy.ts, wrangler.jsonc, src/app/sitemap.ts, src/lib/store/**, src/app/admin/**. Without a go-ahead, note the gap; with one, edit and log LANE-OVERRIDE: <phrase> → <files>.

Tasks:
1. Create src/app/mission/page.tsx at patriotronix.com/mission (not /defense). Metadata: title "Mission — Patriotronix", description from defense-mission.md draft, canonical /mission, indexable only when owner approves (default index:true but note the gate in a comment; keep /meridian and /legal noindex untouched).
2. Page content: use the approved draft copy under ##2 ("Bring them home." …) verbatim, visibly labelled as draft until owner approves — don't rephrase, don't add specs/concepts/timelines/capability claims. Include the 3 allowed bullets and the "We're early…" close.
3. Contact: show founder@patriotronix.com via runtime mailto or split markup (no plain harvestable anchor text). Read the address from src/lib/site.ts — add one export const investorEmail = "founder@patriotronix.com" there and use it in the mission page only.
4. Nav: add Mission to footer (and About page) — don't add it to the primary nav unless src/lib/site.ts nav already lists it as a host-agnostic link.
5. Brand: American, never partisan; flag OK, no party/regional language, no fear-selling, plain and respectful (defense-mission.md §4).
6. Keep the defense store department out of this lane — don't touch store code.
7. Validate: npm run tokens:check, npm run typecheck, npm test, npm run build. Report. Commit nothing.
```

### Prompt C — Kilocode (Cutover routing — lane C)

```
You are Agent C (Kilocode) on patriotronix-site at A:\patriotronix-site.

Goal: repo prep for docs/domain-cutover.md §4 — the only lane that touches host routing.

Read first: AGENTS.md, docs/domain-cutover.md (§§1-4,7-8), docs/store-departments.md §§1/3.3-3.5/4, src/proxy.ts, src/proxy.test.ts, wrangler.jsonc, src/app/sitemap.ts, next.config.ts, next-env.d.ts.

Owns (you may edit): src/proxy.ts, src/proxy.test.ts, wrangler.jsonc, src/app/sitemap.ts, next.config.ts, open-next.config.ts (add incrementalCache comment only if needed).
Do NOT touch (unless the prompt contains "LANE-OVERRIDE:" or the owner says "go ahead" / "override" / "ignore ownership" / "ignore lanes" / "cross lanes" for the named file): migrations/*, src/lib/store/**, src/app/admin/**, src/app/mission/**, src/lib/meridian.ts, src/components/PublicRecordPanel.tsx. Without a go-ahead, note the gap; with one, edit and log LANE-OVERRIDE: <phrase> → <files>.

Tasks:
1. Fix stale refs: grep for "deliverables/patriotronix-website-plan.md" and replace with "docs/website/patriotronix-website-plan.md" outside Meridian checkout.
2. Add to wrangler.jsonc the routes block from domain-cutover.md §2 (patriotronix.com, www.patriotronix.com, store.patriotronix.com, custom_domain:true) and keep workers_dev:true. Don't add a wildcard route, don't remove D1/R2 bindings. Don't replace the placeholder D1 id — that's antigravity's job (§5 step 3). Leave a comment: `// database_id filled by antigravity after wrangler d1 create`.
3. Update src/proxy.ts:
   - Set const INDEXABLE_HOSTS = new Set(["patriotronix.com","www.patriotronix.com","store.patriotronix.com"])
   - Keep the www→apex 301 before the allowlist (strip trailing dot, preserve path+query, apex from slice(4))
   - Handle store.patriotronix.com branch: if host is store.patriotronix.com, rewrite store tree to the existing src/app/store/** routes per installed Next 16 docs (check node_modules/next/dist/docs/ first), 301 patriotronix.com/store/** → store host, keep /admin* on apex only. If Next 16 host routing needs a different file (e.g., src/proxy.ts proxy vs middleware), follow the doc — don't invent a wildcard Workers route.
   - Never add a preview host to the allowlist; keep X-Robots-Tag: noindex, nofollow on everything else (including workers.dev).
4. Update src/app/sitemap.ts: when host is store.patriotronix.com, list active departments + collections + active products; exclude /meridian and /legal; respect "show only what can be bought" (hidden/empty depts excluded). Keep canonicals on the store host when serving there.
5. next.config.ts headers stay; ensure DEV_ALLOWED_ORIGIN handling unchanged. open-next.config.ts stays {} unless a revalidating route needs it — don't add cache prematurely.
6. Tests: extend src/proxy.test.ts — www 301 → apex preserves path/query, store host not noindexed, workers.dev is noindexed, /store 301 → store host, hidden/empty dept 404 (if departments lane has seeded data, your test should stub DB), sitemap excludes noindex routes.
7. Validate: npm run tokens:check, npm run typecheck, npm run test:proxy, npm test, npm run cf:build, npx wrangler deploy --dry-run (if available). Never wrangler deploy — only antigravity deploys. Report results including host header checks: curl -sI -H 'Host: preview.example' http://localhost:8787/ must show X-Robots-Tag when run via cf:preview. Commit nothing.
```

### Prompt D — Muse — Hardening & gate — lane D

```
You are Agent D (Muse) on patriotronix-site at A:\patriotronix-site.

Goal: harden the already-wired public record + signal board and the store's safety checks, and own the final gate.

Read first: AGENTS.md, docs/signal-board-meridian-wiring.md (whole file), docs/store-operations.md §§2/4/8-11, src/lib/meridian.ts, src/components/PublicRecordPanel.tsx, src/components/MeridianBoard.tsx, src/components/signal-board/**, src/lib/store/availability.ts, src/lib/store/validate.ts, src/lib/analytics-shared.ts, src/app/api/public-record/route.ts.

Owns (you may edit): src/lib/meridian.ts, src/components/PublicRecordPanel.tsx, src/components/MeridianBoard.tsx, src/components/signal-board/** (only schemas.ts ULID→UUIDv7 union if Path B approved — otherwise read-only), src/app/meridian/page.tsx, src/app/api/public-record/route.ts, src/lib/store/availability.ts, src/lib/store/validate.ts, src/lib/analytics-shared.ts, src/lib/analytics.ts, src/components/gating.test.tsx, src/lib/meridian.test.ts.
Do NOT touch (unless the prompt contains "LANE-OVERRIDE:" or the owner says "go ahead" / "override" / "ignore ownership" / "ignore lanes" / "cross lanes" for the named file): migrations/*, src/app/mission/**, wrangler.jsonc, src/proxy.ts, src/app/sitemap.ts. Without a go-ahead, note the gap; with one, edit and log LANE-OVERRIDE: <phrase> → <files>.

Tasks:
1. Verify Path A is shippable: meridian.ts envelope schemas allow pre_live message, mode record strict, publish_delay_s >=1800, allow-list for pipeline_* coarse data; fetchPublic 5s AbortController; public-record route dynamic=force-dynamic, 30s cache only when live/pre_live else no-store, 4xx/5xx/timeout→{state:"unavailable"}.
2. Harden PublicRecordPanel: poll ≤60s, pause when document.hidden or off-screen (IntersectionObserver), abort on unmount, role="status" aria-live="polite", label+color never color-alone, pre_live headline from site.meridian.liveTrackRecordBegins or "to be announced", unavailable shows no numbers.
3. Signal board: confirm MeridianBoard.tsx still always uses fixtures; keep overlay ILLUSTRATIVE — NOT CONNECTED TO ANY VENUE undismissable; note the ULID/UUIDv7 gap in schemas.ts (§3.1) as a finding — don't fix until owner approves Path B (§5).
4. Store safety: availability.ts — cart's own hold excluded from its own availability, bundle availability from component stock; validate.ts — data standard before Active (desc, 5+ specs, 3+ images, datasheet, weight, box, compat, origin, hs_code); analytics — allow-listed names, path sanitized, host-only referrer, short UTM tokens, 90-day cleanup.
5. Tests: cover meridian.test.ts (pre_live/live/unavailable/timeout/bad JSON), public-record route.test, gating.test, analytics-shared.test, signal-board empty/reconnecting states if not already covered. Capture any Meridian payload fixtures under src/lib/__fixtures__/ with commit hash in comment — no invented live numbers.
6. Final gate: run npm run tokens:check, npm run typecheck, npm test, npm run test:proxy, npm run build, npm run cf:build; report pass/fail per check and include failing lines. Confirm flag-off renders byte-identical to today for waitlist/contact/public-record. Commit nothing; leave handoff with: what shipped, what's blocked, exact Meridian change request text for Path B (§5), and checks run.
```

## 6) Suggested commit order (once lanes land)

- `feat(store): department data model and admin` (A)
- `feat(site): mission page (mission-only, draft)` (B)
- `feat(site): host routing for store.patriotronix.com + sitemap` (C)
- `fix(meridian): public-record hardening and board gates` (D)
- `chore(deploy): cutover snapshots + D1 id + Custom Domains` (E — antigravity only)

Each commit runs the AGENTS.md gate in CI: `tokens:check`, `typecheck`, `test:proxy`, `test`, `build`, `cf:build` + `wrangler deploy --dry-run`.

## 7) What to do next

1. Hand prompts A–D to Opencode / freebuff / Kilocode / Muse and run them in parallel in one worktree — the ownership map prevents merge conflicts. No deploy from these four.
2. First, each agent should note the current dirty tree; no agent should `git reset --hard` or delete another lane's untracked files.
3. After all lanes report, hand off to **E — antigravity** (the only deployer) per `docs/domain-cutover.md` §§3/5–7: it runs the Cloudflare steps with the sops token — snapshot `.cutover/pre-cutover-*`, `wrangler d1 create` (paste id into `wrangler.jsonc`), `r2 bucket create`, `cf:deploy` to `workers.dev`, then Custom Domains cutover + verification table.
4. Keep every switch off (`NEXT_PUBLIC_WAITLIST_ENABLED`, `NEXT_PUBLIC_CONTACT_FORM_ENABLED`, `NEXT_PUBLIC_PUBLIC_RECORD`, `checkout_enabled`) until the switch-on steps in `docs/store-operations.md` §11 are met. Never commit a token.

---

### Prompt E — antigravity (Deploys only — lane E, runs after A–D)

```
You are Agent E (antigravity) on patriotronix-site at A:\patriotronix-site.

Goal: Cloudflare cutover per docs/domain-cutover.md §§5–7. You are the only agent with deploy credentials.

Read first: AGENTS.md, docs/domain-cutover.md (entire file), docs/store-departments.md §4, wrangler.jsonc, src/proxy.ts (verify INDEXABLE_HOSTS already includes store.patriotronix.com from lane C).

Precondition: lanes A–D have landed and CI is green locally (tokens:check, typecheck, test:proxy, test, build, cf:build, wrangler deploy --dry-run). Do not start until the owner says go.

Owns (you may edit): .cutover/**, wrangler.jsonc database_id only (paste real id), Cloudflare remote state (no other repo files).

Do NOT edit (unless LANE-OVERRIDE: antigravity + file): src/**, migrations/**, src/app/mission/**, src/lib/store/** — lanes A–D own the code. If code must change for deploy, note it and ask for a LANE-OVERRIDE.

Tasks:
1. Snapshot first to .cutover/ (gitignored): GET /zones/{zone}/dns_records?per_page=500 → pre-cutover-dns-*.json, rulesets (http_request_dynamic_redirect) + Page Rules → pre-cutover-rules-*.json, GET /zones/{zone}/workers/routes + Custom Domains → pre-cutover-workers-*.json, GET /accounts/{acct}/access/apps → pre-cutover-access-*.json, and the health baseline from §7 → pre-cutover-health-*.txt. Never echo CLOUDFLARE_API_TOKEN or CLOUDFLARE_ACCOUNT_ID; read them from env (sops-piped).
2. Infra: wrangler d1 create patriotronix-store → paste database_id into wrangler.jsonc, wrangler d1 migrations apply DB --remote, wrangler r2 bucket create patriotronix-media (if R2 not enabled, stop per domain-cutover.md §3 reason 2 and ask). Verify bindings.
3. Deploy to workers.dev: npm run cf:deploy (no routes yet) and smoke-test the preview URL — must return 200 with X-Robots-Tag: noindex, nofollow.
4. Cutover (2–5 min downtime): disable (don't delete) the apex→www redirect rule, delete only the A/AAAA/CNAME records for patriotronix.com and www.patriotronix.com (filter by name+type per §5 step 2 — never delete TXT/MX/CAA), then npm run cf:deploy with the routes block (patriotronix.com, www, store, custom_domain:true, workers_dev:true). Cloudflare creates Custom Domains + cert.
5. Verify §7 table independently (before/after): curl -sI https://patriotronix.com/ (200, no X-Robots-Tag), https://www.patriotronix.com/some/path?q=1 (301→apex), https://store.patriotronix.com/ (200, no tag, empty depts 404), https://patriotronix.com/store/cart (301→store), https://patriotronix-site.<acct>.workers.dev/ (200 + noindex), https://control.patriotronix.com/ (302→Access), https://home.patriotronix.com/ (302→Access), https://meridian.patriotronix.com/api/public/status (unchanged), DNS MX/TXT/_dmarc/google._domainkey byte-identical, Workers routes/Access apps identical, mail test to owner's address only. Record table + deploy id + rollback point in README Deploys and Meridian AGENT_HANDOFF.md (no token/id/URL params).
6. Rollback ready (§6): if any check regresses, remove routes + redeploy, recreate apex/www records from snapshot, re-enable redirect rule, re-verify.
7. Report: what was deployed, snapshot paths, verification table, and what is still not in this cutover (store Stripe/Resend, waitlist/contact, public record panel live, admin Access app, DMARC change — per §8).
```
