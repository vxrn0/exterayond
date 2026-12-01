import {strFromU8, strToU8, unzipSync, zipSync} from 'fflate';
import base64ToBytes from '@helpers/string/base64ToBytes';
import {hotListen} from '@helpers/hotModule';
import Icons from '@/icons';
import rootScope from '@lib/rootScope';
import {exterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';

/**
 * Icon Packs subsystem (`ICONS-01..06`).
 *
 * Ports Android's `IconPack` / `IconPackStorage` / `IconPacksConfig` contract:
 * `.icons` ZIP archives (`metadata.json` + images) are validated against
 * zip-slip, size/entry limits, non-image extensions, and unsafe SVG payloads,
 * then persisted in IndexedDB (`exterayond_icon_packs`) with an in-memory Map
 * fallback when `indexedDB` is unavailable.
 *
 * Active packs resolve in `OEIconPacksActive` priority order (index 0 wins)
 * into `<style id="oe-icon-packs-style">`, gated by `:root.oe-icon-packs-enabled`
 * so stock Web K stays untouched whenever `OEIconPacksEnabled` is false.
 */

export interface ExterayondIconPack {
  schemaVersion: 1;
  packId: string;
  packName: string;
  author: string;
  version: string;
  /** Maps raw icon key (Web K `Icon` or Android drawable name) to relative path. */
  icons: Record<string, string>;
  /** Maps relative path to validated `data:image/...;base64,...` URI. */
  assets: Record<string, string>;
}

export const MAX_ENTRIES = 3000;
export const MAX_METADATA_SIZE = 262144; // 256 KB
export const MAX_SINGLE_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
export const MAX_TOTAL_UNCOMPRESSED_SIZE = 100 * 1024 * 1024; // 100 MB
export const MAX_ARCHIVE_SIZE = 100 * 1024 * 1024; // 100 MB

export const ICON_PACK_STYLE_ID = 'oe-icon-packs-style';

const IDB_NAME = 'exterayond_icon_packs';
const IDB_STORE = 'packs';
const IDB_VERSION = 1;
const METADATA_FILENAME = 'metadata.json';

const EXT_TO_MIME: Record<string, string> = {
  png: 'image/png',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  svg: 'image/svg+xml'
};

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg'
};

