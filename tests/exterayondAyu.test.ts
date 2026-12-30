import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import '@helpers/peerIdPolyfill';
import type {Message, User} from '@layer';

const ayuTestMocks = vi.hoisted(() => ({
  confirmation: vi.fn()
}));

vi.mock('@components/confirmationPopup', () => ({default: ayuTestMocks.confirmation}));
vi.mock('@lib/langPack', () => ({
  i18n: (key: string, args?: any[]) => {
    const el = document.createElement('span');
    el.dataset.key = key;
    el.textContent = args?.length ? `${key}:${args.map(String).join(',')}` : key;
    return el;
  }
}));

import {
  DEFAULT_AYU_FLAGS,
  clearAyuDatabase,
  exportAyuDatabase,
  getAyuDbStats,
  getDeletedMessagesForPeer,
  getEditHistoryForMessage,
  getLastSeenForAccount,
  getLastSeenForUser,
  getSavedReadDateForMessage,
  importAyuDatabase,
  makeDeletedKey,
  makeEditedKey,
  makeLastSeenKey,
  makeReadDateKey,
  matchesAyuExceptionFilter,
  parseAyuExceptionPeerIds,
  resetAyuMemoryForTests,
  saveDeletedMessageRecord,
  saveEditedMessageRecord,
  saveLastSeenRecord,
  saveReadDateRecord,
  serializeAyuExceptionPeerIds,
  shouldSaveDeletedMessage,
  shouldSaveEditedMessage
} from '@lib/exterayondAyu';
import getUserStatusString from '@components/wrappers/getUserStatusString';
import confirmOpenStory from '@components/stories/confirmOpenStory';
import {
  disableAllAyuFeatures,
  isExterayondGhostModeActive,
  resetExterayondSettings,
  setExterayondGhostMode,
  setExterayondSetting,
  useExterayondSettings
} from '@stores/exterayondSettings';
import rootScope from '@lib/rootScope';

const makeTextMessage = (id: number, text: string, date = 1700000000): Message.message => ({
  _: 'message',
  pFlags: {},
  id,
  peer_id: {_: 'peerUser', user_id: 100},
  date,
  message: text
});

describe('AyuMoments decision predicates', () => {
  it('shouldSaveDeletedMessage respects master toggle, service flag, archive, chat type, and bot filters', () => {
    const baseCtx = {
      chatType: 'private' as const,
      isArchived: false,
      isBotChat: false,
      isFromBot: false,
      isService: false
    };

    expect(shouldSaveDeletedMessage({...DEFAULT_AYU_FLAGS}, baseCtx)).toBe(false);

    const enabled = {...DEFAULT_AYU_FLAGS, EnableSaveDeletedMessages: true};
    expect(shouldSaveDeletedMessage(enabled, baseCtx)).toBe(true);
    expect(shouldSaveDeletedMessage(enabled, {...baseCtx, isService: true})).toBe(false);

    expect(shouldSaveDeletedMessage(enabled, {...baseCtx, isArchived: true})).toBe(true);
    expect(shouldSaveDeletedMessage({...enabled, SaveInArchivedChats: false}, {...baseCtx, isArchived: true})).toBe(false);

    expect(shouldSaveDeletedMessage({...enabled, SaveDeletedInPrivateChats: false}, {...baseCtx, chatType: 'private'})).toBe(false);
    expect(shouldSaveDeletedMessage({...enabled, SaveDeletedInGroups: false}, {...baseCtx, chatType: 'group'})).toBe(false);
    expect(shouldSaveDeletedMessage({...enabled, SaveDeletedInChannels: false}, {...baseCtx, chatType: 'channel'})).toBe(false);
    expect(shouldSaveDeletedMessage(enabled, {...baseCtx, chatType: 'group'})).toBe(true);
    expect(shouldSaveDeletedMessage(enabled, {...baseCtx, chatType: 'channel'})).toBe(true);

    expect(shouldSaveDeletedMessage(enabled, {...baseCtx, isBotChat: true})).toBe(false);
    expect(shouldSaveDeletedMessage({...enabled, SaveDeletedMessageForBot: true}, {...baseCtx, isBotChat: true})).toBe(true);

    expect(shouldSaveDeletedMessage(enabled, {...baseCtx, isFromBot: true})).toBe(false);
    expect(shouldSaveDeletedMessage({...enabled, SaveDeletedMessageForBotUser: true}, {...baseCtx, isFromBot: true})).toBe(true);
  });

  it('shouldSaveEditedMessage respects master toggle, archive, and text/entity diffs', () => {
    const baseCtx = {
      isArchived: false,
      oldText: 'hello',
      newText: 'hello world'
    };

    expect(shouldSaveEditedMessage({...DEFAULT_AYU_FLAGS}, baseCtx)).toBe(false);

    const enabled = {...DEFAULT_AYU_FLAGS, EnableSaveEditsHistory: true};
    expect(shouldSaveEditedMessage(enabled, baseCtx)).toBe(true);
    expect(shouldSaveEditedMessage({...enabled, SaveInArchivedChats: false}, {...baseCtx, isArchived: true})).toBe(false);
    expect(shouldSaveEditedMessage(enabled, {...baseCtx, isArchived: true})).toBe(true);

    expect(shouldSaveEditedMessage(enabled, {
      isArchived: false,
      oldText: 'same',
      newText: 'same'
    })).toBe(false);

    expect(shouldSaveEditedMessage(enabled, {
      isArchived: false,
      oldText: 'same',
      newText: 'same',
      oldEntities: [{_: 'messageEntityBold', offset: 0, length: 4}],
      newEntities: [{_: 'messageEntityBold', offset: 0, length: 4}]
    })).toBe(false);

    expect(shouldSaveEditedMessage(enabled, {
      isArchived: false,
      oldText: 'same',
      newText: 'same',
      oldEntities: [{_: 'messageEntityBold', offset: 0, length: 4}],
      newEntities: [{_: 'messageEntityItalic', offset: 0, length: 4}]
    })).toBe(true);
  });
});

