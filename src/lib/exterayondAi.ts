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
export const AI_PROVIDER_KEY_PREFIX = 'exterayond_ai_provider_key_';
export const AI_PROVIDERS_STORAGE_KEY = 'exterayond_ai_providers';
export const AI_ROLES_STORAGE_KEY = 'exterayond_ai_roles';
export const AI_CONVERSATIONS_STORAGE_KEY = 'exterayond_ai_conversations';

export const AI_MAX_PROVIDERS = 20;
export const AI_MAX_ROLES = 50;
export const AI_MAX_CONVERSATIONS = 50;
export const AI_MAX_CONVERSATION_MESSAGES = 100;

export interface AiProviderConfig {
  id: string;
  name: string;
  baseUrl: string;
  model: string;
}

/** Matches `exteraGram` `aiConfig.roles` schema. */
export interface AiRoleConfig {
  id: string;
  name: string;
  prompt: string;
  emoji?: string;
}

export interface AiConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  mode?: string;
  createdAt: number;
}

export interface AiConversation {
  id: string;
  title: string;
  roleId?: string;
  messages: AiConversationMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface AiBackupConfig {
  roles: AiRoleConfig[];
  activeRoleId: string;
  temperature: number;
  insertAsQuote: boolean;
  showResponseOnly: boolean;
}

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

// ── Multi-provider management (keys stay strictly in localStorage) ───────────

export function getAiProviderKeyStorageKey(providerId: string): string {
  return `${AI_PROVIDER_KEY_PREFIX}${providerId}`;
}

export function getAiProviderApiKey(providerId: string): string {
  if(!providerId) return getAiApiKey();
  try {
    return globalThis.localStorage?.getItem(getAiProviderKeyStorageKey(providerId)) ?? '';
  } catch{
    return '';
  }
}

export function setAiProviderApiKey(providerId: string, apiKey: string): void {
  if(!providerId) {
    setAiApiKey(apiKey);
    return;
  }
  try {
    const trimmed = apiKey.trim();
    const key = getAiProviderKeyStorageKey(providerId);
    if(trimmed) globalThis.localStorage?.setItem(key, trimmed);
    else globalThis.localStorage?.removeItem(key);
  } catch{}
}

export function removeAiProviderApiKey(providerId: string): void {
  if(!providerId) return;
  try {
    globalThis.localStorage?.removeItem(getAiProviderKeyStorageKey(providerId));
  } catch{}
}

function sanitizeProvider(raw: unknown): AiProviderConfig | null {
  if(!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if(typeof obj.id !== 'string' || !obj.id.trim()) return null;
  if(typeof obj.name !== 'string' || !obj.name.trim()) return null;
  if(typeof obj.baseUrl !== 'string' || !obj.baseUrl.trim()) return null;
  const model = typeof obj.model === 'string' && obj.model.trim() ? obj.model.trim() : 'gpt-4o-mini';
  return {
    id: obj.id.trim().slice(0, 80),
    name: obj.name.trim().slice(0, 80),
    baseUrl: normalizeBaseUrl(obj.baseUrl),
    model: model.slice(0, 120)
  };
}

export function loadAiProviders(): AiProviderConfig[] {
  try {
    const raw = globalThis.localStorage?.getItem(AI_PROVIDERS_STORAGE_KEY);
    if(!raw) return [];
    const parsed = JSON.parse(raw);
    if(!Array.isArray(parsed)) return [];
    const out: AiProviderConfig[] = [];
    for(const item of parsed) {
      const clean = sanitizeProvider(item);
      if(clean) out.push(clean);
      if(out.length >= AI_MAX_PROVIDERS) break;
    }
    return out;
  } catch{
    return [];
  }
}

export function saveAiProviders(providers: AiProviderConfig[]): void {
  const sanitized: AiProviderConfig[] = [];
  for(const item of providers) {
    const clean = sanitizeProvider(item);
    if(clean) sanitized.push(clean);
    if(sanitized.length >= AI_MAX_PROVIDERS) break;
  }
  try {
    if(sanitized.length) {
      globalThis.localStorage?.setItem(AI_PROVIDERS_STORAGE_KEY, JSON.stringify(sanitized));
    } else {
      globalThis.localStorage?.removeItem(AI_PROVIDERS_STORAGE_KEY);
    }
  } catch{}
}

export function upsertAiProvider(provider: AiProviderConfig, apiKey?: string): AiProviderConfig[] {
  const clean = sanitizeProvider(provider);
  if(!clean) return loadAiProviders();
  const list = loadAiProviders();
  const idx = list.findIndex((p) => p.id === clean.id);
  if(idx >= 0) list[idx] = clean;
  else if(list.length < AI_MAX_PROVIDERS) list.push(clean);
  saveAiProviders(list);
  if(apiKey !== undefined) {
    setAiProviderApiKey(clean.id, apiKey);
  }
  return list;
}

export function deleteAiProvider(providerId: string): AiProviderConfig[] {
  const next = loadAiProviders().filter((p) => p.id !== providerId);
  saveAiProviders(next);
  removeAiProviderApiKey(providerId);
  return next;
}

export function getActiveAiProvider(): AiProviderConfig | null {
  const activeId = exterayondSettings.OEAiActiveProviderId;
  if(!activeId) return null;
  return loadAiProviders().find((p) => p.id === activeId) ?? null;
}

export function resolveActiveAiConnection(): {baseUrl: string; model: string; apiKey: string; providerId: string} {
  const active = getActiveAiProvider();
  if(active) {
    return {
      providerId: active.id,
      baseUrl: normalizeBaseUrl(active.baseUrl),
      model: active.model || 'gpt-4o-mini',
      apiKey: getAiProviderApiKey(active.id)
    };
  }
  return {
    providerId: '',
    baseUrl: normalizeBaseUrl(exterayondSettings.OEAiBaseUrl),
    model: (exterayondSettings.OEAiModel || '').trim() || 'gpt-4o-mini',
    apiKey: getAiApiKey()
  };
}

// ── Custom Roles (`exteraGram` `aiConfig.roles` schema) ──────────────────────

export function sanitizeAiRoles(raw: unknown): AiRoleConfig[] {
  if(!Array.isArray(raw)) return [];
  const out: AiRoleConfig[] = [];
  const seen = new Set<string>();
  for(const item of raw) {
    if(!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' && obj.id.trim() ?
      obj.id.trim().slice(0, 80) :
      `role_${out.length + 1}`;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 80) : '';
    const prompt = typeof obj.prompt === 'string' ? obj.prompt.trim().slice(0, 4000) : '';
    if(!name || !prompt || seen.has(id)) continue;
    seen.add(id);
    const emoji = typeof obj.emoji === 'string' && obj.emoji.trim() ? obj.emoji.trim().slice(0, 16) : undefined;
    out.push({
      id,
      name,
      prompt,
      ...(emoji ? {emoji} : {})
    });
    if(out.length >= AI_MAX_ROLES) break;
  }
  return out;
}

export function loadAiRoles(): AiRoleConfig[] {
  try {
    const raw = globalThis.localStorage?.getItem(AI_ROLES_STORAGE_KEY);
    if(!raw) return [];
    return sanitizeAiRoles(JSON.parse(raw));
  } catch{
    return [];
  }
}

export function saveAiRoles(roles: AiRoleConfig[]): void {
  const sanitized = sanitizeAiRoles(roles);
  try {
    if(sanitized.length) {
      globalThis.localStorage?.setItem(AI_ROLES_STORAGE_KEY, JSON.stringify(sanitized));
    } else {
      globalThis.localStorage?.removeItem(AI_ROLES_STORAGE_KEY);
    }
  } catch{}
}

export function upsertAiRole(role: AiRoleConfig): AiRoleConfig[] {
  const cleanList = sanitizeAiRoles([role]);
  if(!cleanList.length) return loadAiRoles();
  const clean = cleanList[0];
  const current = loadAiRoles();
  const idx = current.findIndex((r) => r.id === clean.id);
  if(idx >= 0) current[idx] = clean;
  else if(current.length < AI_MAX_ROLES) current.push(clean);
  saveAiRoles(current);
  return current;
}

export function deleteAiRole(roleId: string): AiRoleConfig[] {
  const next = loadAiRoles().filter((r) => r.id !== roleId);
  saveAiRoles(next);
  return next;
}

export function getActiveAiRole(roleIdOverride?: string): AiRoleConfig | null {
  const targetId = roleIdOverride !== undefined ? roleIdOverride : exterayondSettings.OEAiActiveRoleId;
  if(!targetId) return null;
  return loadAiRoles().find((r) => r.id === targetId) ?? null;
}

// ── Persistent bounded conversation history ──────────────────────────────────

function sanitizeConversation(raw: unknown): AiConversation | null {
  if(!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if(typeof obj.id !== 'string' || !obj.id.trim()) return null;
  const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 120) : 'New Chat';
  const rawMsgs = Array.isArray(obj.messages) ? obj.messages : [];
  const messages: AiConversationMessage[] = [];
  for(const m of rawMsgs) {
    if(!m || typeof m !== 'object') continue;
    const msg = m as Record<string, unknown>;
    if((msg.role !== 'user' && msg.role !== 'assistant') || typeof msg.content !== 'string') continue;
    messages.push({
      role: msg.role,
      content: msg.content.slice(0, 32_000),
      ...(typeof msg.mode === 'string' ? {mode: msg.mode.slice(0, 32)} : {}),
      createdAt: typeof msg.createdAt === 'number' && Number.isFinite(msg.createdAt) ? msg.createdAt : Date.now()
    });
  }
  const boundedMsgs = messages.length > AI_MAX_CONVERSATION_MESSAGES ?
    messages.slice(messages.length - AI_MAX_CONVERSATION_MESSAGES) :
    messages;
  const createdAt = typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : Date.now();
  const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : createdAt;
  return {
    id: obj.id.trim().slice(0, 80),
    title,
    ...(typeof obj.roleId === 'string' && obj.roleId.trim() ? {roleId: obj.roleId.trim().slice(0, 80)} : {}),
    messages: boundedMsgs,
    createdAt,
    updatedAt
  };
}

export function loadAiConversations(): AiConversation[] {
  try {
    const raw = globalThis.localStorage?.getItem(AI_CONVERSATIONS_STORAGE_KEY);
    if(!raw) return [];
    const parsed = JSON.parse(raw);
    if(!Array.isArray(parsed)) return [];
    const out: AiConversation[] = [];
    for(const item of parsed) {
      const clean = sanitizeConversation(item);
      if(clean) out.push(clean);
    }
    return out.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, AI_MAX_CONVERSATIONS);
  } catch{
    return [];
  }
}

export function saveAiConversations(conversations: AiConversation[]): void {
  const sanitized = conversations
    .map((c) => sanitizeConversation(c))
    .filter((c): c is AiConversation => !!c)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, AI_MAX_CONVERSATIONS);
  try {
    if(sanitized.length) {
      globalThis.localStorage?.setItem(AI_CONVERSATIONS_STORAGE_KEY, JSON.stringify(sanitized));
    } else {
      globalThis.localStorage?.removeItem(AI_CONVERSATIONS_STORAGE_KEY);
    }
  } catch{}
}

