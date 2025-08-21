# Development

## Build & Run

- Install deps: `pnpm install`
- Build: `pnpm run compile`
- Watch: `pnpm run watch`
- Debug: Run VS Code Extension host (F5) or install packaged vsix.

## Project Structure

- `src/inlineCompletionProvider.ts` — main inline suggest provider; builds prompts, enforces FIM, post‑processes results.
- `src/backends.ts` — OpenAI‑compatible HTTP calls, per‑request timeout, retry.
- `src/settings.ts` — config shape and defaults; backend presets to provider defaults.
- `src/util.ts` — windowing, stop sequences, sanitization.
- `src/context/*` — optional context collection (LSP, visited, edited).
- `src/log.ts` — Output channel.
  
Runtime behavior:
- Single in‑flight request guarded by AbortController.
- Per‑request timeout (default ~10s) to avoid hangs.
- Debounced automatic triggers (~150ms) to reduce server load.

## Tests (suggested)

- Mock fetch and assert body for:
  - FIM= qwen/codestral/suffix
  - Autos single‑line vs manual multi‑line
  - Debounce + single in‑flight

## Packaging

- Add icon/banner for marketplace polish.
- Set `license` in package.json and include LICENSE (MIT).
- Keep README and CHANGELOG updated.