describe('AyuMoments local storage round-trips', () => {
  beforeEach(async() => {
    resetAyuMemoryForTests();
    await clearAyuDatabase('acc1');
    await clearAyuDatabase('acc2');
  });

  afterEach(async() => {
    await clearAyuDatabase('acc1');
    await clearAyuDatabase('acc2');
    resetAyuMemoryForTests();
  });

  it('isolates deleted messages by account and sorts descending by mid', async() => {
    await saveDeletedMessageRecord({
      key: makeDeletedKey('acc1', 10, 5),
      accountId: 'acc1',
      peerId: 10,
      mid: 5,
      date: 1700000005,
      deletedAt: 1700000100,
      message: makeTextMessage(5, 'older')
    });
    await saveDeletedMessageRecord({
      key: makeDeletedKey('acc1', 10, 12),
      accountId: 'acc1',
      peerId: 10,
      mid: 12,
      date: 1700000012,
      deletedAt: 1700000100,
      message: makeTextMessage(12, 'newer')
    });
    await saveDeletedMessageRecord({
      key: makeDeletedKey('acc2', 10, 99),
      accountId: 'acc2',
      peerId: 10,
      mid: 99,
      date: 1700000099,
      deletedAt: 1700000100,
      message: makeTextMessage(99, 'other account')
    });

    const acc1Records = await getDeletedMessagesForPeer('acc1', 10);
    expect(acc1Records.map((r) => r.mid)).toEqual([12, 5]);
    expect(acc1Records.map((r) => r.message.message)).toEqual(['newer', 'older']);

    const acc2Records = await getDeletedMessagesForPeer('acc2', 10);
    expect(acc2Records.map((r) => r.mid)).toEqual([99]);
  });

  it('returns edit history in chronological order and reports accurate stats', async() => {
    await saveEditedMessageRecord({
      key: makeEditedKey('acc1', 20, 7, 1700000200, 1700000200000),
      accountId: 'acc1',
      peerId: 20,
      mid: 7,
      text: 'second',
      date: 1700000000,
      editDate: 1700000200,
      savedAt: 1700000200000
    });
    await saveEditedMessageRecord({
      key: makeEditedKey('acc1', 20, 7, 1700000100, 1700000100000),
      accountId: 'acc1',
      peerId: 20,
      mid: 7,
      text: 'first',
      date: 1700000000,
      editDate: 1700000100,
      savedAt: 1700000100000
    });
    await saveDeletedMessageRecord({
      key: makeDeletedKey('acc1', 20, 8),
      accountId: 'acc1',
      peerId: 20,
      mid: 8,
      date: 1700000000,
      deletedAt: 1700000300,
      message: makeTextMessage(8, 'deleted')
    });

    const history = await getEditHistoryForMessage('acc1', 20, 7);
    expect(history.map((h) => h.text)).toEqual(['first', 'second']);
    expect(await getAyuDbStats('acc1')).toEqual({
      deletedCount: 1,
      editedCount: 2,
      lastSeenCount: 0,
      readDatesCount: 0,
      mediaCount: 0,
      precacheCount: 0
    });
    expect(await getAyuDbStats('acc2')).toEqual({
      deletedCount: 0,
      editedCount: 0,
      lastSeenCount: 0,
      readDatesCount: 0,
      mediaCount: 0,
      precacheCount: 0
    });
  });

  it('exports, imports, rejects malformed payloads, and clears per account (including lastSeen and readDates)', async() => {
    await saveDeletedMessageRecord({
      key: makeDeletedKey('acc1', 30, 1),
      accountId: 'acc1',
      peerId: 30,
      mid: 1,
      date: 1700000001,
      deletedAt: 1700000050,
      message: makeTextMessage(1, 'saved deleted')
    });
    await saveEditedMessageRecord({
      key: makeEditedKey('acc1', 30, 2, 1700000020, 1700000020000),
      accountId: 'acc1',
      peerId: 30,
      mid: 2,
      text: 'original text',
      date: 1700000010,
      editDate: 1700000020,
      savedAt: 1700000020000
    });
    await saveLastSeenRecord({
      key: makeLastSeenKey('acc1', 501),
      accountId: 'acc1',
      userId: 501,
      wasOnline: 1700000123,
      recordedAt: 1700000150
    });
    await saveReadDateRecord({
      key: makeReadDateKey('acc1', 30, 42),
      accountId: 'acc1',
      peerId: 30,
      maxId: 42,
      readAt: 1700000200
    });

    const exported = await exportAyuDatabase('acc1');
    expect(exported.schemaVersion).toBe(1);
    expect(exported.deletedMessages).toHaveLength(1);
    expect(exported.editedMessages).toHaveLength(1);
    expect(exported.lastSeen).toHaveLength(1);
    expect(exported.readDates).toHaveLength(1);

    await expect(importAyuDatabase('acc2', null)).rejects.toThrow();
    await expect(importAyuDatabase('acc2', {schemaVersion: 2})).rejects.toThrow();

    const imported = await importAyuDatabase('acc2', exported);
    expect(imported).toEqual({deletedImported: 1, editedImported: 1});
    expect(await getAyuDbStats('acc2')).toEqual({
      deletedCount: 1,
      editedCount: 1,
      lastSeenCount: 1,
      readDatesCount: 1,
      mediaCount: 0,
      precacheCount: 0
    });
    const importedMsg = (await getDeletedMessagesForPeer('acc2', 30))[0].message as Message.message & {
      exterayondDeleted?: boolean;
    };
    expect(importedMsg.exterayondDeleted).toBe(true);
    expect(await getLastSeenForUser('acc2', 501)).toBe(1700000123);
    expect(await getSavedReadDateForMessage('acc2', 30, 40)).toBe(1700000200);

    await clearAyuDatabase('acc1');
    expect(await getAyuDbStats('acc1')).toEqual({
      deletedCount: 0,
      editedCount: 0,
      lastSeenCount: 0,
      readDatesCount: 0,
      mediaCount: 0,
      precacheCount: 0
    });
    expect(await getLastSeenForUser('acc1', 501)).toBeUndefined();
    expect(await getSavedReadDateForMessage('acc1', 30, 40)).toBeUndefined();
    expect(await getAyuDbStats('acc2')).toEqual({
      deletedCount: 1,
      editedCount: 1,
      lastSeenCount: 1,
      readDatesCount: 1,
      mediaCount: 0,
      precacheCount: 0
    });
  });

  it('tracks local Last Seen monotonically and isolates per account', async() => {
    await saveLastSeenRecord({
      key: makeLastSeenKey('acc1', 700),
      accountId: 'acc1',
      userId: 700,
      wasOnline: 1700000500,
      recordedAt: 1700000501
    });
    // Older timestamp must not overwrite a newer saved last-seen
    await saveLastSeenRecord({
      key: makeLastSeenKey('acc1', 700),
      accountId: 'acc1',
      userId: 700,
      wasOnline: 1700000400,
      recordedAt: 1700000600
    });
    expect(await getLastSeenForUser('acc1', 700)).toBe(1700000500);

    // Newer timestamp advances saved last-seen
    await saveLastSeenRecord({
      key: makeLastSeenKey('acc1', 700),
      accountId: 'acc1',
      userId: 700,
      wasOnline: 1700000800,
      recordedAt: 1700000801
    });
    await saveLastSeenRecord({
      key: makeLastSeenKey('acc2', 700),
      accountId: 'acc2',
      userId: 700,
      wasOnline: 1700000100,
      recordedAt: 1700000101
    });

    const acc1Map = await getLastSeenForAccount('acc1');
    expect(acc1Map.get(700)).toBe(1700000800);
    expect((await getLastSeenForAccount('acc2')).get(700)).toBe(1700000100);
    expect(await getLastSeenForUser('acc1', 999)).toBeUndefined();
  });

  it('returns earliest covering read date (maxId >= mid) isolated by account and peer', async() => {
    await saveReadDateRecord({
      key: makeReadDateKey('acc1', 42, 100),
      accountId: 'acc1',
      peerId: 42,
      maxId: 100,
      readAt: 1700002000
    });
    await saveReadDateRecord({
      key: makeReadDateKey('acc1', 42, 150),
      accountId: 'acc1',
      peerId: 42,
      maxId: 150,
      readAt: 1700001000
    });
    await saveReadDateRecord({
      key: makeReadDateKey('acc1', 42, 50),
      accountId: 'acc1',
      peerId: 42,
      maxId: 50,
      readAt: 1700000500
    });
    await saveReadDateRecord({
      key: makeReadDateKey('acc2', 42, 200),
      accountId: 'acc2',
      peerId: 42,
      maxId: 200,
      readAt: 1700000100
    });

    expect(await getSavedReadDateForMessage('acc1', 42, 80)).toBe(1700001000);
    expect(await getSavedReadDateForMessage('acc1', 42, 120)).toBe(1700001000);
    expect(await getSavedReadDateForMessage('acc1', 42, 151)).toBeUndefined();
    expect(await getSavedReadDateForMessage('acc1', 43, 80)).toBeUndefined();
    expect(await getSavedReadDateForMessage('acc2', 42, 80)).toBe(1700000100);
  });
});

