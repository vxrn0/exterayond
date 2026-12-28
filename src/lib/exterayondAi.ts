import {exterayondSettings} from '@stores/exterayondSettings';

/**
 * Built-in AI Assistant client (`AI-01..13`).
 *
 * Connects directly from the browser to any OpenAI-compatible
 * `/chat/completions` endpoint (OpenAI, OpenRouter, Groq, Local Ollama, etc.).
 * There is no intermediary backend.
 *
 * Security contract (`BACKUP-06`): the API key lives strictly in localStorage
 * under `exterayond_ai_api_key`. It is never stored in `OE_DEFAULTS`, never
 * exported in `.extera` backups, and never uploaded to extera Cloud Sync.
 */

export const AI_API_KEY_STORAGE_KEY = 'exterayond_ai_api_key';

export interface AiProviderPreset {
  id: 'openai' | 'openrouter' | 'groq' | 'ollama';
  name: string;
  baseUrl: string;
  defaultModel: string;
  requiresKey: boolean;
}

export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini',
    requiresKey: true
  },
  {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    requiresKey: true
  },
  {
    id: 'ollama',
    name: 'Local Ollama',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2',
    requiresKey: false
  }
];

export type AiTransformMode =
  | 'rewrite'
  | 'grammar'
  | 'formal'
  | 'casual'
  | 'concise'
  | 'translate'
  | 'custom';

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export function getAiApiKey(): string {
  try {
    return globalThis.localStorage?.getItem(AI_API_KEY_STORAGE_KEY) ?? '';
  } catch{
    return '';
  }
}

export function setAiApiKey(apiKey: string): void {
  try {
    const trimmed = apiKey.trim();
    if(trimmed) globalThis.localStorage?.setItem(AI_API_KEY_STORAGE_KEY, trimmed);
    else globalThis.localStorage?.removeItem(AI_API_KEY_STORAGE_KEY);
  } catch{}
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  return trimmed || 'https://api.openai.com/v1';
}

export function isLocalEndpoint(baseUrl: string): boolean {
  try {
    const url = new URL(normalizeBaseUrl(baseUrl));
    return url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1';
  } catch{
    return false;
  }
}

export function detectPresetId(baseUrl: string): AiProviderPreset['id'] | 'custom' {
  const normalized = normalizeBaseUrl(baseUrl).toLowerCase();
  const match = AI_PROVIDER_PRESETS.find((p) => p.baseUrl.toLowerCase() === normalized);
  return match ? match.id : 'custom';
}

export interface ChatCompletionOptions {
  messages: AiChatMessage[];
  baseUrl?: string;
  model?: string;
  apiKey?: string;
  temperature?: number;
  maxTokens?: number;
  onChunk?: (delta: string, accumulated: string) => void;
  signal?: AbortSignal;
}

function buildHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if(apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }
  return headers;
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const text = await response.text();
    if(!text) return `HTTP ${response.status} ${response.statusText}`.trim();
    try {
      const json = JSON.parse(text);
      const msg = json?.error?.message ?? json?.message ?? json?.error;
      if(typeof msg === 'string' && msg.trim()) return `${msg.trim()} (HTTP ${response.status})`;
    } catch{}
    return `${text.slice(0, 240)} (HTTP ${response.status})`;
  } catch{
    return `HTTP ${response.status}`;
  }
}

function extractContentFromJson(json: any): string {
  const choice = json?.choices?.[0];
  const content = choice?.message?.content ?? choice?.text ?? '';
  return typeof content === 'string' ? content : '';
}

