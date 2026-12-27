import {createSignal} from 'solid-js';
import {exterayondSettings} from '@stores/exterayondSettings';

const [privacyTitleOverride, setPrivacyTitleOverrideSignal] = createSignal(false);

const NEUTRAL_FAVICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" rx="6" fill="#6b7280"/><path d="M10 12h12M10 16h12M10 20h7" stroke="#f3f4f6" stroke-width="2" stroke-linecap="round"/></svg>';
const NEUTRAL_FAVICON_DATA_URL = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(NEUTRAL_FAVICON_SVG);

let externalPresenceSync: ((unreadCount?: number) => void) | undefined;

export function setPrivacyTitleOverride(active: boolean): void {
  setPrivacyTitleOverrideSignal(active);
  externalPresenceSync?.();
}

export function isPrivacyTitleOverrideActive(): boolean {
  return privacyTitleOverride();
}

export function isPrivacyTitleActive(): boolean {
  return privacyTitleOverride() || exterayondSettings.OEDesktopPrivacyTabTitle;
}

export function getPrivacyTabTitle(): string {
  const custom = exterayondSettings.OEDesktopPrivacyTabTitleText?.trim();
  return custom || 'Document';
}

export function getNeutralPrivacyFaviconDataUrl(): string {
  return NEUTRAL_FAVICON_DATA_URL;
}

export function renderUnreadFaviconDataUrl(count: number, fontFamily = 'sans-serif'): string {
  const canvas = document.createElement('canvas');
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  canvas.width = 32 * dpr;
  canvas.height = canvas.width;

  const ctx = canvas.getContext('2d');
  if(!ctx) return NEUTRAL_FAVICON_DATA_URL;

  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, canvas.width / 2, 0, 2 * Math.PI, false);
  ctx.fillStyle = '#3390ec';
  ctx.fill();

  let fontSize = 24;
  let str = '' + count;
  if(count < 10) {
    fontSize = 22;
  } else if(count < 100) {
    fontSize = 20;
  } else {
    str = '99+';
    fontSize = 16;
  }

  fontSize *= dpr;

  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'white';
  ctx.fillText(str, canvas.width / 2, canvas.height * 0.5625);

  return canvas.toDataURL();
}

export function registerDesktopPresenceSync(fn: (unreadCount?: number) => void): void {
  externalPresenceSync = fn;
}

export function syncDesktopTabPresence(unreadCount?: number): void {
  externalPresenceSync?.(unreadCount);
}
