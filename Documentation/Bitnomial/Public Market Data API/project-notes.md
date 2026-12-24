# Bitnomial Public Market Data API · project notes (Meridian)

- **Retrieved:** 2026-12-21 · **Applies to:** Meridian core (`core/crates/venues/bitnomial`).
- **Sources saved here (verbatim official HTML; Bitnomial publishes no `.md`/spec file):**
  - `upstream-overview.html` ← <https://bitnomial.com/exchange/docs/api/overview/>
    SHA-256 `0191A950E988AB5393E2734E2A496AE4C9607CCA7DA6EAB6BA67DCF14DE318A9`
  - `upstream-websocket-book.html` ← <https://bitnomial.com/exchange/docs/api/websocket/book/>
    SHA-256 `D401DC8B752377F0358E19055EA7542C173672CD69A90297974968D47714DC73`

## How Meridian uses it — public data only

Per the crate README/lib docs: **no authentication, no order entry, no signing.**

- Discovery: `GET https://bitnomial.com/exchange/api/v1/prod/product/specs/?active=true`
  is the instrument universe; only `type = perpetual` (listed US perpetuals) is kept, cached with a TTL (`ProductSpecCache`).
- WebSocket: public book/trade subscription + frame parsing (`subscribe_frame`, book cursor with `ack_id` compaction/gap detection); reconnect backoff from `meridian-venues-common`.
- Normalisation quirk to know: canonical `venue_id` is `kraken` (shared schema has no `bitnomial` value, CU03); fees are not in the public spec so fee bps fields are zero / `fees_not_in_public_spec`.

## Notes / gaps

- If order entry for Bitnomial is ever wanted, that is a new authenticated integration (different docs surface) — do not extend this public crate by assumption.
- Specs were checked upstream on 2026-11-29 (crate README); re-pull the HTML pages when frames change (hashes above show drift).
