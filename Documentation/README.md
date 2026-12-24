# Documentation library

Manufacturer / official documentation pulled verbatim for the two Patriotronix
projects, plus project-specific notes on how each document connects to the code.

- **This site:** `A:\patriotronix-site\` (Next.js storefront + store, on Cloudflare Workers)
- **Meridian trading bot:** `A:\Trading bot\` — read-only from this repo
  (see `AGENTS.md`). Notes about Meridian are stored here; nothing is written
  into the Meridian checkout from this library.

## Folder convention

```
Documentation/
  README.md                      <- this index
  <Vendor>/
    <Topic>/
      upstream-<slug>.md         <- official documentation, verbatim, unedited
      project-notes.md           <- our notes: connection, use cases, gaps, TODOs
```

For each new document the owner sends (or we pull from the manufacturer):

1. Create `Documentation/<Vendor>/<Topic>/`.
2. Save the upstream document **verbatim** as `upstream-<slug>.md`. Do not edit,
   summarise, or reformat it — our commentary goes in `project-notes.md` only.
   Prefer the official `.md` / raw source the vendor publishes (e.g. Stripe's
   `https://docs.stripe.com/keys.md`) over scraping rendered HTML.
3. Record the canonical source URL, retrieval date, and SHA-256 of the saved
   file in `project-notes.md`, so a refresh can be diffed against what we have.
4. Write `project-notes.md`: where the project actually uses this, which files,
   key names / env vars / endpoints involved, what is **not** used, and open
   questions to verify before relying on it.
5. Add a row to the index table below.
6. Line endings are **LF** (repo rule, `.gitattributes`).

## Hard rules for this folder

- **Never store a real secret here** — no API keys, webhook secrets, tokens,
  dashboard screenshots showing key values, or `.dev.vars` contents. This
  folder is ordinary repo content and may be committed/pushed. Refer only to
  key *names* (`STRIPE_SECRET_KEY`) and *prefix shapes* (`rk_live_…`).
- Upstream files are third-party documentation (© their publisher, e.g. Stripe).
  They are kept for internal reference; the provenance header in
  `project-notes.md` records where each file came from.
- If upstream and this library disagree with the plan in
  `docs/` (site) or the Meridian plan docs, the plan / ADR wins — fix the notes.

## Index