const DATA_URL_REGEX = /^data:image\/(png|webp|jpeg|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const ICON_KEY_REGEX = /^[A-Za-z0-9_]+$/;

/**
 * Maps Android Telegram drawable names to verified Web K `Icons` keys.
 * Every target value is statically checked against `src/icons.ts`.
 */
export const ANDROID_TO_WEB_ICON_MAP: Record<string, Icon> = {
  msg_search: 'search',
  ic_ab_search: 'search',
  msg_delete: 'delete',
  msg_settings: 'settings',
  msg_pin: 'pin',
  msg_unpin: 'unpin',
  msg_edit: 'edit',
  msg_forward: 'forward',
  msg_reply: 'reply',
  msg_copy: 'copy',
  msg_send: 'send2',
  msg_mute: 'mute',
  msg_unmute: 'unmute',
  msg_archive: 'archive',
  msg_unarchive: 'unarchive',
  msg_folder: 'folder',
  msg_saved: 'savedmessages',
  msg_contacts: 'user',
  msg_calls: 'phone',
  msg_add: 'add',
  msg_close: 'close',
  msg_back: 'back',
  ic_ab_back: 'back',
  msg_download: 'download',
  msg_share: 'forward',
  msg_reactions: 'reactions',
  msg_reactions2: 'reactions',
  msg_info: 'info',
  msg_help: 'help',
  msg_report: 'flag',
  msg_block: 'user_block',
  msg_check: 'check',
  msg_select: 'select',
  msg_star: 'star',
  msg_photos: 'image',
  msg_videocall: 'videocamera',
  msg_voice: 'microphone',
  msg_attach: 'attach',
  msg_smile: 'smile',
  msg_sticker: 'stickers',
  msg_gif: 'gifs',
  msg_more: 'more',
  msg_menu: 'menu',
  msg_channel: 'channel',
  msg_groups: 'group',
  msg_bot: 'bots',
  msg_camera: 'camera',
  msg_location: 'location',
  msg_poll: 'poll',
  msg_schedule: 'schedule',
  msg_secret: 'lock',
  msg_notifications: 'bell_filled',
  msg_data: 'data',
  msg_theme: 'brush',
  msg_language: 'language',
  msg_qr_mini: 'qr',
  msg_link: 'link',
  msg_new_group: 'newgroup',
  msg_new_channel: 'newchannel',
  msg_new_private: 'newprivate',
  msg_addperson: 'adduser',
  msg_clear: 'clear',
  msg_stats: 'statistics_chart',
  msg_translate: 'premium_translate',
  msg_spoiler: 'spoiler',
  msg_palette: 'colorize',
  msg_lock: 'lock',
  msg_unlock: 'lockoff',
  msg_eye: 'eye',
  msg_mention: 'mention',
  msg_tag: 'tag',
  msg_calendar: 'calendar',
  msg_stories: 'stories',
  msg_gift: 'gift',
  msg_premium: 'premium',
  msg_logout: 'logout',
  msg_devices: 'devices'
};

/** Validates a pack ID (safe directory/key identifier). */
export const isValidPackId = (packId: unknown): packId is string => {
  if(typeof packId !== 'string') return false;
  const trimmed = packId.trim();
  if(!trimmed || trimmed !== packId || trimmed.length > 128) return false;
  if(trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('\0')) return false;
  return trimmed !== '.' && trimmed !== '..';
};

/** Rejects absolute paths, `..` / `.` segments, backslashes, drive prefixes, and null bytes. */
export const isSafeRelativePath = (path: unknown): path is string => {
  if(typeof path !== 'string' || !path) return false;
  if(path.startsWith('/') || path.startsWith('\\') || path.includes('\\') || path.includes('\0')) return false;
  if(/^[a-zA-Z]:/.test(path)) return false;
  const segments = path.split('/');
  return !segments.some((seg) => !seg || seg === '..' || seg === '.');
};

export const isValidImageDataUrl = (url: unknown): url is string =>
  typeof url === 'string' && DATA_URL_REGEX.test(url);

/** Strips `<script>` elements, `on*=` event handlers, and `javascript:` URIs from SVG markup. */
export const sanitizeSvg = (svgText: string): string => {
  return svgText
  .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
  .replace(/<script\b[^>]*\/\s*>/gi, '')
  .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  .replace(/javascript\s*:/gi, '');
};

/** Resolves a direct Web K `Icon` name or a mapped Android drawable name to a verified Web K `Icon`. */
export const resolveWebIconName = (rawKey: string): Icon | undefined => {
  if(Object.prototype.hasOwnProperty.call(Icons, rawKey)) {
    return rawKey as Icon;
  }
  if(Object.prototype.hasOwnProperty.call(ANDROID_TO_WEB_ICON_MAP, rawKey)) {
    return ANDROID_TO_WEB_ICON_MAP[rawKey];
  }
  return undefined;
};

const isDirectWebIcon = (rawKey: string): rawKey is Icon =>
  Object.prototype.hasOwnProperty.call(Icons, rawKey);

const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = '';
  const CHUNK = 0x8000;
  for(let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
};

const getExtension = (filePath: string): string => {
  const dot = filePath.lastIndexOf('.');
  if(dot <= 0 || dot === filePath.length - 1) return '';
  return filePath.slice(dot + 1).toLowerCase();
};

const normalizeMimeType = (mimeType: string): string | undefined => {
  const clean = mimeType.trim().toLowerCase().split(';')[0];
  if(clean === 'image/jpg') return 'image/jpeg';
  return MIME_TO_EXT[clean] ? clean : undefined;
};

const encodeAssetDataUrl = (bytes: Uint8Array, mimeType: string): string => {
  const normalizedMime = normalizeMimeType(mimeType);
  if(!normalizedMime) {
    throw new Error(`Unsupported image MIME type: ${mimeType}`);
  }
  let payload = bytes;
  if(normalizedMime === 'image/svg+xml') {
    payload = strToU8(sanitizeSvg(strFromU8(bytes)));
  }
  const dataUrl = `data:${normalizedMime};base64,${bytesToBase64(payload)}`;
  if(!isValidImageDataUrl(dataUrl)) {
    throw new Error('Encoded image failed data URL validation');
  }
  return dataUrl;
};

const clonePack = (pack: ExterayondIconPack): ExterayondIconPack => ({
  schemaVersion: 1,
  packId: pack.packId,
  packName: pack.packName,
  author: pack.author,
  version: pack.version,
  icons: {...pack.icons},
  assets: {...pack.assets}
});

// ── `.icons` ZIP codec ───────────────────────────────────────────────────────

/**
 * Parses and validates a `.icons` ZIP archive into an `ExterayondIconPack`.
 * Rejects zip-slip paths, invalid `packId`s, oversized archives/entries,
 * malformed `metadata.json`, and non-image icon targets.
 */
export const parseIconPackArchive = (bytes: Uint8Array): ExterayondIconPack => {
  if(!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new Error('Archive is empty or invalid');
  }
  if(bytes.byteLength > MAX_ARCHIVE_SIZE) {
    throw new Error('Archive exceeds maximum allowed size');
  }

  let entryCount = 0;
  let declaredTotalSize = 0;

  let rawEntries: Record<string, Uint8Array>;
  try {
    rawEntries = unzipSync(bytes, {
      filter(file) {
        if(file.name.endsWith('/')) {
          // Directory entries may still carry traversal segments.
          const trimmedDir = file.name.slice(0, -1);
          if(trimmedDir && !isSafeRelativePath(trimmedDir)) {
            throw new Error(`Unsafe archive path: ${file.name}`);
          }
          return false;
        }
        if(!isSafeRelativePath(file.name)) {
          throw new Error(`Unsafe archive path: ${file.name}`);
        }
        entryCount++;
        if(entryCount > MAX_ENTRIES) {
          throw new Error('Archive contains too many entries');
        }
        if(file.originalSize > MAX_SINGLE_FILE_SIZE) {
          throw new Error(`Archive entry too large: ${file.name}`);
        }
        declaredTotalSize += file.originalSize;
        if(declaredTotalSize > MAX_TOTAL_UNCOMPRESSED_SIZE) {
          throw new Error('Archive uncompressed size exceeds limit');
        }
        return true;
      }
    });
  } catch(err) {
    if(err instanceof Error && (
      err.message.startsWith('Unsafe archive path') ||
      err.message.startsWith('Archive ')
    )) {
      throw err;
    }
    throw new Error('Invalid icon pack ZIP archive');
  }

  let actualTotalSize = 0;
  for(const [name, data] of Object.entries(rawEntries)) {
    if(!isSafeRelativePath(name)) {
      throw new Error(`Unsafe archive path: ${name}`);
    }
    if(data.byteLength > MAX_SINGLE_FILE_SIZE) {
      throw new Error(`Archive entry too large: ${name}`);
    }
    actualTotalSize += data.byteLength;
    if(actualTotalSize > MAX_TOTAL_UNCOMPRESSED_SIZE) {
      throw new Error('Archive uncompressed size exceeds limit');
    }
  }

  // Support archives wrapped in a single top-level directory (like Android).
  let entries = rawEntries;
  if(!entries[METADATA_FILENAME]) {
    const names = Object.keys(entries);
    const firstSlash = names[0]?.indexOf('/') ?? -1;
    if(firstSlash > 0) {
      const prefix = names[0].slice(0, firstSlash + 1);
      if(names.every((n) => n.startsWith(prefix)) && entries[prefix + METADATA_FILENAME]) {
        const flattened: Record<string, Uint8Array> = {};
        for(const [name, data] of Object.entries(entries)) {
          flattened[name.slice(prefix.length)] = data;
        }
        entries = flattened;
      }
    }
  }

  const metadataBytes = entries[METADATA_FILENAME];
  if(!metadataBytes) {
    throw new Error('Missing metadata.json in icon pack archive');
  }
  if(metadataBytes.byteLength > MAX_METADATA_SIZE) {
    throw new Error('metadata.json exceeds maximum size');
  }

  let meta: any;
  try {
    meta = JSON.parse(strFromU8(metadataBytes));
  } catch(e) {
    throw new Error('Invalid metadata.json');
  }

  if(!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    throw new Error('Invalid metadata.json structure');
  }
  if(meta.schemaVersion !== 1) {
    throw new Error(`Unsupported icon pack schemaVersion: ${String(meta.schemaVersion)}`);
  }

  const rawPackId = typeof meta.packId === 'string' ? meta.packId.trim() : '';
  if(!isValidPackId(rawPackId)) {
    throw new Error('Invalid packId in metadata.json');
  }

  const packName = typeof meta.packName === 'string' ? meta.packName.trim() : '';
  if(!packName) {
    throw new Error('Missing packName in metadata.json');
  }

  const author = typeof meta.author === 'string' ? meta.author.trim() : '';
  const version = typeof meta.version === 'string' && meta.version.trim() ? meta.version.trim() : '1.0';

  const icons: Record<string, string> = {};
  const assets: Record<string, string> = {};

  if(meta.icons !== undefined) {
    if(!meta.icons || typeof meta.icons !== 'object' || Array.isArray(meta.icons)) {
      throw new Error('Invalid icons map in metadata.json');
    }
    for(const [rawKey, rawRelPath] of Object.entries(meta.icons as Record<string, unknown>)) {
      if(!ICON_KEY_REGEX.test(rawKey)) {
        throw new Error(`Invalid icon key: ${rawKey}`);
      }
      if(!isSafeRelativePath(rawRelPath)) {
        throw new Error(`Unsafe icon path for ${rawKey}`);
      }
      const ext = getExtension(rawRelPath);
      const mimeType = EXT_TO_MIME[ext];
      if(!mimeType) {
        throw new Error(`Unsupported image file for ${rawKey}: ${rawRelPath}`);
      }
      const fileBytes = entries[rawRelPath];
      if(!fileBytes) {
        throw new Error(`Missing icon asset: ${rawRelPath}`);
      }
      if(!assets[rawRelPath]) {
        assets[rawRelPath] = encodeAssetDataUrl(fileBytes, mimeType);
      }
      icons[rawKey] = rawRelPath;
    }
  }

  return {
    schemaVersion: 1,
    packId: rawPackId,
    packName,
    author,
    version,
    icons,
    assets
  };
};

/** Encodes an `ExterayondIconPack` into a `.icons` ZIP archive. */
export const exportIconPackArchive = (pack: ExterayondIconPack): Uint8Array => {
  if(!isValidPackId(pack.packId)) {
    throw new Error('Invalid packId');
  }
  const zipEntries: Record<string, Uint8Array> = {};
  const icons: Record<string, string> = {};

  for(const [rawKey, relPath] of Object.entries(pack.icons)) {
    if(!ICON_KEY_REGEX.test(rawKey) || !isSafeRelativePath(relPath)) continue;
    const dataUrl = pack.assets[relPath];
    if(!isValidImageDataUrl(dataUrl)) continue;
    icons[rawKey] = relPath;
    if(!zipEntries[relPath]) {
      const commaIdx = dataUrl.indexOf(',');
      zipEntries[relPath] = base64ToBytes(dataUrl.slice(commaIdx + 1));
    }
  }

  const metadata = {
    schemaVersion: 1 as const,
    packId: pack.packId,
    packName: pack.packName,
    author: pack.author,
    version: pack.version,
    icons
  };
  zipEntries[METADATA_FILENAME] = strToU8(JSON.stringify(metadata, null, 2));

  return zipSync(zipEntries);
};

// ── Persistence (IndexedDB + in-memory fallback) ─────────────────────────────

const memoryPacks = new Map<string, ExterayondIconPack>();
let cachedPacks: Map<string, ExterayondIconPack> | null = null;

const hasIndexedDB = () => typeof globalThis.indexedDB !== 'undefined';

const openPacksDb = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const req = globalThis.indexedDB.open(IDB_NAME, IDB_VERSION);
  req.onupgradeneeded = () => {
    const db = req.result;
    if(!db.objectStoreNames.contains(IDB_STORE)) {
      db.createObjectStore(IDB_STORE, {keyPath: 'packId'});
    }
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error ?? new Error('Failed to open icon packs database'));
});

