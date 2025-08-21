# Troubleshooting

## No suggestions appear

- Ensure `tabber.provider.baseUrl` and `tabber.provider.model` are set.
- Check Output → “Tabber” for errors.
- If you just typed, wait ~150ms; requests are debounced.

## Long or irrelevant suggestions

- Keep autos single‑line (default). Use manual Invoke for multi‑line.
- Use FIM on `/v1/completions` with an appropriate template (`qwen`, `codestral`, or `suffix`).
- Increase `tabber.prompt.linesAroundCursor` gradually if needed.

## 400 “prediction” errors (LM Studio)

- Tabber retries once with reduced tokens and no `stop`.
- Consider increasing debounce or reducing `tabber.maxResponseChars`.

## Model ignores `suffix`

- Use `tabber.fim.template = qwen` or `codestral` to embed suffix in the prompt.
- Verify in Output that the selected template is applied.

## Token leakage (<|im_start|> etc.)

- Tabber strips known chat/FIM tokens from prefix/suffix and adds stop guards.
- If leakage persists, try switching to `/v1/completions` + FIM template.

## Suggestions continue on the same line

- Ensure your language’s stop is permissive (Tabber uses double‑newline by default) so the model can emit one leading newline.
- Tabber preserves leading whitespace/newline intent and only trims equal non‑whitespace overlap with the upcoming buffer text.
- If a single auto‑inserted closer/quote remains after the cursor, Tabber omits it from the FIM suffix it sends and overwrites it on accept to avoid duplication.
