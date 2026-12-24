# Axum (Rust web framework) · project notes (Meridian core)

- **Retrieved:** 2026-12-21 · **Version:** workspace `axum 0.8` (Tokio-based).
- **Source:** `upstream-readme.md` ← <https://raw.githubusercontent.com/tokio-rs/axum/main/axum/README.md>
  SHA-256 `84412C7A7B2D0CC25C9B56795160C062D7DF4F0154044C97E133916F834B6860`
  (upstream `main`; pin is 0.8 in `core/Cargo.toml` — check 0.8 docs for API detail.)

## How Meridian uses it

- `core/crates/api` (`meridian-core` binary) is an Axum HTTP/WebSocket server:
  read plane (dashboard queries), owner control plane (mode changes, kill switch,
  passkey reauth), public-record/watchdog host tasks, and venue public-data discovery fetches.
- Its contract is first-party: `core/crates/api/openapi.json` + JSON Schemas in
  `shared/schemas/**` (`schemas.meridian.patriotronix.com/*` are schema IDs, served files live in the repo).
  Dashboard types/client are **generated** from that OpenAPI (`dashboard/scripts/codegen.mjs`) — never hand-edit generated clients.
- AuthZ on the owner plane: Cloudflare Access JWT verified by the host (see Cloudflare Access topic) + optional WebAuthn passkey step-up (see WebAuthn topic).

## Notes

- Bindings: compose pins `127.0.0.1:8080` locally; tunnel/hosted profiles change exposure, not the app.
- Feature flag `owner-passkey` additionally enables `axum/ws` (see WebAuthn notes).
