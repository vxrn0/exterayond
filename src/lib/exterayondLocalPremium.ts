/**
 * Client-side Local Premium preview state (`OEOtherLocalPremium`).
 *
 * Strictly local UI preview: stores an optional custom emoji status document ID,
 * an OKLCH-derived profile accent color (plus optional pattern document ID),
 * and the `tg://emoji?id=` local fallback preference. Never sends paid
 * Premium TL requests to Telegram servers.
 */
import {createSignal} from 'solid-js';
import {
  deriveMaterial3Palette,
  hexToOklch,
  normalizeHex,
  oklchToHex
} from '@lib/exterayondOklchPalette';

export interface LocalPremiumState {
  emojiStatusDocId: string;
  profileAccentHex: string;
  profilePatternDocId: string;
  emojiLinkFallback: boolean;
}

const STORAGE_KEY = 'exterayond-local-premium-v1';

const DEFAULT_STATE: LocalPremiumState = {
  emojiStatusDocId: '',
  profileAccentHex: '',
  profilePatternDocId: '',
  emojiLinkFallback: true
};

export interface OklchProfileSwatch {
  id: string;
  label: string;
  hex: string;
  l: number;
  c: number;
  h: number;
}

const SWATCH_SPECS: ReadonlyArray<readonly [id: string, label: string, l: number, c: number, h: number]> = [
  ['crimson', 'Crimson', 0.58, 0.21, 22],
  ['coral', 'Coral', 0.66, 0.18, 36],
  ['amber', 'Amber', 0.72, 0.17, 68],
  ['citrine', 'Citrine', 0.75, 0.16, 98],
  ['emerald', 'Emerald', 0.62, 0.17, 152],
  ['teal', 'Teal', 0.61, 0.14, 186],
  ['cyan', 'Cyan', 0.66, 0.13, 214],
  ['azure', 'Azure', 0.59, 0.17, 248],
  ['cobalt', 'Cobalt', 0.54, 0.19, 268],
  ['indigo', 'Indigo', 0.54, 0.19, 286],
  ['violet', 'Violet', 0.58, 0.20, 308],
  ['magenta', 'Magenta', 0.60, 0.21, 336],
  ['rose', 'Rose', 0.64, 0.19, 355],
  ['slate', 'Slate', 0.52, 0.04, 255],
  ['graphite', 'Graphite', 0.42, 0.02, 260],
  ['bronze', 'Bronze', 0.56, 0.11, 56]
];

export const OKLCH_PROFILE_SWATCHES: readonly OklchProfileSwatch[] = SWATCH_SPECS.map(([id, label, l, c, h]) => ({
  id,
  label,
  l,
  c,
  h,
  hex: oklchToHex(l, c, h)
}));

const sanitizeDocId = (raw: unknown): string => {
  if(typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return /^\d{1,24}$/.test(trimmed) ? trimmed : '';
};

const sanitizeHex = (raw: unknown): string => {
  if(typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if(!trimmed) return '';
  return /^#?[0-9a-fA-F]{6}$/.test(trimmed) ? normalizeHex(trimmed) : '';
};

const readState = (): LocalPremiumState => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if(!raw) return {...DEFAULT_STATE};
    const parsed = JSON.parse(raw) as Partial<LocalPremiumState>;
    if(!parsed || typeof parsed !== 'object') return {...DEFAULT_STATE};
    return {
      emojiStatusDocId: sanitizeDocId(parsed.emojiStatusDocId),
      profileAccentHex: sanitizeHex(parsed.profileAccentHex),
      profilePatternDocId: sanitizeDocId(parsed.profilePatternDocId),
      emojiLinkFallback: typeof parsed.emojiLinkFallback === 'boolean' ? parsed.emojiLinkFallback : true
    };
  } catch{
    return {...DEFAULT_STATE};
  }
};

const persistState = (state: LocalPremiumState): void => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch{
    // Keep in-memory state if storage is unavailable
  }
};

const [localPremiumState, setLocalPremiumSignal] = createSignal<LocalPremiumState>(readState());

export {localPremiumState};

export const updateLocalPremiumState = (patch: Partial<LocalPremiumState>): void => {
  const prev = localPremiumState();
  const next: LocalPremiumState = {
    emojiStatusDocId: patch.emojiStatusDocId !== undefined ? sanitizeDocId(patch.emojiStatusDocId) : prev.emojiStatusDocId,
    profileAccentHex: patch.profileAccentHex !== undefined ? sanitizeHex(patch.profileAccentHex) : prev.profileAccentHex,
    profilePatternDocId: patch.profilePatternDocId !== undefined ? sanitizeDocId(patch.profilePatternDocId) : prev.profilePatternDocId,
    emojiLinkFallback: patch.emojiLinkFallback !== undefined ? Boolean(patch.emojiLinkFallback) : prev.emojiLinkFallback
  };
  setLocalPremiumSignal(next);
  persistState(next);
};

export const resetLocalPremiumState = (): void => {
  const next = {...DEFAULT_STATE};
  setLocalPremiumSignal(next);
  persistState(next);
};

export const hexToColorInt = (hex: string): number => {
  const clean = normalizeHex(hex).slice(1);
  return parseInt(clean, 16) & 0xffffff;
};

/**
 * Computes two OKLCH-harmonized gradient colors (as 24-bit RGB ints expected
 * by Web K's `usePeerProfileAppearance`) from the selected profile accent hex.
 */
export const getLocalProfileBgColors = (
  isDark: boolean,
  seedHex: string = localPremiumState().profileAccentHex
): number[] | undefined => {
  const clean = sanitizeHex(seedHex);
  if(!clean) return undefined;

  const palette = deriveMaterial3Palette(clean, isDark, 'telemone');
  const seed = hexToOklch(clean);
  const topHex = isDark ?
    oklchToHex(Math.min(0.46, Math.max(0.32, seed.l * 0.65)), Math.min(0.18, seed.c * 0.95), seed.h) :
    oklchToHex(Math.min(0.70, Math.max(0.54, seed.l * 1.02)), Math.min(0.18, seed.c * 0.95), seed.h);
  const bottomHex = isDark ?
    oklchToHex(0.24, Math.min(0.14, seed.c * 0.72), (seed.h + 18) % 360) :
    palette.primary;

  return [hexToColorInt(topHex), hexToColorInt(bottomHex)];
};

/**
 * Parses `tg://emoji?id=<documentId>` deep links for the local fallback handler.
 */
export const parseTgEmojiLink = (href: string): string | undefined => {
  if(!href) return undefined;
  const match = /^tg:\/\/emoji\?(.+)$/i.exec(href.trim());
  if(!match) return undefined;
  try {
    const params = new URLSearchParams(match[1]);
    const id = params.get('id')?.trim();
    return id && /^\d{1,24}$/.test(id) ? id : undefined;
  } catch{
    return undefined;
  }
};

if(import.meta.hot) import.meta.hot.accept();
