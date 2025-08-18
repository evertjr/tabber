# Changelog

All notable changes to this project will be documented in this file.

## 0.1.0

- Initial public MVP.
- Provider‑agnostic, OpenAI‑compatible by default.
- FIM via `suffix` on `/v1/completions` (raw prefix as prompt).
- Single‑line suggestions by default; manual Invoke up to 3 lines.
- Debounce after typing; lightweight retry on certain 400s.
- Optional context (off by default): LSP, recently visited/edited, clipboard.
- Output channel logs and “Copy Last Prompt” for debugging.
