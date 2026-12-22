export type AiChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type AiGenerateOptions = {
  system?: string;
  messages: AiChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
};

export type AiGenerateResult = {
  text: string;
  provider: 'openrouter' | 'gemini';
  model: string;
};

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';

function getOpenRouterKey(): string {
  return (process.env.OPENROUTER_API_KEY || '').trim();
}

function getGeminiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

export function hasAiProvider(): boolean {
  return Boolean(getOpenRouterKey() || getGeminiKey());
}

export function getAiProviderStatus(): string {
  const openRouterKey = getOpenRouterKey();
  const geminiKey = getGeminiKey();
  const preferred = (process.env.AI_PROVIDER || '').trim().toLowerCase();

  if (preferred === 'gemini' && geminiKey) {
    return `Active (Gemini: ${process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL}${openRouterKey ? ' + OpenRouter fallback' : ''})`;
  }
  if (openRouterKey) {
    return `Active (OpenRouter: ${process.env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL})`;
  }
  if (geminiKey) {
    return `Active (Gemini: ${process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL})`;
  }
  return 'Key Missing (Add OPENROUTER_API_KEY or GEMINI_API_KEY)';
}

export function stripJsonFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

export function extractJson(raw: string): string {
  const cleaned = stripJsonFences(raw);
  if ((cleaned.startsWith('{') && cleaned.endsWith('}')) || (cleaned.startsWith('[') && cleaned.endsWith(']'))) {
    return cleaned;
  }
  const firstObj = cleaned.indexOf('{');
  const firstArr = cleaned.indexOf('[');
  const start =
    firstArr !== -1 && (firstObj === -1 || firstArr < firstObj) ? firstArr : firstObj;
  if (start === -1) return cleaned;
  const openChar = cleaned[start];
  const closeChar = openChar === '[' ? ']' : '}';
  const end = cleaned.lastIndexOf(closeChar);
  return end > start ? cleaned.slice(start, end + 1) : cleaned;
}

async function callOpenRouter(opts: AiGenerateOptions, apiKey: string): Promise<AiGenerateResult> {
  const model = (process.env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL).trim();
  const messages = [
    ...(opts.system ? [{ role: 'system', content: opts.system }] : []),
    ...opts.messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const doFetch = async (withJsonFormat: boolean) => {
    const body: Record<string, unknown> = {
      model,
      messages,
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens ?? 2000,
    };
    if (withJsonFormat) {
      body.response_format = { type: 'json_object' };
    }

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000',
        'X-Title': 'Tupan Zero',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    });
    const payload = await res.json().catch(() => ({}));
    return { res, payload };
  };

  let { res, payload } = await doFetch(Boolean(opts.jsonMode));
  // Some free OpenRouter models reject response_format: json_object — retry without it.
  if (!res.ok && opts.jsonMode && (res.status === 400 || res.status === 422)) {
    ({ res, payload } = await doFetch(false));
  }

  if (!res.ok) {
    throw new Error(payload?.error?.message || `OpenRouter request failed (${res.status}).`);
  }

  const content = payload?.choices?.[0]?.message?.content;
  const text = Array.isArray(content)
    ? content.map((part: any) => (typeof part === 'string' ? part : part?.text || '')).join('').trim()
    : typeof content === 'string'
      ? content.trim()
      : '';

  if (!text) {
    throw new Error('OpenRouter returned an empty response.');
  }

  return { text, provider: 'openrouter', model: payload?.model || model };
}

async function callGemini(opts: AiGenerateOptions, apiKey: string): Promise<AiGenerateResult> {
  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  const contents = opts.messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: opts.temperature ?? 0.3,
      maxOutputTokens: opts.maxTokens ?? 2000,
      ...(opts.jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };
  if (opts.system) {
    body.systemInstruction = { parts: [{ text: opts.system }] };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    }
  );

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error?.message || `Gemini request failed (${res.status}).`);
  }

  const text = (payload?.candidates?.[0]?.content?.parts || [])
    .map((p: any) => p.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return { text, provider: 'gemini', model };
}

/**
 * Generates text using OpenRouter (preferred when OPENROUTER_API_KEY is set)
 * or Gemini, with automatic fallback when both keys are configured.
 */
export async function generateAiText(opts: AiGenerateOptions): Promise<AiGenerateResult> {
  const openRouterKey = getOpenRouterKey();
  const geminiKey = getGeminiKey();
  const preferred = (process.env.AI_PROVIDER || '').trim().toLowerCase();

  const order: Array<'openrouter' | 'gemini'> =
    preferred === 'gemini'
      ? ['gemini', 'openrouter']
      : ['openrouter', 'gemini'];

  let lastError: Error | null = null;

  for (const provider of order) {
    if (provider === 'openrouter' && openRouterKey) {
      try {
        return await callOpenRouter(opts, openRouterKey);
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('OpenRouter request failed.');
      }
    }
    if (provider === 'gemini' && geminiKey) {
      try {
        return await callGemini(opts, geminiKey);
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('Gemini request failed.');
      }
    }
  }

  if (lastError) throw lastError;
  throw new Error('Add OPENROUTER_API_KEY or GEMINI_API_KEY to apps/web/.env.local to use AI features.');
}
