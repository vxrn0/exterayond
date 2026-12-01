import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import rootScope from '@lib/rootScope';
import {
  CLOUD_BOT_ID,
  deleteCloudBackup,
  getLocalSyncedDate,
  restoreFromCloud,
  setAutoSync,
  syncToCloud,
  gzipBase64Encode,
  gzipBase64Decode
} from '@lib/exteraCloud';
import {OE_DEFAULTS, exterayondSettings, resetExterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';

describe('extera cloud sync & restore contracts', () => {
  const storage = new Map<string, string>();
  const originalManagers = rootScope.managers;

  const mockManagers = () => ({
    appStateManager: {
      setByKey: vi.fn(async() => undefined)
    },
    appUsersManager: {
      getUser: vi.fn(async() => ({_: 'user', id: CLOUD_BOT_ID})),
      resolveUsername: vi.fn(async() => undefined)
    },
    appAttachMenuBotsManager: {
      invokeWebViewCustomMethod: vi.fn(async(_botId: BotId, method: string, params: any) => {
        if(method === 'saveStorageValue') {
          storage.set(params.key, params.value);
          return {_: 'dataJSON', data: 'true'};
        }
        if(method === 'getStorageValues') {
          const out: Record<string, string> = {};
          for(const k of params.keys as string[]) {
            if(storage.has(k)) out[k] = storage.get(k)!;
          }
          return {_: 'dataJSON', data: JSON.stringify(out)};
        }
        if(method === 'deleteStorageValues') {
          for(const k of params.keys as string[]) {
            storage.delete(k);
          }
          return {_: 'dataJSON', data: 'true'};
        }
        throw new Error('Unexpected method: ' + method);
      })
    }
  });

  beforeEach(() => {
    storage.clear();
    localStorage.clear();
    resetExterayondSettings();
    rootScope.managers = mockManagers() as any;
  });

  afterEach(() => {
    vi.useRealTimers();
    setAutoSync(false);
    resetExterayondSettings();
    rootScope.managers = originalManagers;
  });

  it('preserves existing Android-only sections and round-trips all exterayond settings', async() => {
    const androidPayload = {
      nkmrcfg: {someAndroidFlag: true},
      userconfing: {keepMe: 42},
      themeconfig: {accent: 'monet'},
      aiConfig: {provider: 'openai'},
      exteraconfig: {avatarCorners: 12}
    };
    const encoded = await gzipBase64Encode(JSON.stringify(androidPayload));
    storage.set('neko_settings', '1');
    storage.set('neko_settings_encoding', 'gzip_base64_v1');
    storage.set('neko_settings_0', encoded);

    // Change web-only and shared settings locally before syncing
    setExterayondSetting('OEAppearanceMd3Dialogs', true);
    setExterayondSetting('showGhostModeStatus', true);
    setExterayondSetting('IgnoreUnreadCount', 0);
    setExterayondSetting('OEAppearanceAvatarCorners', 16);

    await syncToCloud();

    const numChunks = parseInt(storage.get('neko_settings')!, 10);
    let raw = '';
    for(let i = 0; i < numChunks; ++i) {
      raw += storage.get('neko_settings_' + i)!;
    }
    const cloudJson = JSON.parse(await gzipBase64Decode(raw));

    // Android-only sections survived
    expect(cloudJson.nkmrcfg).toEqual({someAndroidFlag: true});
    expect(cloudJson.userconfing).toEqual({keepMe: 42});
    expect(cloudJson.themeconfig).toEqual({accent: 'monet'});
    expect(cloudJson.aiConfig).toEqual({provider: 'openai'});
    // Shared .extera sections updated
    expect(cloudJson.exteraconfig.avatarCorners).toBe(16);
    // Full exterayond snapshot included
    expect(cloudJson.exterayond.OEAppearanceMd3Dialogs).toBe(true);
    expect(cloudJson.exterayond.showGhostModeStatus).toBe(true);
    expect(cloudJson.exterayond.IgnoreUnreadCount).toBe(0);

    // Reset locally, then restore from cloud
    resetExterayondSettings();
    expect(exterayondSettings.OEAppearanceMd3Dialogs).toBe(false);
    expect(exterayondSettings.IgnoreUnreadCount).toBe(1);

    await restoreFromCloud();

    expect(exterayondSettings.OEAppearanceMd3Dialogs).toBe(true);
    expect(exterayondSettings.showGhostModeStatus).toBe(true);
    expect(exterayondSettings.IgnoreUnreadCount).toBe(0);
    expect(exterayondSettings.OEAppearanceAvatarCorners).toBe(16);
    expect(getLocalSyncedDate()).toBeGreaterThan(0);
  });

  it('does not trigger auto-sync during restoreFromCloud', async() => {
    vi.useFakeTimers();
    const payload = {
      exteraconfig: {avatarCorners: 8},
      exterayond: {OEAppearanceAvatarCorners: 8, OEAppearanceMd3Dialogs: true}
    };
    const encoded = await gzipBase64Encode(JSON.stringify(payload));
    storage.set('neko_settings', '1');
    storage.set('neko_settings_encoding', 'gzip_base64_v1');
    storage.set('neko_settings_0', encoded);

    setAutoSync(true);
    const invokeSpy = (rootScope.managers as any).appAttachMenuBotsManager.invokeWebViewCustomMethod;

    await restoreFromCloud();
    const callsAfterRestore = invokeSpy.mock.calls.filter((c: any[]) => c[1] === 'saveStorageValue').length;
    expect(callsAfterRestore).toBe(0);

    await vi.advanceTimersByTimeAsync(2000);
    const callsAfterDebounce = invokeSpy.mock.calls.filter((c: any[]) => c[1] === 'saveStorageValue').length;
    expect(callsAfterDebounce).toBe(0);
  });

  it('cleans up stale chunks when a new upload has fewer chunks than the previous one', async() => {
    storage.set('neko_settings', '3');
    storage.set('neko_settings_encoding', 'plain');
    storage.set('neko_settings_0', JSON.stringify({nkmrcfg: {a: 1}}));
    storage.set('neko_settings_1', '');
    storage.set('neko_settings_2', '');

    await syncToCloud();

    expect(storage.get('neko_settings')).toBe('1');
    expect(storage.has('neko_settings_0')).toBe(true);
    expect(storage.has('neko_settings_1')).toBe(false);
    expect(storage.has('neko_settings_2')).toBe(false);
  });

  it('validates and clamps untrusted values in exterayond section on restore', async() => {
    const payload = {
      exteraconfig: {avatarCorners: 14},
      exterayond: {
        OEAppearanceAvatarCorners: 999,
        OEAppearanceMd3Dialogs: 'not-a-bool',
        IgnoreUnreadCount: NaN,
        UnknownKey: 123
      }
    };
    const encoded = await gzipBase64Encode(JSON.stringify(payload));
    storage.set('neko_settings', '1');
    storage.set('neko_settings_encoding', 'gzip_base64_v1');
    storage.set('neko_settings_0', encoded);

    await restoreFromCloud();

    expect(exterayondSettings.OEAppearanceAvatarCorners).toBe(28);
    expect(exterayondSettings.OEAppearanceMd3Dialogs).toBe(OE_DEFAULTS.OEAppearanceMd3Dialogs);
    expect(exterayondSettings.IgnoreUnreadCount).toBe(OE_DEFAULTS.IgnoreUnreadCount);
  });

  it('bounds chunk counts in restoreFromCloud and deleteCloudBackup', async() => {
    storage.set('neko_settings', '0');
    await expect(restoreFromCloud()).rejects.toThrow('INVALID_CHUNKS_COUNT');

    storage.set('neko_settings', '501');
    await expect(restoreFromCloud()).rejects.toThrow('INVALID_CHUNKS_COUNT');

    storage.set('neko_settings', '999999');
    await deleteCloudBackup();
    const deleteCall = (rootScope.managers as any).appAttachMenuBotsManager.invokeWebViewCustomMethod.mock.calls
    .find((c: any[]) => c[1] === 'deleteStorageValues');
    // 3 metadata keys + capped 500 chunk keys
    expect(deleteCall[2].keys.length).toBe(503);
  });
});
