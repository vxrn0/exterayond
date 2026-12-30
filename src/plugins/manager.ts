/**
 * The plugin manager — the web port of exteraless `plugins/PluginsController`
 * storage responsibilities: records, payloads, enable/disable, install and
 * uninstall, safe mode with the watchdog's strike counter. Runtime keys match
 * the Android prefs names so `.extera` flags and grants travel unchanged.
 */
import {readPluginMetadata} from './metadata';
import type {PluginMetadata} from './metadata';
import {
  PERMISSION_UI,
  permissionStorage,
  resetDenialLog,
  trustLevel
} from './permissions';
import {strFromU8, unzipSync} from 'fflate';
import {logger} from '@lib/logger';

const log = logger('plugins');

export const PLUGINS_ENABLED_KEY = 'pluginsEnabled';
export const PLUGINS_SAFE_MODE_KEY = 'pluginsSafeMode';
export const PLUGINS_DEVELOPER_MODE_KEY = 'pluginsDeveloperMode';
export const PLUGINS_SAFE_MODE_AUTO_KEY = 'pluginsSafeModeAuto';
export const WATCHDOG_STRIKES_PREFIX = 'watchdog_strikes_';
/** Three loading crashes in a row trip safe mode, like the Android watchdog. */
const WATCHDOG_STRIKES_LIMIT = 3;

export const ENGINE_PYTHON = 'python';
export const ENGINE_JS = 'js';

export type PluginEngine = typeof ENGINE_PYTHON | typeof ENGINE_JS;

export type PluginRecord = PluginMetadata & {
  /** What the payload runs as: `.plugin`/`.py` stay Python, `.js` runs here. */
  engine: PluginEngine,
  /** The file name the plugin was installed from. */
  fileName: string,
  enabled: boolean,
  /** The last load/validation error; null when everything is fine. */
  loadError?: string,
  /** Python payloads are surfaced as unsupported, never faked. */
  unsupportedReason?: string,
  /** Timestamp (ms) when the plugin was installed or last updated. */
  installedAt?: number,
  /** Post-install badge cleared when the user opens or toggles the plugin. */
  isNew?: boolean
};

const RECORDS_KEY = 'exterayond-plugins';
const PAYLOAD_PREFIX = 'plugin_payload_';
const SETTINGS_PREFIX = 'plugin_settings_';
const ENABLED_PREFIX = 'plugin_enabled_';

const readJSON = <T>(key: string): T | null => {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? JSON.parse(raw) as T : null;
  } catch(e) {
    return null;
  }
};

const writeJSON = (key: string, value: unknown): void => {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch(e) {
    // * a full or blocked storage keeps the records for the session
  }
};

const detectEngine = (fileName: string): PluginEngine =>
  fileName.toLowerCase().endsWith('.js') ? ENGINE_JS : ENGINE_PYTHON;

/**
 * Python plugins need a Python runtime the browser does not have: their
 * metadata is read (the contract's formats stay inspectable) but the payload
 * is stored unloaded and the plugin surfaces as unsupported — never faked.
 */
export const PYTHON_UNSUPPORTED_REASON = 'Python plugins do not run in the browser';

