let lastPromptInternal = '';

export function setLastPrompt(p: string) {
  lastPromptInternal = p;
}

export function getLastPrompt(): string {
  return lastPromptInternal;
}

