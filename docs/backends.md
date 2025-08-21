# Backends

Tabber treats all non‑Ollama servers as OpenAI‑compatible and uses a single provider configuration.

## OpenAI‑Compatible

- Endpoints:
  - `/v1/completions` (preferred for FIM)
  - `/v1/chat/completions`
- Requests include:
  - Model name, temperature, max tokens
  - Stops: double‑newline ("\n\n") for most languages so models can emit one leading newline; plus token‑leakage guards
  - FIM prompt embedding (templates) or `suffix` parameter for `/v1/completions`
- Resource controls:
  - 10s per‑request timeout
  - Single in‑flight; new requests abort previous ones
  - Retry once on certain 400s (reduced tokens, no stop)

## Presets (backwards‑compat)

- `openai` → baseUrl `https://api.openai.com`, chat by default
- `lmstudio` → baseUrl `http://127.0.0.1:1234`, completions by default
- `ollama` → baseUrl `http://localhost:11434` (requires OpenAI API compatibility)

You can always override with `tabber.provider.*`.