export const pluginsManager = {
  isGloballyEnabled(): boolean {
    try {
      return (globalThis.localStorage?.getItem(PLUGINS_ENABLED_KEY) ?? 'true') !== 'false';
    } catch(e) {
      return true;
    }
  },

  setGloballyEnabled(enabled: boolean): void {
    try {
      globalThis.localStorage?.setItem(PLUGINS_ENABLED_KEY, enabled ? 'true' : 'false');
    } catch(e) {}
  },

  isSafeMode(): boolean {
    try {
      return globalThis.localStorage?.getItem(PLUGINS_SAFE_MODE_KEY) === 'true';
    } catch(e) {
      return false;
    }
  },

  setSafeMode(on: boolean): void {
    try {
      globalThis.localStorage?.setItem(PLUGINS_SAFE_MODE_KEY, on ? 'true' : 'false');
      if(!on) globalThis.localStorage?.setItem(PLUGINS_SAFE_MODE_AUTO_KEY, 'false');
    } catch(e) {}
  },

  getRecords(): PluginRecord[] {
    return readJSON<PluginRecord[]>(RECORDS_KEY) ?? [];
  },

  getRecord(id: string): PluginRecord | undefined {
    return this.getRecords().find((record) => record.id === id);
  },

  privatePutRecord(record: PluginRecord): void {
    const records = this.getRecords().filter((r) => r.id !== record.id);
    records.push(record);
    writeJSON(RECORDS_KEY, records);
  },

  getPayload(id: string): string | null {
    try {
      return globalThis.localStorage?.getItem(PAYLOAD_PREFIX + id) ?? null;
    } catch(e) {
      return null;
    }
  },

  /**
   * Installs one `.plugin`/`.py`/`.js` payload: metadata is parsed statically,
   * the id is the identity, a re-install of the same id replaces the file.
   */
  // * a flat result: this project compiles with strictNullChecks off, where
  // * union narrowing does not fire
  install(fileName: string, source: string): {ok: boolean, record?: PluginRecord, error?: string} {
    const parsed = readPluginMetadata(source);
    if(!parsed.ok) {
      return {ok: false, error: parsed.error ?? 'invalid metadata'};
    }

    const engine = detectEngine(fileName);
    const record: PluginRecord = {
      ...parsed.meta,
      engine,
      fileName,
      enabled: true,
      installedAt: Date.now(),
      isNew: true,
      ...(engine === ENGINE_PYTHON ? {unsupportedReason: PYTHON_UNSUPPORTED_REASON} : {})
    };

    try {
      globalThis.localStorage?.setItem(PAYLOAD_PREFIX + record.id, source);
      globalThis.localStorage?.setItem(ENABLED_PREFIX + record.id, 'true');
    } catch(e) {
      return {ok: false, error: 'storage refused the payload'};
    }

    this.privatePutRecord(record);
    return {ok: true, record};
  },

  isEnabled(id: string): boolean {
    try {
      return (globalThis.localStorage?.getItem(ENABLED_PREFIX + id) ?? 'true') !== 'false';
    } catch(e) {
      return true;
    }
  },

  setEnabled(id: string, enabled: boolean): void {
    try {
      globalThis.localStorage?.setItem(ENABLED_PREFIX + id, enabled ? 'true' : 'false');
    } catch(e) {}
    const record = this.getRecord(id);
    if(record) {
      record.enabled = enabled;
      record.isNew = false;
      this.privatePutRecord(record);
    }
  },

  clearNewBadge(id: string): void {
    const record = this.getRecord(id);
    if(record?.isNew) {
      record.isNew = false;
      this.privatePutRecord(record);
    }
  },

  /** Removes the record, the payload, the grants, the level and the settings. */
  uninstall(id: string): void {
    const records = this.getRecords().filter((r) => r.id !== id);
    writeJSON(RECORDS_KEY, records);
    try {
      globalThis.localStorage?.removeItem(PAYLOAD_PREFIX + id);
      globalThis.localStorage?.removeItem(ENABLED_PREFIX + id);
      globalThis.localStorage?.removeItem(SETTINGS_PREFIX + id);
      globalThis.localStorage?.removeItem(WATCHDOG_STRIKES_PREFIX + id);
    } catch(e) {}
    permissionStorage.clear(id);
    trustLevel.clear(id);
    resetDenialLog(id);
  },

  // * ── per-plugin settings (the facade's store) ─────────────────────────────

  getSettings(id: string): Record<string, unknown> {
    return readJSON<Record<string, unknown>>(SETTINGS_PREFIX + id) ?? {};
  },

  setSetting(id: string, key: string, value: unknown): void {
    const settings = this.getSettings(id);
    settings[key] = value;
    writeJSON(SETTINGS_PREFIX + id, settings);
  },

  // * ── the watchdog: loading crashes strike, the third trips safe mode ──────

  reportCrash(id: string): void {
    let strikes = 0;
    try {
      strikes = parseInt(globalThis.localStorage?.getItem(WATCHDOG_STRIKES_PREFIX + id) ?? '0', 10) || 0;
      globalThis.localStorage?.setItem(WATCHDOG_STRIKES_PREFIX + id, String(strikes + 1));
    } catch(e) {}
    log.error(`plugin ${id} crashed loading (strike ${strikes + 1})`);
    if(strikes + 1 >= WATCHDOG_STRIKES_LIMIT) {
      log.error('tripping safe mode');
      this.setSafeMode(true);
      try {
        globalThis.localStorage?.setItem(PLUGINS_SAFE_MODE_AUTO_KEY, 'true');
      } catch(e) {}
    }
  },

  clearStrikes(id: string): void {
    try {
      globalThis.localStorage?.setItem(WATCHDOG_STRIKES_PREFIX + id, '0');
    } catch(e) {}
  }
};

/** The permission set shown at install time: what the plugin declares, cleaned. */
export const declaredPermissionsOf = (record: PluginRecord): string[] =>
  record.permissions_declared ? record.permissions : [PERMISSION_UI];

