# API / SDK inventory — both projects

Complete research pass, 2026-12-21: every external API, SDK, platform and
direct dependency in `A:\patriotronix-site\` and `A:\Trading bot\` (Meridian),
with a disposition for each. “Filed” = verbatim upstream documentation +
`project-notes.md` exist in this library (see `README.md` index).

## How to read this

- **Filed topics** are the Tier-1 set: external service APIs and platform SDKs
  the code actually talks to (venues, email, Cloudflare services, payments,
  supplier APIs, LLM providers, Web Push standards, database drivers,
  auth libraries, major frameworks with maintainable single-page docs).
- **Not verbatim-filed** rows give the reason and the official URL / local
  source instead — nothing is silently omitted:
  - *Build/test tooling* (Vite, Vitest, Playwright, Tailwind, TypeScript,
    ESLint, Prettier, pnpm, Wrangler already filed under Workers): no runtime
    API surface; versions pinned in manifests govern.
  - *Rust foundation crates* (tokio, serde, rust_decimal, uuid, chrono/jiff,
    sha2, base64, secrecy, zeroize, tracing, thiserror/anyhow, futures-util,
    url/http, pem/pkcs8 helpers, cxx): language/runtime libraries whose “docs”
    are the full crates.io/docs.rs API reference at the locked version
    (`core/Cargo.lock` in Meridian). Their *usage* is documented inside the
    consuming topic notes (venues via reqwest/tungstenite, persistence via
    SQLx, core API via Axum). Transport matters: reqwest 0.12 (rustls) +
    tokio-tungstenite 0.29 are the HTTP/WS stacks behind every venue client.
  - *Internal/first-party*: workspace crates/packages and internal APIs —
    see the Internal APIs topic; sources of truth are in the two repos.
  - *Infra executables* (Docker/Postgres/Ollama/cloudflared/OpenTofu/nginx/
    systemd/sops-age): deployment platform, listed with versions; the ones
    with a runtime API contract (Postgres via SQLx, cloudflared Tunnel) are filed.

## patriotronix-site

### External APIs / platform SDKs — filed

| Item | Version / form | Topic |
|---|---|---|
| Stripe (Node SDK, hosted Checkout, webhooks) | `stripe ^23.3.0` | [API Keys](Stripe/API%20Keys/project-notes.md) · [Checkout](Stripe/Checkout/project-notes.md) · [Webhooks](Stripe/Webhooks/project-notes.md) |
| Resend HTTP API | raw `fetch`, no SDK | [Resend](Resend/Email%20API/project-notes.md) |
| Cloudflare Workers + Wrangler + OpenNext | `@opennextjs/cloudflare 1.20.20`, `wrangler 4.171.0` | [Workers](Cloudflare/Workers/project-notes.md) |
| Cloudflare D1 | binding `DB` | [D1](Cloudflare/D1/project-notes.md) |
| Cloudflare R2 | binding `MEDIA` | [R2](Cloudflare/R2/project-notes.md) |
| Cloudflare Turnstile `siteverify` | raw `fetch` | [Turnstile](Cloudflare/Turnstile/project-notes.md) |
| Cloudflare Access JWT (via jose) | `jose ^6.3.1` | [Access](Cloudflare/Access/project-notes.md) · [jose](jose/JWT%20Verification/project-notes.md) |
| Cloudflare Web Analytics beacon | optional env token | [Web Analytics](Cloudflare/Web%20Analytics/project-notes.md) |
| Printful API | raw REST + webhook | [Printful](Printful/API/project-notes.md) |
| Printify API | raw REST + webhook | [Printify](Printify/API/project-notes.md) |
| Prodigi Print API | raw REST + webhook (v4.0 in code; upstream now v5) | [Prodigi](Prodigi/API/project-notes.md) |
| Mouser API | raw POST, query `apiKey` | [Mouser](Mouser/API/project-notes.md) — ⚠️ upstream pull blocked 2026-12-21, canonical URLs recorded |
| CJ Dropshipping API | raw REST, token exchange | [CJ Dropshipping](CJ%20Dropshipping/API/project-notes.md) |
| Meridian edge public API (first-party) | server-side fetch, zod-validated | [Internal APIs](Meridian/Internal%20APIs/project-notes.md) |

### Libraries / frameworks — filed or listed

| Item | Version | Disposition |
|---|---|---|
| Next.js (App Router) | `16.5.0` | **Filed** entry page; ⚠️ local `node_modules/next/dist/docs/` is the version authority (repo `AGENTS.md`) — [Next.js](Next.js/App%20Router/project-notes.md) |
| React / react-dom | `19.3.1` | **Filed** — [React](React/Learn/project-notes.md) |
| Zod | `4.6.7` | **Filed** (shared with Meridian) — [Zod](Zod/Schema%20Validation/project-notes.md) |
| Tailwind CSS + PostCSS plugin | `4.3.5` | Not verbatim-filed (build tooling, no runtime API): <https://tailwindcss.com/docs>. Design tokens are generated from Meridian (`tokens/meridian.lock.json`), never hand-edited. |
| TypeScript / Vitest / ESLint-alikes / `@types/*` | TS `5.9.3`, Vitest `^5.1.2` | Not verbatim-filed (tooling/types): <https://www.typescriptlang.org/docs/> · <https://vitest.dev/> |

No other runtime deps. No Google Fonts/external CDN (OG images via `next/og`,
media via R2/supplier URLs). First-party analytics sink (`/api/events` → D1) is
internal — see `docs/store-operations.md` §10.

## Meridian (`A:\Trading bot`) — read-only reference

### External APIs / protocols — filed

| Item | Form in code | Topic |
|---|---|---|
| Kalshi Perps/Margin API | hand-rolled reqwest/WS, Ed25519-signed; generated types from official YAML | [Kalshi](Kalshi/Perps%20Margin%20API/project-notes.md) |
| Coinbase Advanced Trade (CDP) | hand-rolled reqwest/WS, ES256 JWT (CDP keys) | [Coinbase](Coinbase/Advanced%20Trade%20API/project-notes.md) |
| Bitnomial public market data | public REST specs + WS book/trades, no auth/orders | [Bitnomial](Bitnomial/Public%20Market%20Data%20API/project-notes.md) |
| Groq (OpenAI-compatible) | catalog-only ⏸ disabled, no key | [Groq](Groq/Chat%20Completions%20API/project-notes.md) |
| NVIDIA NIM LLM API | catalog-only ⏸ disabled, no key | [NVIDIA NIM](NVIDIA%20NIM/LLM%20API/project-notes.md) |
| Google Gemini | catalog-only ⏸ disabled, no key | [Google Gemini](Google%20Gemini/Generative%20Language%20API/project-notes.md) |
| OpenRouter | catalog-only ⏸ disabled, no key; `:free` enforcement | [OpenRouter](OpenRouter/Chat%20Completions%20API/project-notes.md) |
| Cloudflare Workers (edge, plain) | `wrangler ^4.171.0`, `@cloudflare/workers-types` | [Workers — Meridian section](Cloudflare/Workers/project-notes.md) |
| Cloudflare D1 (`meridian-edge-db`) | binding `DB` | [D1 — Meridian section](Cloudflare/D1/project-notes.md) |
| Cloudflare KV (`PUBLIC_CACHE`) | watchdog/public cache | [KV](Cloudflare/KV/project-notes.md) |
| Cloudflare Turnstile (edge, fail-closed + hostname) | `siteverify` raw fetch | [Turnstile — Meridian section](Cloudflare/Turnstile/project-notes.md) |
| Cloudflare Access (edge hand-rolled WebCrypto; core Rust verify) | RS256+ES256 JWKS | [Access — Meridian section](Cloudflare/Access/project-notes.md) |
| Resend (waitlist template email) | raw fetch + idempotency/retry | [Resend — Meridian section](Resend/Email%20API/project-notes.md) |
| Postmark (alternative waitlist email) | raw fetch, not default | [Postmark](Postmark/Email%20API/project-notes.md) |
| Web Push VAPID (RFC 8292) + encryption (RFC 8291/8188) | hand-rolled WebCrypto | [VAPID](Web%20Push/VAPID/project-notes.md) · [Encryption](Web%20Push/Message%20Encryption/project-notes.md) |
| Cloudflare Tunnel (cloudflared) | compose `tunnel`/`oracle` profiles | [Tunnel](Cloudflare/Tunnel/project-notes.md) |
| PostgreSQL 16 + SQLite via SQLx | `sqlx 0.9.1`; PG in compose, SQLite tests/local | [SQLx](SQLx/Database%20Driver/project-notes.md) |
| WebAuthn passkeys (webauthn-rs) | `=0.6.3`, feature-gated owner step-up | [WebAuthn](WebAuthn/Passkeys%20-%20webauthn-rs/project-notes.md) |
| ESP-IDF v5.4.5 (ESP32-S3 firmware) | CMake platform, no live transport yet | [ESP-IDF](ESP-IDF/Firmware%20Platform/project-notes.md) |
| Core/edge/dashboard internal APIs | Axum + generated clients, first-party | [Internal APIs](Meridian/Internal%20APIs/project-notes.md) |

Confirmed **absent** (searched): Stripe anywhere in Meridian (only a fake
`sk_live_…` string in a push-redaction test), exchange SDK crates/ccxt (all
venue clients hand-rolled), `jose` in edge (hand-rolled verify instead),
any broker besides Kalshi/Coinbase/Bitnomial( public data).

### Rust crates (direct, `core/Cargo.toml` workspace + per-crate)

| Crate | Version | Role / disposition |
|---|---|---|
| tokio | `1` (multi-thread, net, time, signal) | Runtime for everything — foundation, see above |
| reqwest | `0.12` rustls (+json in venues) | HTTP client for venues/LLM/watchdog/discovery |
| tokio-tungstenite | `0.29` rustls-webpki-roots | WS client for venue streams |
| axum | `0.8` | **Filed** — [Axum](Axum/Web%20Framework/project-notes.md) |
| sqlx | `0.9.1` | **Filed** — [SQLx](SQLx/Database%20Driver/project-notes.md) |
| serde / serde_json / serde_json_canonicalizer `=0.4.1` | `1` / opt. | (De)serialisation + canonical JSON for signing |
| rust_decimal | `1` serde-with-str | Decimal money types (wire = strings) |
| uuid | `1` v7 | IDs (time-ordered) |
| chrono / jiff `=1.1.0` | `0.4` | Time handling (venue timestamps) |
| ed25519-dalek `3`, ring `0.17`, sha2 `0.11` | — | Signing/hashing (Kalshi Ed25519, Coinbase ES256 via ring, risk signatures) |
| base64 `0.23`, url `2`, http `1` | — | Encodings/URIs/HTTP types |
| secrecy `0.10`, zeroize `1` | — | Secret handling/redaction |
| pem-rfc7468 `1`, pkcs8 `0.11` | — | PEM key parsing (venue credentials) |
| jsonschema `0.66` | — | JSON Schema validation (configs/schemas) |
| webauthn-rs `=0.6.3` (+serde_json_canonicalizer) | opt. feature | **Filed** — [WebAuthn](WebAuthn/Passkeys%20-%20webauthn-rs/project-notes.md) |
| cxx / cxx-build `1` | — | FFI to C++ TA component (`meridian-ta-sys`) |
| tower `0.5` (dev), tracing/tracing-subscriber, thiserror `2`, anyhow `1`, proptest `1`, tempfile `3`, serde_cbor_2 (dev) | — | Support/dev/test utilities |
| Internal crates | — | `api, backtest, bus, core-types, engine, llm-gateway, marketdata, oms, persistence, portfolio, risk, sim, strategies, venue-api, venues/{common,kalshi,kalshi-proto,coinbase,bitnomial}` — first-party, in-repo docs READMEs |

### TypeScript (edge / dashboard / e2e / shared)

| Item | Version | Disposition |
|---|---|---|
| zod (edge, dashboard, shared schemas) | `^4.6.7` | **Filed** — [Zod](Zod/Schema%20Validation/project-notes.md) |
| React / react-dom (dashboard) | `^19.2.0` | **Filed** — [React](React/Learn/project-notes.md) |
| @tanstack/react-query | `^5.90.2` | **Filed** — [TanStack Query](TanStack%20Query/Data%20Fetching/project-notes.md) |
| zustand | `^5.0.8` | **Filed** — [Zustand](Zustand/State%20Management/project-notes.md) |
| decimal.js | `10.6.0` exact | **Filed** — [Decimal.js](Decimal.js/Decimal%20Arithmetic/project-notes.md) |
| @meridian/design-tokens | `workspace:*` | Internal package; source of the site’s generated tokens (`shared/design-tokens/`) |
| vite + @vitejs/plugin-react | `^8.4.1` / `^5.1.1` | Not verbatim-filed (build tooling): <https://vite.dev/> |
| vitest (edge/dashboard) | `^4.0.8` | Not verbatim-filed (test tooling): <https://vitest.dev/> |
| @playwright/test (e2e) | `^1.65.2` | Not verbatim-filed (test tooling): <https://playwright.dev/> |
| typescript / eslint / prettier / globals / workers-types | TS `^5.9.3` etc. | Tooling/types; `@cloudflare/workers-types` noted under Workers topic |
| pnpm | `12.23.0` (`packageManager`) | Tooling: <https://pnpm.io/> |

### Infra / deployment platform (Meridian `infra/`)

| Item | Form | Disposition |
|---|---|---|
| PostgreSQL | `postgres:16-alpine` compose service | **Filed** via [SQLx](SQLx/Database%20Driver/project-notes.md) topic |
| Docker + Compose | Dockerfiles for core/dashboard; profiles local/oracle/tunnel/llm | Tooling: <https://docs.docker.com/> — compose rules annotated in `infra/docker-compose.yml` |
| cloudflared (Tunnel) | pinned-digest image, token in `.env.tunnel` | **Filed** — [Tunnel](Cloudflare/Tunnel/project-notes.md) |
| OpenTofu + providers | `infra/tofu/`: OCI `~>6.20`, Cloudflare `~>4.45`, random `~>3.6`; local state | Tooling/IaC: <https://opentofu.org/docs/> — providers are management-plane SDKs only (provisioning), never runtime deps |
| nginx + systemd | `infra/nginx/`, `infra/systemd/` host units | Host tooling, no app API surface |
| sops/age secrets | `infra/age/`, `infra/secrets-helper/` render chmod-600 env files | Tooling; secrets never in git (see `.env.core.example` header) |
| Ollama (local LLM) | compose profile `llm`, **off by default** | Optional local bridge endpoint only; gateway/cloud providers above govern hosted calls |
| ESP-IDF Docker image | `espressif/idf:v5.4.5` | **Filed** — [ESP-IDF](ESP-IDF/Firmware%20Platform/project-notes.md) |

## Known gaps / exceptions (tracked, not hidden)

1. **Mouser upstream docs not pulled** — bot-blocked from this network on
   2026-12-21; canonical URLs + code-verified contract in the Mouser topic.
2. **Prodigi v4 vs v5** — adapter uses v4.0; upstream promotes v5. Verify
   support status before extending (Prodigi topic).
3. **LLM providers disabled** — catalog/inventory only, no keys; re-check free
   tiers before enabling (each LLM topic lists unverified items).
4. **Printful/Printify/OpenAPI drift** — specs saved 2026-12-21; hashes in
   topics detect upstream changes.
5. **Framework docs version skew** — Next.js online page is orientation only;
   local 16.5.0 docs govern (Next topic). Rust crate docs are lockfile-pinned
   upstream, not copied (see “how to read” above).