export function createAiConversation(title = 'New Chat', roleId?: string): AiConversation {
  const now = Date.now();
  return {
    id: `conv_${now}_${Math.random().toString(36).slice(2, 7)}`,
    title: title.trim().slice(0, 120) || 'New Chat',
    ...(roleId ? {roleId} : {}),
    messages: [],
    createdAt: now,
    updatedAt: now
  };
}

export function upsertAiConversation(conversation: AiConversation): AiConversation[] {
  const current = loadAiConversations();
  const idx = current.findIndex((c) => c.id === conversation.id);
  const next = idx >= 0 ?
    current.map((c, i) => (i === idx ? conversation : c)) :
    [conversation, ...current];
  saveAiConversations(next);
  return loadAiConversations();
}

export function renameAiConversation(id: string, title: string): AiConversation[] {
  const trimmed = title.trim().slice(0, 120);
  if(!trimmed) return loadAiConversations();
  const next = loadAiConversations().map((c) => (c.id === id ? {...c, title: trimmed, updatedAt: Date.now()} : c));
  saveAiConversations(next);
  return loadAiConversations();
}

export function deleteAiConversation(id: string): AiConversation[] {
  const next = loadAiConversations().filter((c) => c.id !== id);
  saveAiConversations(next);
  return next;
}

