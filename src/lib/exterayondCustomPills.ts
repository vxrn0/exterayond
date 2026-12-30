/**
 * Custom Pill Store (`custompills`, from `exteraGram`).
 *
 * Allows up to 50 user-defined HTTPS REST/JSON pills (IDs `10000..10999`) with
 * safe dot/index JSONPath-lite extraction, `{value}` templating, conditional
 * color rules, tap actions, and JSON import/export.
 *
 * Security: enforces HTTPS-only URLs (except `localhost` for dev), never uses
 * `eval()` or `Function()`, and enforces response timeout/size limits.
 */

export const CUSTOM_PILL_ID_MIN = 10000;
export const CUSTOM_PILL_ID_MAX = 10999;
export const MAX_CUSTOM_PILLS = 50;
const STORAGE_KEY = 'exterayond_custom_pills_v1';
const MAX_RESPONSE_BYTES = 128 * 1024;
const FETCH_TIMEOUT_MS = 8000;

export interface CustomPillColorRule {
  operator: '>' | '<' | '=' | 'contains';
  target: string;
  color: string;
}

export interface CustomPillDefinition {
  id: number;
  name: string;
  url: string;
  /** Dot/index path into JSON response, e.g. `data.price` or `items[0].value`. */
  jsonPath: string;
  /** Display template where `{value}` is replaced with the extracted value. */
  template: string;
  tapUrl?: string;
  refreshSeconds?: number;
  colorRules?: CustomPillColorRule[];
}

export interface CustomPillResult {
  text: string;
  color?: string;
}

const isAllowedPillUrl = (raw: string): boolean => {
  try {
    const parsed = new URL(raw);
    if(parsed.protocol === 'https:') return true;
    return parsed.protocol === 'http:' && (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '::1'
    );
  } catch{
    return false;
  }
};

const isSafeCssColor = (raw: string): boolean =>
  /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw.trim());

/** Safe dot/bracket JSONPath-lite extractor (never evaluates arbitrary code). */
export const extractJsonPath = (root: unknown, path: string): unknown => {
  const clean = path.trim().replace(/^\$\.?/, '');
  if(!clean) return root;
  const tokens: (string | number)[] = [];
  const tokenRe = /([^.[\]]+)|\[(\d+)]/g;
  let match: RegExpExecArray | null;
  while((match = tokenRe.exec(clean))) {
    if(match[2] !== undefined) tokens.push(Number.parseInt(match[2], 10));
    else if(match[1]) tokens.push(match[1]);
  }
  let current: unknown = root;
  for(const token of tokens) {
    if(current === null || current === undefined) return undefined;
    if(typeof token === 'number') {
      if(!Array.isArray(current)) return undefined;
      current = current[token];
    } else if(typeof current === 'object') {
      current = (current as Record<string, unknown>)[token];
    } else {
      return undefined;
    }
  }
  return current;
};

export const evaluateColorRules = (
  value: string,
  rules?: readonly CustomPillColorRule[]
): string | undefined => {
  if(!rules?.length) return undefined;
  const numVal = Number(value.replace(/[^0-9.-]/g, ''));
  for(const rule of rules) {
    if(!isSafeCssColor(rule.color)) continue;
    if(rule.operator === 'contains') {
      if(value.toLowerCase().includes(rule.target.toLowerCase())) return rule.color;
    } else if(rule.operator === '=') {
      if(value === rule.target) return rule.color;
    } else if(Number.isFinite(numVal)) {
      const targetNum = Number(rule.target);
      if(!Number.isFinite(targetNum)) continue;
      if(rule.operator === '>' && numVal > targetNum) return rule.color;
      if(rule.operator === '<' && numVal < targetNum) return rule.color;
    }
  }
  return undefined;
};

export const loadCustomPills = (): CustomPillDefinition[] => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if(!raw) return [];
    const parsed = JSON.parse(raw);
    if(!Array.isArray(parsed)) return [];
    return parsed
    .filter((item): item is CustomPillDefinition =>
      !!item &&
      typeof item === 'object' &&
      typeof item.id === 'number' &&
      item.id >= CUSTOM_PILL_ID_MIN &&
      item.id <= CUSTOM_PILL_ID_MAX &&
      typeof item.name === 'string' &&
      typeof item.url === 'string' &&
      isAllowedPillUrl(item.url) &&
      typeof item.jsonPath === 'string' &&
      typeof item.template === 'string'
    )
    .slice(0, MAX_CUSTOM_PILLS);
  } catch{
    return [];
  }
};

