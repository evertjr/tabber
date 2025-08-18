import * as vscode from 'vscode';

export type Backend = 'ollama' | 'lmstudio' | 'openai';

export interface TabberConfig {
  enableTabAutocomplete: boolean;
  backend: Backend;
  // Ollama
  ollamaBaseUrl: string;
  ollamaModel: string;
  // OpenAI compatible (LM Studio)
  openaiBaseUrl: string;
  openaiApiKey?: string;
  openaiModel: string;
  openaiUseChatCompletions: boolean;
  // LM Studio (native provider)
  lmstudioBaseUrl: string;
  lmstudioApiKey?: string;
  lmstudioModel: string;
  lmstudioUseChatCompletions: boolean;
  // Behavior
  minPrefixChars: number;
  minSuffixChars: number;
  maxResponseChars: number;
  temperature: number;
  linesAroundCursor: number;
  contextMaxSnippets: number;
  contextMaxLinesPerSnippet: number;
  debugLogPrompt: boolean;
  fimEnabled: boolean;
  fimUseSuffixParam: boolean;
  fimPrefixTag: string;
  fimSuffixTag: string;
  fimMiddleTag: string;
}

const SECTION = 'tabber';

export function getConfig(): TabberConfig {
  const c = vscode.workspace.getConfiguration(SECTION);
  return {
    enableTabAutocomplete: c.get<boolean>('enableTabAutocomplete', true),
    backend: c.get<Backend>('backend', 'ollama'),
    ollamaBaseUrl: c.get<string>('ollama.baseUrl', 'http://localhost:11434'),
    ollamaModel: c.get<string>('ollama.model', ''),
    openaiBaseUrl: c.get<string>('openai.baseUrl', 'https://api.openai.com'),
    openaiApiKey: c.get<string | undefined>('openai.apiKey') || undefined,
    openaiModel: c.get<string>('openai.model', ''),
    openaiUseChatCompletions: c.get<boolean>('openai.useChatCompletions', false),
    lmstudioBaseUrl: c.get<string>('lmstudio.baseUrl', 'http://127.0.0.1:1234'),
    lmstudioApiKey: c.get<string | undefined>('lmstudio.apiKey') || undefined,
    lmstudioModel: c.get<string>('lmstudio.model', ''),
    lmstudioUseChatCompletions: c.get<boolean>('lmstudio.useChatCompletions', true),
    minPrefixChars: c.get<number>('minPrefixChars', 10),
    minSuffixChars: c.get<number>('minSuffixChars', 10),
    maxResponseChars: c.get<number>('maxResponseChars', 256),
    temperature: c.get<number>('temperature', 0.2),
    linesAroundCursor: c.get<number>('prompt.linesAroundCursor', 40),
    contextMaxSnippets: c.get<number>('context.maxSnippets', 6),
    contextMaxLinesPerSnippet: c.get<number>('context.maxLinesPerSnippet', 15),
    debugLogPrompt: c.get<boolean>('debug.logPrompt', false),
    fimEnabled: c.get<boolean>('fim.enabled', false),
    fimUseSuffixParam: c.get<boolean>('fim.useSuffixParam', true),
    fimPrefixTag: c.get<string>('fim.prefixTag', '<fim_prefix>'),
    fimSuffixTag: c.get<string>('fim.suffixTag', '<fim_suffix>'),
    fimMiddleTag: c.get<string>('fim.middleTag', '<fim_middle>'),
  };
}

export function isEnabled(): boolean {
  return getConfig().enableTabAutocomplete;
}

export async function setEnabled(value: boolean): Promise<void> {
  await vscode.workspace.getConfiguration(SECTION).update(
    'enableTabAutocomplete',
    value,
    vscode.ConfigurationTarget.Global,
  );
}

export function onDidChangeConfig(cb: () => void): vscode.Disposable {
  return vscode.workspace.onDidChangeConfiguration(e => {
    if (e.affectsConfiguration(SECTION)) cb();
  });
}
