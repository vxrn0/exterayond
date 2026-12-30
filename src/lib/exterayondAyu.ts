import type {Message, MessageEntity} from '@layer';

/**
 * AyuMoments local history engine (`AYU-01..02, 04..05, 07..08, 12..14, 17..19`).
 *
 * Worker-safe module (zero DOM / `window` / HMR references):
 * - Holds the worker-side Ayu flags pushed from `exterayondSettings.ts`.
 * - Owns the pure filter predicates (`shouldSaveDeletedMessage`, `shouldSaveEditedMessage`).
 * - Persists local deleted messages and edit-history revisions in IndexedDB
 *   (`exterayond_ayu_db`, isolated per account ID) with an in-memory fallback
 *   when `indexedDB` is unavailable (tests / restricted environments).
 */

export type AyuChatKind = 'private' | 'group' | 'channel';

export interface ExterayondAyuFlags {
  EnableSaveDeletedMessages: boolean;
  EnableSaveEditsHistory: boolean;
  SaveDeletedExceptionsMode: number;
  SaveDeletedExceptions: string;
  SaveEditedExceptionsMode: number;
  SaveEditedExceptions: string;
  SaveInArchivedChats: boolean;
  SaveDeletedInPrivateChats: boolean;
  SaveDeletedInGroups: boolean;
  SaveDeletedInChannels: boolean;
  SaveDeletedMessageForBotUser: boolean;
  SaveDeletedMessageForBot: boolean;
  SaveLocalLastSeen: boolean;
  OEAyuSaveReadDate: boolean;
  OEAyuSaveMedia: boolean;
  OEAyuSaveMediaPrivate: boolean;
  OEAyuSaveMediaGroups: boolean;
  OEAyuSaveMediaChannels: boolean;
  OEAyuSaveMediaBots: boolean;
  OEAyuSaveMediaSaved: boolean;
}

export const DEFAULT_AYU_FLAGS: ExterayondAyuFlags = {
  EnableSaveDeletedMessages: false,
  EnableSaveEditsHistory: false,
  SaveDeletedExceptionsMode: 0,
  SaveDeletedExceptions: '',
  SaveEditedExceptionsMode: 0,
  SaveEditedExceptions: '',
  SaveInArchivedChats: true,
  SaveDeletedInPrivateChats: true,
  SaveDeletedInGroups: true,
  SaveDeletedInChannels: true,
  SaveDeletedMessageForBotUser: false,
  SaveDeletedMessageForBot: false,
  SaveLocalLastSeen: false,
  OEAyuSaveReadDate: false,
  OEAyuSaveMedia: false,
  OEAyuSaveMediaPrivate: true,
  OEAyuSaveMediaGroups: true,
  OEAyuSaveMediaChannels: false,
  OEAyuSaveMediaBots: false,
  OEAyuSaveMediaSaved: false
};

let workerAyuFlags: ExterayondAyuFlags = {...DEFAULT_AYU_FLAGS};

export const getExterayondAyuFlags = (): ExterayondAyuFlags => workerAyuFlags;

export const setExterayondAyuFlags = (flags: Partial<ExterayondAyuFlags>): void => {
  workerAyuFlags = {
    ...DEFAULT_AYU_FLAGS,
    ...flags
  };
};

// ── Pure decision predicates ─────────────────────────────────────────────────

export const parseAyuExceptionPeerIds = (raw: string): Set<number> => {
  const out = new Set<number>();
  if(!raw) return out;
  for(const token of raw.split(',')) {
    const trimmed = token.trim();
    if(!trimmed) continue;
    const id = Number(trimmed);
    if(Number.isSafeInteger(id) && id !== 0) {
      out.add(id);
    }
  }
  return out;
};

