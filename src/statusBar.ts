import * as vscode from 'vscode';

let item: vscode.StatusBarItem | undefined;

export function createStatusBar(): vscode.StatusBarItem {
  if (!item) {
    item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right);
    item.command = 'tabber.toggleAutocompleteEnabled';
    item.tooltip = 'Toggle Tabber tab autocomplete';
    item.show();
  }
  return item;
}

export function setStatusEnabled(enabled: boolean) {
  if (!item) return;
  item.text = enabled ? '$(check) Tabber' : '$(circle-slash) Tabber';
}

export function setStatusLoading(loading: boolean) {
  if (!item) return;
  if (loading) {
    item.text = '$(loading~spin) Tabber';
  }
}

export function setStatusError() {
  if (!item) return;
  item.text = '$(alert) Tabber';
}

