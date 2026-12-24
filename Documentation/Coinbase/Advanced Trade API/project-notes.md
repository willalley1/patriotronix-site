# Coinbase Advanced Trade API (CDP) · project notes (Meridian)

- **Retrieved:** 2026-12-21 · **Applies to:** Meridian core (`core/crates/venues/coinbase`).
- **Source saved here:** `upstream-advanced-trade-spec.yaml` ←
  <https://docs.cdp.coinbase.com/api-reference/advanced-trade-api/rest-api/advanced-trade-spec.yaml>
  SHA-256 `E1EDECBC619A505853DFA5B7457F5660F0053C596AF39D949899BD7993BBA4B2`
  Human docs: <https://docs.cdp.coinbase.com/api-reference/advanced-trade-api/rest-api/introduction>,
  WS endpoints/channels/auth under `docs.cdp.coinbase.com/coinbase-app/advanced-trade-apis/websocket/`.

## How Meridian uses it

Hand-rolled client over `reqwest` + `tokio-tungstenite`, **no Coinbase SDK crate**:

- Bases: REST `https://api.coinbase.com` (`/api/v3/brokerage/...`), public WS
  `wss://advanced-trade-ws.coinbase.com`, user WS `wss://advanced-trade-ws-user.coinbase.com`.
  Config hard-rejects non-HTTPS / non-allow-listed hosts so demo wiring can’t leak to prod.
- Auth: CDP **ES256 JWT** — ECDSA P-256 key (`ring`), CDP API-key resource name
  (`organizations/{org_id}/apiKeys/{key_id}`) + PEM private key (SEC1 or PKCS#8),
  short-lived (≤120 s) JWTs per REST/WS request; Ed25519 explicitly unsupported by Coinbase.
  Credentials are host-supplied secrets (`CdpCredentials`, redacted in Debug) — no key values in code/env examples.
- REST surface: products, orders (create/edit/cancel/list), fills, accounts,
  fees/transactions summary, futures balance/positions/sweeps (CFM). Public
  candles/products/trades also fetched unauthenticated by core host discovery.
- WS: subscribe/auth frames for market + user channels with documented rate limits.

## Notes / gaps

- Futures (CFM) endpoints follow Coinbase’s futures guide semantics (balances/positions/sweeps) — check spec paths before extending.
- Same safety rule as Kalshi: risk/mode gates sit above the venue crate; this folder is reference only.
