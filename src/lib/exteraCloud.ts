import rootScope from '@lib/rootScope';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import type {AppManagers} from '@lib/managers';
import {DataJSON} from '@layer';
import base64ToBytes from '@helpers/string/base64ToBytes';
import I18n from '@lib/langPack';
import {buildExteraBackup, applyExteraBackup} from '@lib/exteraBackup/etgBackup';
import {OE_DEFAULTS, exterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';
import type {ExterayondSettingsKey} from '@stores/exterayondSettings';
import {hotListen} from '@helpers/hotModule';

/**
 * The web port of exteraless' cloud settings sync (`CloudSettingsHelper` +
 * `CloudStorageHelper` @8b7ec40): the settings JSON travels through the same
 * storage bot (`@exteralesscloudbot`, `bots.invokeWebViewCustomMethod`) under
 * the same keys, in the same gzip_base64_v1 chunked encoding — so the phone
 * and this client read and write the same cloud copy.
 *
 * The payload is this project's backup contract — the `.extera` JSON
 * (`buildExteraBackup`), not Android's `SettingsBackupHelper` whitelist: a
 * restore applies it through `applyExteraBackup`, which reports Android-only
 * keys as unsupported instead of faking them. The Android option
 * "include API keys" (the AI-config section) has no web counterpart — not
 * ported.
 */

export const CLOUD_BOT_ID = '8856509355' as BotId;
export const CLOUD_BOT_USERNAME = 'exteralesscloudbot';

const SETTINGS_CHUNKS_COUNT_KEY = 'neko_settings';
const SETTINGS_CHUNK_KEY_PREFIX = 'neko_settings_';
const SETTINGS_UPDATED_AT_KEY = 'neko_settings_updated_at';
const SETTINGS_ENCODING_KEY = 'neko_settings_encoding';
const SETTINGS_ENCODING_GZIP_BASE64_V1 = 'gzip_base64_v1';
const MAX_CHUNK_CHARS = 3000;
const RESTORE_BATCH_SIZE = 50;
const MAX_CLOUD_CHUNKS = 500;

const LOCAL_STORAGE_KEY = 'extera_cloud';

type ExteraCloudLocal = {
  /** The last successful upload's timestamp. */
  updated_at: number,
  auto_sync: boolean
};

const readLocal = (): ExteraCloudLocal => {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(LOCAL_STORAGE_KEY) || '') || {updated_at: -1, auto_sync: false};
  } catch(e) {
    return {updated_at: -1, auto_sync: false};
  }
};

const writeLocal = (patch: Partial<ExteraCloudLocal>) => {
  try {
    globalThis.localStorage?.setItem(LOCAL_STORAGE_KEY, JSON.stringify({...readLocal(), ...patch}));
  } catch(e) {}
};

export const getLocalSyncedDate = () => readLocal().updated_at;
export const isAutoSync = () => readLocal().auto_sync;
export const setAutoSync = (value: boolean) => writeLocal({auto_sync: value});

// * ── the pure payload pieces (unit-tested) ─────────────────────────────────

const byteStream = (bytes?: Uint8Array, text?: string): ReadableStream<Uint8Array> => {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes ?? new TextEncoder().encode(text));
      controller.close();
    }
  });
};

// * the DOM lib types CompressionStream's writable as BufferSource, which the
// * ReadableStream<Uint8Array> pair rejects — the runtime contract is bytes
const compressionPair = (): ReadableWritablePair<Uint8Array, Uint8Array> =>
  new CompressionStream('gzip') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>;

const decompressionPair = (): ReadableWritablePair<Uint8Array, Uint8Array> =>
  new DecompressionStream('gzip') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>;

const encodeBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const CHUNK = 0x8000;
  for(let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
};

/** gzip → base64, no wrap — the Android `gzipBase64Encode` contract. */
export const gzipBase64Encode = async(text: string): Promise<string> => {
  const bytes = new Uint8Array(await new Response(byteStream(undefined, text).pipeThrough(compressionPair())).arrayBuffer());
  return encodeBase64(bytes);
};

export const gzipBase64Decode = async(base64: string): Promise<string> => {
  return await new Response(byteStream(base64ToBytes(base64)).pipeThrough(decompressionPair())).text();
};

/** How a payload splits into `MAX_CHUNK_CHARS` storage chunks. */
export const chunkPayload = (payload: string): string[] => {
  const chunks: string[] = [];
  for(let start = 0; start < payload.length; start += MAX_CHUNK_CHARS) {
    chunks.push(payload.slice(start, start + MAX_CHUNK_CHARS));
  }
  return chunks;
};

/** The Android `formatSyncDate`: "never" until there is a date to show. */
export const formatSyncDate = (date: number): string => {
  if(date <= 0) {
    return I18n.format('Exterayond.Cloud.SyncDateNever', true) as string;
  }
  const d = new Date(date);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const format = I18n.getDateTimeFormat(sameYear ?
    {day: 'numeric', month: 'long', hour: 'numeric', minute: 'numeric'} :
    {day: 'numeric', month: 'long', year: 'numeric'});
  return format.format(d);
};

