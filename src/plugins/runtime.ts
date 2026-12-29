/**
 * The plugin runtime — the web face of the `elyx_runtime` facade. Plugins are
 * plain JS speaking the contract's names (base_plugin, on_app_event,
 * create_settings, ui/alert, ui/bulletin, plugin settings); every surface
 * passes the permission check, the way the Android SDK's gates do. The
 * documented web extension points here: app events, the message context menu,
 * bulletins and alerts, and the per-plugin settings store.
 */
import {
  ALL_PERMISSIONS,
  checkPermission
} from './permissions';
import type {PluginPermission} from './permissions';
import {
  ENGINE_JS,
  ENGINE_PYTHON,
  pluginsManager
} from './manager';
import type {PluginRecord} from './manager';
import {logger} from '@lib/logger';
import rootScope from '@lib/rootScope';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import {
  pluginHooks,
  type ContextMenuContext,
  type ContextMenuHook,
  type DialogRowRenderHook,
  type MessageRenderHook,
  type OutgoingMessageHook
} from './hooks';
import {runInPluginExecution} from '@lib/security/sensitiveRequestConfirmation';

const log = logger('plugins');

/**
 * Android JNI / Java reflection hooks do not exist in the browser.
 * Returned honestly by `elyx.hook_utils` so plugins never assume they ran.
 */
export const NATIVE_HOOKS_UNSUPPORTED_REASON =
  'Android JNI, Java reflection, and Xposed method hooks are unsupported in the browser.';

export type MenuItemData = {
  icon?: string,
  text: string,
  onClick: () => void,
  /** destructive items render red, like the Android menu's red option */
  red?: boolean
};

export type AppEventName = 'START' | 'STOP' | 'PAUSE' | 'RESUME';

type PluginInstance = {
  record: PluginRecord,
  settingsModels: unknown[],
  menuItems: MenuItemData[],
  eventHandlers: Map<AppEventName, Set<() => void>>,
  /** The `onPluginUnload` callbacks THIS instance registered — unloading one plugin must not fire another's. */
  unloadCallbacks: Set<() => void>
};

const instances = new Map<string, PluginInstance>();

const notifyMenuChange = (): void => {
  for(const callback of menuChangeListeners) callback();
};

const menuChangeListeners = new Set<() => void>();

