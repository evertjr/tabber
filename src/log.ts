import * as vscode from 'vscode';

let channel: vscode.OutputChannel | undefined;

export function getLogChannel(): vscode.OutputChannel {
  if (!channel) {
    channel = vscode.window.createOutputChannel('Tabber');
  }
  return channel;
}

export function logLine(line: string) {
  getLogChannel().appendLine(line);
}

export function showLogs() {
  getLogChannel().show(true);
}

