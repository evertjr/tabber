import * as vscode from 'vscode';
import { getConfig, isEnabled } from './settings';
import { fetchCompletion, LLMError } from './backends';
import { RecentlyVisitedService } from './context/recentlyVisited';
import { RecentlyEditedService } from './context/recentlyEdited';
import { getDefinitionSnippetsAt } from './context/lsp';
import { languageStopSequences, windowedPrefixSuffix, sanitizeForModel, getTextAfterPosition, nonWhitespaceCommonPrefixLength } from './util';
import { setLastPrompt } from './debugState';
import { logLine, showLogs } from './log';
import { TypingTracker } from './typingTracker';

export class InlineCompletionProvider implements vscode.InlineCompletionItemProvider {
  constructor(
    private setLoading: (loading: boolean) => void,
    private setError: () => void,
    private setEnabled: (enabled: boolean) => void,
  ) {}

  // Lightweight in-memory context services
  private static visited = new RecentlyVisitedService();
  private static edited = new RecentlyEditedService();
  private inFlight?: AbortController;

  async provideInlineCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position,
    context: vscode.InlineCompletionContext,
    token: vscode.CancellationToken,
  ): Promise<vscode.InlineCompletionList | vscode.InlineCompletionItem[] | null | undefined> {
    let requestController: AbortController | undefined;
    try {
      if (!isEnabled()) return null;
      if (token.isCancellationRequested) return null;
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.selections.length > 1) return null;

      // Debounce rapidly after typing and throttle overall request rate
      const now = Date.now();
      const sinceType = now - TypingTracker.get().lastChangeMs;
      const debounceMs = 150;
      if (context.triggerKind !== vscode.InlineCompletionTriggerKind.Invoke && sinceType < debounceMs) {
        const waitMs = debounceMs - sinceType;
        await new Promise((r) => setTimeout(r, waitMs));
        if (token.isCancellationRequested) return null;
      }

      const cfg = getConfig();

      // Compute prefix and suffix
      const cfgAll = getConfig();
      const linesAround = cfgAll.linesAroundCursor;
      const { prefix, suffix } = windowedPrefixSuffix(document, position, linesAround);
      // Adjust suffix for solitary closer on the current line so the model doesn't anchor to it
      const lineTail = document.lineAt(position.line).text.substring(position.character);
      let suffixForModel = suffix;
      let replaceExtendChars = 0;
      try {
        const trimmed = lineTail.trim();
        if (trimmed.length === 1) {
          const idx = lineTail.search(/\S/);
          if (idx >= 0) {
            suffixForModel = suffix.slice(idx + 1);
            replaceExtendChars = idx + 1;
          }
        }
      } catch {}

      const wasManuallyTriggered = context.triggerKind === vscode.InlineCompletionTriggerKind.Invoke;
      if (!wasManuallyTriggered) {
        const prefixChars = prefix.trim().length;
        const suffixChars = suffix.trim().length;
        const atEndOfFile = suffixChars === 0; // caret has no suffix (likely EOF)
        const atStartOfFile = position.line === 0 && position.character === 0 && prefixChars === 0;
        // Require sufficient prefix unless at true SOF; only require suffix threshold if there IS a suffix.
        if (!atStartOfFile && prefixChars < cfg.minPrefixChars) return null;
        if (!atEndOfFile && suffixChars < cfg.minSuffixChars) return null;
      }

      // Build prompt with lightweight context
      const langId = document.languageId;
      const caretLine = document.lineAt(position.line).text.substring(0, position.character);
      const indentation = caretLine.match(/^[ \t]*/)?.[0] ?? '';
      const cfgRoot = vscode.workspace.getConfiguration('tabber');
      const includeContext = cfgRoot.get('context.enabled', true) as boolean;
      const includeLsp = cfgRoot.get('lsp.enabled', true) as boolean;
      const includeEdited = cfgRoot.get('recentlyEdited.enabled', true) as boolean;
      const includeClipboard = cfgRoot.get('clipboard.include', false) as boolean;
      const clipboardMax = cfgRoot.get('clipboard.maxChars', 2000) as number;

      const lspSnippets = includeContext && includeLsp ? await getDefinitionSnippetsAt(document, position) : [];
      const visitedSnippets = includeContext ? InlineCompletionProvider.visited.getSnippets(document.uri.toString()) : [];
      const editedSnippets = includeContext && includeEdited ? await InlineCompletionProvider.edited.getSnippets() : [];

      let clipboardText = '';
      if (includeClipboard) {
        try {
          clipboardText = await vscode.env.clipboard.readText();
          if (clipboardText.length > clipboardMax) clipboardText = clipboardText.slice(0, clipboardMax);
        } catch {
          clipboardText = '';
        }
      }

      const prompt = buildPrompt(prefix, suffix, langId, {
        lsp: lspSnippets,
        nearby: visitedSnippets,
        edited: editedSnippets,
        clipboard: clipboardText,
      });
      if (cfgAll.debugLogPrompt) {
        console.log('[Tabber] Prompt:', prompt);
      }
      // Always log a summary in Output channel
      logLine('--- Tabber Request ---');
      logLine(`File: ${document.uri.toString()}`);
      logLine(`Language: ${langId}`);
      logLine(`Prefix chars: ${prefix.length}, Suffix chars: ${suffix.length}`);
      logLine(`LSP snippets: ${lspSnippets.length}, Nearby: ${visitedSnippets.length}, Edited: ${editedSnippets.length}`);
      if (clipboardText) logLine(`Clipboard chars: ${clipboardText.length}`);
      if (cfgAll.debugLogPrompt) logLine(`Prompt:\n${prompt}`);
      setLastPrompt(prompt);

      // Cancel superseded requests; enforce single in-flight
      if (this.inFlight) {
        try { this.inFlight.abort(); } catch {}
      }
      requestController = new AbortController();
      this.inFlight = requestController;
      token.onCancellationRequested(() => requestController?.abort());
      this.setLoading(true);

      let stop = languageStopSequences(langId) || [];
      // Add guards for chat token leakage (e.g., Qwen ChatML)
      stop = [...new Set([...stop, '<|im_start|>', '<|im_end|>'])];

      // Use configured endpoint; do not override to chat heuristically.
      let requestCfg = { ...cfg };

      // Endpoint handling
      const backendIsCompletion = !requestCfg.providerUseChatCompletions;
      let effectivePrompt = prompt;
      let suffixParam: string | undefined = undefined;
      if (backendIsCompletion) {
        // Choose FIM template by config
        const fimTemplate = cfgAll.fimTemplate;
        if (fimTemplate === 'qwen') {
          effectivePrompt = `<|fim_prefix|>${prefix}<|fim_suffix|>${suffixForModel}<|fim_middle|>`;
          suffixParam = undefined; // embed suffix in prompt for Qwen template
          logLine('Completions endpoint: FIM template=qwen (embedding <|fim_*|> tokens)');
        } else if (fimTemplate === 'codestral') {
          // Codestral template expects suffix first, then prefix
          effectivePrompt = `[SUFFIX]${suffixForModel}[PREFIX] ${prefix}`;
          suffixParam = undefined; // do not send suffix param when embedding
          logLine('Completions endpoint: FIM template=codestral ([SUFFIX]{suffix}[PREFIX]{prefix})');
        } else {
          effectivePrompt = prefix; // raw prefix only
          suffixParam = suffixForModel;     // pass suffix via API
          logLine('Completions endpoint: FIM template=suffix (strict suffix parameter)');
        }
      } else {
        // Chat endpoint: keep structured prompt with PREFIX/SUFFIX markers
        effectivePrompt = buildPrompt(prefix, suffixForModel, langId, {
          lsp: lspSnippets,
          nearby: visitedSnippets,
          edited: editedSnippets,
          clipboard: clipboardText,
        });
        logLine('Chat endpoint: sending PREFIX/SUFFIX in user message');
      }

      let completionText = await fetchCompletion(requestCfg as any, { prompt: effectivePrompt, stop, suffix: suffixParam }, requestController!.signal);

      // Post-process: keep only new text, trim echoes
      const maxLines = wasManuallyTriggered ? 3 : 1;
      completionText = sanitizeCompletion(completionText, document, position, indentation, maxLines);
      if (!completionText) return null;

      // Single line vs multi-line handling
      let range = new vscode.Range(position, position);
      if (replaceExtendChars > 0) {
        const endPos = new vscode.Position(position.line, position.character + replaceExtendChars);
        range = new vscode.Range(position, endPos);
      }
      // If only a single non-whitespace char remains on this line (likely auto-inserted closer)
      // and the completion already contains it, consume it by extending the replace range.
      try {
        const tail = document.lineAt(position.line).text.substring(position.character);
        const trimmed = tail.trim();
        if (trimmed.length === 1) {
          const solitary = trimmed[0];
          if (solitary && completionText.includes(solitary)) {
            const idx = tail.search(/\S/);
            if (idx >= 0) {
              const endPos = new vscode.Position(position.line, position.character + idx + 1);
              range = new vscode.Range(position, endPos);
            }
          }
        }
      } catch {}
      const item = new vscode.InlineCompletionItem(completionText, range);
      // After accepting, trigger again to offer next line (like Continue)
      item.command = {
        title: 'Tabber Next Line',
        command: 'editor.action.inlineSuggest.trigger',
      };
      (item as any).completeBracketPairs = true;
      return [item];
    } catch (e: any) {
      if (e instanceof LLMError) {
        this.setError();
        void vscode.window.showErrorMessage(e.message);
        return null;
      }
      if (e?.name !== 'AbortError') {
        this.setError();
        void vscode.window.showErrorMessage(`Tabber error: ${e?.message ?? String(e)}`);
      }
      return null;
    } finally {
      this.setLoading(false);
      this.setEnabled(isEnabled());
      // Clear inFlight if it is ours
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (this.inFlight && this.inFlight.signal.aborted) {
        // keep cleared; a new request will set a new controller
      }
      if (this.inFlight && !this.inFlight.signal.aborted) {
        // nothing
      }
      // If this inFlight belongs to this request, clear it so next request can create anew
      if (requestController && this.inFlight === requestController) {
        this.inFlight = undefined;
      }
    }
  }
}

