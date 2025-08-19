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
      return ['\n\n'];
    case 'javascript':
    case 'typescript':
    case 'jsx':
    case 'tsx':
      return ['\n\n'];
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

export function getTextAfterPosition(
  document: vscode.TextDocument,
  position: vscode.Position,
  maxChars: number,
): string {
  const end = document.lineAt(document.lineCount - 1).range.end;
  const fullRange = new vscode.Range(position, end);
  const text = document.getText(fullRange);
  return text.slice(0, Math.max(0, Math.min(maxChars, text.length)));
}

export function commonPrefixLength(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  let i = 0;
  while (i < len && a.charCodeAt(i) === b.charCodeAt(i)) i++;
  return i;
}

export function nonWhitespaceCommonPrefixLength(a: string, b: string): number {
  const len = Math.min(a.length, b.length);
  let i = 0;
  while (
    i < len &&
    a.charCodeAt(i) === b.charCodeAt(i) &&
    !(/\s/.test(a[i]))
  ) {
    i++;
  }
  return i;
}
