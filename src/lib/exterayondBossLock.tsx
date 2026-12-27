import {createEffect, createRoot, createSignal} from 'solid-js';
import {render} from 'solid-js/web';
import {hotEffect} from '@helpers/hotModule';
import {addShortcutListener} from '@helpers/shortcutListener';
import {exterayondSettings} from '@stores/exterayondSettings';
import {setPrivacyTitleOverride} from '@lib/exterayondDesktopPresence';
import {getOverlayRoot} from '@helpers/appWindow';

const BOSS_LOCK_PIN_STORAGE_KEY = 'exterayond_boss_lock_pin';
const ACTIVITY_THROTTLE_MS = 1000;
const IDLE_CHECK_INTERVAL_MS = 10_000;

interface StoredPinRecord {
  saltHex: string;
  hashHex: string;
}

const [bossLocked, setBossLockedSignal] = createSignal(false);
const [hasBossPinSignal, setHasBossPinSignal] = createSignal(readStoredPin() !== undefined);

let lastActivityAt = Date.now();
let lastActivityRecordedAt = 0;
let idleTimer: ReturnType<typeof setInterval> | undefined;
let overlayDispose: (() => void) | undefined;
let overlayContainer: HTMLElement | undefined;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for(let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function readStoredPin(): StoredPinRecord | undefined {
  try {
    const raw = globalThis.localStorage?.getItem(BOSS_LOCK_PIN_STORAGE_KEY);
    if(!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<StoredPinRecord>;
    if(typeof parsed.saltHex === 'string' && typeof parsed.hashHex === 'string' && parsed.saltHex && parsed.hashHex) {
      return {saltHex: parsed.saltHex, hashHex: parsed.hashHex};
    }
  } catch{}
  return undefined;
}

async function computePinHash(pin: string, salt: Uint8Array): Promise<string> {
  const encoder = new TextEncoder();
  const pinBytes = encoder.encode(pin);
  const input = new Uint8Array(salt.byteLength + pinBytes.byteLength);
  input.set(salt, 0);
  input.set(pinBytes, salt.byteLength);
  const digest = await crypto.subtle.digest('SHA-256', input);
  return bytesToHex(new Uint8Array(digest));
}

export function isBossLocked(): boolean {
  return bossLocked();
}

export function hasBossLockPin(): boolean {
  return hasBossPinSignal();
}

export async function setBossLockPin(pin: string): Promise<void> {
  const trimmed = pin.trim();
  if(!trimmed) {
    clearBossLockPin();
    return;
  }
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const hashHex = await computePinHash(trimmed, salt);
  const record: StoredPinRecord = {
    saltHex: bytesToHex(salt),
    hashHex
  };
  globalThis.localStorage?.setItem(BOSS_LOCK_PIN_STORAGE_KEY, JSON.stringify(record));
  setHasBossPinSignal(true);
}

export function clearBossLockPin(): void {
  try {
    globalThis.localStorage?.removeItem(BOSS_LOCK_PIN_STORAGE_KEY);
  } catch{}
  setHasBossPinSignal(false);
}

export async function verifyBossLockPin(pin: string): Promise<boolean> {
  const record = readStoredPin();
  if(!record) return true;
  const computed = await computePinHash(pin.trim(), hexToBytes(record.saltHex));
  return computed === record.hashHex;
}

async function mountOverlay(): Promise<void> {
  if(overlayContainer || typeof document === 'undefined') return;
  const {default: ExterayondBossLockOverlay} = await import('@components/exterayondBossLockOverlay');
  if(!bossLocked() || overlayContainer) return;
  const container = document.createElement('div');
  container.id = 'exterayond-boss-lock-root';
  getOverlayRoot().append(container);
  overlayContainer = container;
  overlayDispose = render(() => <ExterayondBossLockOverlay />, container);
}

function unmountOverlay(): void {
  overlayDispose?.();
  overlayDispose = undefined;
  overlayContainer?.remove();
  overlayContainer = undefined;
}

export function lockBossScreen(): void {
  if(bossLocked()) return;
  setBossLockedSignal(true);
  setPrivacyTitleOverride(true);
  void mountOverlay();
}

export async function unlockBossScreen(pin?: string): Promise<boolean> {
  if(!bossLocked()) return true;
  if(hasBossLockPin()) {
    const ok = await verifyBossLockPin(pin || '');
    if(!ok) return false;
  }
  lastActivityAt = Date.now();
  setBossLockedSignal(false);
  setPrivacyTitleOverride(false);
  unmountOverlay();
  return true;
}

export function toggleBossLock(): void {
  if(bossLocked()) {
    if(!hasBossLockPin()) {
      void unlockBossScreen();
    }
  } else {
    lockBossScreen();
  }
}

function recordActivity(): void {
  const now = Date.now();
  if(now - lastActivityRecordedAt < ACTIVITY_THROTTLE_MS) return;
  lastActivityRecordedAt = now;
  lastActivityAt = now;
}

function syncIdleTimer(): void {
  if(idleTimer !== undefined) {
    clearInterval(idleTimer);
    idleTimer = undefined;
  }
  const minutes = exterayondSettings.OEDesktopBossKeyIdleMinutes;
  if(!exterayondSettings.OEDesktopBossKeyEnabled || !minutes || minutes <= 0) {
    return;
  }
  const thresholdMs = minutes * 60_000;
  idleTimer = setInterval(() => {
    if(bossLocked()) return;
    if(Date.now() - lastActivityAt >= thresholdMs) {
      lockBossScreen();
    }
  }, IDLE_CHECK_INTERVAL_MS);
}

if(typeof document !== 'undefined') {
  hotEffect(import.meta.hot, () => createRoot((dispose) => {
    const events: (keyof DocumentEventMap)[] = ['mousemove', 'keydown', 'pointerdown', 'wheel'];
    for(const eventName of events) {
      document.addEventListener(eventName, recordActivity, {passive: true, capture: true});
    }

    const cleanupShortcut = addShortcutListener(['mod+shift+l'], (_, event) => {
      if(!exterayondSettings.OEDesktopBossKeyEnabled) return;
      event.preventDefault();
      event.stopPropagation();
      toggleBossLock();
    }, false);

    createEffect(() => {
      exterayondSettings.OEDesktopBossKeyEnabled;
      exterayondSettings.OEDesktopBossKeyIdleMinutes;
      syncIdleTimer();
    });

    return () => {
      for(const eventName of events) {
        document.removeEventListener(eventName, recordActivity, true);
      }
      cleanupShortcut();
      if(idleTimer !== undefined) {
        clearInterval(idleTimer);
        idleTimer = undefined;
      }
      dispose();
    };
  }));
}

if(import.meta.hot) import.meta.hot.accept();