describe('AyuMoments Phase 2 exception filters & runtime helpers', () => {
  const originalManagers = rootScope.managers;

  beforeEach(() => {
    ayuTestMocks.confirmation.mockReset();
    resetExterayondSettings();
    rootScope.managers = {
      appMessagesManager: {
        setExterayondGhostFlags: vi.fn(),
        setExterayondAyuFlags: vi.fn()
      },
      appUsersManager: {
        updateMyOnlineStatus: vi.fn()
      }
    } as any;
  });

  afterEach(() => {
    resetExterayondSettings();
    rootScope.managers = originalManagers;
  });

  it('parses, serializes, and evaluates exception peer lists in blacklist and whitelist modes', () => {
    expect([...parseAyuExceptionPeerIds(' 10, -200, 0, abc, 10, 300 ')]).toEqual([10, -200, 300]);
    expect(serializeAyuExceptionPeerIds([10, 0, -200, 10, Number.NaN])).toBe('10,-200');

    expect(matchesAyuExceptionFilter(undefined, 1, '')).toBe(true);
    expect(matchesAyuExceptionFilter(10, 0, '10,-200')).toBe(false);
    expect(matchesAyuExceptionFilter(99, 0, '10,-200')).toBe(true);
    expect(matchesAyuExceptionFilter(10, 1, '10,-200')).toBe(true);
    expect(matchesAyuExceptionFilter(99, 1, '10,-200')).toBe(false);

    const delCtx = {
      peerId: 10,
      chatType: 'private' as const,
      isArchived: false,
      isBotChat: false,
      isFromBot: false,
      isService: false
    };
    const delEnabled = {...DEFAULT_AYU_FLAGS, EnableSaveDeletedMessages: true};
    expect(shouldSaveDeletedMessage({...delEnabled, SaveDeletedExceptionsMode: 0, SaveDeletedExceptions: '10'}, delCtx)).toBe(false);
    expect(shouldSaveDeletedMessage({...delEnabled, SaveDeletedExceptionsMode: 0, SaveDeletedExceptions: '20'}, delCtx)).toBe(true);
    expect(shouldSaveDeletedMessage({...delEnabled, SaveDeletedExceptionsMode: 1, SaveDeletedExceptions: '10'}, delCtx)).toBe(true);
    expect(shouldSaveDeletedMessage({...delEnabled, SaveDeletedExceptionsMode: 1, SaveDeletedExceptions: '20'}, delCtx)).toBe(false);

    const editCtx = {
      peerId: -200,
      isArchived: false,
      oldText: 'a',
      newText: 'b'
    };
    const editEnabled = {...DEFAULT_AYU_FLAGS, EnableSaveEditsHistory: true};
    expect(shouldSaveEditedMessage({...editEnabled, SaveEditedExceptionsMode: 0, SaveEditedExceptions: '-200'}, editCtx)).toBe(false);
    expect(shouldSaveEditedMessage({...editEnabled, SaveEditedExceptionsMode: 0, SaveEditedExceptions: '10'}, editCtx)).toBe(true);
    expect(shouldSaveEditedMessage({...editEnabled, SaveEditedExceptionsMode: 1, SaveEditedExceptions: '-200'}, editCtx)).toBe(true);
    expect(shouldSaveEditedMessage({...editEnabled, SaveEditedExceptionsMode: 1, SaveEditedExceptions: '10'}, editCtx)).toBe(false);
  });

  it('getUserStatusString uses local exterayondLastSeen only when enabled and server status is hidden', () => {
    const now = (Date.now() / 1000) | 0;
    const hiddenUser = {
      _: 'user',
      id: 42,
      pFlags: {},
      status: {_: 'userStatusRecently'},
      exterayondLastSeen: now - 120
    } as unknown as User.user;

    expect(getUserStatusString(hiddenUser).dataset.key).toBe('Lately');

    setExterayondSetting('SaveLocalLastSeen', true);
    expect(getUserStatusString(hiddenUser).dataset.key).toBe('Peer.Status.minAgo');

    const onlineUser = {
      _: 'user',
      id: 43,
      pFlags: {},
      status: {_: 'userStatusOnline', expires: now + 300},
      exterayondLastSeen: now - 120
    } as unknown as User.user;
    expect(getUserStatusString(onlineUser).dataset.key).toBe('Online');

    const offlineUser = {
      _: 'user',
      id: 44,
      pFlags: {},
      status: {_: 'userStatusOffline', was_online: now - 10},
      exterayondLastSeen: now - 600
    } as unknown as User.user;
    expect(getUserStatusString(offlineUser).dataset.key).toBe('Peer.Status.justNow');
  });

  it('confirmOpenStory bypasses prompt when OFF and confirms via popup when ON', async() => {
    expect(await confirmOpenStory()).toBe(true);
    expect(ayuTestMocks.confirmation).not.toHaveBeenCalled();

    setExterayondSetting('AskBeforeOpeningStory', true);
    ayuTestMocks.confirmation.mockResolvedValueOnce(undefined);
    expect(await confirmOpenStory()).toBe(true);
    expect(ayuTestMocks.confirmation).toHaveBeenCalledWith({
      managers: rootScope.managers,
      titleLangKey: 'Exterayond.Ayu.AskStory.Title',
      descriptionLangKey: 'Exterayond.Ayu.AskStory.Confirm',
      button: {langKey: 'Open'}
    });

    ayuTestMocks.confirmation.mockRejectedValueOnce(new Error('cancelled'));
    expect(await confirmOpenStory()).toBe(false);
  });
});

