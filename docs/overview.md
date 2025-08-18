# Overview

Tabber is a lightweight, provider‑agnostic inline completion extension for VS Code. It connects to any OpenAI‑compatible HTTP API and focuses on a crisp Fill‑In‑the‑Middle (FIM) workflow with minimal overhead.

Core goals:

- Provider‑agnostic: runs against OpenAI, LM Studio, vLLM, OpenRouter, and similar.
- FIM‑first: precise insertion at the cursor using strong, model‑appropriate templates.
- Small blast radius: single‑line by default, fast debounce, retry for transient issues.
- Simple configuration: one provider.* block plus a FIM template selector.

## Key Features

- FIM via /v1/completions:
  - prefix → prompt
  - suffix → either API parameter (suffix) or embedded tokens (templates)
- Chat via /v1/chat/completions:
  - strict system message and PREFIX/SUFFIX markers in the user message
- Defaults oriented to fast, relevant inline suggestions:
  - temperature 0.0, small max tokens, windowed prefix/suffix, single‑line autos
- Resource‑aware:
  - 150ms debounce, single in‑flight request, 10s per‑request timeout, lightweight retry on certain 400s

## High‑Level Flow

1. Collect windowed prefix and suffix around the cursor.
2. Build the request based on endpoint:
   - /v1/completions → apply FIM template (qwen | codestral | suffix)
   - /v1/chat/completions → system prompt + PREFIX/SUFFIX markers
3. Send the request with strict timeouts and one in‑flight guard.
4. Post‑process suggestion: single‑line for autos (manual up to 3 lines), normalize whitespace.
5. On accept, immediately trigger the next suggestion.

See docs/dev.md for module structure and responsibilities.