export const serializeAyuExceptionPeerIds = (ids: Iterable<number>): string => {
  const seen = new Set<number>();
  const out: number[] = [];
  for(const id of ids) {
    if(Number.isSafeInteger(id) && id !== 0 && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out.join(',');
};

/**
 * `mode === 0`: exclude listed peers (blacklist, default).
 * `mode === 1`: include ONLY listed peers (whitelist).
 */
export const matchesAyuExceptionFilter = (
  peerId: number | undefined,
  mode: number,
  rawList: string
): boolean => {
  if(peerId === undefined) return true;
  const set = parseAyuExceptionPeerIds(rawList);
  if(mode === 1) {
    return set.has(peerId);
  }
  return !set.has(peerId);
};

export const shouldSaveDeletedMessage = (
  flags: ExterayondAyuFlags,
  ctx: {
    peerId?: number;
    chatType: AyuChatKind;
    isArchived: boolean;
    isBotChat: boolean;
    isFromBot: boolean;
    isService: boolean;
  }
): boolean => {
  if(!flags.EnableSaveDeletedMessages || ctx.isService) {
    return false;
  }
  if(!matchesAyuExceptionFilter(ctx.peerId, flags.SaveDeletedExceptionsMode, flags.SaveDeletedExceptions)) {
    return false;
  }
  if(ctx.isArchived && !flags.SaveInArchivedChats) {
    return false;
  }
  if(ctx.isBotChat) {
    return flags.SaveDeletedMessageForBot;
  }
  if(ctx.isFromBot && !flags.SaveDeletedMessageForBotUser) {
    return false;
  }
  if(ctx.chatType === 'private') return flags.SaveDeletedInPrivateChats;
  if(ctx.chatType === 'group') return flags.SaveDeletedInGroups;
  return flags.SaveDeletedInChannels;
};

export const shouldSaveMediaForMessage = (
  flags: ExterayondAyuFlags,
  ctx: {
    chatType: AyuChatKind;
    isBotChat: boolean;
    isSaved: boolean;
  }
): boolean => {
  if(!flags.OEAyuSaveMedia) {
    return false;
  }
  if(ctx.isSaved) {
    return flags.OEAyuSaveMediaSaved;
  }
  if(ctx.isBotChat) {
    return flags.OEAyuSaveMediaBots;
  }
  if(ctx.chatType === 'private') return flags.OEAyuSaveMediaPrivate;
  if(ctx.chatType === 'group') return flags.OEAyuSaveMediaGroups;
  return flags.OEAyuSaveMediaChannels;
};

export const shouldSaveEditedMessage = (
  flags: ExterayondAyuFlags,
  ctx: {
    peerId?: number;
    isArchived: boolean;
    oldText: string;
    newText: string;
    oldEntities?: MessageEntity[];
    newEntities?: MessageEntity[];
  }
): boolean => {
  if(!flags.EnableSaveEditsHistory) {
    return false;
  }
  if(!matchesAyuExceptionFilter(ctx.peerId, flags.SaveEditedExceptionsMode, flags.SaveEditedExceptions)) {
    return false;
  }
  if(ctx.isArchived && !flags.SaveInArchivedChats) {
    return false;
  }
  if(ctx.oldText !== ctx.newText) {
    return true;
  }
  const oldEnt = ctx.oldEntities ?? [];
  const newEnt = ctx.newEntities ?? [];
  if(oldEnt.length !== newEnt.length) {
    return true;
  }
  return JSON.stringify(oldEnt) !== JSON.stringify(newEnt);
};

// ── Storage records & export schema ──────────────────────────────────────────

export interface AyuDeletedMessageRecord {
  key: string;
  accountId: string;
  peerId: number;
  mid: number;
  threadId?: number;
  date: number;
  deletedAt: number;
  message: Message.message;
}

export interface AyuEditedMessageRecord {
  key: string;
  accountId: string;
  peerId: number;
  mid: number;
  text: string;
  entities?: MessageEntity[];
  date: number;
  editDate: number;
  savedAt: number;
}

export interface AyuLastSeenRecord {
  key: string;
  accountId: string;
  userId: number;
  wasOnline: number;
  recordedAt: number;
}

export interface AyuReadDateRecord {
  key: string;
  accountId: string;
  peerId: number;
  maxId: number;
  readAt: number;
}

export interface AyuDbStats {
  deletedCount: number;
  editedCount: number;
  lastSeenCount?: number;
  readDatesCount?: number;
  mediaCount?: number;
  precacheCount?: number;
}

// ── AyuFilter (ReDoS-guarded regex rules) ────────────────────────────────────

export const AYU_FILTERS_STORAGE_KEY = 'exterayond_ayu_filters';
export const AYU_FILTER_MAX_PATTERN_LENGTH = 200;

export type AyuFilterAction = 'hide' | 'flag';

export interface AyuFilterRule {
  id: string;
  pattern: string;
  caseInsensitive: boolean;
  action: AyuFilterAction;
  scopePeerId?: number;
}

export interface CompiledAyuFilter {
  rule: AyuFilterRule;
  regex: RegExp;
}

/**
 * Compiles a user-supplied regex filter with ReDoS safety guards:
 * - Rejects empty patterns or patterns longer than 200 characters.
 * - Rejects backreferences (`\1`..`\9`).
 * - Rejects nested quantifiers (e.g. `(a+)+`, `(.*a){2,}`, `([a-z]*)*`) and
 *   repeated alternations (`(a|aa)+`) using a structural group scanner.
 */
export const compileAyuFilterRegex = (
  pattern: string,
  caseInsensitive: boolean
): {regex: RegExp | null; error?: string} => {
  if(!pattern || !pattern.trim()) {
    return {regex: null, error: 'Pattern cannot be empty'};
  }
  if(pattern.length > AYU_FILTER_MAX_PATTERN_LENGTH) {
    return {regex: null, error: `Pattern exceeds ${AYU_FILTER_MAX_PATTERN_LENGTH} characters`};
  }

  const stack: Array<{hasQuantifier: boolean; hasAlternation: boolean}> = [
    {hasQuantifier: false, hasAlternation: false}
  ];
  let inCharClass = false;
  let lastClosedGroup: {hasQuantifier: boolean; hasAlternation: boolean} | null = null;
  let lastTokenWasQuantifier = false;

  for(let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if(ch === '\\') {
      const next = pattern[i + 1];
      if(!next) break;
      if(!inCharClass && next >= '1' && next <= '9') {
        return {regex: null, error: 'Backreferences are not allowed in filters'};
      }
      i++;
      lastClosedGroup = null;
      lastTokenWasQuantifier = false;
      continue;
    }

    if(inCharClass) {
      if(ch === ']') {
        inCharClass = false;
      }
      continue;
    }

    if(ch === '[') {
      inCharClass = true;
      lastClosedGroup = null;
      lastTokenWasQuantifier = false;
      continue;
    }

    if(ch === '(') {
      stack.push({hasQuantifier: false, hasAlternation: false});
      if(pattern[i + 1] === '?') {
        const mod = pattern[i + 2];
        if(mod === ':' || mod === '=' || mod === '!') {
          i += 2;
        } else if(mod === '<' && (pattern[i + 3] === '=' || pattern[i + 3] === '!')) {
          i += 3;
        }
      }
      lastClosedGroup = null;
      lastTokenWasQuantifier = false;
      continue;
    }

    if(ch === ')') {
      if(stack.length > 1) {
        const popped = stack.pop()!;
        lastClosedGroup = popped;
        const parent = stack[stack.length - 1];
        if(popped.hasQuantifier) {
          parent.hasQuantifier = true;
        }
      } else {
        lastClosedGroup = null;
      }
      lastTokenWasQuantifier = false;
      continue;
    }

    if(ch === '|') {
      stack[stack.length - 1].hasAlternation = true;
      lastClosedGroup = null;
      lastTokenWasQuantifier = false;
      continue;
    }

    let isQuantifier = false;
    let isUnbounded = false;
    if(ch === '*' || ch === '+') {
      isQuantifier = true;
      isUnbounded = true;
      if(pattern[i + 1] === '?') {
        i++;
      }
    } else if(ch === '?') {
      if(lastTokenWasQuantifier) {
        lastTokenWasQuantifier = false;
        continue;
      }
      isQuantifier = true;
    } else if(ch === '{') {
      const rest = pattern.slice(i);
      const braceMatch = /^\{(\d+)(,(\d*))?\}/.exec(rest);
      if(braceMatch) {
        isQuantifier = true;
        const min = Number(braceMatch[1]);
        const hasComma = braceMatch[2] !== undefined;
        const max = braceMatch[3] ? Number(braceMatch[3]) : undefined;
        isUnbounded = (hasComma && max === undefined) || (max !== undefined && max > 1) || min > 1;
        i += braceMatch[0].length - 1;
        if(pattern[i + 1] === '?') {
          i++;
        }
      }
    }

    if(isQuantifier) {
      if(lastClosedGroup) {
        if(lastClosedGroup.hasQuantifier && (isUnbounded || ch !== '?')) {
          return {regex: null, error: 'Nested quantifiers are rejected for safety (ReDoS protection)'};
        }
        if(lastClosedGroup.hasAlternation && isUnbounded) {
          return {regex: null, error: 'Repeated alternation groups are rejected for safety (ReDoS protection)'};
        }
      }
      stack[stack.length - 1].hasQuantifier = true;
      lastTokenWasQuantifier = true;
      lastClosedGroup = null;
      continue;
    }

    lastClosedGroup = null;
    lastTokenWasQuantifier = false;
  }

  try {
    const regex = new RegExp(pattern, caseInsensitive ? 'i' : '');
    return {regex};
  } catch(err) {
    return {regex: null, error: err instanceof Error ? err.message : 'Invalid regular expression'};
  }
};

const filterListeners = new Set<() => void>();
let cachedFilterRaw: string | null = null;
let cachedFilterRules: AyuFilterRule[] = [];
let cachedCompiledFilters: CompiledAyuFilter[] = [];

const notifyFilterListeners = () => {
  for(const cb of filterListeners) {
    try {
      cb();
    } catch{}
  }
};

export const onAyuFiltersChange = (listener: () => void): (() => void) => {
  filterListeners.add(listener);
  return () => {
    filterListeners.delete(listener);
  };
};

const sanitizeAyuFilterRule = (raw: unknown): AyuFilterRule | null => {
  if(!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if(typeof obj.id !== 'string' || !obj.id.trim()) return null;
  if(typeof obj.pattern !== 'string') return null;
  const caseInsensitive = obj.caseInsensitive === true;
  const action: AyuFilterAction = obj.action === 'flag' ? 'flag' : 'hide';
  const compiled = compileAyuFilterRegex(obj.pattern, caseInsensitive);
  if(!compiled.regex) return null;
  const scopePeerId =
    typeof obj.scopePeerId === 'number' && Number.isSafeInteger(obj.scopePeerId) && obj.scopePeerId !== 0 ?
      obj.scopePeerId :
      undefined;
  return {
    id: obj.id.trim(),
    pattern: obj.pattern,
    caseInsensitive,
    action,
    ...(scopePeerId !== undefined ? {scopePeerId} : {})
  };
};

const rebuildCompiledFilters = (rules: AyuFilterRule[]) => {
  const compiled: CompiledAyuFilter[] = [];
  for(const rule of rules) {
    const res = compileAyuFilterRegex(rule.pattern, rule.caseInsensitive);
    if(res.regex) {
      compiled.push({rule, regex: res.regex});
    }
  }
  cachedFilterRules = rules;
  cachedCompiledFilters = compiled;
};

export const loadAyuFilters = (): AyuFilterRule[] => {
  try {
    const raw = globalThis.localStorage?.getItem(AYU_FILTERS_STORAGE_KEY) ?? '';
    if(raw === cachedFilterRaw) {
      return cachedFilterRules;
    }
    cachedFilterRaw = raw;
    if(!raw) {
      rebuildCompiledFilters([]);
      return cachedFilterRules;
    }
    const parsed = JSON.parse(raw);
    if(!Array.isArray(parsed)) {
      rebuildCompiledFilters([]);
      return cachedFilterRules;
    }
    const rules: AyuFilterRule[] = [];
    for(const item of parsed) {
      const rule = sanitizeAyuFilterRule(item);
      if(rule) rules.push(rule);
    }
    rebuildCompiledFilters(rules);
    return cachedFilterRules;
  } catch{
    return cachedFilterRules;
  }
};

export const saveAyuFilters = (rules: AyuFilterRule[]): void => {
  const sanitized: AyuFilterRule[] = [];
  for(const rule of rules) {
    const clean = sanitizeAyuFilterRule(rule);
    if(clean) sanitized.push(clean);
  }
  const serialized = JSON.stringify(sanitized);
  cachedFilterRaw = serialized;
  rebuildCompiledFilters(sanitized);
  try {
    if(sanitized.length > 0) {
      globalThis.localStorage?.setItem(AYU_FILTERS_STORAGE_KEY, serialized);
    } else {
      globalThis.localStorage?.removeItem(AYU_FILTERS_STORAGE_KEY);
      cachedFilterRaw = '';
    }
  } catch{}
  notifyFilterListeners();
};

export const upsertAyuFilter = (rule: AyuFilterRule): {ok: boolean; error?: string; rules: AyuFilterRule[]} => {
  const check = compileAyuFilterRegex(rule.pattern, rule.caseInsensitive);
  if(!check.regex) {
    return {ok: false, error: check.error || 'Invalid pattern', rules: loadAyuFilters()};
  }
  const current = loadAyuFilters().slice();
  const idx = current.findIndex((r) => r.id === rule.id);
  const clean: AyuFilterRule = {
    id: rule.id || `flt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    pattern: rule.pattern,
    caseInsensitive: !!rule.caseInsensitive,
    action: rule.action === 'flag' ? 'flag' : 'hide',
    ...(typeof rule.scopePeerId === 'number' && Number.isSafeInteger(rule.scopePeerId) && rule.scopePeerId !== 0 ?
      {scopePeerId: rule.scopePeerId} :
      {})
  };
  if(idx >= 0) current[idx] = clean;
  else current.push(clean);
  saveAyuFilters(current);
  return {ok: true, rules: current};
};

export const deleteAyuFilter = (id: string): AyuFilterRule[] => {
  const next = loadAyuFilters().filter((r) => r.id !== id);
  saveAyuFilters(next);
  return next;
};

export const matchAyuFilters = (
  text: string,
  peerId?: number
): {action: AyuFilterAction; rule: AyuFilterRule} | null => {
  if(!text) return null;
  loadAyuFilters();
  if(!cachedCompiledFilters.length) return null;

  let flagged: {action: AyuFilterAction; rule: AyuFilterRule} | null = null;
  for(const entry of cachedCompiledFilters) {
    const scope = entry.rule.scopePeerId;
    if(scope !== undefined && peerId !== undefined && scope !== peerId) {
      continue;
    }
    if(entry.regex.test(text)) {
      if(entry.rule.action === 'hide') {
        return {action: 'hide', rule: entry.rule};
      }
      if(!flagged) {
        flagged = {action: 'flag', rule: entry.rule};
      }
    }
  }
  return flagged;
};

// ── Pre-cache & media cache records ──────────────────────────────────────────

export interface AyuPrecacheRecord {
  key: string;
  accountId: string;
  peerId: number;
  mid: number;
  threadId?: number;
  chatType: AyuChatKind;
  isArchived: boolean;
  isBotChat: boolean;
  isFromBot: boolean;
  date: number;
  editDate?: number;
  lastAccess: number;
  message: Message.message;
}

export interface AyuMediaRecord {
  key: string;
  accountId: string;
  peerId: number;
  mid: number;
  mediaType: 'photo' | 'document' | 'sticker' | 'video' | 'voice' | 'audio' | 'other';
  id?: string;
  mimeType?: string;
  fileName?: string;
  size?: number;
  width?: number;
  height?: number;
  duration?: number;
  strippedThumb?: number[];
  blob?: Blob;
  date: number;
  lastAccess: number;
}

export interface AyuDatabaseExport {
  schemaVersion: 1;
  exportedAt: number;
  deletedMessages: Array<Omit<AyuDeletedMessageRecord, 'key' | 'accountId'>>;
  editedMessages: Array<Omit<AyuEditedMessageRecord, 'key' | 'accountId'>>;
  lastSeen?: Array<Omit<AyuLastSeenRecord, 'key' | 'accountId'>>;
  readDates?: Array<Omit<AyuReadDateRecord, 'key' | 'accountId'>>;
}

export const makeDeletedKey = (accountId: string, peerId: number, mid: number) =>
  `${accountId}:${peerId}:${mid}`;

export const makeEditedKey = (accountId: string, peerId: number, mid: number, editDate: number, savedAt: number) =>
  `${accountId}:${peerId}:${mid}:${editDate}:${savedAt}`;

export const makeLastSeenKey = (accountId: string, userId: number) =>
  `${accountId}:${userId}`;

export const makeReadDateKey = (accountId: string, peerId: number, maxId: number) =>
  `${accountId}:${peerId}:${maxId}`;

/**
 * Strips non-cloneable / transient runtime fields before persisting a Telegram
 * message snapshot into IndexedDB or JSON export.
 */
export const cloneMessageForAyuStorage = (message: Message.message): Message.message => {
  const plain = JSON.parse(JSON.stringify(message)) as Message.message & {
    exterayondDeleted?: boolean;
    exterayondDeletedAt?: number;
  };
  plain.exterayondDeleted = true;
  return plain;
};

// ── IndexedDB persistence with in-memory fallback ────────────────────────────

const IDB_NAME = 'exterayond_ayu_db';
const IDB_VERSION = 2;
const STORE_DELETED = 'deleted_messages';
const STORE_EDITED = 'edited_messages';
const STORE_LAST_SEEN = 'last_seen';
const STORE_READ_DATES = 'read_dates';

const MAX_IMPORT_RECORDS = 50_000;

const memoryDeleted = new Map<string, AyuDeletedMessageRecord>();
const memoryEdited = new Map<string, AyuEditedMessageRecord>();
const memoryLastSeen = new Map<string, AyuLastSeenRecord>();
const memoryReadDates = new Map<string, AyuReadDateRecord>();

let dbPromise: Promise<IDBDatabase | null> | undefined;

const openAyuDb = (): Promise<IDBDatabase | null> => {
  if(typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if(!dbPromise) {
    dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if(!db.objectStoreNames.contains(STORE_DELETED)) {
            const store = db.createObjectStore(STORE_DELETED, {keyPath: 'key'});
            store.createIndex('byAccount', 'accountId', {unique: false});
            store.createIndex('byAccountPeer', ['accountId', 'peerId'], {unique: false});
          }
          if(!db.objectStoreNames.contains(STORE_EDITED)) {
            const store = db.createObjectStore(STORE_EDITED, {keyPath: 'key'});
            store.createIndex('byAccount', 'accountId', {unique: false});
            store.createIndex('byAccountPeerMid', ['accountId', 'peerId', 'mid'], {unique: false});
          }
          if(!db.objectStoreNames.contains(STORE_LAST_SEEN)) {
            const store = db.createObjectStore(STORE_LAST_SEEN, {keyPath: 'key'});
            store.createIndex('byAccount', 'accountId', {unique: false});
          }
          if(!db.objectStoreNames.contains(STORE_READ_DATES)) {
            const store = db.createObjectStore(STORE_READ_DATES, {keyPath: 'key'});
            store.createIndex('byAccount', 'accountId', {unique: false});
            store.createIndex('byAccountPeer', ['accountId', 'peerId'], {unique: false});
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch{
        resolve(null);
      }
    });
  }
  return dbPromise;
};

const reqToPromise = <T>(req: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const txDone = (tx: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });

export const saveDeletedMessageRecord = async(record: AyuDeletedMessageRecord): Promise<void> => {
  const db = await openAyuDb();
  if(!db) {
    memoryDeleted.set(record.key, record);
    return;
  }
  try {
    const tx = db.transaction(STORE_DELETED, 'readwrite');
    tx.objectStore(STORE_DELETED).put(record);
    await txDone(tx);
  } catch{
    memoryDeleted.set(record.key, record);
  }
};

export const getDeletedMessagesForPeer = async(
  accountId: string,
  peerId: number
): Promise<AyuDeletedMessageRecord[]> => {
  const db = await openAyuDb();
  if(!db) {
    const list: AyuDeletedMessageRecord[] = [];
    for(const rec of memoryDeleted.values()) {
      if(rec.accountId === accountId && rec.peerId === peerId) {
        list.push(rec);
      }
    }
    return list.sort((a, b) => b.mid - a.mid);
  }
  try {
    const tx = db.transaction(STORE_DELETED, 'readonly');
    const idx = tx.objectStore(STORE_DELETED).index('byAccountPeer');
    const res = await reqToPromise(idx.getAll(IDBKeyRange.only([accountId, peerId]))) as AyuDeletedMessageRecord[];
    return res.sort((a, b) => b.mid - a.mid);
  } catch{
    return [];
  }
};

export const getAllDeletedMessages = async(
  accountId: string
): Promise<AyuDeletedMessageRecord[]> => {
  const list = await getAllByAccount<AyuDeletedMessageRecord>(STORE_DELETED, memoryDeleted, accountId);
  return list.sort((a, b) => b.deletedAt - a.deletedAt || b.mid - a.mid);
};

export const deleteDeletedMessageRecord = async(
  accountId: string,
  peerId: number,
  mid: number
): Promise<void> => {
  const key = makeDeletedKey(accountId, peerId, mid);
  memoryDeleted.delete(key);
  const db = await openAyuDb();
  if(!db) return;
  try {
    const tx = db.transaction(STORE_DELETED, 'readwrite');
    tx.objectStore(STORE_DELETED).delete(key);
    await txDone(tx);
  } catch{}
};

export const clearDeletedMessages = async(
  accountId: string,
  peerId?: number
): Promise<void> => {
  for(const [key, rec] of memoryDeleted) {
    if(rec.accountId === accountId && (peerId === undefined || rec.peerId === peerId)) {
      memoryDeleted.delete(key);
    }
  }
  const db = await openAyuDb();
  if(!db) return;
  try {
    const readTx = db.transaction(STORE_DELETED, 'readonly');
    const store = readTx.objectStore(STORE_DELETED);
    const keys = peerId !== undefined ?
      await reqToPromise(store.index('byAccountPeer').getAllKeys(IDBKeyRange.only([accountId, peerId]))) :
      await reqToPromise(store.index('byAccount').getAllKeys(IDBKeyRange.only(accountId)));
    if(!keys.length) return;
    const writeTx = db.transaction(STORE_DELETED, 'readwrite');
    const writeStore = writeTx.objectStore(STORE_DELETED);
    for(const key of keys) writeStore.delete(key);
    await txDone(writeTx);
  } catch{}
};

export const saveEditedMessageRecord = async(record: AyuEditedMessageRecord): Promise<void> => {
  const db = await openAyuDb();
  if(!db) {
    memoryEdited.set(record.key, record);
    return;
  }
  try {
    const tx = db.transaction(STORE_EDITED, 'readwrite');
    tx.objectStore(STORE_EDITED).put(record);
    await txDone(tx);
  } catch{
    memoryEdited.set(record.key, record);
  }
};

export const getEditHistoryForMessage = async(
  accountId: string,
  peerId: number,
  mid: number
): Promise<AyuEditedMessageRecord[]> => {
  const db = await openAyuDb();
  if(!db) {
    const list: AyuEditedMessageRecord[] = [];
    for(const rec of memoryEdited.values()) {
      if(rec.accountId === accountId && rec.peerId === peerId && rec.mid === mid) {
        list.push(rec);
      }
    }
    return list.sort((a, b) => a.editDate - b.editDate || a.savedAt - b.savedAt);
  }
  try {
    const tx = db.transaction(STORE_EDITED, 'readonly');
    const idx = tx.objectStore(STORE_EDITED).index('byAccountPeerMid');
    const res = await reqToPromise(idx.getAll(IDBKeyRange.only([accountId, peerId, mid]))) as AyuEditedMessageRecord[];
    return res.sort((a, b) => a.editDate - b.editDate || a.savedAt - b.savedAt);
  } catch{
    return [];
  }
};

const getAllByAccount = async <T>(
  storeName: string,
  memory: Map<string, T & {accountId: string}>,
  accountId: string
): Promise<T[]> => {
  const db = await openAyuDb();
  if(!db) {
    const list: T[] = [];
    for(const rec of memory.values()) {
      if(rec.accountId === accountId) list.push(rec);
    }
    return list;
  }
  try {
    const tx = db.transaction(storeName, 'readonly');
    const idx = tx.objectStore(storeName).index('byAccount');
    return await reqToPromise(idx.getAll(IDBKeyRange.only(accountId))) as T[];
  } catch{
    return [];
  }
};

export const saveLastSeenRecord = async(record: AyuLastSeenRecord): Promise<void> => {
  const db = await openAyuDb();
  if(!db) {
    const existing = memoryLastSeen.get(record.key);
    if(!existing || record.wasOnline >= existing.wasOnline) {
      memoryLastSeen.set(record.key, record);
    }
    return;
  }
  try {
    const tx = db.transaction(STORE_LAST_SEEN, 'readwrite');
    const store = tx.objectStore(STORE_LAST_SEEN);
    const existing = await reqToPromise(store.get(record.key)) as AyuLastSeenRecord | undefined;
    if(!existing || record.wasOnline >= existing.wasOnline) {
      store.put(record);
    }
    await txDone(tx);
  } catch{
    memoryLastSeen.set(record.key, record);
  }
};

export const getLastSeenForAccount = async(accountId: string): Promise<Map<number, number>> => {
  const records = await getAllByAccount<AyuLastSeenRecord>(STORE_LAST_SEEN, memoryLastSeen, accountId);
  const map = new Map<number, number>();
  for(const rec of records) {
    const prev = map.get(rec.userId);
    if(prev === undefined || rec.wasOnline > prev) {
      map.set(rec.userId, rec.wasOnline);
    }
  }
  return map;
};

export const getLastSeenForUser = async(accountId: string, userId: number): Promise<number | undefined> => {
  const key = makeLastSeenKey(accountId, userId);
  const db = await openAyuDb();
  if(!db) {
    return memoryLastSeen.get(key)?.wasOnline;
  }
  try {
    const tx = db.transaction(STORE_LAST_SEEN, 'readonly');
    const rec = await reqToPromise(tx.objectStore(STORE_LAST_SEEN).get(key)) as AyuLastSeenRecord | undefined;
    return rec?.wasOnline;
  } catch{
    return memoryLastSeen.get(key)?.wasOnline;
  }
};

export const saveReadDateRecord = async(record: AyuReadDateRecord): Promise<void> => {
  const db = await openAyuDb();
  if(!db) {
    const existing = memoryReadDates.get(record.key);
    if(!existing || record.readAt < existing.readAt) {
      memoryReadDates.set(record.key, record);
    }
    return;
  }
  try {
    const tx = db.transaction(STORE_READ_DATES, 'readwrite');
    const store = tx.objectStore(STORE_READ_DATES);
    const existing = await reqToPromise(store.get(record.key)) as AyuReadDateRecord | undefined;
    if(!existing || record.readAt < existing.readAt) {
      store.put(record);
    }
    await txDone(tx);
  } catch{
    memoryReadDates.set(record.key, record);
  }
};

/**
 * Returns the earliest locally observed outbox read timestamp covering `mid`
 * (i.e. `maxId >= mid`), or `undefined` if never observed.
 */
export const getSavedReadDateForMessage = async(
  accountId: string,
  peerId: number,
  mid: number
): Promise<number | undefined> => {
  const db = await openAyuDb();
  let list: AyuReadDateRecord[] = [];
  if(!db) {
    for(const rec of memoryReadDates.values()) {
      if(rec.accountId === accountId && rec.peerId === peerId) list.push(rec);
    }
  } else {
    try {
      const tx = db.transaction(STORE_READ_DATES, 'readonly');
      const idx = tx.objectStore(STORE_READ_DATES).index('byAccountPeer');
      list = await reqToPromise(idx.getAll(IDBKeyRange.only([accountId, peerId]))) as AyuReadDateRecord[];
    } catch{
      list = [];
    }
  }

  let earliest: number | undefined;
  for(const rec of list) {
    if(rec.maxId >= mid && (earliest === undefined || rec.readAt < earliest)) {
      earliest = rec.readAt;
    }
  }
  return earliest;
};

// ── Persistent bounded LRU caches (`exterayond_ayu_precache`, `exterayond_ayu_media`) ──

export const AYU_PRECACHE_DB_NAME = 'exterayond_ayu_precache';
export const AYU_PRECACHE_STORE = 'messages';
export const AYU_PRECACHE_MAX_ENTRIES = 5000;

export const AYU_MEDIA_DB_NAME = 'exterayond_ayu_media';
export const AYU_MEDIA_STORE = 'media';
export const AYU_MEDIA_MAX_ENTRIES = 500;
export const AYU_MEDIA_MAX_BLOB_BYTES = 2 * 1024 * 1024;

const memoryPrecache = new Map<string, AyuPrecacheRecord>();
const memoryMedia = new Map<string, AyuMediaRecord>();

let precacheDbPromise: Promise<IDBDatabase | null> | undefined;
let mediaDbPromise: Promise<IDBDatabase | null> | undefined;

const openLruDb = (name: string, storeName: string): Promise<IDBDatabase | null> => {
  if(typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if(!db.objectStoreNames.contains(storeName)) {
          const store = db.createObjectStore(storeName, {keyPath: 'key'});
          store.createIndex('byAccount', 'accountId', {unique: false});
          store.createIndex('byLastAccess', 'lastAccess', {unique: false});
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch{
      resolve(null);
    }
  });
};

const openPrecacheDb = (): Promise<IDBDatabase | null> => {
  if(!precacheDbPromise) {
    precacheDbPromise = openLruDb(AYU_PRECACHE_DB_NAME, AYU_PRECACHE_STORE);
  }
  return precacheDbPromise;
};

const openMediaDb = (): Promise<IDBDatabase | null> => {
  if(!mediaDbPromise) {
    mediaDbPromise = openLruDb(AYU_MEDIA_DB_NAME, AYU_MEDIA_STORE);
  }
  return mediaDbPromise;
};

const evictMemoryLru = <T extends {lastAccess: number}>(
  map: Map<string, T>,
  maxEntries: number
): void => {
  if(map.size <= maxEntries) return;
  const entries = Array.from(map.entries()).sort((a, b) => a[1].lastAccess - b[1].lastAccess);
  const toDelete = entries.length - maxEntries;
  for(let i = 0; i < toDelete; i++) {
    map.delete(entries[i][0]);
  }
};

const evictIdbLru = async(
  db: IDBDatabase,
  storeName: string,
  maxEntries: number
): Promise<void> => {
  try {
    const countTx = db.transaction(storeName, 'readonly');
    const count = await reqToPromise(countTx.objectStore(storeName).count());
    if(count <= maxEntries) return;

    const toEvict = count - maxEntries;
    const tx = db.transaction(storeName, 'readwrite');
    const idx = tx.objectStore(storeName).index('byLastAccess');
    let removed = 0;
    await new Promise<void>((resolve) => {
      const cursorReq = idx.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if(!cursor || removed >= toEvict) {
          resolve();
          return;
        }
        cursor.delete();
        removed++;
        cursor.continue();
      };
      cursorReq.onerror = () => resolve();
    });
    await txDone(tx);
  } catch{}
};

const countByAccount = async(
  dbPromiseFn: () => Promise<IDBDatabase | null>,
  storeName: string,
  memory: Map<string, {accountId: string}>,
  accountId: string
): Promise<number> => {
  const db = await dbPromiseFn();
  if(!db) {
    let count = 0;
    for(const rec of memory.values()) {
      if(rec.accountId === accountId) count++;
    }
    return count;
  }
  try {
    const tx = db.transaction(storeName, 'readonly');
    return await reqToPromise(tx.objectStore(storeName).index('byAccount').count(IDBKeyRange.only(accountId)));
  } catch{
    return 0;
  }
};

const clearLruByAccount = async(
  dbPromiseFn: () => Promise<IDBDatabase | null>,
  storeName: string,
  memory: Map<string, {accountId: string}>,
  accountId: string
): Promise<void> => {
  for(const [key, rec] of memory) {
    if(rec.accountId === accountId) memory.delete(key);
  }
  const db = await dbPromiseFn();
  if(!db) return;
  try {
    const readTx = db.transaction(storeName, 'readonly');
    const keys = await reqToPromise(readTx.objectStore(storeName).index('byAccount').getAllKeys(IDBKeyRange.only(accountId)));
    if(!keys.length) return;
    const writeTx = db.transaction(storeName, 'readwrite');
    const store = writeTx.objectStore(storeName);
    for(const key of keys) store.delete(key);
    await txDone(writeTx);
  } catch{}
};

export const precacheAyuMessage = async(record: AyuPrecacheRecord): Promise<void> => {
  const entry: AyuPrecacheRecord = {
    ...record,
    lastAccess: record.lastAccess || Date.now()
  };
  const db = await openPrecacheDb();
  if(!db) {
    memoryPrecache.set(entry.key, entry);
    evictMemoryLru(memoryPrecache, AYU_PRECACHE_MAX_ENTRIES);
    return;
  }
  try {
    const tx = db.transaction(AYU_PRECACHE_STORE, 'readwrite');
    tx.objectStore(AYU_PRECACHE_STORE).put(entry);
    await txDone(tx);
    await evictIdbLru(db, AYU_PRECACHE_STORE, AYU_PRECACHE_MAX_ENTRIES);
  } catch{
    memoryPrecache.set(entry.key, entry);
    evictMemoryLru(memoryPrecache, AYU_PRECACHE_MAX_ENTRIES);
  }
};

export const getPrecachedAyuMessage = async(
  accountId: string,
  peerId: number,
  mid: number
): Promise<AyuPrecacheRecord | undefined> => {
  const key = makeDeletedKey(accountId, peerId, mid);
  const db = await openPrecacheDb();
  if(!db) {
    const rec = memoryPrecache.get(key);
    if(rec) rec.lastAccess = Date.now();
    return rec;
  }
  try {
    const tx = db.transaction(AYU_PRECACHE_STORE, 'readonly');
    const rec = await reqToPromise(tx.objectStore(AYU_PRECACHE_STORE).get(key)) as AyuPrecacheRecord | undefined;
    return rec;
  } catch{
    return memoryPrecache.get(key);
  }
};

export const removePrecachedAyuMessage = async(
  accountId: string,
  peerId: number,
  mid: number
): Promise<void> => {
  const key = makeDeletedKey(accountId, peerId, mid);
  memoryPrecache.delete(key);
  const db = await openPrecacheDb();
  if(!db) return;
  try {
    const tx = db.transaction(AYU_PRECACHE_STORE, 'readwrite');
    tx.objectStore(AYU_PRECACHE_STORE).delete(key);
    await txDone(tx);
  } catch{}
};

/**
 * Extracts lightweight media metadata (and any inline stripped thumbnail bytes)
 * from a Telegram message without fetching remote network blobs.
 */
export const extractAyuMediaMetadata = (
  accountId: string,
  peerId: number,
  message: Message.message
): AyuMediaRecord | null => {
  const media = message.media;
  if(!media) return null;
  const now = Date.now();
  const base = {
    key: makeDeletedKey(accountId, peerId, message.mid),
    accountId,
    peerId,
    mid: message.mid,
    date: message.date || Math.floor(now / 1000),
    lastAccess: now
  };

  if(media._ === 'messageMediaPhoto' && media.photo?._ === 'photo') {
    const photo = media.photo;
    const stripped = photo.sizes?.find((s) => s._ === 'photoStrippedSize');
    const largest = photo.sizes?.reduce<{w?: number; h?: number; size?: number}>((acc, s) => {
      if(s._ === 'photoSize' || s._ === 'photoSizeProgressive') {
        const sz = s._ === 'photoSize' ? s.size : (s.sizes?.[s.sizes.length - 1] ?? 0);
        if(sz >= (acc.size ?? 0)) return {w: s.w, h: s.h, size: sz};
      }
      return acc;
    }, {});
    return {
      ...base,
      mediaType: 'photo',
      id: String(photo.id),
      width: largest?.w,
      height: largest?.h,
      size: largest?.size,
      strippedThumb: stripped && stripped.bytes ? Array.from(stripped.bytes) : undefined
    };
  }

  if(media._ === 'messageMediaDocument' && media.document?._ === 'document') {
    const doc = media.document;
    let mediaType: AyuMediaRecord['mediaType'] = 'document';
    let fileName: string | undefined;
    let width: number | undefined;
    let height: number | undefined;
    let duration: number | undefined;
    for(const attr of doc.attributes ?? []) {
      if(attr._ === 'documentAttributeFilename') fileName = attr.file_name;
      else if(attr._ === 'documentAttributeSticker') mediaType = 'sticker';
      else if(attr._ === 'documentAttributeVideo') {
        mediaType = 'video';
        width = attr.w;
        height = attr.h;
        duration = attr.duration;
      } else if(attr._ === 'documentAttributeAudio') {
        mediaType = attr.pFlags?.voice ? 'voice' : 'audio';
        duration = attr.duration;
      } else if(attr._ === 'documentAttributeImageSize') {
        width = attr.w;
        height = attr.h;
      }
    }
    const stripped = doc.thumbs?.find((s) => s._ === 'photoStrippedSize');
    return {
      ...base,
      mediaType,
      id: String(doc.id),
      mimeType: doc.mime_type,
      fileName,
      size: typeof doc.size === 'number' ? doc.size : undefined,
      width,
      height,
      duration,
      strippedThumb: stripped && stripped.bytes ? Array.from(stripped.bytes) : undefined
    };
  }

  return null;
};

export const saveAyuMediaRecord = async(record: AyuMediaRecord): Promise<void> => {
  const safeBlob = record.blob && record.blob.size <= AYU_MEDIA_MAX_BLOB_BYTES ? record.blob : undefined;
  const entry: AyuMediaRecord = {
    ...record,
    blob: safeBlob,
    lastAccess: record.lastAccess || Date.now()
  };
  const db = await openMediaDb();
  if(!db) {
    memoryMedia.set(entry.key, entry);
    evictMemoryLru(memoryMedia, AYU_MEDIA_MAX_ENTRIES);
    return;
  }
  try {
    const tx = db.transaction(AYU_MEDIA_STORE, 'readwrite');
    tx.objectStore(AYU_MEDIA_STORE).put(entry);
    await txDone(tx);
    await evictIdbLru(db, AYU_MEDIA_STORE, AYU_MEDIA_MAX_ENTRIES);
  } catch{
    memoryMedia.set(entry.key, entry);
    evictMemoryLru(memoryMedia, AYU_MEDIA_MAX_ENTRIES);
  }
};

export const getAyuMediaRecord = async(
  accountId: string,
  peerId: number,
  mid: number
): Promise<AyuMediaRecord | undefined> => {
  const key = makeDeletedKey(accountId, peerId, mid);
  const db = await openMediaDb();
  if(!db) {
    const rec = memoryMedia.get(key);
    if(rec) rec.lastAccess = Date.now();
    return rec;
  }
  try {
    const tx = db.transaction(AYU_MEDIA_STORE, 'readonly');
    return await reqToPromise(tx.objectStore(AYU_MEDIA_STORE).get(key)) as AyuMediaRecord | undefined;
  } catch{
    return memoryMedia.get(key);
  }
};

export const getAyuDbStats = async(accountId: string): Promise<AyuDbStats> => {
  const [deleted, edited, lastSeen, readDates, mediaCount, precacheCount] = await Promise.all([
    getAllByAccount<AyuDeletedMessageRecord>(STORE_DELETED, memoryDeleted, accountId),
    getAllByAccount<AyuEditedMessageRecord>(STORE_EDITED, memoryEdited, accountId),
    getAllByAccount<AyuLastSeenRecord>(STORE_LAST_SEEN, memoryLastSeen, accountId),
    getAllByAccount<AyuReadDateRecord>(STORE_READ_DATES, memoryReadDates, accountId),
    countByAccount(openMediaDb, AYU_MEDIA_STORE, memoryMedia, accountId),
    countByAccount(openPrecacheDb, AYU_PRECACHE_STORE, memoryPrecache, accountId)
  ]);
  return {
    deletedCount: deleted.length,
    editedCount: edited.length,
    lastSeenCount: lastSeen.length,
    readDatesCount: readDates.length,
    mediaCount,
    precacheCount
  };
};

export const exportAyuDatabase = async(accountId: string): Promise<AyuDatabaseExport> => {
  const [deleted, edited, lastSeen, readDates] = await Promise.all([
    getAllByAccount<AyuDeletedMessageRecord>(STORE_DELETED, memoryDeleted, accountId),
    getAllByAccount<AyuEditedMessageRecord>(STORE_EDITED, memoryEdited, accountId),
    getAllByAccount<AyuLastSeenRecord>(STORE_LAST_SEEN, memoryLastSeen, accountId),
    getAllByAccount<AyuReadDateRecord>(STORE_READ_DATES, memoryReadDates, accountId)
  ]);
  return {
    schemaVersion: 1,
    exportedAt: Date.now(),
    deletedMessages: deleted.map(({key: _k, accountId: _a, ...rest}) => rest),
    editedMessages: edited.map(({key: _k, accountId: _a, ...rest}) => rest),
    lastSeen: lastSeen.map(({key: _k, accountId: _a, ...rest}) => rest),
    readDates: readDates.map(({key: _k, accountId: _a, ...rest}) => rest)
  };
};

export const importAyuDatabase = async(
  accountId: string,
  raw: unknown
): Promise<{deletedImported: number; editedImported: number}> => {
  if(!raw || typeof raw !== 'object') {
    throw new Error('Invalid AyuMoments database file');
  }
  const obj = raw as Record<string, unknown>;
  if(obj.schemaVersion !== 1) {
    throw new Error('Unsupported AyuMoments database version');
  }

  const rawDeleted = Array.isArray(obj.deletedMessages) ? obj.deletedMessages : [];
  const rawEdited = Array.isArray(obj.editedMessages) ? obj.editedMessages : [];
  const rawLastSeen = Array.isArray(obj.lastSeen) ? obj.lastSeen : [];
  const rawReadDates = Array.isArray(obj.readDates) ? obj.readDates : [];
  if(rawDeleted.length + rawEdited.length + rawLastSeen.length + rawReadDates.length > MAX_IMPORT_RECORDS) {
    throw new Error('AyuMoments database exceeds maximum record limit');
  }

  const validDeleted: AyuDeletedMessageRecord[] = [];
  for(const item of rawDeleted) {
    if(!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if(
      typeof rec.peerId !== 'number' || !Number.isFinite(rec.peerId) ||
      typeof rec.mid !== 'number' || !Number.isFinite(rec.mid) ||
      typeof rec.date !== 'number' || !Number.isFinite(rec.date) ||
      !rec.message || typeof rec.message !== 'object' ||
      (rec.message as Record<string, unknown>)._ !== 'message'
    ) {
      continue;
    }
    const deletedAt = typeof rec.deletedAt === 'number' && Number.isFinite(rec.deletedAt) ? rec.deletedAt : rec.date;
    const threadId = typeof rec.threadId === 'number' && Number.isFinite(rec.threadId) ? rec.threadId : undefined;
    validDeleted.push({
      key: makeDeletedKey(accountId, rec.peerId, rec.mid),
      accountId,
      peerId: rec.peerId,
      mid: rec.mid,
      threadId,
      date: rec.date,
      deletedAt,
      message: cloneMessageForAyuStorage(rec.message as Message.message)
    });
  }

  const validEdited: AyuEditedMessageRecord[] = [];
  for(const item of rawEdited) {
    if(!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if(
      typeof rec.peerId !== 'number' || !Number.isFinite(rec.peerId) ||
      typeof rec.mid !== 'number' || !Number.isFinite(rec.mid) ||
      typeof rec.text !== 'string' ||
      typeof rec.date !== 'number' || !Number.isFinite(rec.date)
    ) {
      continue;
    }
    const editDate = typeof rec.editDate === 'number' && Number.isFinite(rec.editDate) ? rec.editDate : rec.date;
    const savedAt = typeof rec.savedAt === 'number' && Number.isFinite(rec.savedAt) ? rec.savedAt : Date.now();
    const entities = Array.isArray(rec.entities) ? rec.entities as MessageEntity[] : undefined;
    validEdited.push({
      key: makeEditedKey(accountId, rec.peerId, rec.mid, editDate, savedAt),
      accountId,
      peerId: rec.peerId,
      mid: rec.mid,
      text: rec.text,
      entities,
      date: rec.date,
      editDate,
      savedAt
    });
  }

  const validLastSeen: AyuLastSeenRecord[] = [];
  for(const item of rawLastSeen) {
    if(!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if(
      typeof rec.userId !== 'number' || !Number.isFinite(rec.userId) ||
      typeof rec.wasOnline !== 'number' || !Number.isFinite(rec.wasOnline)
    ) {
      continue;
    }
    const recordedAt = typeof rec.recordedAt === 'number' && Number.isFinite(rec.recordedAt) ? rec.recordedAt : Date.now();
    validLastSeen.push({
      key: makeLastSeenKey(accountId, rec.userId),
      accountId,
      userId: rec.userId,
      wasOnline: rec.wasOnline,
      recordedAt
    });
  }

  const validReadDates: AyuReadDateRecord[] = [];
  for(const item of rawReadDates) {
    if(!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if(
      typeof rec.peerId !== 'number' || !Number.isFinite(rec.peerId) ||
      typeof rec.maxId !== 'number' || !Number.isFinite(rec.maxId) ||
      typeof rec.readAt !== 'number' || !Number.isFinite(rec.readAt)
    ) {
      continue;
    }
    validReadDates.push({
      key: makeReadDateKey(accountId, rec.peerId, rec.maxId),
      accountId,
      peerId: rec.peerId,
      maxId: rec.maxId,
      readAt: rec.readAt
    });
  }

  const db = await openAyuDb();
  if(!db) {
    for(const rec of validDeleted) memoryDeleted.set(rec.key, rec);
    for(const rec of validEdited) memoryEdited.set(rec.key, rec);
    for(const rec of validLastSeen) memoryLastSeen.set(rec.key, rec);
    for(const rec of validReadDates) memoryReadDates.set(rec.key, rec);
    return {deletedImported: validDeleted.length, editedImported: validEdited.length};
  }

  const tx = db.transaction([STORE_DELETED, STORE_EDITED, STORE_LAST_SEEN, STORE_READ_DATES], 'readwrite');
  const delStore = tx.objectStore(STORE_DELETED);
  const editStore = tx.objectStore(STORE_EDITED);
  const lastSeenStore = tx.objectStore(STORE_LAST_SEEN);
  const readDatesStore = tx.objectStore(STORE_READ_DATES);
  for(const rec of validDeleted) delStore.put(rec);
  for(const rec of validEdited) editStore.put(rec);
  for(const rec of validLastSeen) lastSeenStore.put(rec);
  for(const rec of validReadDates) readDatesStore.put(rec);
  await txDone(tx);
  return {deletedImported: validDeleted.length, editedImported: validEdited.length};
};

export const clearAyuDatabase = async(accountId: string): Promise<void> => {
  for(const [key, rec] of memoryDeleted) {
    if(rec.accountId === accountId) memoryDeleted.delete(key);
  }
  for(const [key, rec] of memoryEdited) {
    if(rec.accountId === accountId) memoryEdited.delete(key);
  }
  for(const [key, rec] of memoryLastSeen) {
    if(rec.accountId === accountId) memoryLastSeen.delete(key);
  }
  for(const [key, rec] of memoryReadDates) {
    if(rec.accountId === accountId) memoryReadDates.delete(key);
  }

  await Promise.all([
    clearLruByAccount(openPrecacheDb, AYU_PRECACHE_STORE, memoryPrecache, accountId),
    clearLruByAccount(openMediaDb, AYU_MEDIA_STORE, memoryMedia, accountId)
  ]);

  const db = await openAyuDb();
  if(!db) return;

  try {
    const stores = [STORE_DELETED, STORE_EDITED, STORE_LAST_SEEN, STORE_READ_DATES];
    const keyLists = await Promise.all(stores.map(async(name) => {
      const tx = db.transaction(name, 'readonly');
      return reqToPromise(tx.objectStore(name).index('byAccount').getAllKeys(IDBKeyRange.only(accountId)));
    }));

    const tx = db.transaction(stores, 'readwrite');
    stores.forEach((name, idx) => {
      const store = tx.objectStore(name);
      for(const key of keyLists[idx]) store.delete(key);
    });
    await txDone(tx);
  } catch{
    // best-effort cleanup
  }
};

/** Test-only reset for in-memory storage fallback. */
export const resetAyuMemoryForTests = () => {
  memoryDeleted.clear();
  memoryEdited.clear();
  memoryLastSeen.clear();
  memoryReadDates.clear();
  memoryPrecache.clear();
  memoryMedia.clear();
  cachedFilterRaw = null;
  cachedFilterRules = [];
  cachedCompiledFilters = [];
  workerAyuFlags = {...DEFAULT_AYU_FLAGS};
};
