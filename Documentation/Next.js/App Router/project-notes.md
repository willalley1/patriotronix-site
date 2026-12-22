# Next.js (App Router) · project notes (patriotronix-site)

- **Retrieved:** 2026-12-21 · **Version pinned:** `next 16.5.0` (`package.json`).
- **Source saved here:** `upstream-getting-started-installation.md` ←
  <https://nextjs.org/docs/app/getting-started/installation.md>
  SHA-256 `E28038EFF488C73821D5ED18E7DA6E1D45B0D1BA49C6D55628A8000E25A4F09B`

## ⚠️ Version authority (important)

`AGENTS.md` (repo rule, from the Next.js agent files block) states this Next.js
**has breaking changes vs older versions** and that the authoritative docs for
this repo are the **locally installed** ones at
`node_modules/next/dist/docs/` (resolved from the repo root). The online page
saved here is for orientation (entry/installation); **before writing framework
code, read the matching guide in the local 16.5.0 docs** and heed deprecations.
Do not code against memory of older Next.js APIs (routing, caching, `headers()`,
route handlers) — several are changed in v16.

## How the site uses it

- App Router app (`src/app/**`): storefront, `/store`, `/admin`, legal pages,
  API routes (`/api/checkout`, `/api/stripe/webhook`, `/api/events`,
  `/api/public-record`, `/api/downloads/[token]`, supplier webhooks, `/media/[...key]`).
- Server Components by default; dynamic per-request rendering from D1/R2
  (no ISR cached pages today — see Workers/OpenNext notes).
- `next/og` `ImageResponse` for OG/Twitter images (`src/lib/og-image.tsx`);
  `next.config.ts` security headers + `initOpenNextCloudflareForDev()` in dev only.
- Proxy/middleware behaviour (`src/proxy.ts`, noindex header rules) is
  version-sensitive — check local docs when touching it.

## Meridian

Meridian does **not** use Next.js (dashboard is Vite+React SPA; edge is a plain
Worker; core is Rust/Axum). Don’t carry Next patterns across.
