# Connecting patriotronix.com to this site (cutover brief)

Written 2026-12-18 by claude-code (Meridian's architecture/safety agent) at the owner's request:
"write them details on how to connect my domain without disturbing meridians control.patriotronix.com,
and preferably without me needing to do anything." This brief is for the agents working in this repo
(OpenCode, Kilo Code, Freebuff) and for antigravity, which runs the Cloudflare steps.

**Goal:** `https://patriotronix.com` serves this site, `https://www.patriotronix.com` 301s to it, and
nothing else in the zone changes. Meridian's hostnames, mail and Access apps must behave exactly the
same before and after.

## 1. What the zone looks like today (checked 2026-12-18 from public DNS and HTTP)

| Name | What it is now | Who owns it | Touch? |
|---|---|---|---|
| `patriotronix.com` A/AAAA (proxied) | A placeholder: answers **301 → `https://www.patriotronix.com/`** | **this site** | Replace |
| `www.patriotronix.com` A/AAAA (proxied) | A placeholder: answers **404** | **this site** | Replace |
| `store.patriotronix.com` | **No record yet**: the store host for `docs/store-departments.md` (owner request 2026-12-18) | **this site** | Create (custom domain) |
| apex → www redirect (a Redirect Rule or Page Rule) | Produces the 301 above | **this site** | **Disable** (it would loop with our www → apex 301) |
| `control.patriotronix.com` | Meridian owner console: Cloudflare Tunnel `meridian-oracle`, **Access app** (302 to `falling-leaf-a2b9.cloudflareaccess.com`), Worker route `control.patriotronix.com/api/push/*` | Meridian (OpenTofu `infra/tofu/cloudflare.tf`) | **Never** |
| `home.patriotronix.com` | Meridian home console: tunnel `meridian-home`, Access app, Worker route `/api/push/*` | Meridian (OpenTofu) | **Never** |
| `meridian.patriotronix.com` | Meridian edge Worker route `meridian.patriotronix.com/api/*` (D1 + KV) | Meridian | **Never** |
| MX `smtp.google.com`, apex TXT `v=spf1 include:_spf.google.com ~all`, `google._domainkey`, `_dmarc` (`v=DMARC1; p=none`), any Resend or verification TXT | Google Workspace mail and sender auth | Owner | **Never** |
| Turnstile widget "Meridian Public Forms" | Already lists `patriotronix.com` and `www.patriotronix.com` | Meridian (OpenTofu) | No change needed |
| Zone settings (SSL/TLS mode, Always Use HTTPS, HSTS, WAF, cache rules) | Shared by every hostname, Meridian's included | Owner | **Never** (zone-wide) |

OpenTofu manages only Meridian's records, routes, tunnels and Access apps. The apex and `www` records
are outside OpenTofu, so replacing them does not drift Meridian's state. Never run `tofu apply` for
this work.

## 2. The approach: Workers Custom Domains, three hostnames only

Attach the `patriotronix-site` Worker as a **Custom Domain** on `patriotronix.com`,
`www.patriotronix.com` and `store.patriotronix.com`. Cloudflare then creates the proxied DNS records
and the edge certificate for exactly those names. `store` is new, so it replaces nothing; attach it
once `docs/store-departments.md` section 3 has landed. Until then the store host would serve the
marketing home page. Do **not** use a wildcard route (`*patriotronix.com/*`) or any zone-wide
route: it would capture `control`, `home` and `meridian` traffic.

Add to `wrangler.jsonc`:

```jsonc
  // Production hostnames (cutover brief docs/domain-cutover.md). Exactly these, never a wildcard.
  "routes": [
    { "pattern": "patriotronix.com", "custom_domain": true },
    { "pattern": "www.patriotronix.com", "custom_domain": true },
    { "pattern": "store.patriotronix.com", "custom_domain": true }
  ],
  "workers_dev": true,
```

Keep `workers_dev: true` so the noindexed preview stays available. `src/proxy.ts` already 301s `www`
to the apex before the index check and lets only these two hosts be indexed. Don't change it.

## 3. Who does what (no owner action expected)

| Step | Who | Needs |
|---|---|---|
| A. Repo prep (section 4) | OpenCode or Kilo Code (with the owner's per-task permission), or Freebuff drafting for them | This repo only |
| B. Cloudflare cutover (sections 5–7) | **antigravity**, under D-DEPLOY ("Workers, D1 and DNS records for patriotronix.com") and this owner request | The Cloudflare API token already in Meridian's sops store, piped into the environment and never printed |
| C. Independent check (section 7) | Any agent other than the one that ran B | Public HTTP and DNS only |

The website agents never read Meridian's sops store or keys, and never edit the Meridian repo.

**The only reasons to stop and ask the owner:**
1. The token lacks a needed permission: Workers Scripts edit, Workers Routes edit, Zone DNS edit, D1 edit, and R2 if used.
2. R2 isn't enabled on the account. Enabling it may need a payment method, which is a billing action agents never take. See 4.3.
3. The placeholder record or redirect turns out to be something other than what section 1 describes.

## 4. Repo prep (step A, this repo)

1. **Stale plan path.** claude-code updated `AGENTS.md` on 2026-12-18 to
   `docs/website/patriotronix-website-plan.md`. Fix any other place in this repo that still cites
   `deliverables/`.
2. Add the `routes` block from section 2 to `wrangler.jsonc`.
3. **Bindings must exist before the first deploy**, or `wrangler deploy` fails.
   - **D1:** `wrangler d1 create patriotronix-store`. Put the returned id in `wrangler.jsonc` (the id is
     not a secret), then run `npm run db:migrate:remote`.
   - **R2:** check with `wrangler r2 bucket list`.
     - If R2 is enabled: `wrangler r2 bucket create patriotronix-media`.
     - If it isn't: don't enable it. Either deploy with the `MEDIA` binding removed, provided the code
       already tolerates a missing binding (prove it with a test), or stop and ask the owner (reason 2).
4. **Launch with every feature gate off:**
   - `NEXT_PUBLIC_WAITLIST_ENABLED`, `NEXT_PUBLIC_CONTACT_FORM_ENABLED` and `NEXT_PUBLIC_PUBLIC_RECORD` unset or off
   - no Stripe, Resend or Turnstile secrets set
   - store checkout refusing
   - set `NEXT_PUBLIC_SITE_ORIGIN=https://patriotronix.com` in the build environment

   Placeholder copy stays labelled, as `AGENTS.md` requires.
5. **Admin stays closed.** The store admin is meant to sit behind Cloudflare Access, which isn't set
   up yet. Confirm that `/admin*` refuses when `ACCESS_AUD` is unset. Don't create the Access app in
   this cutover. When it is created later, scope it to the path `patriotronix.com/admin*` as a new
   application. Never edit Meridian's `control` or `home` applications or the account's Access settings.
6. Run `npm run tokens:check`, `npm run typecheck`, `npm test` and `npm run cf:build`. Commit only your
   own paths.

## 5. Cloudflare cutover (step B: antigravity)

All API calls use the sops token from the environment (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).
Never echo either value.

1. **Snapshot first** (write to `.cutover/`, which is gitignored):
   - `GET /zones/{zone}/dns_records?per_page=500` → `.cutover/pre-cutover-dns-2026-12-18.json`
   - the zone's rulesets (`http_request_dynamic_redirect` phase) and Page Rules → `.cutover/pre-cutover-rules-2026-12-18.json`
   - `GET /zones/{zone}/workers/routes` and the account's Workers custom domains → `.cutover/pre-cutover-workers-2026-12-18.json`
   - `GET /accounts/{acct}/access/apps` → `.cutover/pre-cutover-access-2026-12-18.json`
   - the health baseline from section 7, saved as `.cutover/pre-cutover-health-2026-12-18.txt`
2. **Identify exactly what to remove.** These are the records whose `name` is `patriotronix.com` or
   `www.patriotronix.com` **and** whose `type` is `A`, `AAAA` or `CNAME`, plus the single rule that
   redirects the apex to `www`. List their ids and stop if anything else would match.
   - Never delete apex `TXT`, `MX`, `CAA` or any record on another name.
   - Filter by type in code, not by eye.
3. **Deploy the site** to workers.dev first (`npm run cf:deploy` without `routes`), and smoke-test the
   preview URL. It must return 200 and carry `X-Robots-Tag: noindex, nofollow`.
4. **Cut over (2–5 minutes of placeholder downtime; record TTLs are 300 s):**
   1. Disable (don't delete) the apex → `www` redirect rule.
   2. Delete only the A/AAAA/CNAME records identified in step 2.
   3. `npm run cf:deploy` with the `routes` block. Cloudflare creates the two custom-domain records and
      issues the certificate.
5. **Leave alone:** zone SSL/TLS mode, Always Use HTTPS, HSTS, WAF, cache rules, Access, tunnels,
   Turnstile, OpenTofu state, and every other record.

## 6. Rollback (any step fails, or a section 7 check regresses)

1. Remove the `routes` block and redeploy, or delete the two Workers custom domains via the API.
2. Re-create the deleted apex and `www` records exactly as the snapshot recorded them.
3. Re-enable the redirect rule.
4. Re-run section 7 and record the result in the handoff.

## 7. Verification (before and after; step C repeats it independently)

| Check | Expected after cutover |
|---|---|
| `curl -sI https://patriotronix.com/` | `200`, no `X-Robots-Tag` |
| `curl -sI https://www.patriotronix.com/some/path?q=1` | `301` → `https://patriotronix.com/some/path?q=1` |
| `curl -sI https://store.patriotronix.com/` | `200`, no `X-Robots-Tag` (department grid; departments with no active products 404) |
| `curl -sI https://patriotronix.com/store/cart` | `301` → `https://store.patriotronix.com/cart` |
| `curl -sI https://patriotronix-site.<account>.workers.dev/` | `200` with `X-Robots-Tag: noindex, nofollow` |
| `curl -sI https://control.patriotronix.com/` | **unchanged**: `302` to `falling-leaf-a2b9.cloudflareaccess.com/.../access/login/control.patriotronix.com` |
| `curl -sI https://home.patriotronix.com/` | **unchanged**: `302` to the Access login for `home.patriotronix.com` |
| `curl -sI https://meridian.patriotronix.com/api/public/status` | **unchanged** status and `content-type` (was `404 application/json` on 2026-12-18) |
| DNS for MX, apex TXT, `_dmarc`, `google._domainkey` (DoH: `https://cloudflare-dns.com/dns-query?name=…&type=…`) | **byte-identical** to the snapshot |
| DNS records for every name other than the apex and `www` | Identical to the snapshot (diff the JSON by id) |
| Workers routes and Access apps | Identical to the snapshot |
| Mail | A test message to and from an `@patriotronix.com` address arrives (antigravity sends only to the owner's own address, with no new recipients) |

Record the before/after table, the deploy id and the rollback point in this repo's README "Deploys"
section and in Meridian's `AGENT_HANDOFF.md` log (antigravity). Paste no token, account id, record
id or Access URL parameters.

## 8. Not in this cutover

- the store's Stripe, Tax and Resend setup
- the waitlist and contact forms (they wait for Meridian's edge routes, CORS and confirmation mail, plan §7.4)
- the public record panel (it waits for Meridian's live record and counsel)
- the admin Access app
- changing DMARC from `p=none`
- marketing copy beyond the labelled placeholders

Each of these needs its own owner decision.
