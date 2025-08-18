// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from 'vscode';
import { InlineCompletionProvider } from './inlineCompletionProvider';
import { getConfig, setEnabled, onDidChangeConfig, isEnabled } from './settings';
import { createStatusBar, setStatusLoading, setStatusError, setStatusEnabled } from './statusBar';
import { forceTriggerInlineSuggest } from './util';
import { TypingTracker } from './typingTracker';
import { getLastPrompt } from './debugState';
import { showLogs } from './log';

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {
  const cfg = getConfig();

  const statusBar = createStatusBar();
  setStatusEnabled(isEnabled());

  // Track typing to debounce autocomplete
  TypingTracker.init(context);

  const provider = new InlineCompletionProvider(setStatusLoading, setStatusError, setStatusEnabled);
  const selector: vscode.DocumentSelector = [
    { scheme: 'file' },
    { scheme: 'untitled' },
    { scheme: 'vscode-notebook-cell' },
  ];
  context.subscriptions.push(
    vscode.languages.registerInlineCompletionItemProvider(selector, provider)
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('tabber.toggleAutocompleteEnabled', async () => {
      const newVal = !isEnabled();
      await setEnabled(newVal);
      setStatusEnabled(newVal);
      const msg = newVal ? 'Tabber: Autocomplete enabled' : 'Tabber: Autocomplete disabled';
      void vscode.window.showInformationMessage(msg);
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('tabber.forceAutocomplete', async () => {
      await forceTriggerInlineSuggest();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('tabber.copyLastPrompt', async () => {
      const prompt = getLastPrompt();
      if (!prompt) {
        void vscode.window.showInformationMessage('No prompt captured yet.');
        return;
      }
      await vscode.env.clipboard.writeText(prompt);
      void vscode.window.showInformationMessage('Copied last Tabber prompt to clipboard.');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('tabber.openLogs', async () => {
      showLogs();
    })
  );

  // React to settings changes
  context.subscriptions.push(
    onDidChangeConfig(() => {
      setStatusEnabled(isEnabled());
    })
  );
}

// This method is called when your extension is deactivated
export function deactivate() {}
