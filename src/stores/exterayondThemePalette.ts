import {hexToRgb, hslaToRgba, rgbaToHsla} from '@helpers/color';
import themeController from '@helpers/themeController';
import customProperties from '@helpers/dom/customProperties';
import {hotListen} from '@helpers/hotModule';
import rootScope from '@lib/rootScope';
import type {WallPaper} from '@layer';
import {exterayondSettings} from '@stores/exterayondSettings';
import {
  contrastRatio,
  deriveMaterial3Palette,
  normalizeHex,
  type Material3Palette,
  type MonetStyle
} from '@lib/exterayondOklchPalette';

/**
 * The theme palette & Material You (Monet) engine (`THEME-01`).
 *
 * Uses perceptual OKLCH tonal derivation (`exterayondOklchPalette.ts`) for both
 * Dark and Light themes with WCAG 2.1 link/text contrast enforcement (`>= 4.5`).
 * Color Engine states:
 *   - `'stock'` — restores all captured inline values and removes M3 tokens (zero leaks)
 *   - `'material-dark'` — near-black Material surfaces tinted perceptually on dark themes
 *   - `'monet'` — full Material 3 tonal palette + accent/link/bubble tokens on dark & light themes
 */

export type ColorEngineMode = 'stock' | 'material-dark' | 'monet';

export const THEME_PALETTE_SURFACE_KEYS = [
  'surface-color',
  'background-color',
  'body-background-color',
  'message-background-color',
  'input-search-background-color',
  'border-color',
  'secondary-color'
] as const;

export const THEME_PALETTE_MONET_EXTRA_KEYS = [
  'secondary-text-color',
  'primary-color',
  'link-color',
  'message-out-background-color',
  'message-out-primary-color',
  'light-primary-color',
  'light-filled-primary-color',
  'dark-primary-color'
] as const;

export const THEME_PALETTE_ALL_KEYS = [
  ...THEME_PALETTE_SURFACE_KEYS,
  ...THEME_PALETTE_MONET_EXTRA_KEYS
] as const;

export const THEME_PALETTE_SURFACES: {[key in typeof THEME_PALETTE_SURFACE_KEYS[number]]: string} = {
  'surface-color': '#141414',
  'background-color': '#0d0d0d',
  'body-background-color': '#0d0d0d',
  'message-background-color': '#1c1c1e',
  'input-search-background-color': '#151517',
  'border-color': '#232326',
  'secondary-color': '#5a5d63'
};

/**
 * Resolves the effective Color Engine mode. Fixes the broken coupling where
 * `OEAppearancePaletteMode === 1` (Monet) did nothing if `OEAppearanceThemePalette` was false.
 */
export const getEffectiveColorEngine = (
  enabled: boolean | undefined,
  paletteMode = 0
): ColorEngineMode => {
  if(paletteMode === 1) return 'monet';
  if(enabled) return 'material-dark';
  return 'stock';
};

export const tintPaletteSurface = (surfaceHex: string, tintHex: string): string => {
  const [tr, tg, tb] = hexToRgb(tintHex);
  // * an achromatic source (a gray or black pick) carries no hue: the surface
  // * keeps its own instead of inheriting hue 0
  if(tr === tg && tg === tb) return surfaceHex;

  const source = rgbaToHsla(tr, tg, tb);
  const surface = rgbaToHsla(...hexToRgb(surfaceHex));
  if(source.s > 0) {
    const h = ((source.h % 360) + 360) % 360;
    const s = Math.min(surface.s + source.s * 0.4, 24);
    const [r, g, b] = hslaToRgba(h, s, surface.l, 1);
    return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('');
  }

  return surfaceHex;
};