// * ── the storage bot (CloudStorageHelper) ──────────────────────────────────

// * bound managers (`bindManagersToSession`) — the operations read the bot
// * through managers that stay on the session they started in
type CloudManagers = AppManagers;

const invokeCustomMethod = async(managers: CloudManagers, method: string, params: string | object): Promise<any> => {
  let user = await managers.appUsersManager.getUser(CLOUD_BOT_ID);
  if(!user) {
    await managers.appUsersManager.resolveUsername(CLOUD_BOT_USERNAME);
    user = await managers.appUsersManager.getUser(CLOUD_BOT_ID);
  }
  if(!user) {
    throw new Error('USER_NOT_FOUND');
  }

  const res = await managers.appAttachMenuBotsManager.invokeWebViewCustomMethod(CLOUD_BOT_ID, method, params);
  return (res as DataJSON.dataJSON).data;
};

const setItem = async(managers: CloudManagers, key: string, value: string) => {
  await invokeCustomMethod(managers, 'saveStorageValue', {key, value});
};

const getItems = async(managers: CloudManagers, keys: string[]): Promise<Record<string, string>> => {
  const data = await invokeCustomMethod(managers, 'getStorageValues', {keys});
  return data ? JSON.parse(data) : {};
};

const removeItems = async(managers: CloudManagers, keys: string[]) => {
  await invokeCustomMethod(managers, 'deleteStorageValues', {keys});
};

// * ── CloudSettingsHelper.syncToCloud / restoreFromCloud / delete ───────────

const readCloudJson = async(managers: CloudManagers, numChunks: number, encoding?: string): Promise<string> => {
  let payload = '';
  for(let offset = 0; offset < numChunks; offset += RESTORE_BATCH_SIZE) {
    const end = Math.min(offset + RESTORE_BATCH_SIZE, numChunks);
    const keys: string[] = [];
    for(let i = offset; i < end; ++i) {
      keys.push(SETTINGS_CHUNK_KEY_PREFIX + i);
    }
    const res = await getItems(managers, keys);
    for(let i = offset; i < end; ++i) {
      const chunk = res[SETTINGS_CHUNK_KEY_PREFIX + i];
      if(chunk === undefined) {
        throw new Error('Chunk ' + i + ' is missing');
      }
      payload += chunk;
    }
  }

  return encoding === SETTINGS_ENCODING_GZIP_BASE64_V1 ?
    await gzipBase64Decode(payload) :
    payload;
};

export const syncToCloud = async(): Promise<void> => {
  // * a switch mid-operation must not move the settings into another account's storage bot
  const managers = bindManagersToSession(rootScope.managers);

  // * Preserve Android-only sections (nkmrcfg, userconfing, themeconfig,
  // * aiConfig, etc.) already stored in the cloud copy, while updating the
  // * shared .extera sections and the full web `exterayond` snapshot.
  let prevCount = 0;
  let existingRoot: Record<string, unknown> = {};
  try {
    const meta = await getItems(managers, [SETTINGS_CHUNKS_COUNT_KEY, SETTINGS_ENCODING_KEY]);
    const countStr = meta[SETTINGS_CHUNKS_COUNT_KEY];
    if(countStr && /^\d+$/.test(countStr)) {
      const parsedCount = parseInt(countStr, 10);
      prevCount = Math.min(parsedCount, MAX_CLOUD_CHUNKS);
      if(parsedCount >= 1 && parsedCount <= MAX_CLOUD_CHUNKS) {
        const rawJson = await readCloudJson(managers, parsedCount, meta[SETTINGS_ENCODING_KEY]);
        const parsed = JSON.parse(rawJson);
        if(parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          existingRoot = parsed as Record<string, unknown>;
        }
      }
    }
  } catch(e) {
    existingRoot = {};
  }

  const exteraSections = JSON.parse(buildExteraBackup(false)) as Record<string, unknown>;
  const exterayondSnapshot: Record<string, boolean | number | string> = {};
  for(const key of Object.keys(OE_DEFAULTS) as ExterayondSettingsKey[]) {
    exterayondSnapshot[key] = exterayondSettings[key];
  }

  const merged = {
    ...existingRoot,
    ...exteraSections,
    exterayond: exterayondSnapshot
  };

  const payload = await gzipBase64Encode(JSON.stringify(merged));
  const chunks = chunkPayload(payload);
  for(let i = 0; i < chunks.length; ++i) {
    await setItem(managers, SETTINGS_CHUNK_KEY_PREFIX + i, chunks[i]);
  }
  await setItem(managers, SETTINGS_CHUNKS_COUNT_KEY, String(chunks.length));
  await setItem(managers, SETTINGS_ENCODING_KEY, SETTINGS_ENCODING_GZIP_BASE64_V1);

  if(prevCount > chunks.length) {
    const staleKeys: string[] = [];
    for(let i = chunks.length; i < prevCount; ++i) {
      staleKeys.push(SETTINGS_CHUNK_KEY_PREFIX + i);
    }
    await removeItems(managers, staleKeys);
  }

  const now = Date.now();
  await setItem(managers, SETTINGS_UPDATED_AT_KEY, String(now));
  writeLocal({updated_at: now});
};

