# FIM Templates

Tabber supports multiple FIM strategies on `/v1/completions` via `tabber.fim.template`:

- `qwen` (default): embeds `<|fim_prefix|>{prefix}<|fim_suffix|>{suffix}<|fim_middle|>` in the prompt. Works well with Qwen coder/instruct‑style models.
- `codestral`: embeds `[SUFFIX]{suffix}[PREFIX] {prefix}` in the prompt. Matches Codestral‑style templates.
- `suffix`: uses strict OpenAI `suffix` parameter with `prompt=prefix`.

The chat endpoint (`/v1/chat/completions`) is not template‑driven; it sends a strict system instruction plus a user message with PREFIX/SUFFIX markers.

## How to add a new template

1. Add a new enum value to `tabber.fim.template` in `package.json` and `src/settings.ts`.
2. Implement the prompt embedding in `src/inlineCompletionProvider.ts` for `/v1/completions` when that template is selected.
3. If your template embeds suffix in the prompt, do not send the `suffix` parameter to avoid duplication.
4. Log a short description to the Output channel so users can see which template was used.

## Tips

- Keep autos single‑line for stability; let manual Invoke produce multi‑line (up to 3 lines by default).
- Use windowed prefix/suffix to maintain locality (default 200 lines).
- If your server honors the `suffix` param reliably, `suffix` template is the simplest.
