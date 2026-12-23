import {describe, expect, test} from 'vitest';
import {buildMd3PlayerPalette, extractSeedFromPixels, paletteToCssVars} from '@components/popups/md3PlayerColors';
import {buildLyricsQuery, lyricIndexAt, parseLyrics} from '@components/popups/md3PlayerLyrics';
import {formatPlayerBlockOrder, getPlayerBlockOrder} from '@stores/exterayondSettings';

describe('MD3 player dynamic palette', () => {
  test('prefers vivid chromatic pixels over neutral borders', () => {
    const pixels = [
      // 8 black border pixels
      ...Array.from({length: 8}, () => [5, 5, 5, 255]).flat(),
      // 4 white border pixels
      ...Array.from({length: 4}, () => [250, 250, 250, 255]).flat(),
      // 3 vivid blue pixels
      ...[40, 120, 240, 255, 42, 122, 242, 255, 38, 118, 238, 255]
    ];
    const seed = extractSeedFromPixels(pixels);
    expect(seed).toBe('#2878f0');
  });

  test('generates dark and light tonal tokens and CSS variables', () => {
    const dark = buildMd3PlayerPalette('#4285f4', true);
    const light = buildMd3PlayerPalette('#4285f4', false);
    expect(dark.dark).toBe(true);
    expect(light.dark).toBe(false);
    expect(dark.surface).not.toBe(light.surface);
    expect(paletteToCssVars(dark)['--oe-p-primary']).toBe(dark.primary);
  });
});

describe('MD3 player lyrics parser and query builder', () => {
  test('parses synced LRC with multi-timestamps, offset and word timing tags', () => {
    const lrc = [
      '[ar:Test Artist]',
      '[offset:500]',
      '[00:01.50][00:10.00]<00:01.50>Hello <00:02.00>world',
      '[00:05.00]Second line'
    ].join('\n');
    const parsed = parseLyrics(lrc, 'online', 'LRCLIB');
    expect(parsed?.synced).toBe(true);
    expect(parsed?.lines.map((l) => [l.time, l.text])).toEqual([
      [1000, 'Hello world'],
      [4500, 'Second line'],
      [9500, 'Hello world']
    ]);
    expect(lyricIndexAt(parsed, 999)).toBe(-1);
    expect(lyricIndexAt(parsed, 1000)).toBe(0);
    expect(lyricIndexAt(parsed, 6000)).toBe(1);
    expect(lyricIndexAt(parsed, 12000)).toBe(2);
  });

  test('falls back to plain lyrics and strips metadata tags', () => {
    const plain = '[ti:Song]\n\nLine one\nLine two\n\n';
    const parsed = parseLyrics(plain, 'file');
    expect(parsed?.synced).toBe(false);
    expect(parsed?.lines.map((l) => l.text)).toEqual(['Line one', 'Line two']);
  });

  test('normalizes filename-style queries for LRCLIB', () => {
    const q = buildLyricsQuery(undefined, 'Daft_Punk - Harder_Better (Official Video).mp3', 224.6);
    expect(q?.artist).toBe('Daft Punk');
    expect(q?.title).toBe('Harder Better');
    expect(q?.duration).toBe(225);
  });
});

describe('MD3 player block order helpers', () => {
  test('sanitizes custom orders and collapses default to empty string', () => {
    expect(getPlayerBlockOrder('')).toEqual([0, 1, 2]);
    expect(getPlayerBlockOrder('2, 0')).toEqual([2, 0, 1]);
    expect(getPlayerBlockOrder('bad,9,1,1')).toEqual([1, 0, 2]);
    expect(formatPlayerBlockOrder([0, 1, 2])).toBe('');
    expect(formatPlayerBlockOrder([1, 0, 2])).toBe('1,0,2');
  });
});