const readAllFromStorage = async(): Promise<Map<string, ExterayondIconPack>> => {
  if(cachedPacks) {
    return cachedPacks;
  }
  const map = new Map<string, ExterayondIconPack>();
  if(!hasIndexedDB()) {
    for(const [id, pack] of memoryPacks) {
      map.set(id, clonePack(pack));
    }
    cachedPacks = map;
    return map;
  }

  try {
    const db = await openPacksDb();
    try {
      const rows = await new Promise<ExterayondIconPack[]>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const store = tx.objectStore(IDB_STORE);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result ?? []) as ExterayondIconPack[]);
        req.onerror = () => reject(req.error ?? new Error('Failed to read icon packs'));
      });
      for(const row of rows) {
        if(row && isValidPackId(row.packId)) {
          map.set(row.packId, clonePack(row));
        }
      }
      cachedPacks = map;
      return map;
    } finally {
      db.close();
    }
  } catch(e) {
    for(const [id, pack] of memoryPacks) {
      map.set(id, clonePack(pack));
    }
    cachedPacks = map;
    return map;
  }
};

const writePackToStorage = async(pack: ExterayondIconPack): Promise<void> => {
  const plain = clonePack(pack);
  memoryPacks.set(plain.packId, plain);
  const cache = await readAllFromStorage();
  cache.set(plain.packId, clonePack(plain));

  if(!hasIndexedDB()) return;

  try {
    const db = await openPacksDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(plain);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to store icon pack'));
      });
    } finally {
      db.close();
    }
  } catch(e) {
    // Keep in-memory cache populated if IndexedDB is blocked in the current context.
  }
};

