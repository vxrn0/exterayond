import {describe, expect, test, beforeEach, afterEach, vi} from 'vitest';
import {render} from 'solid-js/web';
import {strToU8, zipSync} from 'fflate';
import Icons from '@/icons';
import Icon from '@components/icon';
import {IconTsx} from '@components/iconTsx';
import {
  ANDROID_TO_WEB_ICON_MAP,
  ICON_PACK_STYLE_ID,
  MAX_ENTRIES,
  MAX_METADATA_SIZE,
  createCustomIconPack,
  deleteIconPack,
  exportIconPackArchive,
  getActiveIconPackIds,
  getInstalledIconPack,
  installIconPack,
  isSafeRelativePath,
  isValidPackId,
  listInstalledIconPacks,
  moveActiveIconPack,
  parseIconPackArchive,
  removePackIcon,
  resolveActiveIconOverrides,
  resolveWebIconName,
  sanitizeSvg,
  setActiveIconPackIds,
  setPackIcon,
  toggleIconPackActive
} from '@lib/exterayondIconPacks';
import {exterayondSettings, resetExterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';

const TINY_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52
]);
const ALT_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x01, 0x49, 0x48, 0x44, 0x52
]);

describe('exterayondIconPacks', () => {
  beforeEach(async() => {
    resetExterayondSettings();
    const installed = await listInstalledIconPacks();
    for(const pack of installed) {
      await deleteIconPack(pack.packId);
    }
    document.getElementById(ICON_PACK_STYLE_ID)?.remove();
  });

  afterEach(() => {
    resetExterayondSettings();
    document.getElementById(ICON_PACK_STYLE_ID)?.remove();
    document.body.replaceChildren();
  });

  test('exports and parses a .icons ZIP archive round-trip', () => {
    const archive = zipSync({
      'metadata.json': strToU8(JSON.stringify({
        schemaVersion: 1,
        packId: 'sample_pack',
        packName: 'Sample Pack',
        author: 'Aiden',
        version: '1.2',
        icons: {
          msg_search: 'icons/search.png',
          delete: 'icons/delete.png'
        }
      })),
      'icons/search.png': TINY_PNG,
      'icons/delete.png': ALT_PNG
    });

    const parsed = parseIconPackArchive(archive);
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.packId).toBe('sample_pack');
    expect(parsed.packName).toBe('Sample Pack');
    expect(parsed.author).toBe('Aiden');
    expect(parsed.version).toBe('1.2');
    expect(parsed.icons).toEqual({
      msg_search: 'icons/search.png',
      delete: 'icons/delete.png'
    });
    expect(parsed.assets['icons/search.png']).toMatch(/^data:image\/png;base64,/);

    const exported = exportIconPackArchive(parsed);
    const reparsed = parseIconPackArchive(exported);
    expect(reparsed).toEqual(parsed);
  });

  test('enforces packId, zip-slip, non-image, limit, and SVG sanitization guards', () => {
    expect(isValidPackId('valid_pack-1')).toBe(true);
    for(const badId of ['', '   ', '.', '..', 'a/b', 'a\\b', 'a\0b', 'x'.repeat(129)]) {
      expect(isValidPackId(badId)).toBe(false);
    }

    expect(isSafeRelativePath('icons/search.png')).toBe(true);
    for(const badPath of ['', '/abs.png', 'a\\b.png', 'a\0b.png', '../evil.png', 'icons/../evil.png', 'C:\\evil.png']) {
      expect(isSafeRelativePath(badPath)).toBe(false);
    }

    // Invalid packId in archive
    expect(() => parseIconPackArchive(zipSync({
      'metadata.json': strToU8(JSON.stringify({
        schemaVersion: 1,
        packId: '../escape',
        packName: 'Bad',
        icons: {}
      }))
    }))).toThrow(/packId/i);

    // Zip-slip entry path in archive
    expect(() => parseIconPackArchive(zipSync({
      'metadata.json': strToU8(JSON.stringify({
        schemaVersion: 1,
        packId: 'ok',
        packName: 'OK',
        icons: {}
      })),
      '../evil.png': TINY_PNG
    }))).toThrow(/Unsafe archive path/i);

    // Zip-slip inside metadata.icons
    expect(() => parseIconPackArchive(zipSync({
      'metadata.json': strToU8(JSON.stringify({
        schemaVersion: 1,
        packId: 'ok',
        packName: 'OK',
        icons: {search: '../evil.png'}
      }))
    }))).toThrow(/Unsafe icon path/i);

    // Non-image file referenced in metadata.icons
    expect(() => parseIconPackArchive(zipSync({
      'metadata.json': strToU8(JSON.stringify({
        schemaVersion: 1,
        packId: 'ok',
        packName: 'OK',
        icons: {search: 'icons/evil.html'}
      })),
      'icons/evil.html': strToU8('<script>alert(1)</script>')
    }))).toThrow(/Unsupported image file/i);

    // Oversized metadata.json
    expect(() => parseIconPackArchive(zipSync({
      'metadata.json': new Uint8Array(MAX_METADATA_SIZE + 1)
    }))).toThrow(/metadata\.json exceeds/i);

    // Too many archive entries
    const tooMany: Record<string, Uint8Array> = {
      'metadata.json': strToU8(JSON.stringify({schemaVersion: 1, packId: 'ok', packName: 'OK', icons: {}}))
    };
    for(let i = 0; i < MAX_ENTRIES; i++) {
      tooMany[`icons/i_${i}.png`] = TINY_PNG;
    }
    expect(() => parseIconPackArchive(zipSync(tooMany))).toThrow(/too many entries/i);

    // SVG sanitization strips <script>, on* handlers, and javascript: URIs
    const dirtySvg = `<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>evil()</script><a href="javascript:alert(2)"><path d="M0 0"/></a></svg>`;
    const cleanSvg = sanitizeSvg(dirtySvg);
    expect(cleanSvg).not.toMatch(/<script/i);
    expect(cleanSvg).not.toMatch(/onload\s*=/i);
    expect(cleanSvg).not.toMatch(/javascript:/i);
    expect(cleanSvg).toContain('<path d="M0 0"/>');

    const svgArchive = zipSync({
      'metadata.json': strToU8(JSON.stringify({
        schemaVersion: 1,
        packId: 'svg_pack',
        packName: 'SVG Pack',
        icons: {search: 'icons/search.svg'}
      })),
      'icons/search.svg': strToU8(dirtySvg)
    });
    const parsedSvg = parseIconPackArchive(svgArchive);
    const decodedSvg = atob(parsedSvg.assets['icons/search.svg'].split(',')[1]);
    expect(decodedSvg).not.toMatch(/<script|onload|javascript:/i);
  });

  test('maps Android drawables and direct Web K icons to verified Icons keys', () => {
    expect(resolveWebIconName('msg_search')).toBe('search');
    expect(resolveWebIconName('ic_ab_back')).toBe('back');
    expect(resolveWebIconName('search')).toBe('search');
    expect(resolveWebIconName('nonexistent_icon_xyz')).toBeUndefined();

    for(const [androidKey, webIcon] of Object.entries(ANDROID_TO_WEB_ICON_MAP)) {
      expect(Object.prototype.hasOwnProperty.call(Icons, webIcon), `${androidKey} -> ${webIcon}`).toBe(true);
    }
  });

  test('resolves active packs by priority order and flips winner on moveActiveIconPack', async() => {
    const packA = await createCustomIconPack({packId: 'pack_a', packName: 'Pack A'});
    const packB = await createCustomIconPack({packId: 'pack_b', packName: 'Pack B'});
    await setPackIcon(packA.packId, 'search', TINY_PNG, 'image/png');
    await setPackIcon(packB.packId, 'msg_search', ALT_PNG, 'image/png');

    // Enabling pack B then pack A places pack A at index 0 (highest priority)
    expect(toggleIconPackActive(packB.packId)).toBe(true);
    expect(toggleIconPackActive(packA.packId)).toBe(true);
    expect(getActiveIconPackIds()).toEqual(['pack_a', 'pack_b']);

    const packs = await listInstalledIconPacks();
    const expectedA = (await getInstalledIconPack('pack_a'))!.assets['icons/search.png'];
    const expectedB = (await getInstalledIconPack('pack_b'))!.assets['icons/msg_search.png'];

    expect(resolveActiveIconOverrides(packs, getActiveIconPackIds()).get('search')).toBe(expectedA);

    // Move pack B up to index 0 -> pack B now wins
    expect(moveActiveIconPack('pack_b', -1)).toBe(true);
    expect(getActiveIconPackIds()).toEqual(['pack_b', 'pack_a']);
    expect(resolveActiveIconOverrides(packs, getActiveIconPackIds()).get('search')).toBe(expectedB);

    // Bounds check
    expect(moveActiveIconPack('pack_b', -1)).toBe(false);
    expect(moveActiveIconPack('pack_a', 1)).toBe(false);

    setActiveIconPackIds(['pack_a']);
    expect(getActiveIconPackIds()).toEqual(['pack_a']);
  });

  test('injects and clears #oe-icon-packs-style and root class, and tags Icon/IconTsx', async() => {
    const domIcon = Icon('search');
    expect(domIcon.dataset.oeIcon).toBe('search');

    const host = document.createElement('div');
    document.body.append(host);
    const dispose = render(() => IconTsx({icon: 'delete'}), host);
    expect(host.querySelector<HTMLElement>('.tgico')?.dataset.oeIcon).toBe('delete');
    dispose();

    const pack = await installIconPack(parseIconPackArchive(zipSync({
      'metadata.json': strToU8(JSON.stringify({
        schemaVersion: 1,
        packId: 'live_pack',
        packName: 'Live Pack',
        icons: {msg_search: 'icons/search.png'}
      })),
      'icons/search.png': TINY_PNG
    })));
    toggleIconPackActive(pack.packId);

    // Disabled by default -> no root class, style empty/absent
    expect(document.documentElement.classList.contains('oe-icon-packs-enabled')).toBe(false);
    expect(document.getElementById(ICON_PACK_STYLE_ID)?.textContent ?? '').toBe('');

    setExterayondSetting('OEIconPacksEnabled', true);
    await vi.waitFor(() => {
      expect(document.documentElement.classList.contains('oe-icon-packs-enabled')).toBe(true);
      const css = document.getElementById(ICON_PACK_STYLE_ID)?.textContent ?? '';
      expect(css).toContain(':root.oe-icon-packs-enabled .tgico[data-oe-icon="search"]');
      expect(css).toContain('data:image/png;base64,');
    });

    setExterayondSetting('OEIconPacksEnabled', false);
    await vi.waitFor(() => {
      expect(document.documentElement.classList.contains('oe-icon-packs-enabled')).toBe(false);
      expect(document.getElementById(ICON_PACK_STYLE_ID)?.textContent ?? '').toBe('');
    });
  });

  test('supports createCustomIconPack, setPackIcon, removePackIcon, and deleteIconPack cleanup', async() => {
    const custom = await createCustomIconPack({packName: 'My Custom', author: 'Me', version: '2.0'});
    expect(custom.packName).toBe('My Custom');
    expect(custom.author).toBe('Me');
    expect(custom.version).toBe('2.0');

    toggleIconPackActive(custom.packId);
    setExterayondSetting('OEIconPacksEditing', custom.packId);

    const updated = await setPackIcon(custom.packId, 'search', TINY_PNG, 'image/png');
    expect(updated.icons.search).toBe('icons/search.png');
    expect(updated.assets['icons/search.png']).toMatch(/^data:image\/png;base64,/);

    const removed = await removePackIcon(custom.packId, 'search');
    expect(removed.icons.search).toBeUndefined();
    expect(removed.assets['icons/search.png']).toBeUndefined();

    await deleteIconPack(custom.packId);
    expect(await getInstalledIconPack(custom.packId)).toBeUndefined();
    expect(getActiveIconPackIds()).not.toContain(custom.packId);
    expect(exterayondSettings.OEIconPacksEditing).toBe('');
  });
});
