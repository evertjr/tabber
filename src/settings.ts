import * as vscode from 'vscode';

export type Backend = 'openaiCompatible' | 'lmstudio' | 'ollama' | 'openai';

export interface TabberConfig {
  enableTabAutocomplete: boolean;
  backend: Backend;
  // OpenAI-compatible provider (LM Studio, vLLM, OpenAI, OpenRouter, etc.)
  providerBaseUrl: string;
  providerApiKey?: string;
  providerModel: string;
  providerUseChatCompletions: boolean;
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
  fimTemplate: 'qwen' | 'suffix' | 'codestral';
}

const SECTION = 'tabber';

export function getConfig(): TabberConfig {
  const c = vscode.workspace.getConfiguration(SECTION);
  const backend = c.get<Backend>('backend', 'openaiCompatible');
  let providerBaseUrl = c.get<string>('provider.baseUrl', '');
  const providerApiKey = c.get<string | undefined>('provider.apiKey') || undefined;
  const providerModel = c.get<string>('provider.model', '');
  let providerUseChatCompletions = c.get<boolean>('provider.useChatCompletions', undefined as any);

  // Apply sensible defaults per preset if not explicitly set by user
  if (!providerBaseUrl) {
    providerBaseUrl = backend === 'openai' ? 'https://api.openai.com'
      : backend === 'lmstudio' ? 'http://127.0.0.1:1234'
      : backend === 'ollama' ? 'http://localhost:11434'
      : 'http://127.0.0.1:1234';
  }
  if (providerUseChatCompletions === undefined) {
    providerUseChatCompletions = backend === 'openai'; // chat default for OpenAI; completions otherwise
  }

  return {
    enableTabAutocomplete: c.get<boolean>('enableTabAutocomplete', true),
    backend,
    providerBaseUrl,
    providerApiKey,
    providerModel,
    providerUseChatCompletions,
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
    fimTemplate: c.get<'qwen' | 'suffix' | 'codestral'>('fim.template', 'qwen'),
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
