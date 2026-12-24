# OpenRouter API · project notes (Meridian LLM gateway)

- **Retrieved:** 2026-12-21 · **Status in Meridian: catalogued only — layer disabled, no key loaded.**
- **Sources saved here:**
  - `upstream-create-chat-completion.md` ←
    <https://openrouter.ai/docs/api/api-reference/chat/create-a-chat-completion.md>
    SHA-256 `B50AE96A62CE8149948DE3A642DBB81C827C7B5FC0C203CBEC9F1896B84447A2`
  - `upstream-list-models.md` ←
    <https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties.md>
    SHA-256 `41AEDFC0C55C00695AC030640590AA36BBFB55EC687C6EAB3BB1DDC7BE3894A5`

## Connection to Meridian

- Permitted free-tier provider `openrouter` in `llm-gateway/model_catalog.yaml`.
  Loader enforces: cost ceiling `"0"` **and** model IDs must be `:free` variants
  (e.g. `google/gemma-4-31b-it:free`, `nvidia/nemotron-3-ultra-550b-a55b:free`,
  `meta/muse-ember-1.1:free`) — one OpenRouter key can also buy paid variants, so the check matters.
- Wire shape if enabled: `POST https://openrouter.ai/api/v1/chat/completions`
  (OpenAI-compatible), inventory `GET https://openrouter.ai/api/v1/models`
  filtered to `:free` IDs with zero pricing (`model_inventory.rs`).
  No OpenRouter SDK — generic reqwest bridge, registered-endpoint bearer only.
- Known limits from gateway check (2026-12-09): 20 req/min, 50 req/day under 10 purchased credits; a negative balance can return 402 even on free models — treat as fail-closed.

## Notes / gaps

- Docs have already restructured once (old `api-reference/chat` URL 404s; current paths above from OpenRouter’s own `llms.txt` index). Re-derive URLs from <https://openrouter.ai/docs/llms.txt> on refresh.
- `key_loaded: false` / `enabled: false` until owner adds a key via host tooling; never commit the key.
