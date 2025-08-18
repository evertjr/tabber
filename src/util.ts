import * as vscode from 'vscode';

export async function forceTriggerInlineSuggest() {
  await vscode.commands.executeCommand('editor.action.inlineSuggest.hide');
  await vscode.commands.executeCommand('editor.action.inlineSuggest.trigger');
}

export function windowedPrefixSuffix(
  document: vscode.TextDocument,
  position: vscode.Position,
  linesAround: number,
): { prefix: string; suffix: string } {
  const startLine = Math.max(0, position.line - linesAround);
  const endLine = Math.min(document.lineCount - 1, position.line + linesAround);
  const preRange = new vscode.Range(new vscode.Position(startLine, 0), position);
  const postRange = new vscode.Range(position, document.lineAt(endLine).range.end);
  return {
    prefix: sanitizeForModel(document.getText(preRange)),
    suffix: sanitizeForModel(document.getText(postRange)),
  };
}

export function languageStopSequences(languageId: string): string[] | undefined {
  switch (languageId) {
    case 'python':
      return ['\n'];
    case 'javascript':
    case 'typescript':
    case 'jsx':
    case 'tsx':
      return ['\n'];
    default:
      return undefined;
  }
}

export function sanitizeForModel(text: string): string {
  // Remove common chat tokens that can pollute completions
  return text
    .replace(/<\|im_start\|>/g, '')
    .replace(/<\|im_end\|>/g, '')
    .replace(/<fim_prefix>/g, '')
    .replace(/<fim_suffix>/g, '')
    .replace(/<fim_middle>/g, '');
}