function buildPrompt(
  prefix: string,
  suffix: string,
  langId: string,
  ctx: {
    lsp: { filepath: string; content: string }[];
    nearby: { filepath: string; content: string }[];
    edited: { filepath: string; content: string }[];
    clipboard: string;
  },
): string {
  const parts: string[] = [];

  parts.push(
    '<instructions>',
    'You are a code completion engine. Continue the code at the caret.',
    'Return only the code that should be inserted next, without repeating the prefix.',
    'Preserve indentation and style. No explanations.',
    '</instructions>',
  );

  if (ctx.lsp?.length) {
    parts.push('<lsp-definitions>');
    for (const s of ctx.lsp.slice(0, 3)) {
      parts.push(`file: ${s.filepath}`);
      parts.push(s.content);
      parts.push('');
    }
    parts.push('</lsp-definitions>');
  }

  if (ctx.nearby?.length) {
    parts.push('<nearby-files>');
    for (const s of ctx.nearby.slice(0, 3)) {
      parts.push(`file: ${s.filepath}`);
      parts.push(s.content);
      parts.push('');
    }
    parts.push('</nearby-files>');
  }

  if (ctx.edited?.length) {
    parts.push('<recently-edited>');
    for (const s of ctx.edited.slice(0, 3)) {
      parts.push(`file: ${s.filepath}`);
      parts.push(s.content);
      parts.push('');
    }
    parts.push('</recently-edited>');
  }

  if (ctx.clipboard && ctx.clipboard.trim().length > 0) {
    parts.push('<clipboard>');
    parts.push(ctx.clipboard.trim());
    parts.push('</clipboard>');
  }

  // Revert to Continue-like prompt organization (no XML). Keep context above markers.
  const out: string[] = [];
  out.push(
    'You are a code completion engine. Continue the code at the caret.',
    'Return only the code that should be inserted next, without repeating the prefix.',
    'Preserve indentation and style. No explanations.',
    ''
  );

  const maxSnippets = getConfig().contextMaxSnippets;
  const maxLines = getConfig().contextMaxLinesPerSnippet;

  const collected: { filepath: string; content: string }[] = [];
  if (ctx.lsp?.length) collected.push(...ctx.lsp);
  if (ctx.nearby?.length) collected.push(...ctx.nearby);
  if (ctx.edited?.length) collected.push(...ctx.edited);

  if (collected.length) {
    out.push('### Relevant context from nearby code and files');
    for (const s of collected.slice(0, maxSnippets)) {
      const lines = s.content.split('\n');
      const trimmed = lines.length > maxLines ? lines.slice(0, maxLines).join('\n') : s.content;
      out.push(`--- file: ${s.filepath}`);
      out.push(trimmed);
      out.push('');
    }
  }

  out.push('<<<PREFIX>>>');
  out.push(prefix);
  out.push('<<<SUFFIX>>>');
  out.push(suffix);
  out.push('<<<COMPLETION>>>');

  return out.join('\n');
}

