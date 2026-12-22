# SQLx (SQLite + PostgreSQL) · project notes (Meridian core)

- **Retrieved:** 2026-12-21 · **Version:** workspace `sqlx 0.9.1` (features: `runtime-tokio`, `tls-rustls`, `sqlite`, `postgres`, `any`).
- **Source:** `upstream-readme.md` ← <https://raw.githubusercontent.com/launchbadge/sqlx/main/README.md>
  SHA-256 `C6258F06EB7BCE4450067D08F45234680E280C413EC7A8B52F3DC24722AE04B0`
  (upstream `main` README; behaviour is pinned by the 0.9.1 lockfile in Meridian.)

## How Meridian uses it

- `core/crates/persistence` — the `EventStore` (append/replay journal) over SQLx:
  URL scheme selects backend (`postgres:`/`postgresql:` vs `sqlite:`), schema creation differs per backend.
  - **PostgreSQL (deployed):** `postgres:16-alpine` in `infra/docker-compose.yml`; core reads `DATABASE_URL` / `MERIDIAN_JOURNAL_URL` (or `*_FILE` secret-file variants), password from sops-rendered env — never hard-coded.
  - **SQLite (tests/local):** file URLs like `sqlite:/tmp/fixture.sqlite?mode=rwc` in crate tests/examples; same journal semantics proven by reopen/concurrency tests.
- Vendor docs to pair with this: PostgreSQL 16 manual <https://www.postgresql.org/docs/16/> and SQLite <https://sqlite.org/docs.html> (URLs only — the driver contract above is what the code depends on).

## Notes

- One writer per tenant for the hosted LLM journal etc. — persistence layer offers append/replay, **no distributed lease** (gateway README). Don’t run two cores against one journal.
- Secret-file env (`DATABASE_URL_FILE`, `MERIDIAN_JOURNAL_URL_FILE`) supported by the host binary; setting both plain and `_FILE` fails closed.