export const resolveThemePaletteSurfaces = (
  enabled: boolean | undefined,
  isDark: boolean,
  tintHex: string | undefined,
  paletteMode = 0,
  monetStyle: MonetStyle = 'telemone'
): Record<string, string> | undefined => {
  const engine = getEffectiveColorEngine(enabled, paletteMode);
  if(engine === 'stock') return undefined;

  if(engine === 'monet') {
    const seed = normalizeHex(tintHex, '#6750a4');
    const m3 = deriveMaterial3Palette(seed, isDark, monetStyle);
    const [pr, pg, pb] = hexToRgb(m3.primary);
    return {
      'background-color': isDark ? m3.surfaceContainerLowest : m3.surfaceContainer,
      'body-background-color': isDark ? m3.surfaceContainerLowest : m3.surfaceContainerLow,
      'surface-color': isDark ? m3.surfaceContainer : m3.surfaceContainerLowest,
      'input-search-background-color': isDark ? m3.surfaceContainerHigh : m3.surfaceContainerLow,
      'message-background-color': isDark ? m3.surfaceContainerHigh : m3.surfaceContainerLowest,
      'border-color': m3.outlineVariant,
      'secondary-color': m3.outline,
      'secondary-text-color': m3.secondaryText,
      'primary-color': m3.primary,
      'link-color': m3.link,
      'message-out-background-color': m3.outBubbleBg,
      'message-out-primary-color': m3.outBubblePrimary,
      'light-primary-color': `rgba(${pr}, ${pg}, ${pb}, 0.12)`,
      'light-filled-primary-color': `rgba(${pr}, ${pg}, ${pb}, 0.18)`,
      'dark-primary-color': m3.primary
    };
  }

  if(!isDark) return undefined;
  if(!tintHex) return THEME_PALETTE_SURFACES;

  const out: Record<string, string> = {};
  for(const key of THEME_PALETTE_SURFACE_KEYS) {
    out[key] = tintPaletteSurface(THEME_PALETTE_SURFACES[key], tintHex);
  }
  return out;
};

const M3_TOKEN_ENTRIES = (m3: Material3Palette): Array<[string, string]> => [
  ['--oe-m3-surface-container-lowest', m3.surfaceContainerLowest],
  ['--oe-m3-surface-container-low', m3.surfaceContainerLow],
  ['--oe-m3-surface-container', m3.surfaceContainer],
  ['--oe-m3-surface-container-high', m3.surfaceContainerHigh],
  ['--oe-m3-surface-container-highest', m3.surfaceContainerHighest],
  ['--oe-m3-primary', m3.primary],
  ['--oe-m3-on-primary', m3.onPrimary],
  ['--oe-m3-primary-container', m3.primaryContainer],
  ['--oe-m3-on-primary-container', m3.onPrimaryContainer],
  ['--oe-m3-secondary-container', m3.secondaryContainer],
  ['--oe-m3-on-secondary-container', m3.onSecondaryContainer],
  ['--oe-m3-outline', m3.outline],
  ['--oe-m3-outline-variant', m3.outlineVariant]
];

const M3_TOKEN_NAMES = [
  '--oe-m3-surface-container-lowest',
  '--oe-m3-surface-container-low',
  '--oe-m3-surface-container',
  '--oe-m3-surface-container-high',
  '--oe-m3-surface-container-highest',
  '--oe-m3-primary',
  '--oe-m3-on-primary',
  '--oe-m3-primary-container',
  '--oe-m3-on-primary-container',
  '--oe-m3-secondary-container',
  '--oe-m3-on-secondary-container',
  '--oe-m3-outline',
  '--oe-m3-outline-variant'
];

const foreignInline = new Map<string, {value: string, rgb: string}>();
const appliedInline = new Map<string, {value: string, rgb: string}>();

const isHexColor = (value: string): boolean => /^#[0-9a-fA-F]{6}$/.test(value);

