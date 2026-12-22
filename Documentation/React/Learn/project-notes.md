# React · project notes (both projects)

- **Retrieved:** 2026-12-21 · **Versions:** site `react/react-dom 19.3.1`;
  Meridian dashboard `^19.2.0`.
- **Source saved here:** `upstream-learn-index.md` ← <https://react.dev/learn.md>
  SHA-256 `DBCF200C6B0FE94D6F5411C26704FBEEEB00E4BEDDE30F2BE56A1595D0B25F51`
  (official “Learn React” index; per-topic pages live under react.dev/learn).

## How the projects use it

- **Site:** React 19 inside Next.js App Router — Server Components by default,
  Client Components only where interactivity needs them (`"use client"` islands
  such as cart/storefront widgets, analytics beacon). No client data-fetching
  library; pages are server-rendered per request.
- **Meridian dashboard:** Vite SPA (`dashboard/`), React 19 + TanStack Query
  (server state) + Zustand (client state); generated API client from core OpenAPI.

## Notes

- Hooks/rules-of-hooks and Server-vs-Client boundaries are the usual failure
  modes in both codebases — when in doubt, the local pinned types
  (`@types/react` 19.x) plus the React 19 docs linked above govern.
- `react-dom` server rendering on the site goes through Next/OpenNext on
  Workers — no Node-only APIs in render paths.
