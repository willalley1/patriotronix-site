# Google Gemini API · project notes (Meridian LLM gateway)

- **Retrieved:** 2026-12-21 · **Status in Meridian: catalogued only — layer disabled, no key loaded.**
- **Source saved here:** `upstream-docs-index.md` ←
  <https://ai.google.dev/gemini-api/docs/index.md>
  SHA-256 `A6EE1BF45C90831C7CF3ED48DDA56FC26AAAFFC6D1092AC65D7770208BDCD863`
  (entry page; per-endpoint detail lives under the same docs tree — pull the
  specific page verbatim before coding against it.)

## Connection to Meridian

- Permitted free-tier provider `google_gemini` in `llm-gateway/model_catalog.yaml`
  (cost ceiling `"0"`; `key_loaded: false`, layer `enabled: false`).
- Wire shape if enabled: OpenAI-compatible chat completions at
  `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`;
  inventory `GET https://generativelanguage.googleapis.com/v1beta/models`
  (per `model_inventory.rs`). No Google SDK — generic reqwest bridge.
- Pricing/free-tier context checked by the gateway (2026-12-09):
  <https://ai.google.dev/gemini-api/docs/pricing> (“free of charge” rows; per-model
  RPM/RPD shown only in AI Studio — unverified there).

## Notes / gaps

- Free-tier prompts may be used by Google to improve its products (gateway README flags this) — another reason the layer stays off until the owner explicitly enables it with that understood.
- Keep API keys out of env examples/git; host secret loading only.
