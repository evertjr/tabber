# Scaling & Tweaks

This guide covers how to extend Tabber for new models, templates, and behaviors.

## New FIM Template

1. Add an enum value to `tabber.fim.template` in `package.json` and `src/settings.ts`.
2. In `src/inlineCompletionProvider.ts`, extend the `/v1/completions` branch to embed your template when selected.
3. Decide whether to also send the `suffix` parameter; avoid duplication if your template already embeds suffix.
4. Log a short description in the Output channel for traceability.

## New Stop Sequences

- Update `languageStopSequences` in `src/util.ts`.
- Keep autos single‑line for stability; expand only on manual Invoke.

## Provider/Server Tweaks

- All OpenAI‑compatible servers use `tabber.provider.*` settings.
- If a server needs a different field name or special headers, adapt `src/backends.ts` accordingly.
- Always keep timeouts and single in‑flight guards.

## Streaming (future)

- Add streaming via server’s SSE/stream options (LM Studio/OpenAI support this).
- Surface partial tokens in a decoration instead of inline suggest item.
- Maintain single in‑flight stream and cancel on keystroke.

## Performance

- Memoize windowed prefix/suffix for repeated calls at the same position.
- Limit prompt size by characters in addition to lines.
- Keep max tokens small for latency and cost.
