import {parse} from 'css-tree';
import {createEffect, createRoot} from 'solid-js';
import {hotEffect} from '@helpers/hotModule';
import {exterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';
import {toastNew} from '@components/toast';

export const USER_CSS_STORAGE_KEY = 'exterayond_user_css';
export const USER_CSS_STYLE_ID = 'exterayond-user-css';
export const USER_CSS_MAX_BYTES = 256 * 1024;

export interface UserCssValidationResult {
  valid: boolean;
  error?: {
    message: string;
    line?: number;
    column?: number;
  };
}

export interface UserCssPreset {
  id: string;
  labelKey: string;
  css: string;
}

export const USER_CSS_PRESETS: UserCssPreset[] = [
  {
    id: 'translucent-wm',
    labelKey: 'Exterayond.UserCss.Preset.TranslucentWm',
    css: `/* Translucent WM Blur preset */
body.page-chats {
  background: transparent !important;
}

#column-left,
#column-right,
.topbar,
.chat-input-container {
  backdrop-filter: blur(18px) saturate(1.2);
  -webkit-backdrop-filter: blur(18px) saturate(1.2);
}

#column-left {
  background: color-mix(in srgb, var(--surface-color) 78%, transparent) !important;
}
`
  },
  {
    id: 'ultra-compact-sidebar',
    labelKey: 'Exterayond.UserCss.Preset.CompactSidebar',
    css: `/* Ultra-Compact Sidebar preset */
#column-left .chatlist-chat {
  min-height: 44px !important;
  padding: 2px 8px !important;
}

#column-left .dialog-avatar {
  width: 34px !important;
  height: 34px !important;
}

#column-left .row-subtitle {
  font-size: 0.78rem !important;
}
`
  },
  {
    id: 'hidden-scrollbars',
    labelKey: 'Exterayond.UserCss.Preset.HiddenScrollbars',
    css: `/* Hidden Scrollbars preset */
.scrollable,
.scrollable-y,
.scrollable-x {
  scrollbar-width: none !important;
}

.scrollable::-webkit-scrollbar,
.scrollable-y::-webkit-scrollbar,
.scrollable-x::-webkit-scrollbar {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
}
`
  },
  {
    id: 'monospace-bubbles',
    labelKey: 'Exterayond.UserCss.Preset.MonospaceBubbles',
    css: `/* Monospace Message Bubbles preset */
.bubble-content .message,
.input-message-input {
  font-family: "JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace !important;
  font-size: 0.9em !important;
  letter-spacing: -0.01em;
}
`
  }
];

let safeCssToastShown = false;

export function isSafeCssMode(): boolean {
  if(typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('safecss') === '1' || params.get('safecss') === 'true';
  } catch{
    return false;
  }
}

export function getUserCss(): string {
  try {
    return globalThis.localStorage?.getItem(USER_CSS_STORAGE_KEY) || '';
  } catch{
    return '';
  }
}

export function validateUserCss(css: string): UserCssValidationResult {
  if(!css.trim()) {
    return {valid: true};
  }

  let firstError: UserCssValidationResult['error'];
  try {
    parse(css, {
      positions: true,
      onParseError(error) {
        if(!firstError) {
          firstError = {
            message: error.message,
            line: (error as {line?: number}).line,
            column: (error as {column?: number}).column
          };
        }
      }
    });
  } catch(err) {
    const e = err as {message?: string; line?: number; column?: number};
    return {
      valid: false,
      error: {
        message: e.message || 'Invalid CSS syntax',
        line: e.line,
        column: e.column
      }
    };
  }

  if(firstError) {
    return {valid: false, error: firstError};
  }

  return {valid: true};
}

export function applyUserCss(css: string = getUserCss(), enabled: boolean = exterayondSettings.OEDesktopUserCssEnabled): void {
  if(typeof document === 'undefined') return;

  const existing = document.getElementById(USER_CSS_STYLE_ID) as HTMLStyleElement | null;
  if(isSafeCssMode()) {
    existing?.remove();
    if(!safeCssToastShown) {
      safeCssToastShown = true;
      setTimeout(() => {
        try {
          toastNew({langPackKey: 'Exterayond.UserCss.SafeModeActive'});
        } catch{}
      }, 600);
    }
    return;
  }

  if(!enabled || !css.trim()) {
    existing?.remove();
    return;
  }

  let styleEl = existing;
  if(!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = USER_CSS_STYLE_ID;
    document.head.append(styleEl);
  }

  if(styleEl.textContent !== css) {
    styleEl.textContent = css;
  }
}

export function setUserCss(css: string): {ok: boolean; error?: string} {
  const byteLength = new TextEncoder().encode(css).byteLength;
  if(byteLength > USER_CSS_MAX_BYTES) {
    return {ok: false, error: `CSS exceeds maximum size (${Math.round(USER_CSS_MAX_BYTES / 1024)} KB).`};
  }

  try {
    if(css) {
      globalThis.localStorage?.setItem(USER_CSS_STORAGE_KEY, css);
    } else {
      globalThis.localStorage?.removeItem(USER_CSS_STORAGE_KEY);
    }
  } catch{
    return {ok: false, error: 'Could not save CSS to localStorage.'};
  }

  applyUserCss(css, exterayondSettings.OEDesktopUserCssEnabled);
  return {ok: true};
}

export function exportUserCssFile(css: string = getUserCss()): void {
  const blob = new Blob([css], {type: 'text/css;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'exterayond-user.css';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function importUserCssFile(): Promise<string | undefined> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.css,text/css,text/plain';
    input.onchange = async() => {
      const file = input.files?.[0];
      if(!file) {
        resolve(undefined);
        return;
      }
      try {
        resolve(await file.text());
      } catch{
        resolve(undefined);
      }
    };
    input.click();
  });
}

export function setUserCssEnabled(enabled: boolean): void {
  setExterayondSetting('OEDesktopUserCssEnabled', enabled);
  applyUserCss(getUserCss(), enabled);
}

if(typeof document !== 'undefined') {
  hotEffect(import.meta.hot, () => createRoot((dispose) => {
    createEffect(() => {
      applyUserCss(getUserCss(), exterayondSettings.OEDesktopUserCssEnabled);
    });
    return dispose;
  }));
}

if(import.meta.hot) import.meta.hot.accept();