export function clearAiConversations(): void {
  try {
    globalThis.localStorage?.removeItem(AI_CONVERSATIONS_STORAGE_KEY);
  } catch{}
}

// ── Safe `.extera` `aiConfig` backup contract (NEVER includes API keys!) ─────

export function clampAiTemperature(value: number): number {
  if(!Number.isFinite(value)) return 0.7;
  return Math.max(0, Math.min(2, Math.round(value * 100) / 100));
}

export function exportAiConfigForBackup(): AiBackupConfig | null {
  const roles = loadAiRoles();
  const activeRoleId = exterayondSettings.OEAiActiveRoleId || '';
  const temperature = clampAiTemperature(exterayondSettings.OEAiTemperature);
  const insertAsQuote = !!exterayondSettings.OEAiInsertAsQuote;
  const showResponseOnly = !!exterayondSettings.OEAiShowResponseOnly;
  const hasNonDefault =
    roles.length > 0 ||
    activeRoleId !== '' ||
    temperature !== 0.7 ||
    insertAsQuote ||
    showResponseOnly;
  if(!hasNonDefault) return null;
  return {
    roles,
    activeRoleId,
    temperature,
    insertAsQuote,
    showResponseOnly
  };
}

export function countRecognizedAiConfigKeys(raw: unknown): number {
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) return 0;
  const obj = raw as Record<string, unknown>;
  let count = 0;
  if(Array.isArray(obj.roles)) count++;
  if(typeof obj.activeRoleId === 'string') count++;
  if(typeof obj.temperature === 'number' && Number.isFinite(obj.temperature) && obj.temperature >= 0 && obj.temperature <= 2) count++;
  if(typeof obj.insertAsQuote === 'boolean') count++;
  if(typeof obj.showResponseOnly === 'boolean') count++;
  return count;
}

