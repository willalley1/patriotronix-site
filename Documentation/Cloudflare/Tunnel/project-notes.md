# Cloudflare Tunnel (cloudflared) · project notes (Meridian infra)

- **Retrieved:** 2026-12-21 · **Applies to:** Meridian hosted/tunnel profiles (`A:\Trading bot\infra`).
- **Source:** `upstream-overview.md` ←
  <https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/index.md>
  SHA-256 `3D94B68EFC9389B62F7C656FD570DCC68E761CB15E7EB8C96AF33AF8F45B1A2C`

## How Meridian uses it

- `docker-compose.yml` service `cloudflared` (pinned digest image), profiles `tunnel`/`oracle` only: `tunnel --no-autoupdate run` with `TUNNEL_TOKEN` from `.env.tunnel` (host/`wrangler`-side secret — compose comments stress it never goes in `.env.core`/`.env`, rule R34).
- Purpose: expose the owner control plane (`control.patriotronix.com`) and public API hostnames without inbound ports on the host; core/dashboard themselves bind `127.0.0.1` only locally.
- Hosted/tunnel mode requires a prebuilt `meridian-core` binary (compose refuses the cargo fallback then, R19).

## Notes

- Tunnel config (routes/hostnames) is Cloudflare-dashboard/Zero-Trust managed; this repo holds only the connector token plumbing. Access JWT verification for the control plane is documented in the Cloudflare Access topic.
- patriotronix-site does not use Tunnel (Workers custom domains instead).