| Topic | Upstream files | Project notes | Applies to |
|---|---|---|---|
| [Stripe — API Keys](Stripe/API%20Keys/project-notes.md) | `keys.md`, `keys-best-practices.md`, `keys/permissions-reference.md` (retrieved 2026-12-21) | [project-notes.md](Stripe/API%20Keys/project-notes.md) | patriotronix-site store only. Meridian (`A:\Trading bot`) uses no Stripe keys. |
| [Stripe — Checkout](Stripe/Checkout/project-notes.md) | `checkout.md`, `api/checkout/sessions/create.md`, stripe-node README (2026-12-21) | [project-notes.md](Stripe/Checkout/project-notes.md) | patriotronix-site store checkout (hosted, server-side SDK). |
| [Stripe — Webhooks](Stripe/Webhooks/project-notes.md) | `webhooks.md` (2026-12-21) | [project-notes.md](Stripe/Webhooks/project-notes.md) | patriotronix-site `/api/stripe/webhook`. |
| [Resend — Email API](Resend/Email%20API/project-notes.md) | `api-reference/emails/send-email.md` (2026-12-21) | [project-notes.md](Resend/Email%20API/project-notes.md) | **Both projects**: site transactional email + Meridian edge waitlist email (raw HTTP, no SDK). |
| [Cloudflare — Workers / Wrangler / OpenNext](Cloudflare/Workers/project-notes.md) | Workers + Wrangler `.md`, OpenNext get-started HTML (2026-12-21) | [project-notes.md](Cloudflare/Workers/project-notes.md) | patriotronix-site runtime (OpenNext) + Meridian edge (plain Worker). |
| [Cloudflare — D1](Cloudflare/D1/project-notes.md) | `d1/index.md` (2026-12-21) | [project-notes.md](Cloudflare/D1/project-notes.md) | **Both projects** (separate `DB` databases: site store + `meridian-edge-db`). |
| [Cloudflare — R2](Cloudflare/R2/project-notes.md) | `r2/index.md` (2026-12-21) | [project-notes.md](Cloudflare/R2/project-notes.md) | patriotronix-site media + digital downloads (`MEDIA` binding). |
| [Cloudflare — Turnstile](Cloudflare/Turnstile/project-notes.md) | `turnstile/get-started/server-side-validation/index.md` (2026-12-21) | [project-notes.md](Cloudflare/Turnstile/project-notes.md) | **Both projects** (site: skip-if-unconfigured; Meridian edge: fail-closed + hostname check). |
| [Cloudflare — Access](Cloudflare/Access/project-notes.md) | `.../authorization-cookie/validating-json/index.md` (2026-12-21) | [project-notes.md](Cloudflare/Access/project-notes.md) | **Both projects**: site `/admin` (jose) + Meridian edge/core (hand-rolled/Rust verify). |
| [Cloudflare — Web Analytics](Cloudflare/Web%20Analytics/project-notes.md) | `web-analytics/index.md` (2026-12-21) | [project-notes.md](Cloudflare/Web%20Analytics/project-notes.md) | patriotronix-site optional cookieless beacon. |
| [jose — JWT Verification](jose/JWT%20Verification/project-notes.md) | panva/jose README (2026-12-21) | [project-notes.md](jose/JWT%20Verification/project-notes.md) | patriotronix-site Access JWT/JWKS checks. |
| [Zod — Schema Validation](Zod/Schema%20Validation/project-notes.md) | colinhacks/zod README (2026-12-21) | [project-notes.md](Zod/Schema%20Validation/project-notes.md) | **Both projects** (same pinned major v4). |
| [Printful — API](Printful/API/project-notes.md) | official `openapi.json` (2026-12-21) | [project-notes.md](Printful/API/project-notes.md) | patriotronix-site supplier adapter. |
| [Printify — API](Printify/API/project-notes.md) | official `openapi.json` (2026-12-21) | [project-notes.md](Printify/API/project-notes.md) | patriotronix-site supplier adapter. |
| [Prodigi — Print API](Prodigi/API/project-notes.md) | official v4 docs HTML (2026-12-21) | [project-notes.md](Prodigi/API/project-notes.md) | patriotronix-site supplier adapter. ⚠️ Adapter uses v4.0; upstream now promotes v5 — see notes. |
| [Mouser — API](Mouser/API/project-notes.md) | ⚠️ Not pulled 2026-12-21 (bot-blocked; canonical URLs in notes) | [project-notes.md](Mouser/API/project-notes.md) | patriotronix-site supplier adapter (code-verified inventory in notes). |
| [CJ Dropshipping — API](CJ%20Dropshipping/API/project-notes.md) | introduction / get-access-token / webhook HTML (2026-12-21) | [project-notes.md](CJ%20Dropshipping/API/project-notes.md) | patriotronix-site supplier adapter. |
| [Next.js — App Router](Next.js/App%20Router/project-notes.md) | `docs/app/getting-started/installation.md` (2026-12-21) | [project-notes.md](Next.js/App%20Router/project-notes.md) | patriotronix-site framework. ⚠️ Local `node_modules/next/dist/docs/` (16.5.0) is the version authority. |
| [React](React/Learn/project-notes.md) | `react.dev/learn.md` (2026-12-21) | [project-notes.md](React/Learn/project-notes.md) | **Both projects** (site 19.3.1, Meridian dashboard ^19.2.0). |
| [Kalshi — Perps/Margin API](Kalshi/Perps%20Margin%20API/project-notes.md) | `perps_openapi.yaml`, `perps_asyncapi.yaml` (2026-12-21) | [project-notes.md](Kalshi/Perps%20Margin%20API/project-notes.md) | Meridian core venues (hand-rolled, Ed25519-signed). |
| [Coinbase — Advanced Trade API](Coinbase/Advanced%20Trade%20API/project-notes.md) | `advanced-trade-spec.yaml` (2026-12-21) | [project-notes.md](Coinbase/Advanced%20Trade%20API/project-notes.md) | Meridian core venues (hand-rolled, CDP ES256 JWT). |
| [Bitnomial — Public Market Data](Bitnomial/Public%20Market%20Data%20API/project-notes.md) | overview + websocket/book HTML (2026-12-21) | [project-notes.md](Bitnomial/Public%20Market%20Data%20API/project-notes.md) | Meridian core (public data only, no auth/orders). |
| [Groq — Chat Completions](Groq/Chat%20Completions%20API/project-notes.md) | `docs/openai.md`, `docs/models.md` (2026-12-21) | [project-notes.md](Groq/Chat%20Completions%20API/project-notes.md) | Meridian LLM gateway — catalogued only, **disabled, no key loaded**. |
| [NVIDIA NIM — LLM API](NVIDIA%20NIM/LLM%20API/project-notes.md) | `nim/reference/llm-apis.md` (2026-12-21) | [project-notes.md](NVIDIA%20NIM/LLM%20API/project-notes.md) | Meridian LLM gateway — catalogued only, **disabled**. |
| [Google Gemini — API](Google%20Gemini/Generative%20Language%20API/project-notes.md) | `gemini-api/docs/index.md` (2026-12-21) | [project-notes.md](Google%20Gemini/Generative%20Language%20API/project-notes.md) | Meridian LLM gateway — catalogued only, **disabled**. |
| [OpenRouter — Chat Completions](OpenRouter/Chat%20Completions%20API/project-notes.md) | create-chat-completion + list-models `.md` (2026-12-21) | [project-notes.md](OpenRouter/Chat%20Completions%20API/project-notes.md) | Meridian LLM gateway — catalogued only, **disabled**; `:free` enforced. |
| [Postmark — Email API](Postmark/Email%20API/project-notes.md) | `developer/api/email-api` HTML (2026-12-21) | [project-notes.md](Postmark/Email%20API/project-notes.md) | Meridian edge waitlist email — implemented alternative, Resend is configured default. |
| [Cloudflare — KV](Cloudflare/KV/project-notes.md) | `kv/index.md` (2026-12-21) | [project-notes.md](Cloudflare/KV/project-notes.md) | Meridian edge (`PUBLIC_CACHE`). |
| [Cloudflare — Tunnel](Cloudflare/Tunnel/project-notes.md) | `cloudflare-tunnel/index.md` (2026-12-21) | [project-notes.md](Cloudflare/Tunnel/project-notes.md) | Meridian infra (cloudflared, tunnel/oracle profiles). |
| [Web Push — VAPID (RFC 8292)](Web%20Push/VAPID/project-notes.md) | RFC 8292 text (2026-12-21) | [project-notes.md](Web%20Push/VAPID/project-notes.md) | Meridian edge push fan-out (hand-rolled WebCrypto). |
| [Web Push — Encryption (RFC 8291)](Web%20Push/Message%20Encryption/project-notes.md) | RFC 8291 text (2026-12-21) | [project-notes.md](Web%20Push/Message%20Encryption/project-notes.md) | Meridian edge push sealing (RFC 8188 `aes128gcm`). |
| [SQLx — Database Driver](SQLx/Database%20Driver/project-notes.md) | launchbadge/sqlx README (2026-12-21) | [project-notes.md](SQLx/Database%20Driver/project-notes.md) | Meridian core persistence (PostgreSQL deployed, SQLite tests/local). |
| [Axum — Web Framework](Axum/Web%20Framework/project-notes.md) | tokio-rs/axum README (2026-12-21) | [project-notes.md](Axum/Web%20Framework/project-notes.md) | Meridian core API server. |
| [WebAuthn — Passkeys (webauthn-rs)](WebAuthn/Passkeys%20-%20webauthn-rs/project-notes.md) | yaleman/webauthn-rs README (2026-12-21) | [project-notes.md](WebAuthn/Passkeys%20-%20webauthn-rs/project-notes.md) | Meridian core owner step-up (feature-gated). |
| [TanStack Query](TanStack%20Query/Data%20Fetching/project-notes.md) | TanStack/query README (2026-12-21) | [project-notes.md](TanStack%20Query/Data%20Fetching/project-notes.md) | Meridian dashboard data layer. |
| [Zustand](Zustand/State%20Management/project-notes.md) | pmndrs/zustand README (2026-12-21) | [project-notes.md](Zustand/State%20Management/project-notes.md) | Meridian dashboard client state. |
| [Decimal.js](Decimal.js/Decimal%20Arithmetic/project-notes.md) | MikeMcl/decimal.js README (2026-12-21) | [project-notes.md](Decimal.js/Decimal%20Arithmetic/project-notes.md) | Meridian dashboard decimal display. |
| [ESP-IDF — Firmware Platform](ESP-IDF/Firmware%20Platform/project-notes.md) | ESP-IDF v5.4.5 ESP32-S3 docs HTML (2026-12-21) | [project-notes.md](ESP-IDF/Firmware%20Platform/project-notes.md) | Meridian firmware (ESP32-S3, bring-up state). |
| [Meridian — Internal APIs](Meridian/Internal%20APIs/project-notes.md) | — (first-party; no upstream file) | [project-notes.md](Meridian/Internal%20APIs/project-notes.md) | **Both projects**: core Axum API, edge public/ingest/watchdog/push routes, site↔edge public-record. |

Full dependency-by-dependency research with dispositions (including build/test tooling and Rust foundation crates not verbatim-filed, with reasons): [INVENTORY.md](INVENTORY.md).
