# Tabber — OpenAI‑Compatible Inline Autocomplete

Tabber is a lightweight, provider‑agnostic inline code completion extension for VS Code. It connects to any OpenAI‑compatible server (OpenAI, LM Studio, vLLM, OpenRouter, self‑hosted) and provides fast, relevant suggestions with a Fill‑In‑the‑Middle (FIM) flow.

Highlights

- OpenAI‑compatible by default: set base URL + model.
- FIM with suffix on `/v1/completions`: strict insertion at cursor.
- Single‑line suggestions by default; accept to get the next line.
- Minimal, sensible defaults; no provider‑specific setup required.

## Requirements

An OpenAI‑compatible HTTP API implementing:

- `POST /v1/completions` (recommended; supports FIM via `suffix`)
- or `POST /v1/chat/completions`

Examples:

- LM Studio: local server at `http://127.0.0.1:1234`.
- OpenAI API: `https://api.openai.com` (+ API key).
- Ollama: enable the OpenAI API compatibility (often `http://localhost:11434`).

## Configuration

- `tabber.backend`: preset only — `openaiCompatible` (default), `lmstudio`, `ollama`, `openai`.
- `tabber.provider.baseUrl`: OpenAI‑compatible base URL.
- `tabber.provider.model`: model name.
- `tabber.provider.apiKey`: optional API key.
- `tabber.provider.useChatCompletions`: use `/v1/chat/completions` instead of `/v1/completions`.

Behavior defaults: temperature 0.0, short max tokens, 200‑line window, single‑line suggestions (manual up to 3).

## Commands

- Tabber: Toggle Autocomplete Enabled
- Tabber: Force Autocomplete
- Tabber: Open Logs
- Tabber: Copy Last Prompt

## How It Builds Context

Completions endpoint (preferred): raw prefix as prompt + `suffix` param for strict FIM.

Chat endpoint: strict system message + user message with PREFIX/SUFFIX markers (windowed). Optional context can be enabled (LSP/recent/clipboard).

### Stops and line flow

- Tabber uses a permissive double‑newline stop ("\n\n") for most languages so models can emit a single leading newline when they intend to move to the next line.
- Autos are single‑line: we still cut client‑side at the first newline; manual Invoke can return up to 3 lines.
- We do not strip the model’s intended leading whitespace/newline; we only trim equal non‑whitespace overlap with the upcoming buffer to avoid duplicates.
- If the remainder of the current line has exactly one non‑whitespace character (e.g., an auto‑inserted closer), we omit it from the FIM suffix we send and overwrite it on accept to avoid duplicates like "]]", "}}", quotes, etc.

## License

MIT

## Documentation

See the docs/ folder for detailed guides:

- docs/overview.md — high‑level overview and architecture
- docs/configuration.md — settings, presets, and recommended defaults
- docs/fim-templates.md — FIM strategies (qwen, codestral, suffix) and how to add new ones
- docs/context.md — how context is built and tuned
- docs/backends.md — OpenAI‑compatible backend behavior and requests
- docs/dev.md — development, building, debugging, and testing
- docs/scaling.md — adding new models, templates, stop sequences, and features
- docs/troubleshooting.md — common issues and fixes