const MAX_ARCHIVE_ENTRIES = 256;
const MAX_ARCHIVE_UNCOMPRESSED_BYTES = 10 * 1024 * 1024;
const PREFERRED_JS_ENTRIES = ['index.js', 'main.js', 'plugin.js'];

const isZipBytes = (bytes: Uint8Array): boolean =>
  bytes.length >= 4 &&
  bytes[0] === 0x50 &&
  bytes[1] === 0x4b &&
  (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
  (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08);

const synthesizeManifestHeader = (manifest: Record<string, unknown>): string => {
  const lines: string[] = [];
  const mapping: ReadonlyArray<readonly [string, string]> = [
    ['id', '__id__'],
    ['name', '__name__'],
    ['version', '__version__'],
    ['author', '__author__'],
    ['description', '__description__']
  ];
  for(const [jsonKey, dunderKey] of mapping) {
    if(typeof manifest[jsonKey] === 'string' && manifest[jsonKey]) {
      lines.push(`${dunderKey} = ${JSON.stringify(manifest[jsonKey])}`);
    }
  }
  if(Array.isArray(manifest.permissions)) {
    const perms = manifest.permissions.filter((p): p is string => typeof p === 'string');
    if(perms.length) lines.push(`__permissions__ = ${JSON.stringify(perms)}`);
  }
  const depsRaw = manifest.requires ?? manifest.dependencies ?? manifest.requirements;
  if(Array.isArray(depsRaw)) {
    const deps = depsRaw.filter((d): d is string => typeof d === 'string' && d.trim().length > 0);
    if(deps.length) lines.push(`__requirements__ = ${JSON.stringify(deps)}`);
  } else if(typeof depsRaw === 'string' && depsRaw.trim().length > 0) {
    lines.push(`__requirements__ = ${JSON.stringify(depsRaw.trim())}`);
  }
  return lines.length ? `${lines.join('\n')}\n` : '';
};

/**
 * Extracts a plugin source from a plain text file or a `.elyx` / `.eaf` / `.zip`
 * archive using `fflate`. Archives containing only Python/DEX/native binaries
 * with no JavaScript entry point are reported honestly as unsupported.
 */
export const extractPluginArchive = (
  fileName: string,
  bytes: Uint8Array
): {ok: boolean, fileName?: string, source?: string, error?: string} => {
  if(!isZipBytes(bytes)) {
    return {ok: true, fileName, source: strFromU8(bytes)};
  }

  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes);
  } catch(e) {
    return {ok: false, error: 'Failed to unpack plugin archive'};
  }

  const names = Object.keys(entries).filter((name) => !name.endsWith('/') && !name.startsWith('__MACOSX/'));
  if(names.length > MAX_ARCHIVE_ENTRIES) {
    return {ok: false, error: 'Archive contains too many files'};
  }

  let totalBytes = 0;
  for(const name of names) {
    totalBytes += entries[name].byteLength;
    if(totalBytes > MAX_ARCHIVE_UNCOMPRESSED_BYTES) {
      return {ok: false, error: 'Archive exceeds 10 MB uncompressed limit'};
    }
  }

  const jsNames = names.filter((name) => name.toLowerCase().endsWith('.js'));
  if(jsNames.length) {
    let chosen = jsNames[0];
    for(const preferred of PREFERRED_JS_ENTRIES) {
      const exact = jsNames.find((name) => name.toLowerCase().split('/').pop() === preferred);
      if(exact) {
        chosen = exact;
        break;
      }
    }

    let source = strFromU8(entries[chosen]);
    const manifestName = names.find((name) => name.toLowerCase().split('/').pop() === 'manifest.json');
    if(manifestName && !/^__id__\s*=/m.test(source)) {
      try {
        const parsed = JSON.parse(strFromU8(entries[manifestName]));
        if(parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          source = synthesizeManifestHeader(parsed as Record<string, unknown>) + source;
        }
      } catch(e) {
        // Ignore malformed manifest.json and let readPluginMetadata validate the JS file.
      }
    }

    return {ok: true, fileName: chosen.split('/').pop() || chosen, source};
  }

  const hasAndroidOnlyPayload = names.some((name) => {
    const lower = name.toLowerCase();
    return lower.endsWith('.py') || lower.endsWith('.plugin') || lower.endsWith('.dex') || lower.endsWith('.so');
  });
  if(hasAndroidOnlyPayload) {
    return {
      ok: false,
      error: 'Archive contains only Android Python/DEX payload with no JavaScript entry point (unsupported in browser).'
    };
  }

  return {ok: false, error: 'Archive contains no supported plugin entry point.'};
};
