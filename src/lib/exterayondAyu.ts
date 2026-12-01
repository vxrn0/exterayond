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
  OEAyuSaveReadDate: false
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

export const getAyuDbStats = async(accountId: string): Promise<AyuDbStats> => {
  const [deleted, edited, lastSeen, readDates] = await Promise.all([
    getAllByAccount<AyuDeletedMessageRecord>(STORE_DELETED, memoryDeleted, accountId),
    getAllByAccount<AyuEditedMessageRecord>(STORE_EDITED, memoryEdited, accountId),
    getAllByAccount<AyuLastSeenRecord>(STORE_LAST_SEEN, memoryLastSeen, accountId),
    getAllByAccount<AyuReadDateRecord>(STORE_READ_DATES, memoryReadDates, accountId)
  ]);
  return {
    deletedCount: deleted.length,
    editedCount: edited.length,
    lastSeenCount: lastSeen.length,
    readDatesCount: readDates.length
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
  workerAyuFlags = {...DEFAULT_AYU_FLAGS};
};