const deletePackFromStorage = async(packId: string): Promise<void> => {
  memoryPacks.delete(packId);
  const cache = await readAllFromStorage();
  cache.delete(packId);

  if(!hasIndexedDB()) return;

  try {
    const db = await openPacksDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(packId);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to delete icon pack'));
      });
    } finally {
      db.close();
    }
  } catch(e) {
    // Ignore storage errors after cache eviction.
  }
};

// ── CRUD & priority configuration ────────────────────────────────────────────

export const listInstalledIconPacks = async(): Promise<ExterayondIconPack[]> => {
  const map = await readAllFromStorage();
  return Array.from(map.values(), clonePack);
};

export const getInstalledIconPack = async(packId: string): Promise<ExterayondIconPack | undefined> => {
  if(!isValidPackId(packId)) return undefined;
  const map = await readAllFromStorage();
  const pack = map.get(packId);
  return pack ? clonePack(pack) : undefined;
};

export const installIconPack = async(pack: ExterayondIconPack): Promise<ExterayondIconPack> => {
  if(!isValidPackId(pack.packId)) {
    throw new Error('Invalid packId');
  }
  const cleanName = pack.packName.trim();
  if(!cleanName) {
    throw new Error('Pack name cannot be empty');
  }

  const sanitizedIcons: Record<string, string> = {};
  const sanitizedAssets: Record<string, string> = {};
  for(const [rawKey, relPath] of Object.entries(pack.icons)) {
    if(!ICON_KEY_REGEX.test(rawKey) || !isSafeRelativePath(relPath)) {
      throw new Error(`Invalid icon mapping: ${rawKey}`);
    }
    const dataUrl = pack.assets[relPath];
    if(!isValidImageDataUrl(dataUrl)) {
      throw new Error(`Invalid asset data URL for ${relPath}`);
    }
    sanitizedIcons[rawKey] = relPath;
    sanitizedAssets[relPath] = dataUrl;
  }

  const normalized: ExterayondIconPack = {
    schemaVersion: 1,
    packId: pack.packId,
    packName: cleanName,
    author: pack.author.trim(),
    version: pack.version.trim() || '1.0',
    icons: sanitizedIcons,
    assets: sanitizedAssets
  };

  await writePackToStorage(normalized);
  await applyActiveIconPacks();
  return clonePack(normalized);
};