describe('disableAllAyuFeatures', () => {
  const originalManagers = rootScope.managers;

  beforeEach(() => {
    resetExterayondSettings();
    rootScope.managers = {
      appMessagesManager: {
        setExterayondGhostFlags: vi.fn(),
        setExterayondAyuFlags: vi.fn()
      },
      appUsersManager: {
        updateMyOnlineStatus: vi.fn()
      }
    } as any;
  });

  afterEach(() => {
    resetExterayondSettings();
    rootScope.managers = originalManagers;
  });

  it('turns off Ayu toggles and Ghost Mode in one shot', () => {
    setExterayondSetting('EnableSaveDeletedMessages', true);
    setExterayondSetting('EnableSaveEditsHistory', true);
    setExterayondSetting('SaveDeletedMessageForBotUser', true);
    setExterayondSetting('SaveDeletedMessageForBot', true);
    setExterayondSetting('SaveLocalLastSeen', true);
    setExterayondSetting('OEAyuSaveReadDate', true);
    setExterayondSetting('AskBeforeOpeningStory', true);
    setExterayondSetting('TranslucentDeletedMessages', true);
    setExterayondSetting('UseDeletedIcon', true);
    setExterayondGhostMode(true);
    expect(isExterayondGhostModeActive()).toBe(true);

    disableAllAyuFeatures();

    const [settings] = useExterayondSettings();
    expect(settings.EnableSaveDeletedMessages).toBe(false);
    expect(settings.EnableSaveEditsHistory).toBe(false);
    expect(settings.SaveDeletedMessageForBotUser).toBe(false);
    expect(settings.SaveDeletedMessageForBot).toBe(false);
    expect(settings.SaveLocalLastSeen).toBe(false);
    expect(settings.OEAyuSaveReadDate).toBe(false);
    expect(settings.AskBeforeOpeningStory).toBe(false);
    expect(settings.TranslucentDeletedMessages).toBe(false);
    expect(settings.UseDeletedIcon).toBe(false);
    expect(isExterayondGhostModeActive()).toBe(false);
  });
});
