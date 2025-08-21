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

## Stop policy and line flow

- Tabber applies a permissive double‑newline stop ("\n\n") for a broad set of languages so the model can emit a single leading newline when it intends to move to the next line.
- Autos are single‑line and cut client‑side at the first newline to keep suggestions tight.
- We preserve leading whitespace/newline intent from the model; we trim only equal non‑whitespace overlap with the upcoming buffer text to avoid duplicates.
- If a lone non‑whitespace character (e.g., an auto‑inserted closer or quote) remains after the cursor, Tabber omits it from the FIM suffix it sends and overwrites it on accept to avoid duplication.
