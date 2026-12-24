# Groq API (OpenAI-compatible) · project notes (Meridian LLM gateway)

- **Retrieved:** 2026-12-21 · **Status in Meridian: catalogued only — layer disabled, no key loaded.**
- **Sources saved here:**
  - `upstream-openai-compatibility.md` ← <https://console.groq.com/docs/openai.md>
    SHA-256 `5D39981FE3AF018268A42BEE3A07E9AAB1F1B902F86DDC76888D89683A73DE49`
  - `upstream-models.md` ← <https://console.groq.com/docs/models.md>
    SHA-256 `AF861DABF06F68F5824E06BB6294CA71D4D1553988B389D5A3092D41BC1F2857`

## Connection to Meridian

- LLM gateway (`core/crates/llm-gateway`) may call **only** four free-tier providers (owner decision 2026-12-08): Groq, NVIDIA, Google Gemini, OpenRouter. The shipped `model_catalog.yaml` lists Groq models (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b` preview) with `max_cost_per_call_usd: "0"` enforced by the loader; every provider currently shows `key_loaded: false`, `enabled: false` until the owner adds keys.
- Wire shape if enabled: OpenAI-compatible `POST https://api.groq.com/openai/v1/chat/completions` (base `https://api.groq.com/openai/v1`), through the gateway’s host-registered HTTP bridge — **no Groq SDK is used** (reqwest only, bearer secret attached only to the registered endpoint, no redirects/retries, response ceilings enforced).
- Model inventory endpoint recorded in code: `GET https://api.groq.com/openai/v1/models`.

## Notes / gaps

- Free-tier model lists/limits change; the gateway README (checked 2026-12-09) already flags unverified free-plan limits. Re-check `upstream-models.md` + rate-limit docs before enabling.
- Never commit a Groq key (`Add-MeridianKey` host process supplies secrets); gateway errors/logs are redacted by design.