export const applyThemePalette = (
  enabled: boolean | undefined,
  isDark: boolean,
  tintHex: string | undefined,
  element: HTMLElement = document.documentElement,
  paletteMode = 0,
  monetStyle: MonetStyle = 'telemone'
): void => {
  for(const [key, applied] of appliedInline) {
    const foreign = foreignInline.get(key);
    if(!foreign) continue;
    if(element.style.getPropertyValue('--' + key) === applied.value) {
      if(foreign.value) element.style.setProperty('--' + key, foreign.value);
      else element.style.removeProperty('--' + key);
    }
    if(applied.rgb && element.style.getPropertyValue('--' + key + '-rgb') === applied.rgb) {
      if(foreign.rgb) element.style.setProperty('--' + key + '-rgb', foreign.rgb);
      else element.style.removeProperty('--' + key + '-rgb');
    }
  }

  foreignInline.clear();
  appliedInline.clear();
  for(const token of M3_TOKEN_NAMES) {
    element.style.removeProperty(token);
  }

  const engine = getEffectiveColorEngine(enabled, paletteMode);
  element.classList.toggle('oe-monet-active', engine === 'monet');

  const values = resolveThemePaletteSurfaces(enabled, isDark, tintHex, paletteMode, monetStyle);
  if(!values) {
    return;
  }

  for(const [key, value] of Object.entries(values)) {
    foreignInline.set(key, {
      value: element.style.getPropertyValue('--' + key),
      rgb: element.style.getPropertyValue('--' + key + '-rgb')
    });
    const rgb = isHexColor(value) ? hexToRgb(value).join(',') : '';
    appliedInline.set(key, {value, rgb});
    element.style.setProperty('--' + key, value);
    if(rgb) {
      element.style.setProperty('--' + key + '-rgb', rgb);
    }
  }

  if(engine === 'monet') {
    const m3 = deriveMaterial3Palette(normalizeHex(tintHex, '#6750a4'), isDark, monetStyle);
    for(const [token, tokenVal] of M3_TOKEN_ENTRIES(m3)) {
      element.style.setProperty(token, tokenVal);
    }
  }
};

export const resolvePaletteTintSource = (
  wallPaper: WallPaper | undefined,
  accentColor: number | undefined,
  wallpaperDerivedHex: string | undefined = undefined,
  accentIsExplicitPick = false,
  seedSource = 0,
  customSeedHex = ''
): string | undefined => {
  const accentHex = accentColor !== undefined ?
    '#' + ((accentColor >>> 0) & 0xffffff).toString(16).padStart(6, '0') :
    undefined;
  const wallBgHex = wallPaper?._ === 'wallPaperNoFile' && typeof wallPaper.settings?.background_color === 'number' ?
    '#' + ((wallPaper.settings.background_color >>> 0) & 0xffffff).toString(16).padStart(6, '0') :
    undefined;

  // Explicit seed source selector (THEME-01):
  //   0 = Auto (wallBgHex > explicitAccent > wallpaperDerivedHex > accentHex)
  //   1 = Accent
  //   2 = Wallpaper
  //   3 = Custom
  if(seedSource === 3 && isHexColor(customSeedHex.trim())) {
    return customSeedHex.trim().toLowerCase();
  }
  if(seedSource === 2) {
    return wallBgHex ?? wallpaperDerivedHex ?? accentHex;
  }
  if(seedSource === 1 && accentHex) {
    return accentHex;
  }

  if(wallBgHex) return wallBgHex;
  if(accentHex && accentIsExplicitPick) return accentHex;
  if(wallpaperDerivedHex) return wallpaperDerivedHex;
  return accentHex;
};

let wallpaperDerivedTint: {key: string, hex: string} | undefined;

export const paletteTintSource = (): string | undefined => {
  try {
    const theme = themeController.getTheme();
    const settings = themeController.getThemeSettings(theme);
    const wallPaper = settings?.wallpaper as WallPaper | undefined;
    const derivedKey = wallPaper ? '' + (wallPaper as WallPaper.wallPaper).id : undefined;
    const derived = wallpaperDerivedTint && wallpaperDerivedTint.key === derivedKey ?
      wallpaperDerivedTint.hex :
      undefined;
    const accentIsPick = String((theme as {id?: unknown})?.id ?? '').startsWith('preset:');
    return resolvePaletteTintSource(
      wallPaper,
      settings?.accent_color,
      derived,
      accentIsPick,
      exterayondSettings.OEAppearanceColorSeedSource as number,
      exterayondSettings.OEAppearanceCustomSeedHex as string
    );
  } catch(e) {
    return undefined;
  }
};

