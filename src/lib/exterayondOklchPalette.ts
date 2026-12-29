/**
 * Perceptual OKLCH Material 3 tonal palette engine (`THEME-01`).
 *
 * Zero-dependency sRGB <-> linear RGB <-> OKLab <-> OKLCH conversion with
 * binary-search chroma gamut clipping and WCAG 2.1 contrast enforcement
 * (`>= 4.5` for links and onPrimary text, matching `MonetHelper.java`).
 */

export type MonetStyle = 'telemone' | 'classic';

export interface OklchColor {
  /** Perceptual lightness in `[0, 1]`. */
  l: number;
  /** Perceptual chroma `>= 0`. */
  c: number;
  /** Hue angle in degrees `[0, 360)`. */
  h: number;
}

export interface Material3Palette {
  surfaceContainerLowest: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  outline: string;
  outlineVariant: string;
  secondaryText: string;
  link: string;
  outBubbleBg: string;
  outBubblePrimary: string;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const srgbToLinear = (c: number): number =>
  c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

const linearToSrgb = (c: number): number =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;

export const normalizeHex = (raw: string | undefined, fallback = '#6750a4'): string => {
  if(!raw) return fallback;
  const trimmed = raw.trim();
  if(/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if(/^[0-9a-fA-F]{6}$/.test(trimmed)) return `#${trimmed.toLowerCase()}`;
  return fallback;
};

export const hexToRgbTuple = (hex: string): [number, number, number] => {
  const clean = normalizeHex(hex).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
};

const rgbToHex = (r: number, g: number, b: number): string =>
  '#' + [r, g, b]
    .map((c) => Math.round(clamp01(c) * 255).toString(16).padStart(2, '0'))
    .join('');

const oklchToLinearRgb = (l: number, c: number, hDeg: number): [number, number, number] => {
  const hRad = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.2914855480 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  return [
    +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3
  ];
};

const isInGamut = ([r, g, b]: [number, number, number]): boolean =>
  r >= -1e-4 && r <= 1.0001 && g >= -1e-4 && g <= 1.0001 && b >= -1e-4 && b <= 1.0001;

export function hexToOklch(hex: string): OklchColor {
  const [r8, g8, b8] = hexToRgbTuple(hex);
  const r = srgbToLinear(r8 / 255);
  const g = srgbToLinear(g8 / 255);
  const b = srgbToLinear(b8 / 255);

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;

  const C = Math.hypot(A, B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if(H < 0) H += 360;
  return {l: clamp01(L), c: C, h: C < 1e-4 ? 0 : H};
}

/** Converts OKLCH to sRGB hex with binary-search chroma gamut clipping. */
export function oklchToHex(l: number, c: number, h: number): string {
  const L = clamp01(l);
  const H = ((h % 360) + 360) % 360;
  let hi = Math.max(0, c);

  let rgb = oklchToLinearRgb(L, hi, H);
  if(!isInGamut(rgb)) {
    let lo = 0;
    for(let i = 0; i < 14; i++) {
      const mid = (lo + hi) * 0.5;
      if(isInGamut(oklchToLinearRgb(L, mid, H))) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    rgb = oklchToLinearRgb(L, lo, H);
  }

  return rgbToHex(linearToSrgb(rgb[0]), linearToSrgb(rgb[1]), linearToSrgb(rgb[2]));
}

/** WCAG 2.1 relative luminance for a `#rrggbb` hex color. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgbTuple(hex).map((v) => srgbToLinear(v / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.1 contrast ratio between two `#rrggbb` hex colors (`1..21`). */
export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Adjusts `fgHex` lightness away from `bgHex` in OKLCH until the WCAG 2.1
 * contrast ratio meets or exceeds `minRatio` (default `4.5`).
 */
export function enforceLinkContrast(fgHex: string, bgHex: string, minRatio = 4.5): string {
  if(contrastRatio(fgHex, bgHex) >= minRatio) {
    return normalizeHex(fgHex);
  }

  const fg = hexToOklch(fgHex);
  const bgLum = relativeLuminance(bgHex);
  const lighten = bgLum < 0.5;

  let best = normalizeHex(fgHex);
  for(let step = 1; step <= 40; step++) {
    const nextL = lighten ? Math.min(0.98, fg.l + step * 0.02) : Math.max(0.08, fg.l - step * 0.02);
    const candidate = oklchToHex(nextL, fg.c, fg.h);
    best = candidate;
    if(contrastRatio(candidate, bgHex) >= minRatio) {
      return candidate;
    }
    if(nextL >= 0.98 || nextL <= 0.08) break;
  }

  return best;
}

/**
 * Derives a complete Material 3 tonal palette in OKLCH for both Dark and Light
 * themes, supporting `telemone` (richer chroma & vivid bubble accents) and
 * `classic` (calmer low-chroma neutral surfaces) styles.
 */
export function deriveMaterial3Palette(
  seedHex: string,
  isDark: boolean,
  style: MonetStyle = 'telemone'
): Material3Palette {
  const seed = hexToOklch(normalizeHex(seedHex));
  const isNeutral = seed.c < 0.025;
  const h = isNeutral ? 265 : seed.h;
  const vivid = style === 'telemone';

  const surfScale = isNeutral ? 0 : (vivid ? 1 : 0.45);
  const primaryChroma = isNeutral ? 0.02 : (vivid ? Math.min(0.22, Math.max(0.11, seed.c * 1.15)) : Math.min(0.16, Math.max(0.08, seed.c * 0.85)));
  const secHue = (h + 24) % 360;

  if(isDark) {
    const surfaceContainerLowest = oklchToHex(0.13, 0.012 * surfScale, h);
    const surfaceContainerLow = oklchToHex(0.165, 0.015 * surfScale, h);
    const surfaceContainer = oklchToHex(0.195, 0.018 * surfScale, h);
    const surfaceContainerHigh = oklchToHex(0.23, 0.020 * surfScale, h);
    const surfaceContainerHighest = oklchToHex(0.27, 0.024 * surfScale, h);

    const primary = oklchToHex(vivid ? 0.78 : 0.74, primaryChroma, h);
    const onPrimaryRaw = oklchToHex(0.19, Math.min(0.06, primaryChroma * 0.4), h);
    const onPrimary = enforceLinkContrast(onPrimaryRaw, primary, 4.5);

    const primaryContainer = oklchToHex(vivid ? 0.34 : 0.31, primaryChroma * 0.72, h);
    const onPrimaryContainer = enforceLinkContrast(
      oklchToHex(0.91, primaryChroma * 0.25, h),
      primaryContainer,
      4.5
    );

    const secondaryContainer = oklchToHex(0.29, 0.045 * surfScale, secHue);
    const onSecondaryContainer = enforceLinkContrast(
      oklchToHex(0.90, 0.03 * surfScale, secHue),
      secondaryContainer,
      4.5
    );

    const outline = oklchToHex(0.56, 0.028 * surfScale, h);
    const outlineVariant = oklchToHex(0.32, 0.022 * surfScale, h);
    const secondaryText = enforceLinkContrast(
      oklchToHex(0.70, 0.024 * surfScale, h),
      surfaceContainer,
      4.5
    );

    const linkBase = oklchToHex(vivid ? 0.79 : 0.76, primaryChroma * 0.92, h);
    const link = enforceLinkContrast(
      enforceLinkContrast(linkBase, surfaceContainer, 4.5),
      surfaceContainerHigh,
      4.5
    );

    const outBubbleBg = oklchToHex(vivid ? 0.33 : 0.29, primaryChroma * 0.78, h);
    const outBubblePrimary = enforceLinkContrast(
      oklchToHex(0.84, primaryChroma * 0.75, h),
      outBubbleBg,
      4.5
    );

    return {
      surfaceContainerLowest,
      surfaceContainerLow,
      surfaceContainer,
      surfaceContainerHigh,
      surfaceContainerHighest,
      primary,
      onPrimary,
      primaryContainer,
      onPrimaryContainer,
      secondaryContainer,
      onSecondaryContainer,
      outline,
      outlineVariant,
      secondaryText,
      link,
      outBubbleBg,
      outBubblePrimary
    };
  }

  // Light theme tonal ladder
  const surfaceContainerLowest = oklchToHex(0.995, 0.004 * surfScale, h);
  const surfaceContainerLow = oklchToHex(0.972, 0.010 * surfScale, h);
  const surfaceContainer = oklchToHex(0.950, 0.014 * surfScale, h);
  const surfaceContainerHigh = oklchToHex(0.924, 0.018 * surfScale, h);
  const surfaceContainerHighest = oklchToHex(0.895, 0.022 * surfScale, h);

  const primary = oklchToHex(vivid ? 0.50 : 0.48, primaryChroma, h);
  const onPrimary = enforceLinkContrast('#ffffff', primary, 4.5);

  const primaryContainer = oklchToHex(vivid ? 0.89 : 0.90, primaryChroma * 0.38, h);
  const onPrimaryContainer = enforceLinkContrast(
    oklchToHex(0.24, primaryChroma * 0.55, h),
    primaryContainer,
    4.5
  );

  const secondaryContainer = oklchToHex(0.88, 0.042 * surfScale, secHue);
  const onSecondaryContainer = enforceLinkContrast(
    oklchToHex(0.26, 0.05 * surfScale, secHue),
    secondaryContainer,
    4.5
  );

  const outline = oklchToHex(0.55, 0.024 * surfScale, h);
  const outlineVariant = oklchToHex(0.83, 0.018 * surfScale, h);
  const secondaryText = enforceLinkContrast(
    oklchToHex(0.45, 0.022 * surfScale, h),
    surfaceContainerLowest,
    4.5
  );

  const linkBase = oklchToHex(vivid ? 0.48 : 0.46, primaryChroma * 0.95, h);
  const link = enforceLinkContrast(
    enforceLinkContrast(linkBase, surfaceContainerLowest, 4.5),
    surfaceContainer,
    4.5
  );

  const outBubbleBg = oklchToHex(vivid ? 0.90 : 0.92, primaryChroma * 0.40, h);
  const outBubblePrimary = enforceLinkContrast(
    oklchToHex(0.44, primaryChroma * 0.88, h),
    outBubbleBg,
    4.5
  );

  return {
    surfaceContainerLowest,
    surfaceContainerLow,
    surfaceContainer,
    surfaceContainerHigh,
    surfaceContainerHighest,
    primary,
    onPrimary,
    primaryContainer,
    onPrimaryContainer,
    secondaryContainer,
    onSecondaryContainer,
    outline,
    outlineVariant,
    secondaryText,
    link,
    outBubbleBg,
    outBubblePrimary
  };
}