export function importAiConfigFromBackup(raw: unknown): {
  appliedCount: number;
  settings: Partial<{
    OEAiActiveRoleId: string;
    OEAiTemperature: number;
    OEAiInsertAsQuote: boolean;
    OEAiShowResponseOnly: boolean;
  }>;
} {
  if(!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {appliedCount: 0, settings: {}};
  }
  const obj = raw as Record<string, unknown>;
  let appliedCount = 0;
  const settings: Partial<{
    OEAiActiveRoleId: string;
    OEAiTemperature: number;
    OEAiInsertAsQuote: boolean;
    OEAiShowResponseOnly: boolean;
  }> = {};

  // Explicitly ignore any secret/key fields even if present in an untrusted backup.
  if(Array.isArray(obj.roles)) {
    const roles = sanitizeAiRoles(obj.roles);
    saveAiRoles(roles);
    appliedCount++;
  }
  if(typeof obj.activeRoleId === 'string') {
    settings.OEAiActiveRoleId = obj.activeRoleId.trim().slice(0, 80);
    appliedCount++;
  }
  if(typeof obj.temperature === 'number' && Number.isFinite(obj.temperature) && obj.temperature >= 0 && obj.temperature <= 2) {
    settings.OEAiTemperature = clampAiTemperature(obj.temperature);
    appliedCount++;
  }
  if(typeof obj.insertAsQuote === 'boolean') {
    settings.OEAiInsertAsQuote = obj.insertAsQuote;
    appliedCount++;
  }
  if(typeof obj.showResponseOnly === 'boolean') {
    settings.OEAiShowResponseOnly = obj.showResponseOnly;
    appliedCount++;
  }
  return {appliedCount, settings};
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
  const active = resolveActiveAiConnection();
  const baseUrl = normalizeBaseUrl(options.baseUrl ?? active.baseUrl);
  const model = (options.model ?? active.model).trim() || 'gpt-4o-mini';
  const apiKey = (options.apiKey ?? active.apiKey).trim();
  const endpoint = `${baseUrl}/chat/completions`;
  const wantsStream = !!options.onChunk;
  const resolvedTemperature = typeof options.temperature === 'number' ?
    clampAiTemperature(options.temperature) :
    clampAiTemperature(exterayondSettings.OEAiTemperature);

  if(!apiKey && !isLocalEndpoint(baseUrl)) {
    throw new Error('API key is not configured. Open AI Settings to add your key or select a local endpoint.');
  }

  const doRequest = async(stream: boolean): Promise<Response> => {
    const body: Record<string, unknown> = {
      model,
      messages: options.messages,
      stream,
      temperature: resolvedTemperature
    };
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

function withUserSystemPrompt(baseInstruction: string, rolePrompt?: string): string {
  const parts: string[] = [];
  if(rolePrompt?.trim()) {
    parts.push(rolePrompt.trim());
  }
  parts.push(baseInstruction);
  if(exterayondSettings.OEAiShowResponseOnly) {
    parts.push('Output only the final response with no preamble, explanation, or surrounding quotes.');
  }
  const extra = (exterayondSettings.OEAiSystemPrompt || '').trim();
  if(extra) {
    parts.push(`Additional user instructions:\n${extra}`);
  }
  return parts.join('\n\n');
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
  signal?: AbortSignal,
  options?: {roleId?: string; temperature?: number}
): Promise<string> {
  const input = text.trim();
  if(!input) throw new Error('Input text is empty.');

  const activeRole = getActiveAiRole(options?.roleId);
  const systemContent = withUserSystemPrompt(
    getTransformInstruction(mode, targetLang, customPrompt),
    activeRole?.prompt
  );
  const userContent = mode === 'custom' && customPrompt?.trim() ?
    `${customPrompt.trim()}\n\n${input}` :
    input;

  return requestChatCompletion({
    messages: [
      {role: 'system', content: systemContent},
      {role: 'user', content: userContent}
    ],
    temperature: options?.temperature ?? clampAiTemperature(exterayondSettings.OEAiTemperature),
    onChunk,
    signal
  });
}

export async function summarizeMessages(
  lines: string[],
  onChunk?: (delta: string, accumulated: string) => void,
  signal?: AbortSignal,
  options?: {roleId?: string; temperature?: number}
): Promise<string> {
  const cleaned = lines.map((l) => l.trim()).filter(Boolean);
  if(!cleaned.length) throw new Error('No messages provided to summarize.');

  const activeRole = getActiveAiRole(options?.roleId);
  const transcript = cleaned.join('\n').slice(0, 24000);
  const systemContent = withUserSystemPrompt(
    'Summarize the following chat messages concisely in clear bullet points. Highlight key topics, decisions, and action items. Do not invent facts.',
    activeRole?.prompt
  );

  return requestChatCompletion({
    messages: [
      {role: 'system', content: systemContent},
      {role: 'user', content: transcript}
    ],
    temperature: options?.temperature ?? clampAiTemperature(exterayondSettings.OEAiTemperature),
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
