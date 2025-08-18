import * as vscode from 'vscode';

export class TypingTracker {
  private static instance: TypingTracker | undefined;
  private _lastChangeMs = 0;

  static init(context: vscode.ExtensionContext): TypingTracker {
    if (!TypingTracker.instance) {
      TypingTracker.instance = new TypingTracker(context);
    }
    return TypingTracker.instance;
  }

  static get(): TypingTracker {
    if (!TypingTracker.instance) {
      throw new Error('TypingTracker not initialized');
    }
    return TypingTracker.instance;
  }

  private constructor(context: vscode.ExtensionContext) {
    context.subscriptions.push(
      vscode.workspace.onDidChangeTextDocument(() => {
        this._lastChangeMs = Date.now();
      }),
    );
  }

  get lastChangeMs(): number {
    return this._lastChangeMs;
  }
}

