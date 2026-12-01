import {describe, expect, it} from 'vitest';
import {chunkPayload, gzipBase64Decode, gzipBase64Encode} from '@lib/exteraCloud';

describe('extera cloud payload (the CloudSettingsHelper port)', () => {
  it('round-trips the gzip_base64_v1 payload', async() => {
    const json = JSON.stringify({exteraconfig: {OEAppearanceSectionRadius: 12}, mainconfig: {bubbleRadius: 12}});
    const encoded = await gzipBase64Encode(json);

    // base64, single line, no wrapping — Base64.NO_WRAP on Android
    expect(encoded).not.toMatch(/\s/);
    await expect(gzipBase64Decode(encoded)).resolves.toBe(json);
  });

  it('compresses repetitive JSON substantially', async() => {
    const json = JSON.stringify({exteraconfig: Object.fromEntries(Array.from({length: 50}, (_, i) => ['OEKey' + i, 'same-value-everywhere']))});
    const encoded = await gzipBase64Encode(json);
    // gzip beats base64's +33% overhead on repetitive settings payloads
    expect(encoded.length).toBeLessThan(json.length);
  });

  it('chunks the payload exactly like Android (3000-char pieces)', () => {
    expect(chunkPayload('a'.repeat(3000))).toEqual(['a'.repeat(3000)]);
    expect(chunkPayload('a'.repeat(3001))).toEqual(['a'.repeat(3000), 'a']);
    const chunks = chunkPayload('b'.repeat(7450));
    expect(chunks.length).toBe(3);
    expect(chunks.join('')).toBe('b'.repeat(7450));
    expect(chunks.every((chunk) => chunk.length <= 3000)).toBe(true);
  });

  it('produces no chunks for an empty payload', () => {
    expect(chunkPayload('')).toEqual([]);
  });

  it('round-trips gzip payloads even when compressed byte length is divisible by 3 (trailing 0x00)', async() => {
    // * gzip trailers end with 0x00 bytes; bytesToBase64 corrupts trailing 0x00
    // * into '=' when compressed length % 3 === 0, whereas btoa preserves it.
    for(let i = 0; i < 12; ++i) {
      const json = JSON.stringify({pad: 'x'.repeat(i), flag: true});
      const encoded = await gzipBase64Encode(json);
      await expect(gzipBase64Decode(encoded)).resolves.toBe(json);
    }
  });
});