/** The object handed to a plugin's code as `elyx`. */
const buildFacade = (instance: PluginInstance) => {
  const id = instance.record.id;
  const gate = (perm: PluginPermission): boolean => checkPermission(id, perm);

  return {
    base_plugin: {
      /** `create_settings()` returns the settings model the hub renders. */
      createSettings(models: unknown[]): void {
        instance.settingsModels = Array.isArray(models) ? models : [];
      },
      onPluginLoad(callback: () => void): void {
        if(gate('ui')) setTimeout(() => runInPluginExecution(callback), 0);
      },
      onPluginUnload(callback: () => void): void {
        if(gate('ui')) instance.unloadCallbacks.add(() => runInPluginExecution(callback));
      }
    },

    onAppEvent(event: AppEventName, callback: () => void): void {
      if(!gate('messages.read')) return;
      let set = instance.eventHandlers.get(event);
      if(!set) instance.eventHandlers.set(event, set = new Set());
      set.add(() => runInPluginExecution(callback));
    },

    menu: {
      /** A message context-menu item; `ui` covers it, like on Android. */
      add(item: MenuItemData): void {
        if(!gate('ui') || !item || typeof item.text !== 'string' || typeof item.onClick !== 'function') {
          return;
        }
        const origOnClick = item.onClick;
        instance.menuItems.push({...item, onClick: () => runInPluginExecution(origOnClick)});
        notifyMenuChange();
      },
      clear(): void {
        instance.menuItems = [];
        notifyMenuChange();
      }
    },

    ui: {
      /** `ui/alert` — native confirmationPopup dialog gated by `ui`. */
      alert(text: string, options?: {title?: string, onConfirm?: () => void, onCancel?: () => void}): void {
        if(!gate('ui')) return;
        const managers = bindManagersToSession(rootScope.managers);
        void import('@components/confirmationPopup').then(({default: confirmationPopup}) => {
          confirmationPopup({
            managers,
            title: options?.title,
            descriptionRaw: String(text ?? ''),
            button: {langKey: 'OK'}
          }).then(() => {
            if(options?.onConfirm) runInPluginExecution(options.onConfirm);
          }).catch(() => {
            if(options?.onCancel) runInPluginExecution(options.onCancel);
          });
        });
      },
      /** `ui/bulletin` — native toastNew bulletin gated by `ui`. */
      bulletin(text: string): void {
        if(!gate('ui')) return;
        void import('@components/toast').then(({toastNew}) => {
          toastNew({
            langPackKey: 'Exterayond.Plugins.Bulletin',
            langPackArguments: [String(text ?? '')]
          });
        });
      }
    },

    /** Typed browser extension-point hooks, each gated by its permission. */
    hooks: {
      onMessageRender(callback: MessageRenderHook): (() => void) | undefined {
        if(!gate('messages.read') || typeof callback !== 'function') return undefined;
        return pluginHooks.onMessageRender(id, (ctx) => runInPluginExecution(() => callback(ctx)));
      },
      onDialogRowRender(callback: DialogRowRenderHook): (() => void) | undefined {
        if(!gate('messages.read') || typeof callback !== 'function') return undefined;
        return pluginHooks.onDialogRowRender(id, (ctx) => runInPluginExecution(() => callback(ctx)));
      },
      onOutgoingMessage(callback: OutgoingMessageHook): (() => void) | undefined {
        if(!gate('messages.send') || typeof callback !== 'function') return undefined;
        return pluginHooks.onOutgoingMessage(id, (ctx) => runInPluginExecution(() => callback(ctx)));
      },
      onContextMenu(callback: ContextMenuHook): (() => void) | undefined {
        if(!gate('ui') || typeof callback !== 'function') return undefined;
        return pluginHooks.onContextMenu(id, (ctx) => runInPluginExecution(() => {
          const result = callback(ctx);
          if(!result) return result;
          const wrapItem = (item: MenuItemData) => (
            item && typeof item.onClick === 'function' ?
              {...item, onClick: () => runInPluginExecution(item.onClick)} :
              item
          );
          return Array.isArray(result) ? result.map(wrapItem) : wrapItem(result);
        }));
      }
    },

    /**
     * Honest browser surface for Android `hook_utils`: Java/JNI/reflection
     * hooks cannot run in a browser and always report unsupported.
     */
    hook_utils: {
      isSupported: false,
      unsupportedReason: NATIVE_HOOKS_UNSUPPORTED_REASON,
      findClass(): null {
        log.warn(`${id}: findClass is unsupported — ${NATIVE_HOOKS_UNSUPPORTED_REASON}`);
        return null;
      },
      hookMethod(): {ok: false, supported: false, reason: string} {
        log.warn(`${id}: hookMethod is unsupported — ${NATIVE_HOOKS_UNSUPPORTED_REASON}`);
        return {ok: false, supported: false, reason: NATIVE_HOOKS_UNSUPPORTED_REASON};
      }
    },

    settings: {
      get(key: string): unknown {
        return pluginsManager.getSettings(id)[key];
      },
      set(key: string, value: unknown): void {
        pluginsManager.setSetting(id, key, value);
      }
    },

    network: {
      /** `send_request` — fetch under the plugin's network permission. */
      async request(url: string, options?: RequestInit): Promise<Response | undefined> {
        if(!gate('network')) return undefined;
        try {
          return await fetch(url, options);
        } catch(e) {
          log.error(`request failed for ${id}`, e);
          return undefined;
        }
      }
    }
  };
};

const dispatchEvent = (event: AppEventName): void => {
  for(const instance of instances.values()) {
    instance.eventHandlers.get(event)?.forEach((callback) => {
      try {
        callback();
      } catch(e) {
        log.error(`event handler failed for ${instance.record.id}`, e);
      }
    });
  }
};