const isDarkTheme = () => document.documentElement.classList.contains('night');

const currentMonetStyle = (): MonetStyle =>
  exterayondSettings.OEAppearanceMonetStyle === 1 ? 'classic' : 'telemone';

export const getCurrentMonetPreview = (overrideTintHex?: string): {
  seedHex: string,
  palette: Material3Palette,
  linkContrast: number,
  isDark: boolean
} => {
  const isDark = typeof document !== 'undefined' ? isDarkTheme() : true;
  const seedHex = normalizeHex(overrideTintHex ?? paletteTintSource(), '#6750a4');
  const palette = deriveMaterial3Palette(seedHex, isDark, currentMonetStyle());
  const linkBg = isDark ? palette.surfaceContainer : palette.surfaceContainerLowest;
  return {
    seedHex,
    palette,
    linkContrast: Math.round(contrastRatio(palette.link, linkBg) * 10) / 10,
    isDark
  };
};

export const applyCurrentPalette = (overrideTintHex?: string) => {
  const tintHex = typeof overrideTintHex === 'string' ? overrideTintHex : paletteTintSource();
  const enabled = exterayondSettings.OEAppearanceThemePalette as boolean;
  const paletteMode = exterayondSettings.OEAppearancePaletteMode as number;
  const monetStyle = currentMonetStyle();
  const dark = isDarkTheme();

  applyThemePalette(enabled, dark, tintHex, document.documentElement, paletteMode, monetStyle);

  const values = resolveThemePaletteSurfaces(enabled, dark, tintHex, paletteMode, monetStyle);
  if(values && dark) {
    const overrides: {[key: string]: {value: string, rgb: string}} = {};
    for(const [key, value] of Object.entries(values)) {
      if(isHexColor(value)) {
        overrides[key] = {value, rgb: hexToRgb(value).join(',')};
      }
    }
    themeController.setNightMirrorOverrides(overrides);
  } else {
    themeController.setNightMirrorOverrides(undefined);
  }

  customProperties.resetCache();
};

const PALETTE_TRIGGER_KEYS = new Set([
  'OEAppearanceThemePalette',
  'OEAppearancePaletteMode',
  'OEAppearanceMonetStyle',
  'OEAppearanceColorSeedSource',
  'OEAppearanceCustomSeedHex'
]);

if(typeof document !== 'undefined') {
  hotListen(import.meta.hot, rootScope, 'theme_changed', () => applyCurrentPalette());
  hotListen(import.meta.hot, rootScope, 'user_auth', () => applyCurrentPalette());
  hotListen(import.meta.hot, rootScope, 'exteraless_wallpaper_tint', ({hex, key}) => {
    wallpaperDerivedTint = hex ? {key, hex} : undefined;
    applyCurrentPalette();
  });
  hotListen(import.meta.hot, rootScope, 'exterayond_settings_updated', ({key}: {key: string}) => {
    if(PALETTE_TRIGGER_KEYS.has(key)) {
      applyCurrentPalette();
    }
  });

  applyCurrentPalette();
}

export const watchBootThemeClass = (onApply: () => void) => {
  if(typeof document === 'undefined') return;
  let lastNight = document.documentElement.classList.contains('night');
  const observer = new MutationObserver(() => {
    const night = document.documentElement.classList.contains('night');
    if(night === lastNight) return;

    lastNight = night;
    observer.disconnect();
    onApply();
  });
  observer.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
};

watchBootThemeClass(applyCurrentPalette);

if(import.meta.hot) import.meta.hot.accept();
