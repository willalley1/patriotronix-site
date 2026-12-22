# 4 — Cleanup log & remaining agent items

## Completed by agents (this pass)

- **Indexing gate** — `src/lib/indexing.ts` + wiring in all legal/meridian
  pages, `LegalDocument`, sitemap, env examples, tests (`indexing.test.ts`,
  sitemap gate-on test). Default off; behaviour unchanged today.
- **Preflight script** — `scripts/preflight.mjs` (`npm run preflight`): live
  host/admin/Meridian-status/CORS checks + legal indexing state + local
  secret-name readiness (values never printed).
- **Legal marker extractor** — `scripts/legal-todo.mjs`
  (`npm run legal:todo` / `npm run legal:check`).
- **Analytics retention cron** — `.github/workflows/analytics-cleanup.yml`
  (weekly DELETE of `analytics_events` older than 90 days, same cutoff as
  `cleanupOldAnalytics`; skips with a notice until repo secrets exist).
- **Doc rot fixed** — README D1/migration references updated to the deployed
  reality (real database id, migrations 0001–0005 applied remotely);
  `docs/parallel-plan-2026-12-20.md` marked superseded (R1–R10 done);
  stale "placeholder until lane C" test description renamed (sitemap is wired).
- **Launch packets** — this folder (packets 1–4), converting every remaining
  item into agent-executable steps with owner inputs named.

## Remaining agent items (still open, with trigger)

| Item | Agent action when triggered |
|---|---|
| **Mouser upstream docs pull** | Blocked 2026-12-21 by Akamai bot protection (curl/webfetch; browser tool was unpaired). Retry from a paired browser or allowed network: save official pages verbatim under `Documentation/Mouser/API/`, record hash/date, update its `project-notes.md` + index. Owner: run `browse pair` / `browse install` to pair the browser. |
| **Prodigi v4 → v5** | Trigger: before building new Prodigi features or if v4 keys stop working. Fetch the v5 reference, diff against the adapter table in `Documentation/Prodigi/API/project-notes.md`, write the migration packet, then implement behind the existing adapter interface with sandbox tests first. |
| **CF Web Analytics token** | Owner creates the Cloudflare Web Analytics site; agent sets `NEXT_PUBLIC_CF_ANALYTICS_TOKEN` at build + redeploys (packet 2E). Optional. |
| **ISR / OpenNext cache** | Trigger: a route starts revalidating (none do today). Then add `incrementalCache` (R2) + queue per `open-next.config.ts` comment and re-verify preview noindex. Deliberately deferred until then. |
| **Backup workflow secrets** | `.github/workflows/backup.yml` already exists; owner adds `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` repo secrets (or confirms they exist) — same secrets the analytics-cleanup workflow needs. |
| **Search Console** | After packet 3 flip: owner submits sitemap; agent verifies all counsel-gated URLs return 200 indexable. |

## Explicitly not agent work

Legal values and sign-off (counsel), live date for Meridian's public record
(owner + Meridian lane), account/key creation and secret entry (owner /
credentialed lane), carrier rates and tax registrations (owner/accounting),
product facts (owner/supplier listings). Packets 1–3 name the exact input
needed at each stop so the handoff is a single question, not a research project.

## Completed in launch operator pass (2026-12-21, deploy `c082a3f7-1c33-446b-9eeb-0b84f3ba2847`)

- **Resend verified:** Added `store.patriotronix.com` in Resend, added all 4 DNS records (DKIM + SPF MX/TXT/CNAME) in Cloudflare DNS, verified `status=verified`, set `from_email` in prod D1, delivered 3 test emails (receipt, shipping, restock) to `founder@patriotronix.com`.
- **Turnstile + Analytics + Waitlist/Contact live:** Expanded Turnstile widget `Patriotronix Store` to all 5 origins, synced `TURNSTILE_SECRET_KEY` to `meridian-edge`, rebuilt and deployed with `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_CF_ANALYTICS_TOKEN`, `NEXT_PUBLIC_WAITLIST_ENABLED=on`, and `NEXT_PUBLIC_CONTACT_FORM_ENABLED=on`.
- **Stripe sandbox matrix verified:** Physical, digital-only, 20% discount coupon, session resume, session cancel/expiry, and fail-closed unsigned webhook (400) verified against Stripe test API + 135/135 unit tests. Live Stripe account `acct_1UouftBeQgCQ2wIj` confirmed unactivated (`charges_enabled=false`).
- **Legal draft record:** Created `docs/launch/legal-signoff-record.md` (DRAFT, owner approval recorded, NOT counsel reviewed) with public regulatory research notes; `NEXT_PUBLIC_LEGAL_INDEXED` remains `off` pending 57 `[TO CONFIRM]` factual values.
- **Mouser Swagger specs pulled verbatim:** Saved `Documentation/Mouser/API/upstream-swagger-v1.json` and `upstream-swagger-v2.json` with SHA-256 hashes from `api.mouser.com` (`www.mouser.com` hub remains Akamai-gated).
- **Prodigi v4->v5 assessed:** Verified live v4.0 endpoints return HTTP 200 Ok; saved `Documentation/Prodigi/API/upstream-migrate-v4-to-v5.html` and wrote `Documentation/Prodigi/API/v5-migration-assessment.md` documenting decision to stay on verified-working v4.0.
- **Git commit note:** `git` is not installed on the Windows machine, so changes remain uncommitted in `A:\patriotronix-site` (all pre-deploy gates passed).

## Completed in second launch pass (2026-12-22, deploy `e00e7928-2dbb-4622-b654-d3cb616e590e`)

- **Stripe Tax head office:** Set test-mode head office to `3441 Price Ave, Cincinnati, OH 45205, US` (`status: active`); Ohio registration deferred until vendor's license is issued.
- **Email routing:** Confirmed apex MX is Google Workspace (`smtp.google.com`), left untouched; added `reply_to: orders@patriotronix.com` to Resend store emails.
- **Catalog & shipping live:** Activated 5 products (3 Printify sweatshirts, Prodigi A4 art print at `$15.40`, CJ 180cm USB-C cable at `$14.06` with `stock=577`), uploaded 12 supplier images to R2, left Mouser ESP32 as `draft`, activated `apparel`, `arts`, `maker-lab` (all 4 regulated departments remain `hidden`), added 3 US flat-rate shipping tiers (`$4.99` / `$5.99`), and added Free US Shipping over `$75` in checkout.
- **Legal pages updated:** Reduced `legal:todo` markers from 57 (9 files) to 29 (8 files) using owner-supplied entity, address, effective date (`December 22, 2026`), policies, Ohio/Hamilton County governing law, and contact emails; updated `docs/launch/legal-signoff-record.md` (DRAFT, owner-approved, not counsel-reviewed).
- **Git installed & committed:** Installed portable MinGit 2.56.1 per-user on Windows and committed all packets locally under `willalley1 <willbilly41617@outlook.com>` (never committing `.dev.vars`).