export const pluginsRuntime = {
  /** Whether the plugin can load at all: global switch, safe mode, record. */
  canLoad(record: PluginRecord): boolean {
    if(!pluginsManager.isGloballyEnabled()) return false;
    if(pluginsManager.isSafeMode()) return false;
    if(!pluginsManager.isEnabled(record.id)) return false;
    if(record.engine !== ENGINE_JS) return false;
    return true;
  },

  load(id: string): {ok: boolean, error?: string} {
    const record = pluginsManager.getRecord(id);
    if(!record) return {ok: false, error: 'not installed'};
    if(record.engine === ENGINE_PYTHON) {
      return {ok: false, error: record.unsupportedReason ?? 'unsupported engine'};
    }
    if(!this.canLoad(record)) {
      return {ok: false, error: pluginsManager.isSafeMode() ? 'safe mode' : 'disabled'};
    }

    const payload = pluginsManager.getPayload(id);
    if(payload === null) return {ok: false, error: 'no payload'};

    const instance: PluginInstance = {
      record,
      settingsModels: [],
      menuItems: [],
      eventHandlers: new Map(),
      unloadCallbacks: new Set()
    };

    // * a reload over a loaded instance replaces it — the old one's unload
    // * callbacks fire first, or their closures leak
    this.unload(id);

    try {
      // * the same honest boundary as the Android SDK: same process, visible
      // * intentions, no wall against a hostile author. The dunder metadata
      // * block stays in the payload (it is ordinary assignment syntax); make
      // * the assignments declarations so strict mode keeps them legal
      const code = `"use strict";\n${payload.replace(/^(__(\w+)__\s*=)/gm, 'var $1')}`;
      const factory = new Function('elyx', code);
      runInPluginExecution(() => factory(buildFacade(instance)));
      instances.set(id, instance);
      pluginsManager.clearStrikes(id);
      notifyMenuChange();
      return {ok: true};
    } catch(e) {
      const error = (e as Error)?.message ?? String(e);
      log.error(`load failed for ${id}`, e);
      pluginsManager.reportCrash(id);
      return {ok: false, error};
    }
  },

  unload(id: string): void {
    const instance = instances.get(id);
    if(!instance) return;
    instance.menuItems = [];
    instance.eventHandlers.clear();
    pluginHooks.clearPlugin(id);
    instances.delete(id);
    // * only the unloaded plugin's own callbacks — a global set fired every
    // * other plugin's unload too (and destroyed them)
    instance.unloadCallbacks.forEach((callback) => {
      try {
        callback();
      } catch(e) {}
    });
    instance.unloadCallbacks.clear();
    notifyMenuChange();
  },

  /** Reloads every enabled JS plugin (the boot path and safe-mode recovery). */
  loadAll(): void {
    for(const record of pluginsManager.getRecords()) {
      if(record.engine !== ENGINE_JS) continue;
      const result = this.load(record.id);
      if(!result.ok) {
        log.warn(`not loaded: ${record.id} (${result.error})`);
      }
    }
  },

  getInstance(id: string): PluginInstance | undefined {
    return instances.get(id);
  },

  getSettingsModels(id: string): unknown[] {
    return instances.get(id)?.settingsModels ?? [];
  },

  /**
   * The message context menu's extension point: the items of every loaded
   * plugin with the `ui` permission, in install order.
   */
  menuItemsFor(ctx?: ContextMenuContext): MenuItemData[] {
    const items: MenuItemData[] = [];
    for(const instance of instances.values()) {
      items.push(...instance.menuItems);
    }
    items.push(...pluginHooks.emitContextMenu(ctx));

    return items;
  },

  onMenuChange(callback: () => void): () => void {
    menuChangeListeners.add(callback);
    return () => menuChangeListeners.delete(callback);
  },

  appEvent(event: AppEventName): void {
    dispatchEvent(event);
  },

  /** The permission keys, re-exported for the install dialog. */
  ALL_PERMISSIONS,

  /** Typed browser hook registries. */
  hooks: pluginHooks
};

export {pluginHooks};

// * a self-accepting module, like the other singletons: an edit hot-updates it
// * (the boot loads it for the plugins' start), instead of reloading the page
if(import.meta.hot) import.meta.hot.accept();
