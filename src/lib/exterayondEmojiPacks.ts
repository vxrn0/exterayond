import {hotListen} from '@helpers/hotModule';
import rootScope from '@lib/rootScope';
import {exterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';
import {logger} from '@lib/logger';

/**
 * Custom Emoji Fonts & Packs (`EMOJI-02..04`).
 *
 * Persists uploaded or downloaded emoji font packs (`.ttf`, `.otf`, `.woff2`)
 * in IndexedDB (`exterayond_emoji_packs_db`) with an in-memory fallback when
 * IndexedDB is unavailable. Loads the active font via `FontFace` into
 * `document.fonts` and manages `<style id="exterayond-emoji-font">`.
 *
 * `OEEmojiCustomFontEnabled === false` guarantees stock rendering (style tag
 * removed, active FontFace unloaded).
 */

const log = logger('emoji-packs');

export const EMOJI_FONT_STYLE_ID = 'exterayond-emoji-font';
export const EMOJI_FONT_FAMILY = 'ExterayondCustomEmoji';
export const EMOJI_PACK_ALLOWED_EXTENSIONS = ['ttf', 'otf', 'woff2'] as const;
export const EMOJI_PACK_MAX_BYTES = 60 * 1024 * 1024; // 60 MB

const IDB_NAME = 'exterayond_emoji_packs_db';
const IDB_STORE = 'packs';
const IDB_VERSION = 1;

export type EmojiFontFormat = 'truetype' | 'opentype' | 'woff2';

export interface EmojiPackMeta {
  id: string;
  name: string;
  fileName: string;
  format: EmojiFontFormat;
  size: number;
  source: 'file' | 'catalog';
  catalogId?: string;
  license?: string;
  installedAt: number;
}

interface StoredEmojiPack extends EmojiPackMeta {
  data: ArrayBuffer;
}

export interface EmojiCatalogEntry {
  id: string;
  name: string;
  description: string;
  license: string;
  format: EmojiFontFormat;
  fileName: string;
  url: string;
  homepage: string;
  approxSizeLabel: string;
  corsNote?: string;
}

/**
 * Curated open-source emoji font catalog using public GitHub / jsDelivr URLs.
 * Note: some hosts may block cross-origin browser downloads; users can always
 * download the font manually and upload it locally.
 */
export const EMOJI_PACK_CATALOG: readonly EmojiCatalogEntry[] = [
  {
    id: 'openmoji-colr0',
    name: 'OpenMoji Color (COLRv0)',
    description: 'Open-source hand-drawn emoji font by HfG Schwäbisch Gmünd.',
    license: 'CC BY-SA 4.0',
    format: 'woff2',
    fileName: 'OpenMoji-color-glyf_colr_0.woff2',
    url: 'https://cdn.jsdelivr.net/gh/hfg-gmuend/openmoji/font/OpenMoji-color-glyf_colr_0/OpenMoji-color-glyf_colr_0.woff2',
    homepage: 'https://github.com/hfg-gmuend/openmoji',
    approxSizeLabel: '~2 MB'
  },
  {
    id: 'noto-color-emoji',
    name: 'Noto Color Emoji',
    description: 'Google open-source color emoji font (CBDT/CBLC TTF).',
    license: 'SIL OFL 1.1',
    format: 'truetype',
    fileName: 'NotoColorEmoji.ttf',
    url: 'https://raw.githubusercontent.com/googlefonts/noto-emoji/main/fonts/NotoColorEmoji.ttf',
    homepage: 'https://github.com/googlefonts/noto-emoji',
    approxSizeLabel: '~24 MB'
  },
  {
    id: 'twemoji-colr',
    name: 'Twemoji COLR (Mozilla)',
    description: 'Vector COLRv0 emoji font based on Twitter Twemoji artwork.',
    license: 'CC BY 4.0 / MIT',
    format: 'truetype',
    fileName: 'Twemoji.Mozilla.ttf',
    url: 'https://github.com/mozilla/twemoji-colr/releases/download/v0.7.0/Twemoji.Mozilla.ttf',
    homepage: 'https://github.com/mozilla/twemoji-colr',
    approxSizeLabel: '~1.5 MB',
    corsNote: 'GitHub release redirects may be blocked by browser CORS; upload the downloaded .ttf if download fails.'
  }
];

/** Unicode ranges covering common emoji symbols, pictographs, flags, and ZWJ sequences. */
const EMOJI_UNICODE_RANGE = [
  'U+00A9', 'U+00AE', 'U+200D', 'U+203C', 'U+2049', 'U+20E3', 'U+2122', 'U+2139',
  'U+2194-2199', 'U+21A9-21AA', 'U+231A-231B', 'U+2328', 'U+23CF', 'U+23E9-23F3',
  'U+23F8-23FA', 'U+24C2', 'U+25AA-25AB', 'U+25B6', 'U+25C0', 'U+25FB-25FE',
  'U+2600-27BF', 'U+2934-2935', 'U+2B05-2B07', 'U+2B1B-2B1C', 'U+2B50', 'U+2B55',
  'U+3030', 'U+303D', 'U+3297', 'U+3299', 'U+FE0F', 'U+1F000-1FAFF'
].join(', ');

const detectFormat = (fileName: string): EmojiFontFormat | undefined => {
  const dot = fileName.lastIndexOf('.');
  if(dot <= 0) return undefined;
  const ext = fileName.slice(dot + 1).toLowerCase();
  if(ext === 'woff2') return 'woff2';
  if(ext === 'otf') return 'opentype';
  if(ext === 'ttf') return 'truetype';
  return undefined;
};

const stripExtension = (fileName: string): string => {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(0, dot) : fileName;
};

const makePackId = (prefix: string): string => {
  const slug = prefix
  .toLowerCase()
  .replace(/[^a-z0-9_-]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 48) || 'emoji-pack';
  return `${slug}-${Date.now().toString(36)}`;
};

const toMeta = (record: StoredEmojiPack): EmojiPackMeta => ({
  id: record.id,
  name: record.name,
  fileName: record.fileName,
  format: record.format,
  size: record.size,
  source: record.source,
  catalogId: record.catalogId,
  license: record.license,
  installedAt: record.installedAt
});

export const formatPackSize = (bytes: number): string => {
  if(bytes < 1024) return `${bytes} B`;
  if(bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// ── Persistence (IndexedDB + in-memory fallback) ─────────────────────────────

const memoryStore = new Map<string, StoredEmojiPack>();
const hasIndexedDB = () => typeof globalThis.indexedDB !== 'undefined';

const openDb = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
  const req = globalThis.indexedDB.open(IDB_NAME, IDB_VERSION);
  req.onupgradeneeded = () => {
    const db = req.result;
    if(!db.objectStoreNames.contains(IDB_STORE)) {
      db.createObjectStore(IDB_STORE, {keyPath: 'id'});
    }
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error ?? new Error('Failed to open emoji packs database'));
});

const putRecord = async(record: StoredEmojiPack): Promise<void> => {
  memoryStore.set(record.id, record);
  if(!hasIndexedDB()) return;

  try {
    const db = await openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to save emoji pack'));
      });
    } finally {
      db.close();
    }
  } catch(err) {
    log.warn('IndexedDB write failed, keeping emoji pack in memory', err);
  }
};

