import {describe, expect, it, vi, beforeEach, afterEach} from 'vitest';
import App from '@config/app';
import I18n from '@lib/langPack';
import {checkForUpdates, compareVersions} from '@lib/exterayondUpdates';

const textResponse = (text: string) => ({
  status: 200,
  ok: true,
  text: () => Promise.resolve(text)
});

const stubFetch = (handler: (url: string) => any) => {
  vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(handler(url))));
};

const ORIG_VERSION_FULL = App.versionFull;

beforeEach(() => {
  App.versionFull = '2.2 (680)';
});

afterEach(() => {
  App.versionFull = ORIG_VERSION_FULL;
  vi.unstubAllGlobals();
  I18n.setLangCodeNormalized(undefined);
  vi.restoreAllMocks();
});

describe('checkForUpdates (the UpdaterSheet port)', () => {
  it('reports the running build as latest when the deployed version matches', async() => {
    const version = App.versionFull;
    stubFetch(() => textResponse(version));

    const result = await checkForUpdates();

    expect(result).toEqual({state: 'latest', currentVersion: version});
    // no changelog is fetched for the running version
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('reports a newer deployed version and carries its changelog', async() => {
    stubFetch((url) => {
      if(url === 'version') return textResponse('2.3 (681)');
      return textResponse('changelog body');
    });

    const result = await checkForUpdates();

    expect(result.state).toBe('available');
    expect(result.newVersion).toBe('2.3 (681)');
    expect(result.changelog).toBe('changelog body');
    // the changelog file name follows the deployed version's number
    expect(global.fetch).toHaveBeenCalledWith('changelogs/en_2.3.md', {cache: 'no-cache'});
  });

  it('falls back from the account language to English for the changelog', async() => {
    I18n.setLangCodeNormalized('ru' as any);
    const urls: string[] = [];
    stubFetch((url) => {
      urls.push(url);
      if(url === 'version') return textResponse('2.3 (681)');
      // only the English changelog exists on the server
      return url.startsWith('changelogs/en_') ? textResponse('english notes') : {status: 404, ok: false};
    });

    const result = await checkForUpdates();

    expect(urls).toEqual(['version', 'changelogs/ru_2.3.md', 'changelogs/en_2.3.md']);
    expect(result.changelog).toBe('english notes');
  });

  it('fails cleanly when the version file cannot be fetched', async() => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network'))));

    const result = await checkForUpdates();

    expect(result.state).toBe('failed');
    expect(result.currentVersion).toBe(App.versionFull);
  });

  it('does not take the SPA fallback HTML for a changelog', async() => {
    stubFetch((url) => {
      if(url === 'version') return textResponse('2.3 (681)');
      // a dev server answering a miss with its index.html
      return textResponse('<!doctype html><html><head><title>exterayond</title></head></html>');
    });

    const result = await checkForUpdates();

    expect(result.state).toBe('available');
    expect(result.changelog).toBeUndefined();
  });

  it('compares major.minor and build numbers so only strictly newer remote builds are available', async() => {
    expect(compareVersions('2.2 (681)', '2.2 (680)')).toBeGreaterThan(0);
    expect(compareVersions('2.2 (680)', '2.2 (680)')).toBe(0);
    expect(compareVersions('2.2 (679)', '2.2 (680)')).toBeLessThan(0);
    expect(compareVersions('2.3 (1)', '2.2 (999)')).toBeGreaterThan(0);
    expect(compareVersions('2.1 (999)', '2.2 (1)')).toBeLessThan(0);
    expect(compareVersions('2.3 (681)', undefined)).toBeGreaterThan(0);
    expect(compareVersions(undefined, undefined)).toBe(0);

    const origVersion = App.versionFull;
    App.versionFull = '2.2 (680)';
    try {
      stubFetch(() => textResponse('2.2 (679)'));
      const older = await checkForUpdates();
      expect(older).toEqual({state: 'latest', currentVersion: '2.2 (680)'});

      stubFetch((url) => url === 'version' ? textResponse('2.2 (681)') : textResponse('notes'));
      const newer = await checkForUpdates();
      expect(newer.state).toBe('available');
      expect(newer.newVersion).toBe('2.2 (681)');
    } finally {
      App.versionFull = origVersion;
    }
  });

  it('treats a changed deploy SHA stamp on the same build as an available update', async() => {
    expect(compareVersions('2.3 (687)+def5678', '2.3 (687)+abc1234')).toBe(1);
    expect(compareVersions('2.3 (687)+abc1234', '2.3 (687)+abc1234')).toBe(0);
    expect(compareVersions('2.3 (687)+abc1234', '2.3 (687)+ABC1234')).toBe(0);
    expect(compareVersions('2.3 (687)+abc1234', '2.3 (687)')).toBe(1);
    expect(compareVersions('2.3 (687)', '2.3 (687)+abc1234')).toBe(0);
    expect(compareVersions('2.2 (680)+def5678', '2.3 (687)+abc1234')).toBeLessThan(0);

    const origVersion = App.versionFull;
    App.versionFull = '2.3 (687)+abc1234';
    try {
      stubFetch((url) => url === 'version' ? textResponse('2.3 (687)+def5678') : textResponse('notes'));
      const result = await checkForUpdates();
      expect(result.state).toBe('available');
      expect(result.newVersion).toBe('2.3 (687)+def5678');
      expect(global.fetch).toHaveBeenCalledWith('changelogs/en_2.3.md', {cache: 'no-cache'});
    } finally {
      App.versionFull = origVersion;
    }
  });
});