export const saveCustomPills = (pills: readonly CustomPillDefinition[]): void => {
  const clean = pills
  .filter((p) =>
    p.id >= CUSTOM_PILL_ID_MIN &&
    p.id <= CUSTOM_PILL_ID_MAX &&
    isAllowedPillUrl(p.url) &&
    (!p.tapUrl || isAllowedPillUrl(p.tapUrl))
  )
  .slice(0, MAX_CUSTOM_PILLS);
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch{}
};

export const addCustomPill = (
  input: Omit<CustomPillDefinition, 'id'>
): CustomPillDefinition => {
  if(!isAllowedPillUrl(input.url)) {
    throw new Error('Custom pill URL must use HTTPS');
  }
  if(input.tapUrl && !isAllowedPillUrl(input.tapUrl)) {
    throw new Error('Tap URL must use HTTPS');
  }
  const existing = loadCustomPills();
  if(existing.length >= MAX_CUSTOM_PILLS) {
    throw new Error(`Maximum of ${MAX_CUSTOM_PILLS} custom pills reached`);
  }
  const usedIds = new Set(existing.map((p) => p.id));
  let id = CUSTOM_PILL_ID_MIN;
  while(usedIds.has(id) && id <= CUSTOM_PILL_ID_MAX) id++;
  const next: CustomPillDefinition = {...input, id};
  saveCustomPills([...existing, next]);
  return next;
};

export const removeCustomPill = (id: number): boolean => {
  const existing = loadCustomPills();
  const next = existing.filter((p) => p.id !== id);
  if(next.length === existing.length) return false;
  saveCustomPills(next);
  return true;
};

export const exportCustomPillsJson = (): string =>
  JSON.stringify(loadCustomPills(), null, 2);

export const importCustomPillsJson = (raw: string): number => {
  const parsed = JSON.parse(raw);
  if(!Array.isArray(parsed)) {
    throw new Error('Expected a JSON array of custom pills');
  }
  const valid = parsed.filter((item): item is CustomPillDefinition =>
    !!item &&
    typeof item === 'object' &&
    typeof item.name === 'string' &&
    typeof item.url === 'string' &&
    isAllowedPillUrl(item.url) &&
    typeof item.jsonPath === 'string' &&
    typeof item.template === 'string'
  );
  const existing = loadCustomPills();
  const byId = new Map(existing.map((p) => [p.id, p]));
  let nextId = CUSTOM_PILL_ID_MIN;
  for(const item of valid) {
    let id = typeof item.id === 'number' && item.id >= CUSTOM_PILL_ID_MIN && item.id <= CUSTOM_PILL_ID_MAX ?
      item.id :
      nextId;
    while(byId.has(id) && id <= CUSTOM_PILL_ID_MAX) id++;
    if(byId.size >= MAX_CUSTOM_PILLS || id > CUSTOM_PILL_ID_MAX) break;
    byId.set(id, {...item, id});
    nextId = id + 1;
  }
  saveCustomPills([...byId.values()]);
  return byId.size;
};

export const fetchCustomPillValue = async(
  pill: CustomPillDefinition,
  signal?: AbortSignal
): Promise<CustomPillResult> => {
  if(!isAllowedPillUrl(pill.url)) {
    throw new Error('Blocked non-HTTPS custom pill URL');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort, {once: true});
  try {
    const res = await fetch(pill.url, {signal: controller.signal});
    if(!res.ok) throw new Error(`HTTP ${res.status}`);
    const bodyText = await res.text();
    if(bodyText.length > MAX_RESPONSE_BYTES) {
      throw new Error('Response too large');
    }
    const json = JSON.parse(bodyText);
    const extracted = extractJsonPath(json, pill.jsonPath);
    if(extracted === undefined || extracted === null) {
      throw new Error('JSONPath matched no value');
    }
    const strVal = typeof extracted === 'number' ?
      String(Number(extracted.toPrecision(8))) :
      String(extracted);
    const text = (pill.template || '{value}').replace('{value}', strVal);
    return {
      text,
      color: evaluateColorRules(strVal, pill.colorRules)
    };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
};