const getRecord = async(id: string): Promise<StoredEmojiPack | undefined> => {
  if(memoryStore.has(id)) {
    return memoryStore.get(id);
  }
  if(!hasIndexedDB()) return undefined;

  try {
    const db = await openDb();
    try {
      const record = await new Promise<StoredEmojiPack | undefined>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(id);
        req.onsuccess = () => resolve(req.result as StoredEmojiPack | undefined);
        req.onerror = () => reject(req.error ?? new Error('Failed to read emoji pack'));
      });
      if(record) memoryStore.set(record.id, record);
      return record;
    } finally {
      db.close();
    }
  } catch(err) {
    log.warn('IndexedDB read failed for emoji pack', id, err);
    return undefined;
  }
};

const deleteRecord = async(id: string): Promise<void> => {
  memoryStore.delete(id);
  if(!hasIndexedDB()) return;

  try {
    const db = await openDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Failed to delete emoji pack'));
      });
    } finally {
      db.close();
    }
  } catch(err) {
    log.warn('IndexedDB delete failed for emoji pack', id, err);
  }
};

// ── Public API ───────────────────────────────────────────────────────────────

export async function listEmojiPacks(): Promise<EmojiPackMeta[]> {
  if(!hasIndexedDB()) {
    return Array.from(memoryStore.values(), toMeta).sort((a, b) => b.installedAt - a.installedAt);
  }

  try {
    const db = await openDb();
    try {
      const rows = await new Promise<StoredEmojiPack[]>((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).getAll();
        req.onsuccess = () => resolve((req.result ?? []) as StoredEmojiPack[]);
        req.onerror = () => reject(req.error ?? new Error('Failed to list emoji packs'));
      });
      const out = rows
      .filter((row) => !!row && typeof row.id === 'string' && row.data instanceof ArrayBuffer)
      .map(toMeta)
      .sort((a, b) => b.installedAt - a.installedAt);
      for(const row of rows) {
        if(row && typeof row.id === 'string' && row.data instanceof ArrayBuffer) {
          memoryStore.set(row.id, row);
        }
      }
      return out;
    } finally {
      db.close();
    }
  } catch(err) {
    log.warn('IndexedDB list failed, falling back to memory', err);
    return Array.from(memoryStore.values(), toMeta).sort((a, b) => b.installedAt - a.installedAt);
  }
}

