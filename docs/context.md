# Context

Tabber keeps suggestions local by default and provides optional context sources you can enable as needed.

## Default context

- Windowed prefix/suffix around the cursor (default 200 lines each side).
- Single‑line autos; manual Invoke up to 3 lines.

## Optional sources (off by default)

- LSP Definitions (near caret): fetches symbol definitions using VS Code providers and includes short snippets.
- Recently Visited Ranges: small snippets around your last selections across files.
- Recently Edited Ranges: merged ranges from recent edits.
- Clipboard: include clipboard text (opt‑in and size‑capped).

All snippets are capped by number and lines to keep prompts tight.

## Tuning

- Increase `tabber.prompt.linesAroundCursor` for more locality.
- Enable context incrementally; start with LSP definitions.
- Keep autos one line to reduce drift.
