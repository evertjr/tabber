import { TabberConfig } from './settings';

export class LLMError extends Error {}

export interface CompletionParams {
  prompt: string;
  stop?: string[];
  suffix?: string; // for FIM
}

export async function fetchCompletion(cfg: TabberConfig, params: CompletionParams, signal?: AbortSignal): Promise<string> {
  if (cfg.backend === 'ollama') {
    return requestOllama(cfg, params, signal);
  } else if (cfg.backend === 'lmstudio') {
    return requestLMStudio(cfg, params, signal);
  } else {
    return requestOpenAICompatible(cfg, params, signal);
  }
}

async function requestOllama(cfg: TabberConfig, { prompt, stop, suffix }: CompletionParams, signal?: AbortSignal): Promise<string> {
  if (!cfg.ollamaModel) throw new LLMError('Ollama model not set (tabber.ollama.model)');
  const url = new URL('/api/generate', cfg.ollamaBaseUrl).toString();
  const body: any = {
    model: cfg.ollamaModel,
    prompt,
    stream: false,
    options: {
      temperature: cfg.temperature,
      num_predict: cfg.maxResponseChars,
      ...(stop && stop.length ? { stop } : {}),
    },
    ...(suffix ? { suffix } : {}),
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  } as any);
  if (!res.ok) throw new LLMError(`Ollama error: ${res.status} ${res.statusText}`);
  const data: any = await (res.json() as any);
  return (data.response ?? '').toString();
}

async function requestOpenAICompatible(cfg: TabberConfig, { prompt, stop, suffix }: CompletionParams, signal?: AbortSignal): Promise<string> {
  if (!cfg.openaiModel) throw new LLMError('OpenAI model not set (tabber.openai.model)');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.openaiApiKey) headers['Authorization'] = `Bearer ${cfg.openaiApiKey}`;

  if (cfg.openaiUseChatCompletions) {
    // POST {base}/chat/completions
    const url = new URL('/v1/chat/completions', cfg.openaiBaseUrl).toString();
    const body: any = {
      model: cfg.openaiModel,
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
      signal,
    } as any);
    if (!res.ok) throw new LLMError(`OpenAI chat error: ${res.status} ${res.statusText}`);
    const data: any = await (res.json() as any);
    return data.choices?.[0]?.message?.content ?? '';
  } else {
    // POST {base}/completions
    const url = new URL('/v1/completions', cfg.openaiBaseUrl).toString();
    const body: any = {
      model: cfg.openaiModel,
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
      signal,
    } as any);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (res.status === 400 && errText && errText.toLowerCase().includes('prediction')) {
        // retry without stop, fewer tokens
        const retryBody = { ...body };
        delete retryBody.stop;
        retryBody.max_tokens = Math.max(32, Math.floor((cfg.maxResponseChars ?? 64) / 2));
        res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(retryBody), signal } as any);
      }
      if (!res.ok) throw new LLMError(`OpenAI error: ${res.status} ${res.statusText}: ${errText}`);
    }
    const data: any = await (res.json() as any);
    return data.choices?.[0]?.text ?? '';
  }
}

async function requestLMStudio(cfg: TabberConfig, { prompt, stop, suffix }: CompletionParams, signal?: AbortSignal): Promise<string> {
  if (!cfg.lmstudioModel) throw new LLMError('LM Studio model not set (tabber.lmstudio.model)');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (cfg.lmstudioApiKey) headers['Authorization'] = `Bearer ${cfg.lmstudioApiKey}`;

  if (cfg.lmstudioUseChatCompletions) {
    const url = new URL('/v1/chat/completions', cfg.lmstudioBaseUrl).toString();
    const body: any = {
      model: cfg.lmstudioModel,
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
      signal,
    } as any);
    if (!res.ok) throw new LLMError(`LM Studio chat error: ${res.status} ${res.statusText}`);
    const data: any = await (res.json() as any);
    return data.choices?.[0]?.message?.content ?? '';
  } else {
    const url = new URL('/v1/completions', cfg.lmstudioBaseUrl).toString();
    const body: any = {
      model: cfg.lmstudioModel,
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
      signal,
    } as any);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      if (res.status === 400 && errText && errText.toLowerCase().includes('prediction')) {
        const retryBody = { ...body };
        delete retryBody.stop;
        retryBody.max_tokens = Math.max(32, Math.floor((cfg.maxResponseChars ?? 64) / 2));
        res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(retryBody), signal } as any);
      }
      if (!res.ok) throw new LLMError(`LM Studio error: ${res.status} ${res.statusText}: ${errText}`);
    }
    const data: any = await (res.json() as any);
    return data.choices?.[0]?.text ?? '';
  }
}

export async function listLMStudioModels(baseUrl: string = 'http://127.0.0.1:1234'): Promise<any> {
  const url = new URL('/v1/models', baseUrl).toString();
  const res = await fetch(url);
  if (!res.ok) throw new LLMError(`LM Studio models error: ${res.status} ${res.statusText}`);
  return res.json();
}
