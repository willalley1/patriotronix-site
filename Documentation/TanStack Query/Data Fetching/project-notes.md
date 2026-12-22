# TanStack Query · project notes (Meridian dashboard)

- **Retrieved:** 2026-12-21 · **Version:** `@tanstack/react-query ^5.90.2` (dashboard).
- **Source:** `upstream-readme.md` ← <https://raw.githubusercontent.com/TanStack/query/main/README.md>
  SHA-256 `AD43B129D0DD9DD325EE53CB79862DEF8958EF1A7F18CFCE2BC61400514B92D6`
  (upstream `main` README is a pointer into the monorepo packages; pin ^5.90.2 governs.)

## How Meridian uses it

- Dashboard data layer over the **generated** core API client
  (`dashboard/src/api/generated/client.ts` ← `core/crates/api/openapi.json`):
  `useQuery`-style fetches for status/read planes, mutations for owner actions,
  refetch/invalidation coordinated with the WS recovery/stream UI.
- Responses are zod-parsed via the generated/shared schemas before use — TanStack caches transport results, it does not bypass schema validation.

## Notes

- patriotronix-site does not use TanStack Query (server components fetch per-request).
- Generated client/schemas are codegen output (`pnpm codegen` in dashboard scripts) — regenerate from the Meridian OpenAPI instead of editing.
