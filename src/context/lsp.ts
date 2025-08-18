import * as vscode from 'vscode';

export async function getDefinitionSnippetsAt(
  document: vscode.TextDocument,
  position: vscode.Position,
  maxLines: number = 15,
): Promise<{ filepath: string; content: string }[]> {
  try {
    const results = (await vscode.commands.executeCommand(
      'vscode.executeDefinitionProvider',
      document.uri,
      position,
    )) as Array<{ uri: vscode.Uri; range: vscode.Range }> | undefined;

    if (!results || results.length === 0) return [];

    const snippets: { filepath: string; content: string }[] = [];
    for (const result of results.slice(0, 3)) {
      try {
        const defDoc = await vscode.workspace.openTextDocument(result.uri);
        const text = defDoc.getText(result.range);
        const lines = text.split('\n');
        const trimmed = lines.length > maxLines ? lines.slice(0, maxLines).join('\n') : text;
        snippets.push({ filepath: result.uri.toString(), content: trimmed });
      } catch {
        // ignore
      }
    }
    return snippets;
  } catch {
    return [];
  }
}

