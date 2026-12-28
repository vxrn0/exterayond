import {logger} from '@lib/logger';
import {hasEffectivePermission, type PluginPermission} from './permissions';

const log = logger('plugins:hooks');

export type PluginHookMenuItem = {
  icon?: string,
  text: string,
  onClick: () => void,
  red?: boolean
};

export interface MessageRenderContext {
  peerId: PeerId;
  mid: number;
  text?: string;
  element?: HTMLElement;
}

export interface DialogRowRenderContext {
  peerId: PeerId;
  title?: string;
  element?: HTMLElement;
}

export interface OutgoingMessageContext {
  peerId: PeerId;
  text: string;
  /** Plugins may set this to true to prevent sending (gated by `messages.send`). */
  cancel?: boolean;
}

export interface ContextMenuContext {
  peerId?: PeerId;
  mid?: number;
}

export type MessageRenderHook = (ctx: MessageRenderContext) => void;
export type DialogRowRenderHook = (ctx: DialogRowRenderContext) => void;
export type OutgoingMessageHook = (ctx: OutgoingMessageContext) => OutgoingMessageContext | void;
export type ContextMenuHook = (ctx: ContextMenuContext) => PluginHookMenuItem[] | PluginHookMenuItem | void;

type RegisteredHook<T> = {
  pluginId: string;
  permission: PluginPermission;
  handler: T;
};

class HookRegistry<T extends (...args: any[]) => any> {
  private entries: RegisteredHook<T>[] = [];

  register(pluginId: string, permission: PluginPermission, handler: T): () => void {
    const entry: RegisteredHook<T> = {pluginId, permission, handler};
    this.entries.push(entry);
    return () => {
      const idx = this.entries.indexOf(entry);
      if(idx >= 0) this.entries.splice(idx, 1);
    };
  }

  clearPlugin(pluginId: string): void {
    this.entries = this.entries.filter((entry) => entry.pluginId !== pluginId);
  }

  clearAll(): void {
    this.entries = [];
  }

  getActive(): RegisteredHook<T>[] {
    return this.entries.filter((entry) => hasEffectivePermission(entry.pluginId, entry.permission));
  }

  get size(): number {
    return this.entries.length;
  }
}

const messageRenderRegistry = new HookRegistry<MessageRenderHook>();
const dialogRowRenderRegistry = new HookRegistry<DialogRowRenderHook>();
const outgoingMessageRegistry = new HookRegistry<OutgoingMessageHook>();
const contextMenuRegistry = new HookRegistry<ContextMenuHook>();

export const pluginHooks = {
  onMessageRender(pluginId: string, handler: MessageRenderHook): () => void {
    return messageRenderRegistry.register(pluginId, 'messages.read', handler);
  },

  onDialogRowRender(pluginId: string, handler: DialogRowRenderHook): () => void {
    return dialogRowRenderRegistry.register(pluginId, 'messages.read', handler);
  },

  onOutgoingMessage(pluginId: string, handler: OutgoingMessageHook): () => void {
    return outgoingMessageRegistry.register(pluginId, 'messages.send', handler);
  },

  onContextMenu(pluginId: string, handler: ContextMenuHook): () => void {
    return contextMenuRegistry.register(pluginId, 'ui', handler);
  },

  emitMessageRender(ctx: MessageRenderContext): void {
    for(const entry of messageRenderRegistry.getActive()) {
      try {
        entry.handler(ctx);
      } catch(e) {
        log.error(`onMessageRender hook failed for ${entry.pluginId}`, e);
      }
    }
  },

  emitDialogRowRender(ctx: DialogRowRenderContext): void {
    for(const entry of dialogRowRenderRegistry.getActive()) {
      try {
        entry.handler(ctx);
      } catch(e) {
        log.error(`onDialogRowRender hook failed for ${entry.pluginId}`, e);
      }
    }
  },

  emitOutgoingMessage(ctx: OutgoingMessageContext): OutgoingMessageContext {
    let current = ctx;
    for(const entry of outgoingMessageRegistry.getActive()) {
      try {
        const result = entry.handler(current);
        if(result && typeof result === 'object') {
          current = result;
        }
        if(current.cancel) break;
      } catch(e) {
        log.error(`onOutgoingMessage hook failed for ${entry.pluginId}`, e);
      }
    }
    return current;
  },

  emitContextMenu(ctx: ContextMenuContext = {}): PluginHookMenuItem[] {
    const items: PluginHookMenuItem[] = [];
    for(const entry of contextMenuRegistry.getActive()) {
      try {
        const result = entry.handler(ctx);
        if(!result) continue;
        const list = Array.isArray(result) ? result : [result];
        for(const item of list) {
          if(item && typeof item.text === 'string' && typeof item.onClick === 'function') {
            items.push(item);
          }
        }
      } catch(e) {
        log.error(`onContextMenu hook failed for ${entry.pluginId}`, e);
      }
    }
    return items;
  },

  clearPlugin(pluginId: string): void {
    messageRenderRegistry.clearPlugin(pluginId);
    dialogRowRenderRegistry.clearPlugin(pluginId);
    outgoingMessageRegistry.clearPlugin(pluginId);
    contextMenuRegistry.clearPlugin(pluginId);
  },

  counts(): {
    messageRender: number;
    dialogRowRender: number;
    outgoingMessage: number;
    contextMenu: number;
  } {
    return {
      messageRender: messageRenderRegistry.size,
      dialogRowRender: dialogRowRenderRegistry.size,
      outgoingMessage: outgoingMessageRegistry.size,
      contextMenu: contextMenuRegistry.size
    };
  }
};

if(import.meta.hot) import.meta.hot.accept();
