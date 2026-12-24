# NVIDIA NIM LLM API · project notes (Meridian LLM gateway)

- **Retrieved:** 2026-12-21 · **Status in Meridian: catalogued only — layer disabled, no key loaded.**
- **Source saved here:** `upstream-llm-apis.md` ←
  <https://docs.api.nvidia.com/nim/reference/llm-apis.md>
  SHA-256 `E1B8C10BB892D753C5171D64003013D93010517391415FA7B3E3F62D0CC39AFC`

## Connection to Meridian

- One of the four permitted free-tier LLM providers in `core/crates/llm-gateway/model_catalog.yaml`
  (models incl. `nvidia/nemotron-3-ultra-550b-a55b`, `mistralai/mistral-large-4-1t-a52b`,
  `z-ai/glm-5.3-flash`), cost ceiling `"0"` enforced; `key_loaded: false` today.
- Wire shape if enabled: OpenAI-compatible
  `POST https://integrate.api.nvidia.com/v1/chat/completions`, inventory
  `GET https://integrate.api.nvidia.com/v1/models` (public list, per gateway README checked 2026-12-09).
  No NVIDIA SDK — the generic reqwest HTTP bridge with registered-endpoint bearer handling.

## Notes / gaps

- Free developer-program limits/credits were not documented on the pages the gateway checked — verify before enabling; treat any 429/credit error as fail-closed rules-only.
- Model IDs drift; re-check the live models list before updating the catalog.