// moved to util.languageStopSequences

function sanitizeCompletion(raw: string, document: vscode.TextDocument, position: vscode.Position, indentation: string, maxLines: number): string {
  if (!raw) return '';
  let completion = raw.replace(/^```[\s\S]*?\n|```$/g, ''); // strip fenced blocks if any
  completion = sanitizeForModel(completion);
  // No explicit end-tag trimming when using Continue-like markers
  // Remove any leading overlap with upcoming buffer to avoid duplicating closers/quotes, etc.
  const nextChunk = getTextAfterPosition(document, position, 128);
  if (nextChunk && completion) {
    // Trim only equal non-whitespace prefix to avoid eating intended leading newlines/indent
    const overlap = nonWhitespaceCommonPrefixLength(completion, nextChunk);
    if (overlap > 0) {
      completion = completion.slice(overlap);
    }
  }
  // Normalize line endings
  completion = completion.replace(/\r\n/g, '\n');
  // If the completion begins with optional spaces then a newline, preserve a newline token in single-line mode
  const hasLeadingWhitespaceThenNewline = /^\s*\n/.test(completion);
  // Ensure indentation for multi-line
  if (completion.includes('\n')) {
    const lines = completion.split('\n');
    const limited = lines.slice(0, Math.max(1, maxLines));
    // Do NOT force extra indentation; keep model-provided indentation to avoid drift
    completion = limited.join('\n');
  }
  // For single-line mode, take only the first line explicitly
  if (maxLines === 1) {
    if (hasLeadingWhitespaceThenNewline) {
      completion = '\n';
    } else {
      completion = completion.split('\n')[0] ?? '';
    }
  }
  // Trim trailing whitespace to avoid trailing spaces causing tab growth
  completion = completion.replace(/[\t ]+$/g, '');
  return completion;
}
