// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from "vscode";
import { getLastPrompt } from "./debugState";
import { InlineCompletionProvider } from "./inlineCompletionProvider";
import { showLogs } from "./log";
import { isEnabled, onDidChangeConfig, setEnabled } from "./settings";
import {
  setStatusEnabled,
  setStatusError,
  setStatusLoading,
} from "./statusBar";
import { TypingTracker } from "./typingTracker";
import { forceTriggerInlineSuggest } from "./util";

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {
  setStatusEnabled(isEnabled());

  // Track typing to debounce autocomplete
  TypingTracker.init(context);

  const provider = new InlineCompletionProvider(
    setStatusLoading,
    setStatusError,
    setStatusEnabled
  );
  const selector: vscode.DocumentSelector = [
    { scheme: "file" },
    { scheme: "untitled" },
    { scheme: "vscode-notebook-cell" },
  ];
  context.subscriptions.push(
    vscode.languages.registerInlineCompletionItemProvider(selector, provider)
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(
      "tabber.toggleAutocompleteEnabled",
      async () => {
        const newVal = !isEnabled();
        await setEnabled(newVal);
        setStatusEnabled(newVal);
        const msg = newVal
          ? "Tabber: Autocomplete enabled"
          : "Tabber: Autocomplete disabled";
        void vscode.window.showInformationMessage(msg);
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("tabber.forceAutocomplete", async () => {
      await forceTriggerInlineSuggest();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("tabber.copyLastPrompt", async () => {
      const prompt = getLastPrompt();
      if (!prompt) {
        void vscode.window.showInformationMessage("No prompt captured yet.");
        return;
      }
      await vscode.env.clipboard.writeText(prompt);
      void vscode.window.showInformationMessage(
        "Copied last Tabber prompt to clipboard."
      );
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("tabber.openLogs", async () => {
      showLogs();
    })
  );

  // Provider presets (OpenAI-compatible servers)
  context.subscriptions.push(
    vscode.commands.registerCommand("tabber.selectPreset", async () => {
      const pick = await vscode.window.showQuickPick(
        [
          {
            label: "OpenAI (api.openai.com)",
            description: "Chat endpoint",
            id: "openai",
          },
          {
            label: "LM Studio (127.0.0.1:1234)",
            description: "Completions endpoint",
            id: "lmstudio",
          },
          {
            label: "Ollama (OpenAI-compatible, localhost:11434)",
            description: "Completions endpoint",
            id: "ollama",
          },
          {
            label: "Custom OpenAI-Compatible…",
            description: "Enter base URL and model",
            id: "custom",
          },
        ],
        { placeHolder: "Select a provider preset" }
      );
      if (!pick) {
        return;
      }

      const cfg = vscode.workspace.getConfiguration("tabber");
      try {
        if (pick.id === "openai") {
          await cfg.update(
            "backend",
            "openaiCompatible",
            vscode.ConfigurationTarget.Global
          );
          await cfg.update(
            "provider.baseUrl",
            "https://api.openai.com",
            vscode.ConfigurationTarget.Global
          );
          await cfg.update(
            "provider.useChatCompletions",
            true,
            vscode.ConfigurationTarget.Global
          );
          void vscode.window.showInformationMessage(
            "Preset applied: OpenAI. Set tabber.provider.model and tabber.provider.apiKey."
          );
        } else if (pick.id === "lmstudio") {
          await cfg.update(
            "backend",
            "openaiCompatible",
            vscode.ConfigurationTarget.Global
          );
          await cfg.update(
            "provider.baseUrl",
            "http://127.0.0.1:1234",
            vscode.ConfigurationTarget.Global
          );
          await cfg.update(
            "provider.useChatCompletions",
            false,
            vscode.ConfigurationTarget.Global
          );
          void vscode.window.showInformationMessage(
            "Preset applied: LM Studio. Set tabber.provider.model."
          );
        } else if (pick.id === "ollama") {
          await cfg.update(
            "backend",
            "openaiCompatible",
            vscode.ConfigurationTarget.Global
          );
          await cfg.update(
            "provider.baseUrl",
            "http://localhost:11434",
            vscode.ConfigurationTarget.Global
          );
          await cfg.update(
            "provider.useChatCompletions",
            false,
            vscode.ConfigurationTarget.Global
          );
          void vscode.window.showInformationMessage(
            "Preset applied: Ollama (OpenAI-compatible). Ensure OpenAI API is enabled in Ollama. Set tabber.provider.model."
          );
        } else if (pick.id === "custom") {
          const baseUrl = await vscode.window.showInputBox({
            prompt: "OpenAI-compatible base URL",
            value: "http://127.0.0.1:1234",
          });
          if (!baseUrl) {
            return;
          }
          const model = await vscode.window.showInputBox({
            prompt: "Model name (as known to the server)",
          });
          if (!model) {
            return;
          }
          const endpoint = await vscode.window.showQuickPick(
            ["completions (/v1/completions)", "chat (/v1/chat/completions)"],
            { placeHolder: "Select endpoint" }
          );
          await cfg.update(
            "backend",
            "openaiCompatible",
            vscode.ConfigurationTarget.Global
          );
          await cfg.update(
            "provider.baseUrl",
            baseUrl,
            vscode.ConfigurationTarget.Global
          );
          await cfg.update(
            "provider.model",
            model,
            vscode.ConfigurationTarget.Global
          );
          await cfg.update(
            "provider.useChatCompletions",
            endpoint?.startsWith("chat") ?? false,
            vscode.ConfigurationTarget.Global
          );
          void vscode.window.showInformationMessage(
            "Preset applied: Custom OpenAI-compatible"
          );
        }
      } catch (e: any) {
        void vscode.window.showErrorMessage(
          `Failed to apply preset: ${e?.message ?? String(e)}`
        );
      }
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
