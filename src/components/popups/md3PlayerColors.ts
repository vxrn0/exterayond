import {hslaToRgba, rgbaToHsla} from '@helpers/color';

/**
 * Dynamic Material 3 tonal palette extractor for the MD3 music player
 * (PLAYER-17 / Android `PlayerColors.java`). Zero external dependencies:
 * downsamples cover artwork on a canvas, ranks chromatic hue buckets, and
 * derives high-contrast light/dark tonal surface and container tokens.
 */
export type Md3PlayerPalette = {
  dark: boolean;
  seedHex: string;
  surface: string;
  surfaceLow: string;
  surfaceContainer: string;
  surfaceHigh: string;
  onSurface: string;
  onSurfaceVariant: string;
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
};

const SAMPLE_MAX = 64;
const HUE_BUCKETS = 36;
const MIN_CHROMA = 16;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const toHex = (r: number, g: number, b: number) => {
  const byte = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${byte(r)}${byte(g)}${byte(b)}`;
};

const hslHex = (h: number, s: number, l: number) => {
  const [r, g, b] = hslaToRgba(((h % 360) + 360) % 360, clamp(s, 0, 100), clamp(l, 0, 100), 1);
  return toHex(r, g, b);
};

/**
 * Scores an RGBA pixel array by hue-bucket frequency weighted with chroma so
 * vivid album artwork beats dark/white borders (mirroring `Score.score`).
 */
export function extractSeedFromPixels(pixels: Uint8ClampedArray | number[]): string | undefined {
  if(!pixels || pixels.length < 4) return undefined;

  const weight = new Float64Array(HUE_BUCKETS);
  const sumR = new Float64Array(HUE_BUCKETS);
  const sumG = new Float64Array(HUE_BUCKETS);
  const sumB = new Float64Array(HUE_BUCKETS);
  let fallbackWeight = 0;
  let fallbackR = 0;
  let fallbackG = 0;
  let fallbackB = 0;

  for(let i = 0; i + 3 < pixels.length; i += 4) {
    const a = pixels[i + 3];
    if(a < 128) continue;
    const r = pixels[i];
    const g = pixels[i + 1];
    const b = pixels[i + 2];
    const {h, s, l} = rgbaToHsla(r, g, b);
    fallbackR += r;
    fallbackG += g;
    fallbackB += b;
    fallbackWeight += 1;

    // Skip near-black, near-white, and desaturated pixels for the primary vote.
    if(s < MIN_CHROMA || l < 10 || l > 90) continue;

    const bucket = Math.floor((h % 360) / (360 / HUE_BUCKETS));
    const score = (s / 100) * (1 - Math.abs(l - 50) / 55);
    if(score <= 0) continue;
    weight[bucket] += score;
    sumR[bucket] += r * score;
    sumG[bucket] += g * score;
    sumB[bucket] += b * score;
  }

  let bestBucket = -1;
  let bestScore = 0;
  for(let i = 0; i < HUE_BUCKETS; i++) {
    // Include immediate hue neighbours so split gradients pool their vote.
    const prev = (i + HUE_BUCKETS - 1) % HUE_BUCKETS;
    const next = (i + 1) % HUE_BUCKETS;
    const excited = weight[i] + (weight[prev] + weight[next]) * 0.35;
    if(excited > bestScore) {
      bestScore = excited;
      bestBucket = i;
    }
  }

  if(bestBucket >= 0 && weight[bestBucket] > 0) {
    const w = weight[bestBucket];
    return toHex(sumR[bestBucket] / w, sumG[bestBucket] / w, sumB[bestBucket] / w);
  }

  if(fallbackWeight > 0) {
    return toHex(fallbackR / fallbackWeight, fallbackG / fallbackWeight, fallbackB / fallbackWeight);
  }

  return undefined;
}

/**
 * Generates an MD3 tonal-spot palette from a seed RGB hex string. Matches the
 * semantic token set of Android's `PlayerColors.fromSeed(seed, dark)`.
 */
export function buildMd3PlayerPalette(seedHex: string, dark: boolean): Md3PlayerPalette {
  const clean = seedHex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16) || 0x42;
  const g = Number.parseInt(clean.slice(2, 4), 16) || 0x85;
  const b = Number.parseInt(clean.slice(4, 6), 16) || 0xf4;
  const {h, s} = rgbaToHsla(r, g, b);
  const neutralS = clamp(s * 0.14, 4, 14);
  const accentS = s < 8 ? s : clamp(s, 38, 72);
  const secondaryS = s < 8 ? s : clamp(s * 0.36, 12, 34);

  if(dark) {
    return {
      dark: true,
      seedHex,
      surface: hslHex(h, neutralS, 8),
      surfaceLow: hslHex(h, neutralS, 11),
      surfaceContainer: hslHex(h, neutralS, 14),
      surfaceHigh: hslHex(h, neutralS, 18),
      onSurface: hslHex(h, neutralS, 91),
      onSurfaceVariant: hslHex(h, neutralS + 4, 73),
      primary: hslHex(h, accentS, 76),
      onPrimary: hslHex(h, accentS, 16),
      primaryContainer: hslHex(h, clamp(accentS * 0.72, 16, 54), 26),
      onPrimaryContainer: hslHex(h, accentS, 90),
      secondaryContainer: hslHex(h, secondaryS, 24),
      onSecondaryContainer: hslHex(h, secondaryS, 88)
    };
  }

  return {
    dark: false,
    seedHex,
    surface: hslHex(h, neutralS, 98),
    surfaceLow: hslHex(h, neutralS, 95),
    surfaceContainer: hslHex(h, neutralS, 92),
    surfaceHigh: hslHex(h, neutralS, 88),
    onSurface: hslHex(h, neutralS, 12),
    onSurfaceVariant: hslHex(h, neutralS + 4, 30),
    primary: hslHex(h, accentS, 38),
    onPrimary: '#ffffff',
    primaryContainer: hslHex(h, clamp(accentS * 0.85, 22, 68), 88),
    onPrimaryContainer: hslHex(h, accentS, 14),
    secondaryContainer: hslHex(h, secondaryS, 88),
    onSecondaryContainer: hslHex(h, secondaryS, 16)
  };
}

/**
 * Extracts a palette from a loaded `HTMLImageElement`. Returns `undefined` if
 * the image is not ready or its pixels cannot be read (e.g. tainted canvas).
 */
export function extractPaletteFromImage(img: HTMLImageElement, dark: boolean): Md3PlayerPalette | undefined {
  if(!img || !img.complete || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
    return undefined;
  }

  try {
    const scale = Math.min(1, SAMPLE_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    if(!ctx) return undefined;
    ctx.drawImage(img, 0, 0, width, height);
    const data = ctx.getImageData(0, 0, width, height).data;
    const seed = extractSeedFromPixels(data);
    return seed ? buildMd3PlayerPalette(seed, dark) : undefined;
  } catch{
    return undefined;
  }
}

/** Converts a palette into CSS custom properties scoped to the player element. */
export function paletteToCssVars(palette: Md3PlayerPalette): Record<string, string> {
  return {
    '--oe-p-surface': palette.surface,
    '--oe-p-surface-low': palette.surfaceLow,
    '--oe-p-surface-container': palette.surfaceContainer,
    '--oe-p-surface-high': palette.surfaceHigh,
    '--oe-p-on-surface': palette.onSurface,
    '--oe-p-on-surface-variant': palette.onSurfaceVariant,
    '--oe-p-primary': palette.primary,
    '--oe-p-on-primary': palette.onPrimary,
    '--oe-p-primary-container': palette.primaryContainer,
    '--oe-p-on-primary-container': palette.onPrimaryContainer,
    '--oe-p-secondary-container': palette.secondaryContainer,
    '--oe-p-on-secondary-container': palette.onSecondaryContainer
  };
}