export const fetchCloudSyncedDate = async(): Promise<number> => {
  // * a switch mid-operation must not move the settings into another account's storage bot
  const managers = bindManagersToSession(rootScope.managers);
  const res = await getItems(managers, [SETTINGS_UPDATED_AT_KEY]);
  const value = res[SETTINGS_UPDATED_AT_KEY];
  const date = value && /^\d+$/.test(value) ? parseInt(value) : -1;
  return date;
};

export const restoreFromCloud = async(): Promise<void> => {
  // * a switch mid-operation must not move the settings into another account's storage bot
  const managers = bindManagersToSession(rootScope.managers);
  const meta = await getItems(managers, [SETTINGS_CHUNKS_COUNT_KEY, SETTINGS_ENCODING_KEY]);
  const countStr = meta[SETTINGS_CHUNKS_COUNT_KEY];
  if(!countStr || !/^\d+$/.test(countStr)) {
    throw new Error('NO_BACKUP');
  }

  const numChunks = parseInt(countStr, 10);
  if(numChunks < 1 || numChunks > MAX_CLOUD_CHUNKS) {
    throw new Error('INVALID_CHUNKS_COUNT');
  }

  const json = await readCloudJson(managers, numChunks, meta[SETTINGS_ENCODING_KEY]);
  const parsed = JSON.parse(json);
  if(!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('INVALID_BACKUP');
  }

  clearTimeout(autoSyncTimer);
  restoringFromCloud = true;
  try {
    applyExteraBackup(parsed as Record<string, Record<string, unknown>>);

    const oe = (parsed as Record<string, unknown>).exterayond;
    if(oe && typeof oe === 'object' && !Array.isArray(oe)) {
      const record = oe as Record<string, unknown>;
      for(const key of Object.keys(OE_DEFAULTS) as ExterayondSettingsKey[]) {
        if(!Object.prototype.hasOwnProperty.call(record, key)) continue;
        const value = record[key];
        const expectedType = typeof OE_DEFAULTS[key];
        if(typeof value !== expectedType) continue;
        if(expectedType === 'number' && !Number.isFinite(value as number)) continue;
        setExterayondSetting(key, value as never);
      }
    }
  } finally {
    restoringFromCloud = false;
  }

  writeLocal({updated_at: Date.now()});
};

export const deleteCloudBackup = async(): Promise<void> => {
  // * a switch mid-operation must not move the settings into another account's storage bot
  const managers = bindManagersToSession(rootScope.managers);
  const res = await getItems(managers, [SETTINGS_CHUNKS_COUNT_KEY]);
  const countStr = res[SETTINGS_CHUNKS_COUNT_KEY];
  const keys: string[] = [
    SETTINGS_CHUNKS_COUNT_KEY,
    SETTINGS_ENCODING_KEY,
    SETTINGS_UPDATED_AT_KEY
  ];
  if(countStr && /^\d+$/.test(countStr)) {
    const numChunks = Math.min(parseInt(countStr, 10), MAX_CLOUD_CHUNKS);
    for(let i = 0; i < numChunks; ++i) {
      keys.push(SETTINGS_CHUNK_KEY_PREFIX + i);
    }
  }
  await removeItems(managers, keys);
};

// * ── auto-sync: the debounced upload after every settings change ───────────

let autoSyncTimer: ReturnType<typeof setTimeout>;
let autoSyncInFlight = false;
let restoringFromCloud = false;

const doAutoSync = () => {
  if(!isAutoSync()) {
    return;
  }
  clearTimeout(autoSyncTimer);
  // * the Android debounce (CloudSettingsHelper.doAutoSync, 1200 ms); an
  // * in-flight upload is not cancelled — the next change uploads after it
  autoSyncTimer = setTimeout(() => {
    if(autoSyncInFlight || !isAutoSync()) {
      return;
    }
    autoSyncInFlight = true;
    syncToCloud().catch((err) => {
      console.error('extera cloud: auto sync failed', err);
    }).finally(() => {
      autoSyncInFlight = false;
    });
  }, 1200);
};

/**
 * Announced by the settings store on every changed key; registered once at
 * boot (`index.ts`'s dynamic import). A rootScope listener, so a hot update
 * replaces it through `hotListen`.
 */
export const onExteraSettingChanged = () => {
  if(restoringFromCloud) {
    return;
  }
  doAutoSync();
};

hotListen(import.meta.hot, rootScope, 'exterayond_settings_changed', onExteraSettingChanged);

if(import.meta.hot) import.meta.hot.accept();