const slugifyPackId = (packName: string): string => {
  const base = packName
  .toLowerCase()
  .replace(/[^a-z0-9_-]+/g, '_')
  .replace(/^_+|_+$/g, '')
  .slice(0, 64) || 'custom_pack';
  return `${base}_${Date.now().toString(36)}`;
};

export const createCustomIconPack = async(options: {
  packName: string;
  author?: string;
  version?: string;
  packId?: string;
}): Promise<ExterayondIconPack> => {
  const packName = options.packName.trim();
  if(!packName) {
    throw new Error('Pack name is required');
  }

  let packId = options.packId?.trim();
  if(packId !== undefined) {
    if(!isValidPackId(packId)) {
      throw new Error('Invalid packId');
    }
  } else {
    packId = slugifyPackId(packName);
    const existing = await readAllFromStorage();
    let suffix = 1;
    while(existing.has(packId)) {
      packId = `${slugifyPackId(packName)}_${suffix++}`;
    }
  }

  return installIconPack({
    schemaVersion: 1,
    packId,
    packName,
    author: options.author?.trim() ?? '',
    version: options.version?.trim() || '1.0',
    icons: {},
    assets: {}
  });
};

export const setPackIcon = async(
  packId: string,
  iconName: string,
  bytes: Uint8Array,
  mimeType: string
): Promise<ExterayondIconPack> => {
  if(!isValidPackId(packId)) {
    throw new Error('Invalid packId');
  }
  if(!ICON_KEY_REGEX.test(iconName)) {
    throw new Error(`Invalid icon name: ${iconName}`);
  }
  if(!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
    throw new Error('Icon file is empty');
  }
  if(bytes.byteLength > MAX_SINGLE_FILE_SIZE) {
    throw new Error('Icon file exceeds maximum size');
  }

  const pack = await getInstalledIconPack(packId);
  if(!pack) {
    throw new Error(`Icon pack not found: ${packId}`);
  }

  const normalizedMime = normalizeMimeType(mimeType);
  if(!normalizedMime) {
    throw new Error(`Unsupported icon image type: ${mimeType}`);
  }

  const dataUrl = encodeAssetDataUrl(bytes, normalizedMime);
  const ext = MIME_TO_EXT[normalizedMime];
  const relPath = `icons/${iconName}.${ext}`;

  const oldPath = pack.icons[iconName];
  if(oldPath && oldPath !== relPath) {
    const stillReferenced = Object.entries(pack.icons).some(([k, p]) => k !== iconName && p === oldPath);
    if(!stillReferenced) {
      delete pack.assets[oldPath];
    }
  }

  pack.icons[iconName] = relPath;
  pack.assets[relPath] = dataUrl;

  await writePackToStorage(pack);
  await applyActiveIconPacks();
  return clonePack(pack);
};