export async function installEmojiPackFromFile(file: File, name?: string): Promise<EmojiPackMeta> {
  if(!file) throw new Error('No file selected.');
  const format = detectFormat(file.name);
  if(!format) {
    throw new Error(`Unsupported font format. Use .ttf, .otf, or .woff2.`);
  }
  if(file.size <= 0) {
    throw new Error('The selected font file is empty.');
  }
  if(file.size > EMOJI_PACK_MAX_BYTES) {
    throw new Error(`Font file exceeds the ${Math.round(EMOJI_PACK_MAX_BYTES / (1024 * 1024))} MB limit.`);
  }

  const data = await file.arrayBuffer();
  const displayName = (name?.trim() || stripExtension(file.name)).slice(0, 80);

  // Validate font parseability before saving so broken files fail immediately.
  if(typeof FontFace !== 'undefined') {
    const testFace = new FontFace(`__ExterayondEmojiProbe_${Date.now()}`, data.slice(0));
    try {
      await testFace.load();
    } catch{
      throw new Error('This file does not appear to be a valid font supported by your browser.');
    }
  }

  const record: StoredEmojiPack = {
    id: makePackId(displayName),
    name: displayName,
    fileName: file.name,
    format,
    size: data.byteLength,
    source: 'file',
    installedAt: Date.now(),
    data
  };

  await putRecord(record);
  if(!exterayondSettings.OEEmojiPackId) {
    setExterayondSetting('OEEmojiPackId', record.id);
  }
  return toMeta(record);
}

export async function installEmojiPackFromCatalog(entry: EmojiCatalogEntry): Promise<EmojiPackMeta> {
  let response: Response;
  try {
    response = await fetch(entry.url, {mode: 'cors'});
  } catch{
    throw new Error(
      `Network or CORS policy blocked downloading "${entry.name}". Download it manually from ${entry.homepage} and upload the file locally.`
    );
  }

  if(!response.ok) {
    throw new Error(`Download failed (HTTP ${response.status}) for "${entry.name}". Try uploading the file locally.`);
  }

  const data = await response.arrayBuffer();
  if(data.byteLength <= 0) {
    throw new Error(`Downloaded file for "${entry.name}" is empty.`);
  }
  if(data.byteLength > EMOJI_PACK_MAX_BYTES) {
    throw new Error(`Downloaded font exceeds the ${Math.round(EMOJI_PACK_MAX_BYTES / (1024 * 1024))} MB limit.`);
  }

  if(typeof FontFace !== 'undefined') {
    const testFace = new FontFace(`__ExterayondEmojiProbe_${Date.now()}`, data.slice(0));
    try {
      await testFace.load();
    } catch{
      throw new Error(`Downloaded "${entry.name}" could not be parsed as a font in this browser.`);
    }
  }

  // Replace any prior installation from the same catalog entry.
  const existing = await listEmojiPacks();
  for(const pack of existing) {
    if(pack.catalogId === entry.id) {
      await deleteRecord(pack.id);
    }
  }

  const record: StoredEmojiPack = {
    id: `catalog-${entry.id}`,
    name: entry.name,
    fileName: entry.fileName,
    format: entry.format,
    size: data.byteLength,
    source: 'catalog',
    catalogId: entry.id,
    license: entry.license,
    installedAt: Date.now(),
    data
  };

  await putRecord(record);
  setExterayondSetting('OEEmojiPackId', record.id);
  setExterayondSetting('OEEmojiCustomFontEnabled', true);
  await applyActiveEmojiFont();
  return toMeta(record);
}

