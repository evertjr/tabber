# Configuration

Tabber is OpenAI‑compatible by default. Configure one provider block and, optionally, choose a backend preset for sensible defaults.

## Settings

- `tabber.backend`: preset only — `openaiCompatible` (default), `lmstudio`, `ollama`, `openai`.
- `tabber.provider.baseUrl`: OpenAI‑compatible base URL (e.g., `http://127.0.0.1:1234`, `https://api.openai.com`).
- `tabber.provider.model`: model name exposed by your server.
- `tabber.provider.apiKey`: optional.
- `tabber.provider.useChatCompletions`: true for `/v1/chat/completions`, false for `/v1/completions`.
- `tabber.fim.template`: `qwen` (default), `codestral`, or `suffix`.
- `tabber.prompt.linesAroundCursor`: window size for prefix/suffix (default 200).
- `tabber.temperature`: default 0.0.
- `tabber.maxResponseChars`: default ~96.

## Presets

Presets only prefill defaults when provider.* is not set:

- `openai` → baseUrl `https://api.openai.com`, chat endpoint
- `lmstudio` → baseUrl `http://127.0.0.1:1234`, completions endpoint
- `ollama` → baseUrl `http://localhost:11434`, completions endpoint (requires OpenAI API compatibility)
- `openaiCompatible` → keeps defaults unless you set provider.*

## Recommended defaults

- Use `/v1/completions` with FIM:
  - `tabber.provider.useChatCompletions = false`
  - `tabber.fim.template = qwen` for Qwen‑style models
  - `tabber.fim.template = codestral` for Codestral‑style models
  - `tabber.fim.template = suffix` if your server honors OpenAI `suffix`

- Keep single‑line autos; use manual Invoke for multi‑line.