export const removePackIcon = async(packId: string, iconName: string): Promise<ExterayondIconPack> => {
  const pack = await getInstalledIconPack(packId);
  if(!pack) {
    throw new Error(`Icon pack not found: ${packId}`);
  }

  const keysToRemove = Object.keys(pack.icons).filter((rawKey) =>
    rawKey === iconName || resolveWebIconName(rawKey) === iconName
  );
  if(keysToRemove.length) {
    const removedPaths = new Set<string>();
    for(const key of keysToRemove) {
      if(pack.icons[key]) removedPaths.add(pack.icons[key]);
      delete pack.icons[key];
    }
    const remainingPaths = new Set(Object.values(pack.icons));
    for(const oldPath of removedPaths) {
      if(!remainingPaths.has(oldPath)) {
        delete pack.assets[oldPath];
      }
    }
    await writePackToStorage(pack);
    await applyActiveIconPacks();
  }

  return clonePack(pack);
};

export const deleteIconPack = async(packId: string): Promise<void> => {
  if(!isValidPackId(packId)) return;
  await deletePackFromStorage(packId);

  const active = getActiveIconPackIds();
  if(active.includes(packId)) {
    setActiveIconPackIds(active.filter((id) => id !== packId));
  }
  if(exterayondSettings.OEIconPacksEditing === packId) {
    setExterayondSetting('OEIconPacksEditing', '');
  }
  await applyActiveIconPacks();
};

