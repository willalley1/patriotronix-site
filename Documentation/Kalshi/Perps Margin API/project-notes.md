# Kalshi Perps/Margin API · project notes (Meridian)

- **Retrieved:** 2026-12-21 · **Applies to:** Meridian core (`A:\Trading bot\core\crates\venues\kalshi` + `kalshi-proto`). Read-only reference from this repo.
- **Sources saved here (verbatim official specs — the code’s generated types cite these exact URLs, checked 2026-11-29):**
  - `upstream-perps-openapi.yaml` ← <https://docs.kalshi.com/perps_openapi.yaml>
    SHA-256 `436753374B269267716266CFCDF466E77668E2E0058C29C46B4BBC0511EA845B`
  - `upstream-perps-asyncapi.yaml` ← <https://docs.kalshi.com/perps_asyncapi.yaml>
    SHA-256 `BD23FFA326F2C08A7204F7F4EF4B04E733E84D819220F7D389FE771166C8FC06`
  Human docs: <https://docs.kalshi.com/margin>, `getting_started/api_keys`, `getting_started/api_environments`, `getting_started/rate_limits`.

## How Meridian uses it

Hand-rolled client over `reqwest` (REST) + `tokio-tungstenite` (WS), **no Kalshi SDK crate**. `kalshi-proto` holds generated REST/WS types + normalisation; `kalshi` holds transport/reconcile.

- Bases (from `kalshi-proto/src/config.rs`): prod REST `https://external-api.kalshi.com/trade-api/v2`, demo `https://external-api.demo.kalshi.co/trade-api/v2`; margin WS `wss://external-api-margin-ws.{kalshi.com|demo.kalshi.co}/trade-api/ws/v2/margin`, user WS `wss://margin-user-ws.{...}/trade-api/ws/v2/margin`.
- Auth: Ed25519 signing (RSA-PSS dropped, CC09) — headers `KALSHI-ACCESS-KEY`, `KALSHI-ACCESS-TIMESTAMP` (ms, ±30 s skew window), `KALSHI-ACCESS-SIGNATURE` (Base64) over `<timestamp_ms><METHOD><path-without-query>`. Credentials supplied by host as secrets; example env carries **demo only** (`KALSHI_DEMO_API_KEY_ID`, `KALSHI_DEMO_PRIVATE_KEY_PEM` in `infra/.env.core.example`) — never commit prod keys.
- REST surface used: margin markets/schedules/orderbooks, funding-rate estimate, trades, orders (create/amend/decrease/cancel), positions, balance, fills, funding history/fees. Core API also does unauthenticated public discovery/trades/books fetches (`crates/api/src/host/*`).
- WS: public margin ticker/trade/book channels + authenticated user order/fill channels; reconnect/backoff via `meridian-venues-common`.

## Notes / gaps

- Safety gates live outside this client: risk engine approval, paper/demo/live modes, kill switch — the venue crate must never bypass them (see Meridian `AGENTS.md`). This Documentation copy is reference only; the Trading bot repo is read-only from here.
- Re-pull both YAMLs when Kalshi changes specs (codegen in `kalshi-proto` is driven from them); hash changes = regenerate before coding against new fields.
