# Zustand · project notes (Meridian dashboard)

- **Retrieved:** 2026-12-21 · **Version:** `zustand ^5.0.8` (dashboard).
- **Source:** `upstream-readme.md` ← <https://raw.githubusercontent.com/pmndrs/zustand/main/README.md>
  SHA-256 `613B0BD1E7364B49DF281F7430690B9EB9E23D330A7FF441215EFBF4C75103FF`

## How Meridian uses it

- Client-side UI state in the dashboard (view/stream/selection state), complementing TanStack Query for server data — server truth stays in the core API responses, Zustand holds ephemeral client state only.
- No persistence of secrets/trading state in Zustand intended; owner actions still go through the generated API client + Access/passkey gates server-side.

## Notes

- patriotronix-site does not use Zustand (React server components + URL state).