export async function deleteEmojiPack(id: string): Promise<void> {
  await deleteRecord(id);
  if(exterayondSettings.OEEmojiPackId === id) {
    const remaining = await listEmojiPacks();
    setExterayondSetting('OEEmojiPackId', remaining[0]?.id ?? '');
  }
  await applyActiveEmojiFont();
}

export async function setActiveEmojiPack(id: string): Promise<void> {
  setExterayondSetting('OEEmojiPackId', id);
  await applyActiveEmojiFont();
}

// ── Live FontFace & <style> application ──────────────────────────────────────

let activeFontFace: FontFace | undefined;
let activePackIdApplied = '';

const removeStyleElement = (): void => {
  if(typeof document === 'undefined') return;
  document.getElementById(EMOJI_FONT_STYLE_ID)?.remove();
};

const clearLoadedFont = (): void => {
  if(typeof document !== 'undefined' && activeFontFace) {
    try {
      document.fonts.delete(activeFontFace);
    } catch{}
  }
  activeFontFace = undefined;
  activePackIdApplied = '';
};

const ensureStyleElement = (): void => {
  if(typeof document === 'undefined') return;
  let style = document.getElementById(EMOJI_FONT_STYLE_ID) as HTMLStyleElement | null;
  if(!style) {
    style = document.createElement('style');
    style.id = EMOJI_FONT_STYLE_ID;
    document.head.append(style);
  }

  style.textContent = `
:root.oe-emoji-custom-font {
  --font-emoji: '${EMOJI_FONT_FAMILY}', 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif;
}
:root.oe-emoji-custom-font body,
:root.oe-emoji-custom-font .message,
:root.oe-emoji-custom-font .input-message-input,
:root.oe-emoji-custom-font .dialog-subtitle,
:root.oe-emoji-custom-font .peer-title,
:root.oe-emoji-custom-font .emoji,
:root.oe-emoji-custom-font .native-emoji,
:root.oe-emoji-custom-font .exterayond-emoji-preview {
  font-family: '${EMOJI_FONT_FAMILY}', var(--font-regular), 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif;
}
`.trim();
};

export async function applyActiveEmojiFont(): Promise<void> {
  if(typeof document === 'undefined') return;

  const enabled = !!exterayondSettings.OEEmojiCustomFontEnabled;
  const packId = exterayondSettings.OEEmojiPackId;

  if(!enabled || !packId) {
    document.documentElement.classList.remove('oe-emoji-custom-font');
    removeStyleElement();
    clearLoadedFont();
    return;
  }

  if(activeFontFace && activePackIdApplied === packId) {
    document.documentElement.classList.add('oe-emoji-custom-font');
    ensureStyleElement();
    return;
  }

  const record = await getRecord(packId);
  if(!record) {
    document.documentElement.classList.remove('oe-emoji-custom-font');
    removeStyleElement();
    clearLoadedFont();
    return;
  }

  try {
    const face = new FontFace(EMOJI_FONT_FAMILY, record.data.slice(0), {
      unicodeRange: EMOJI_UNICODE_RANGE
    });
    await face.load();
    // Re-check in case user toggled off while loading
    if(!exterayondSettings.OEEmojiCustomFontEnabled || exterayondSettings.OEEmojiPackId !== packId) {
      return;
    }
    clearLoadedFont();
    document.fonts.add(face);
    activeFontFace = face;
    activePackIdApplied = packId;
    document.documentElement.classList.add('oe-emoji-custom-font');
    ensureStyleElement();
  } catch(err) {
    log.error('Failed to load active emoji font pack', packId, err);
    document.documentElement.classList.remove('oe-emoji-custom-font');
    removeStyleElement();
    clearLoadedFont();
  }
}

// ── Boot wiring ──────────────────────────────────────────────────────────────

if(typeof document !== 'undefined') {
  const onSettingsEvent = ({key}: {key: string}) => {
    if(key === 'OEEmojiCustomFontEnabled' || key === 'OEEmojiPackId') {
      void applyActiveEmojiFont();
    }
  };
  hotListen(import.meta.hot, rootScope, 'exterayond_settings_updated', onSettingsEvent);
  void applyActiveEmojiFont();
}

if(import.meta.hot) import.meta.hot.accept();
