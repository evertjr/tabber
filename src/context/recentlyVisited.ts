import * as vscode from 'vscode';

type Snippet = { filepath: string; content: string; timestamp: number };

export class RecentlyVisitedService {
  private cache = new Map<string, Snippet[]>();
  private readonly maxRecentFiles: number;
  private readonly maxSnippetsPerFile: number;
  private readonly numSurroundingLines: number;

  constructor(opts?: { maxRecentFiles?: number; maxSnippetsPerFile?: number; numSurroundingLines?: number }) {
    this.maxRecentFiles = opts?.maxRecentFiles ?? 3;
    this.maxSnippetsPerFile = opts?.maxSnippetsPerFile ?? 3;
    this.numSurroundingLines = opts?.numSurroundingLines ?? 20;

    vscode.window.onDidChangeTextEditorSelection(this.onSelect);
  }

  private onSelect = async (e: vscode.TextEditorSelectionChangeEvent) => {
    const filepath = e.textEditor.document.uri.toString();
    const line = e.selections[0].active.line;
    const start = Math.max(0, line - this.numSurroundingLines);
    const end = Math.min(e.textEditor.document.lineCount - 1, line + this.numSurroundingLines);
    const content = e.textEditor.document.getText(new vscode.Range(new vscode.Position(start, 0), e.textEditor.document.lineAt(end).range.end)).trim();
    const snippet: Snippet = { filepath, content, timestamp: Date.now() };

    const existing = this.cache.get(filepath) ?? [];
    const updated = [snippet, ...existing].sort((a, b) => b.timestamp - a.timestamp).slice(0, this.maxSnippetsPerFile);
    this.cache.set(filepath, updated);

    // Enforce max files
    if (this.cache.size > this.maxRecentFiles) {
      const keysByMostRecent = Array.from(this.cache.entries())
        .sort((a, b) => (b[1][0]?.timestamp ?? 0) - (a[1][0]?.timestamp ?? 0))
        .map(([k]) => k);
      for (const key of Array.from(this.cache.keys())) {
        if (!keysByMostRecent.slice(0, this.maxRecentFiles).includes(key)) this.cache.delete(key);
      }
    }
  };

  public getSnippets(excludeFilepath?: string): { filepath: string; content: string }[] {
    const all: Snippet[] = [];
    for (const [fp, snippets] of this.cache.entries()) {
      if (excludeFilepath && fp === excludeFilepath) continue;
      all.push(...snippets);
    }
    return all.sort((a, b) => b.timestamp - a.timestamp).map(({ timestamp, ...rest }) => rest);
  }
}

