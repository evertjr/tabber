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

// Return a small, universal stop list per language.
// We use a permissive double-newline stop to allow the model
// to emit a single leading newline when it intends to move to
// the next line, while still curbing long rambles.
export function languageStopSequences(languageId: string): string[] | undefined {
  const DOUBLE_NL_LANGS = new Set<string>([
    // JS/TS
    'javascript', 'typescript', 'javascriptreact', 'typescriptreact', 'jsx', 'tsx',
    // Python
    'python',
    // C-family
    'c', 'cpp', 'csharp', 'java', 'go', 'rust', 'kotlin', 'swift', 'scala',
    // Web
    'html', 'css', 'less', 'scss',
    // Scripting
    'shellscript', 'powershell', 'lua', 'perl', 'ruby', 'php',
    // Data / others
    'sql', 'json', 'jsonc', 'yaml', 'toml',
    // Scientific
    'r', 'julia', 'matlab',
    // Markdown/plaintext (harmless; we still cut client-side)
    'markdown', 'plaintext',
  ]);

  if (DOUBLE_NL_LANGS.has(languageId)) {
    return ['\n\n'];
  }
  return undefined;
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
