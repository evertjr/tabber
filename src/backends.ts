import { TabberConfig } from './settings';

export class LLMError extends Error {}

export interface CompletionParams {
  prompt: string;
  stop?: string[];
  suffix?: string; // for FIM
}

export async function fetchCompletion(cfg: TabberConfig, params: CompletionParams, signal?: AbortSignal): Promise<string> {
  return requestOpenAICompatible(cfg, params, signal);
}

const DEFAULT_TIMEOUT_MS = 10000; // 10s per-request timeout

function withTimeoutSignal(parent: AbortSignal | undefined, timeoutMs: number = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  let timer: any | undefined;

  const onAbort = () => controller.abort(parent?.reason);
  if (parent) {
    if (parent.aborted) {
      controller.abort(parent.reason);
    } else {
      parent.addEventListener('abort', onAbort, { once: true });
    }
  }
  timer = setTimeout(() => controller.abort(new DOMException('TimeoutError', 'TimeoutError') as any), timeoutMs);

  const cleanup = () => {
    if (timer) clearTimeout(timer);
    if (parent) parent.removeEventListener('abort', onAbort as any);
  };

  return { signal: controller.signal, cleanup };
}

async function requestOpenAICompatible(cfg: TabberConfig, { prompt, stop, suffix }: CompletionParams, signal?: AbortSignal): Promise<string> {
  if (!cfg.providerModel) throw new LLMError('Model not set (tabber.provider.model)');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.providerApiKey) headers['Authorization'] = `Bearer ${cfg.providerApiKey}`;

  const { signal: tSignal, cleanup } = withTimeoutSignal(signal);
  try {
  if (cfg.providerUseChatCompletions) {
    // POST {base}/chat/completions
    const url = new URL('/v1/chat/completions', cfg.providerBaseUrl).toString();
    const body: any = {
      model: cfg.providerModel,
      messages: [
        { role: 'system', content: 'Act as a code completion engine. You will be given PREFIX (code before the cursor) and SUFFIX (code after the cursor). Return only the minimal code to insert at the cursor so that PREFIX + COMPLETION + SUFFIX forms valid code. Do not repeat PREFIX or SUFFIX. No code fences. No explanations.' },
        { role: 'user', content: prompt },
      ],
      temperature: cfg.temperature,
      max_tokens: cfg.maxResponseChars,
      ...(stop && stop.length ? { stop } : {}),
    };
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: tSignal,
    } as any);
    if (!res.ok) throw new LLMError(`OpenAI chat error: ${res.status} ${res.statusText}`);
    const data: any = await (res.json() as any);
    return data.choices?.[0]?.message?.content ?? '';
  } else {
    // POST {base}/completions
    const url = new URL('/v1/completions', cfg.providerBaseUrl).toString();
    const body: any = {
      model: cfg.providerModel,
      prompt,
      temperature: cfg.temperature,
      max_tokens: cfg.maxResponseChars,
      ...(stop && stop.length ? { stop } : {}),
      ...(suffix ? { suffix } : {}),
    };
    let res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: tSignal,
    } as any);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (res.status === 400 && errText && errText.toLowerCase().includes('prediction')) {
        // retry without stop, fewer tokens
        const retryBody = { ...body };
        delete retryBody.stop;
        retryBody.max_tokens = Math.max(32, Math.floor((cfg.maxResponseChars ?? 64) / 2));
        res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(retryBody), signal: tSignal } as any);
      }
      if (!res.ok) throw new LLMError(`OpenAI error: ${res.status} ${res.statusText}: ${errText}`);
    }
    const data: any = await (res.json() as any);
    return data.choices?.[0]?.text ?? '';
  }
  } finally {
    cleanup();
  }
}

// No provider-specific helpers kept; use provider.* settings for any OpenAI-compatible server.
