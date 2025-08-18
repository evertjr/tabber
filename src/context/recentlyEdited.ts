import * as vscode from 'vscode';

type EditedRange = { uri: vscode.Uri; range: vscode.Range; timestamp: number };

export class RecentlyEditedService {
  private static STALE_MS = 1000 * 60 * 2;
  private static MAX_RANGES = 3;
  private ranges: EditedRange[] = [];

  constructor() {
    vscode.workspace.onDidChangeTextDocument((event) => {
      for (const change of event.contentChanges) {
        const edited: EditedRange = {
          uri: event.document.uri,
          range: new vscode.Range(
            new vscode.Position(change.range.start.line, 0),
            new vscode.Position(change.range.end.line + 1, 0),
          ),
          timestamp: Date.now(),
        };
        this.insertOrMerge(edited);
      }
    });

    setInterval(() => this.prune(), 15000).unref?.();
  }

  private insertOrMerge(newRange: EditedRange) {
    // Merge with overlapping ranges
    for (let i = 0; i < this.ranges.length; i++) {
      const r = this.ranges[i];
      if (r.uri.toString() === newRange.uri.toString() && r.range.intersection(newRange.range)) {
        const union = r.range.union(newRange.range);
        this.ranges[i] = { uri: r.uri, range: union, timestamp: Date.now() };
        return;
      }
    }
    this.ranges.unshift(newRange);
    if (this.ranges.length > RecentlyEditedService.MAX_RANGES) {
      this.ranges = this.ranges.slice(0, RecentlyEditedService.MAX_RANGES);
    }
  }

  private prune() {
    const cutoff = Date.now() - RecentlyEditedService.STALE_MS;
    this.ranges = this.ranges.filter((r) => r.timestamp > cutoff);
  }

  public async getSnippets(): Promise<{ filepath: string; content: string }[]> {
    const results: { filepath: string; content: string }[] = [];
    for (const entry of this.ranges) {
      try {
        const doc = await vscode.workspace.openTextDocument(entry.uri);
        const content = doc.getText(entry.range);
        results.push({ filepath: entry.uri.toString(), content });
      } catch {
        // ignore
      }
    }
    return results;
  }
}