export const getActiveIconPackIds = (): string[] => {
  const raw = exterayondSettings.OEIconPacksActive;
  if(!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for(const part of raw.split(',')) {
    const trimmed = part.trim();
    if(trimmed && isValidPackId(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
  }
  return out;
};

export const setActiveIconPackIds = (ids: string[]): void => {
  const seen = new Set<string>();
  const clean: string[] = [];
  for(const id of ids) {
    const trimmed = id.trim();
    if(trimmed && isValidPackId(trimmed) && !seen.has(trimmed)) {
      seen.add(trimmed);
      clean.push(trimmed);
    }
  }
  setExterayondSetting('OEIconPacksActive', clean.join(','));
};

/**
 * Toggles a pack's active state (Android `IconPacksConfig.togglePack`):
 * enabling inserts at index 0 (highest priority); disabling removes it.
 */
export const toggleIconPackActive = (packId: string): boolean => {
  if(!isValidPackId(packId)) return false;
  const ids = getActiveIconPackIds();
  const idx = ids.indexOf(packId);
  if(idx >= 0) {
    ids.splice(idx, 1);
    setActiveIconPackIds(ids);
    return false;
  }
  ids.unshift(packId);
  setActiveIconPackIds(ids);
  return true;
};

/** Moves an active pack up (-1) or down (+1) in priority order. */
export const moveActiveIconPack = (packId: string, delta: -1 | 1): boolean => {
  const ids = getActiveIconPackIds();
  const index = ids.indexOf(packId);
  const target = index + delta;
  if(index < 0 || target < 0 || target >= ids.length) {
    return false;
  }
  const next = [...ids];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  setActiveIconPackIds(next);
  return true;
};

// ── Live CSS resolution & stylesheet injection ───────────────────────────────

/**
 * Resolves icon overrides across active packs in priority order (first active
 * pack wins per Web K `Icon`; within a single pack, direct Web K `Icon` keys
 * take precedence over mapped Android drawable aliases).
 */
export const resolveActiveIconOverrides = (
  packs: readonly ExterayondIconPack[],
  activeIds: readonly string[]
): Map<Icon, string> => {
  const byId = new Map(packs.map((pack) => [pack.packId, pack]));
  const overrides = new Map<Icon, string>();

  for(const packId of activeIds) {
    const pack = byId.get(packId);
    if(!pack) continue;

    // Pass 1: direct Web K icon keys
    for(const [rawKey, relPath] of Object.entries(pack.icons)) {
      if(!isDirectWebIcon(rawKey) || overrides.has(rawKey)) continue;
      const dataUrl = pack.assets[relPath];
      if(isValidImageDataUrl(dataUrl)) {
        overrides.set(rawKey, dataUrl);
      }
    }

    // Pass 2: Android drawable aliases
    for(const [rawKey, relPath] of Object.entries(pack.icons)) {
      if(isDirectWebIcon(rawKey)) continue;
      const webIcon = resolveWebIconName(rawKey);
      if(!webIcon || overrides.has(webIcon)) continue;
      const dataUrl = pack.assets[relPath];
      if(isValidImageDataUrl(dataUrl)) {
        overrides.set(webIcon, dataUrl);
      }
    }
  }

  return overrides;
};

const clearIconPackStyle = () => {
  if(typeof document === 'undefined') return;
  const styleEl = document.getElementById(ICON_PACK_STYLE_ID);
  if(styleEl) {
    styleEl.textContent = '';
  }
};

let applyGeneration = 0;

export const applyActiveIconPacks = async(): Promise<void> => {
  if(typeof document === 'undefined') return;
  const gen = ++applyGeneration;

  if(!exterayondSettings.OEIconPacksEnabled) {
    clearIconPackStyle();
    return;
  }

  const activeIds = getActiveIconPackIds();
  if(!activeIds.length) {
    clearIconPackStyle();
    return;
  }

  const packs = await listInstalledIconPacks();
  if(gen !== applyGeneration || !exterayondSettings.OEIconPacksEnabled) {
    return;
  }

  const overrides = resolveActiveIconOverrides(packs, activeIds);
  if(!overrides.size) {
    clearIconPackStyle();
    return;
  }

  const rules: string[] = [];
  for(const [icon, dataUrl] of overrides) {
    if(!isDirectWebIcon(icon) || !isValidImageDataUrl(dataUrl)) continue;
    rules.push(
      `:root.oe-icon-packs-enabled .tgico[data-oe-icon="${icon}"]:not([data-oe-icon-stock]) {\n` +
      `  color: transparent !important;\n` +
      `  background-image: url("${dataUrl}") !important;\n` +
      `  background-position: center !important;\n` +
      `  background-repeat: no-repeat !important;\n` +
      `  background-size: contain !important;\n` +
      `}`
    );
  }

  if(!rules.length) {
    clearIconPackStyle();
    return;
  }

  let styleEl = document.getElementById(ICON_PACK_STYLE_ID) as HTMLStyleElement | null;
  if(!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = ICON_PACK_STYLE_ID;
    document.head?.append(styleEl);
  }
  styleEl.textContent = rules.join('\n');
};

if(typeof document !== 'undefined') {
  const onSettingsEvent = ({key}: {key: string}) => {
    if(
      key === 'reset' ||
      key === 'OEIconPacksEnabled' ||
      key === 'OEIconPacksActive'
    ) {
      void applyActiveIconPacks();
    }
  };

  hotListen(import.meta.hot, rootScope, 'exterayond_settings_changed', onSettingsEvent);
  hotListen(import.meta.hot, rootScope, 'exterayond_settings_updated', onSettingsEvent);

  void applyActiveIconPacks();
}

if(import.meta.hot) import.meta.hot.accept();