async function readSseStream(
  response: Response,
  onChunk?: (delta: string, accumulated: string) => void
): Promise<string> {
  if(!response.body) {
    const json = await response.json();
    const text = extractContentFromJson(json);
    if(text) onChunk?.(text, text);
    return text;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  try {
    while(true) {
      const {done, value} = await reader.read();
      if(done) break;
      buffer += decoder.decode(value, {stream: true});

      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for(const rawLine of lines) {
        const line = rawLine.trim();
        if(!line || line.startsWith(':')) continue;
        if(!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if(!payload || payload === '[DONE]') continue;

        try {
          const parsed = JSON.parse(payload);
          const delta =
            parsed?.choices?.[0]?.delta?.content ??
            parsed?.choices?.[0]?.message?.content ??
            parsed?.choices?.[0]?.text ??
            '';
          if(typeof delta === 'string' && delta.length > 0) {
            accumulated += delta;
            onChunk?.(delta, accumulated);
          }
        } catch{
          // Ignore incomplete/non-JSON keepalive fragments.
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  return accumulated;
}

/**
 * Low-level OpenAI-compatible `/chat/completions` client.
 * Uses SSE streaming when `onChunk` is provided and automatically falls back
 * to a standard JSON response if the server returns `application/json`.
 */
export async function requestChatCompletion(options: ChatCompletionOptions): Promise<string> {
  const baseUrl = normalizeBaseUrl(options.baseUrl ?? exterayondSettings.OEAiBaseUrl);
  const model = (options.model ?? exterayondSettings.OEAiModel).trim() || 'gpt-4o-mini';
  const apiKey = (options.apiKey ?? getAiApiKey()).trim();
  const endpoint = `${baseUrl}/chat/completions`;
  const wantsStream = !!options.onChunk;

  if(!apiKey && !isLocalEndpoint(baseUrl)) {
    throw new Error('API key is not configured. Open AI Settings to add your key or select a local endpoint.');
  }

  const doRequest = async(stream: boolean): Promise<Response> => {
    const body: Record<string, unknown> = {
      model,
      messages: options.messages,
      stream
    };
    if(typeof options.temperature === 'number') body.temperature = options.temperature;
    if(typeof options.maxTokens === 'number') body.max_tokens = options.maxTokens;

    return fetch(endpoint, {
      method: 'POST',
      headers: buildHeaders(apiKey),
      body: JSON.stringify(body),
      signal: options.signal
    });
  };

  let response: Response;
  try {
    response = await doRequest(wantsStream);
  } catch(err) {
    if((err as Error)?.name === 'AbortError') throw err;
    throw new Error(`Could not reach AI endpoint (${baseUrl}). Check the URL, network, or CORS settings.`);
  }

  // Fallback to non-streaming if the provider rejects `stream: true`.
  if(!response.ok && wantsStream && (response.status === 400 || response.status === 404 || response.status === 422)) {
    const fallback = await doRequest(false);
    if(fallback.ok) {
      const json = await fallback.json();
      const text = extractContentFromJson(json);
      if(text) options.onChunk?.(text, text);
      return text;
    }
    throw new Error(await parseErrorMessage(fallback));
  }

  if(!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if(wantsStream && contentType.includes('text/event-stream')) {
    return readSseStream(response, options.onChunk);
  }

  const json = await response.json();
  const text = extractContentFromJson(json);
  if(text && options.onChunk) {
    options.onChunk(text, text);
  }
  return text;
}

export async function testAiConnection(override?: {
  baseUrl?: string;
  model?: string;
  apiKey?: string;
  signal?: AbortSignal;
}): Promise<{ok: boolean; latencyMs: number; message: string}> {
  const start = performance.now();
  try {
    const reply = await requestChatCompletion({
      baseUrl: override?.baseUrl,
      model: override?.model,
      apiKey: override?.apiKey,
      messages: [
        {role: 'system', content: 'Respond with exactly: OK'},
        {role: 'user', content: 'ping'}
      ],
      maxTokens: 16,
      temperature: 0,
      signal: override?.signal
    });
    const latencyMs = Math.round(performance.now() - start);
    const preview = reply.trim().slice(0, 48) || 'OK';
    return {ok: true, latencyMs, message: `Connected (${latencyMs} ms): ${preview}`};
  } catch(err) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      ok: false,
      latencyMs,
      message: err instanceof Error ? err.message : String(err)
    };
  }
}

function withUserSystemPrompt(baseInstruction: string): string {
  const extra = (exterayondSettings.OEAiSystemPrompt || '').trim();
  return extra ? `${baseInstruction}\n\nAdditional user instructions:\n${extra}` : baseInstruction;
}

function getTransformInstruction(mode: AiTransformMode, targetLang?: string, customPrompt?: string): string {
  switch(mode) {
    case 'rewrite':
      return 'Rewrite the user message clearly and naturally while preserving its original meaning. Output only the rewritten text.';
    case 'grammar':
      return 'Fix spelling, grammar, and punctuation errors in the user text while keeping the tone and meaning unchanged. Output only the corrected text.';
    case 'formal':
      return 'Rewrite the user text in a polite, professional, and formal tone. Output only the rewritten text.';
    case 'casual':
      return 'Rewrite the user text in a friendly, relaxed, and casual tone. Output only the rewritten text.';
    case 'concise':
      return 'Make the user text shorter and more concise without losing key information. Output only the shortened text.';
    case 'translate': {
      const lang = (targetLang || 'English').trim();
      return `Translate the user text accurately into ${lang}. Preserve formatting and tone. Output only the translation.`;
    }
    case 'custom':
      return (customPrompt || '').trim() || 'Follow the user instructions carefully and respond concisely.';
  }
}

export async function runAiTransform(
  mode: AiTransformMode,
  text: string,
  targetLang?: string,
  customPrompt?: string,
  onChunk?: (delta: string, accumulated: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const input = text.trim();
  if(!input) throw new Error('Input text is empty.');

  const systemContent = withUserSystemPrompt(getTransformInstruction(mode, targetLang, customPrompt));
  const userContent = mode === 'custom' && customPrompt?.trim() ?
    `${customPrompt.trim()}\n\n${input}` :
    input;

  return requestChatCompletion({
    messages: [
      {role: 'system', content: systemContent},
      {role: 'user', content: userContent}
    ],
    temperature: mode === 'grammar' || mode === 'translate' ? 0.2 : 0.6,
    onChunk,
    signal
  });
}

export async function summarizeMessages(
  lines: string[],
  onChunk?: (delta: string, accumulated: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const cleaned = lines.map((l) => l.trim()).filter(Boolean);
  if(!cleaned.length) throw new Error('No messages provided to summarize.');

  const transcript = cleaned.join('\n').slice(0, 24000);
  const systemContent = withUserSystemPrompt(
    'Summarize the following chat messages concisely in clear bullet points. Highlight key topics, decisions, and action items. Do not invent facts.'
  );

  return requestChatCompletion({
    messages: [
      {role: 'system', content: systemContent},
      {role: 'user', content: transcript}
    ],
    temperature: 0.3,
    onChunk,
    signal
  });
}

export async function analyzePluginSecurity(
  sourceCode: string,
  onChunk?: (delta: string, accumulated: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const snippet = sourceCode.trim().slice(0, 32000);
  if(!snippet) throw new Error('Plugin source code is empty.');

  return requestChatCompletion({
    messages: [
      {
        role: 'system',
        content:
          'You are a careful security reviewer inspecting a Telegram client plugin script. ' +
          'Identify potential risks: data exfiltration, unexpected network requests, localStorage/token access, ' +
          'DOM/XSS injection, eval/Function execution, excessive permissions, obfuscation, or destructive actions. ' +
          'Provide a short verdict (Low / Medium / High risk) followed by concise bullet points referencing specific lines or patterns.'
      },
      {
        role: 'user',
        content: `Review this plugin source code for security risks:\n\n\`\`\`\n${snippet}\n\`\`\``
      }
    ],
    temperature: 0.1,
    onChunk,
    signal
  });
}
