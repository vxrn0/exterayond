export {};

/**
 * The exteraless settings store: OE* keys, Android defaults, clamping of
 * untrusted persisted values, and the CSS mappings that drive the two wired
 * behaviors (avatarCorners, sectionRadius).
 */

const localStorageStub = vi.hoisted(() => {
  const values: Record<string, string> = {};
  return {
    values,
    getItem: (key: string): string | null => key in values ? values[key] : null,
    setItem: (key: string, value: string): void => {
      values[key] = value;
    },
    removeItem: (key: string): void => {
      delete values[key];
    },
    clear: (): void => {
      for(const key of Object.keys(values)) delete values[key];
    }
  };
});

vi.stubGlobal('localStorage', localStorageStub);

const STORAGE_KEY = 'exterayond-settings';

// * the store is module state over localStorage: every test re-evaluates it
// * against the storage the test has set up
const loadStore = () => {
  vi.resetModules();
  return import('@stores/exterayondSettings');
};

describe('exterayond settings store', () => {
  beforeEach(() => {
    localStorageStub.clear();
  });

  test('defaults are the Android config values', async() => {
    const {OE_DEFAULTS, OE_AVATAR_CORNERS_MAX, OE_SECTION_RADIUS_STOCK, exterayondSettings} = await loadStore();
    expect(OE_DEFAULTS).toEqual({
      OEAppearanceAvatarCorners: 28,
      OEAppearanceSectionRadius: 20,
      OEAppearanceSingleCornerRadius: false,
      OEAppearanceSquareFab: true,
      OEAppearanceSeparateHeaders: true,
      OEAppearanceHideActionBarStatus: false,
      OEAppearanceSenderMiniAvatars: true,
      OEAppearanceCustomThemes: true,
      OEAppearanceGlassMessageMenu: true,
      OEAppearanceGlassOutlineStyle: 0,
      OEAppearanceCenterTitle: false,
      TypefaceUseDefault: true,
      OEAppearanceNewLoadingStyle: true,
      SliderStyle: 2,
      SwitchStyle: 2,
      OEAppearanceNewNavigationBarStyle: false,
      OEAppearanceM3ListItems: false,
      OEAppearanceMd3Dialogs: false,
      IgnoreUnreadCount: 1,
      TabTitleType: 0,
      OEAppearanceMd3Player: true,
      OEAppearanceMd3MiniPlayer: true,
      OEAppearanceMd3QrScanner: false,
      OEPlayerCoverStyle: 0,
      OEPlayerCoverSize: 100,
      OEPlayerCoverRadius: 28,
      OEPlayerDiscSpin: true,
      OEPlayerCoverSwipe: true,
      OEPlayerTitleAlign: 0,
      OEPlayerTitleSize: 1,
      OEPlayerTitleAbove: false,
      OEPlayerOrder: '',
      OEPlayerShowActions: true,
      OEPlayerShowModes: true,
      OEPlayerShowLike: true,
      OEPlayerShowSource: true,
      OEPlayerWavy: true,
      OEPlayerControlsSize: 1,
      OEPlayerColors: 0,
      OEPlayerBackground: 0,
      OEPlayerCoverExtend: true,
      OEPlayerLrclibAllowed: false,
      OEPlayerMiniCover: 0,
      OEPlayerMiniShape: 0,
      OEPlayerMiniProgress: 0,
      OEPlayerMiniColors: 1,
      OEPlayerMiniCompact: false,
      OEPlayerMiniArtist: true,
      OEPlayerMiniPrevious: false,
      OEPlayerMiniNext: true,
      OEPlayerMiniClose: true,
      OEChatsRemoveMessageTail: true,
      OEChatsHideCallButton: false,
      OEChatsHideChannelSearchButton: false,
      DisableDialogsFloatingButton: false,
      OEChatsStickerShape: 1,
      OEChatsBottomButton: 1,
      OEChatsAlwaysSendInHD: true,
      OEChatsPreferOriginalQuality: false,
      OEChatsInlineMathResult: true,
      useOSMDroidMap: false,
      OEChatsHideCameraTile: false,
      OEChatsStickerTimeSide: false,
      HideTimeForSticker: false,
      OEChatsShowResultsBeforeVoting: false,
      ShowOnlineStatus: false,
      OEChatsStripTrackingOnOpen: true,
      OEChatsStripTrackingOnPaste: true,
      OEChatsReplyColors: true,
      OEChatsReplyEmoji: true,
      OEChatsReplyBackground: true,
      OEChatsPauseVoice: false,
      OEChatsPauseRound: false,
      ShowSmallGIF: false,
      DoubleTapAction: 1,
      DoubleTapActionOut: 1,
      AutoPauseVideo: true,
      OEChatsHideReactionsChannels: false,
      OEChatsHideReactionsGroups: false,
      OEChatsHideReactionsPrivate: false,
      OERelativeLastSeen: false,
      OEAddCommaAfterMention: true,
      showSeconds: false,
      HidePhone: true,
      DisableNumberRounding: false,
      ZalgoFilter: false,
      UseEditedIcon: true,
      HideShareButtonInChannel: false,
      HideGiftButtonInChannel: false,
      IdDcType: 1,
      DontSendGreetingSticker: true,
      DontAutoPlayNextVoice: false,
      HidePremiumSection: false,
      HideHelpSection: true,
      DisableTrending: true,
      hideGroupSticker: false,
      hideSendAsChannel: false,
      stickerSize: 14,
      DeleteChatForBothSides: true,
      ConfirmAVMessage: false,
      AskBeforeCalling: true,
      repeatConfirm: true,
      showRepeat: false,
      Reactions: true,
      CopyLink: true,
      AddToFavorites: true,
      ChatMenuItemBoostGroup: true,
      ChatMenuItemLinkedChat: true,
      MediaViewerMenuItemForward: true,
      ActionBarButtonForward: true,
      TextBold: true,
      TextItalic: true,
      TextUnderline: true,
      TextStrikethrough: true,
      TextQuote: true,
      TextSpoiler: true,
      TextLink: true,
      TextCreateDate: true,
      DisableClickCommandToSend: false,
      DateOfForwardedMsg: false,
      ShowTimeHint: false,
      ConfirmAllLinks: false,
      SkipOpenLinkConfirm: false,
      FixLinkPreview: true,
      DisableLinkPreviewByDefault: false,
      DisableGlobalSearch: false,
      SortByUnread: false,
      OEAppearanceWallpaperPattern: true,
      OEAppearanceAttachedSidebar: false,
      OEAppearanceThemePalette: false,
      HideAllTab: false,
      OEChatsWideChannelPosts: false,
      OEChatsWideFeedPosts: false,
      HideStoriesFromHeader: true,
      HideDialogsSearchField: false,
      OEAppearanceHideAiEditor: false,
      OEAppearanceHideMessageSummary: false,
      SearchHashtagDefaultPageChat: 0,
      SearchHashtagDefaultPageChannel: 0,
      OEPillActivePills: '5,6',
      OEPillHiddenPills: '',
      OEPillInfiniteScrolling: true,
      OEPillLastActiveId: -1,
      OEAppearanceMainMenuLayout: '',
      showAddToSavedMessages: false,
      CopyPhoto: false,
      showReport: false,
      showMessageDetails: false,
      showViewHistory: false,
      bubbleRadius: 17,
      sendReadMessagePackets: true,
      sendReadStoriesPackets: true,
      sendOnlinePackets: true,
      sendUploadProgress: true,
      sendOfflinePacketAfterOnline: false,
      sendReadMessagePacketsLocked: false,
      sendReadStoriesPacketsLocked: false,
      sendOnlinePacketsLocked: false,
      sendUploadProgressLocked: false,
      sendOfflinePacketAfterOnlineLocked: false,
      markReadAfterSend: true,
      silentMessageByDefault: false,
      ghostScheduledSend: false,
      showGhostInDrawer: false,
      showGhostModeStatus: false,
      OEIconPacksEnabled: false,
      OEIconPacksActive: '',
      OEIconPacksEditing: '',
      EnableSaveDeletedMessages: false,
      EnableSaveEditsHistory: false,
      SaveDeletedExceptionsMode: 0,
      SaveDeletedExceptions: '',
      SaveEditedExceptionsMode: 0,
      SaveEditedExceptions: '',
      SaveInArchivedChats: true,
      SaveDeletedInPrivateChats: true,
      SaveDeletedInGroups: true,
      SaveDeletedInChannels: true,
      SaveDeletedMessageForBotUser: false,
      SaveDeletedMessageForBot: false,
      SaveLocalLastSeen: false,
      OEAyuSaveReadDate: false,
      ReplyToDeletedAsQuote: true,
      AskBeforeOpeningStory: false,
      TranslucentDeletedMessages: true,
      UseDeletedIcon: true,
      CustomDeletedMark: '',
      DeletedMarkColor: 0,
      ActionBarButtonCopy: false,
      ActionBarButtonDelete: true,
      ActionBarButtonSave: false,
      ActionBarButtonSendNow: true,
      MediaViewerMenuItemCopy: true,
      MediaViewerMenuItemDelete: true,
      MediaViewerMenuItemDownload: true,
      MediaViewerMenuItemEdit: true,
      MediaViewerMenuItemRotate: true,
      OEAiBaseUrl: 'https://api.openai.com/v1',
      OEAiEnabled: false,
      OEAiModel: 'gpt-4o-mini',
      OEAiReplaceEditor: false,
      OEAiReplaceSummary: false,
      OEAiSystemPrompt: '',
      OEAppearanceBaseIconPack: 0,
      OEAppearanceColorSeedSource: 0,
      OEAppearanceCustomSeedHex: '',
      OEAppearanceDividerStyle: 2,
      OEAppearanceIosChatHeader: false,
      OEAppearanceIosNavBar: false,
      OEAppearanceMonetStyle: 0,
      OEAppearancePaletteMode: 0,
      OEAppearanceProfileMusicCard: true,
      OEChatsClickToggleRecordMode: false,
      OEChatsInlineAngleUnit: 0,
      OEChatsInlineCurrency: false,
      OEChatsInlineDigitGrouping: false,
      OEChatsInlineResults: true,
      OEChatsInlineTimeZones: true,
      OEChatsInlineUnitConversion: true,
      OEChatsSendPremiumEmojiAsSticker: false,
      OEDesktopAccountShortcuts: false,
      OEDesktopBossKeyBlurBackdrop: true,
      OEDesktopBossKeyEnabled: false,
      OEDesktopBossKeyIdleMinutes: 0,
      OEDesktopChatColumnFullWidth: false,
      OEDesktopChatColumnWidth: 696,
      OEDesktopCommandPalette: true,
      OEDesktopCompactDensity: false,
      OEDesktopDynamicFavicon: false,
      OEDesktopPipAutoReturn: true,
      OEDesktopPipHeight: 760,
      OEDesktopPipWidth: 430,
      OEDesktopPrivacyTabTitle: false,
      OEDesktopPrivacyTabTitleText: 'Document',
      OEDesktopSplitView: false,
      OEDesktopSplitViewPeerId: '',
      OEDesktopSplitViewRatio: 50,
      OEDesktopUserCssEnabled: false,
      OEEmojiCustomFontEnabled: false,
      OEEmojiPackId: '',
      OEFeedCategories: '',
      OEFeedExcludedPeers: '',
      OEHidePremiumEffectsAvatars: false,
      OEHidePremiumEffectsEmojiAnimations: false,
      OEHidePremiumEffectsProfile: false,
      OEHidePremiumEffectsReactions: false,
      OEHidePremiumEffectsReplies: false,
      OEHidePremiumEffectsStatuses: false,
      OEHidePremiumEffectsStickers: false,
      OEHidePremiumEffectsWallpapers: false,
      OEIconReplacements: '',
      OELookSeasonalEffect: 0,
      OELookSeasonalScope: 0,
      OEMapFixCoordinateDrift: true,
      OEMapPreviewProvider: 0,
      OEMediaVoiceGainBoost: false,
      OEMediaVoiceNoiseSuppression: false,
      OEOtherLocalPremium: false,
      OEPillBtcTargetCurrency: 'USD',
      OEPillEthTargetCurrency: 'USD',
      OEPillEurTargetCurrency: 'USD',
      OEPillExternalDataEnabled: false,
      OEPillGoldTargetCurrency: 'USD',
      OEPillGramTargetCurrency: 'USD',
      OEPillUsdTargetCurrency: 'EUR',
      OEPillWeatherCity: '',
      OEPillWeatherUnit: 0,
      OEPlayerIndependentPitch: false,
      OEReverseImageEngine: 0,
      OEShowFeedTab: false,
      OEShowFeedUnreadCounter: true,
      OETransAutoEnabled: false,
      OETransBeforeSendEnabled: false,
      OETransBeforeSendLang: 'en',
      OETransDeepLUseFreeApi: true,
      OETransDoNotTranslate: '',
      OETransKeepOriginal: false,
      OETransProvider: 0,
      OETransTargetLang: '',
      TextHighlight: true,
      TextMonospace: true,
      TextSubscript: true,
      TextSuperscript: true,
      ActionBarButtonEdit: false,
      ActionBarButtonReply: false,
      ActionBarButtonSelectBetween: false,
      ChatMenuItemDeleteOwnMessages: false,
      ChatMenuItemGoToMessage: false,
      ChatMenuItemHideTitle: false,
      ChatMenuItemToBeginning: false,
      DefaultDeleteMenuBanUsers: false,
      DefaultDeleteMenuDeleteAll: false,
      DefaultDeleteMenuReportSpam: false,
      MediaViewerMenuItemNoQuoteForward: false,
      MediaViewerMenuItemScanQRCode: false,
      MediaViewerMenuItemSetProfilePhoto: true,
      OEAiActiveProviderId: '',
      OEAiActiveRoleId: '',
      OEAiInsertAsQuote: false,
      OEAiShowResponseOnly: false,
      OEAiTemperature: 0.7,
      OEAppearanceEventType: 0,
      OEAppearanceHeaderBlurStyle: 0,
      OEAppearanceHideAccountsSection: false,
      OEAppearanceHideIvSummary: false,
      OEAppearanceHideNavBarLabels: false,
      OEAppearanceLocalPremiumFolderIcons: false,
      OEAppearanceNewFabStyle: false,
      OEAppearanceNewProfileActionsStyle: false,
      OEAppearanceShowForwardsCount: false,
      OEAppearanceStickerCornerRoundness: 0,
      OEAppearanceTitleCustomText: '',
      OEAppearanceTitleText: 0,
      OEAyuFiltersEnabled: false,
      OEAyuForwardProtectedAsCopy: false,
      OEAyuSaveMedia: false,
      OEAyuSaveMediaBots: false,
      OEAyuSaveMediaChannels: false,
      OEAyuSaveMediaGroups: true,
      OEAyuSaveMediaPrivate: true,
      OEAyuSaveMediaSaved: false,
      OEChatsDisableMarkdown: false,
      OEChatsDontAutoplayWidgets: false,
      OEChatsHideMoneyButton: false,
      OEChatsIgnoreBlocked: false,
      OEChatsInlineAutoTargetCurrency: false,
      OEChatsInlineGhostPreview: false,
      OEChatsKeepAttachButton: false,
      OEChatsQuickReactions: '',
      OEChatsSendCommentAfterForward: false,
      OEChatsShowSpoilersDirectly: false,
      OEChatsSwipeActionsEnabled: false,
      OEChatsSwipeLeftAction: 1,
      OEChatsSwipeRightAction: 0,
      OEChatsTextStyleOrder: '',
      OEChatsUnreadCapsule: false,
      OEGeneralBotPrivacyAlwaysAsk: true,
      OEGeneralBotPrivacyEnabled: false,
      OEGeneralBotPrivacyUserId: '',
      OEGeneralMutedPushAccounts: '',
      OEGeneralNameOrder: 0,
      OEGeneralRememberAllBackMessages: false,
      OEGeneralStartupFolderId: 0,
      OEGeneralStartupFolderLastId: 0,
      OEGeneralStartupFolderMode: 0,
      OEPlayerActionsStyle: 0,
      OEPlayerMiniTop: false,
      OEPlayerRhythmBackground: false,
      OEPluginsSortMode: 0,
      ShowAdminActions: true,
      ShowChangePermissions: true,
      ShowCopyAsSticker: false,
      ShowRepeatAsCopy: false,
      ShowReplyInPrivate: false,
      ShowShareMessages: true
    });
    expect(OE_AVATAR_CORNERS_MAX).toBe(28);
    expect(OE_SECTION_RADIUS_STOCK).toBe(20);
    expect(exterayondSettings.OEAppearanceAvatarCorners).toBe(28);
    expect(exterayondSettings.OEAppearanceSectionRadius).toBe(20);
    expect(exterayondSettings.OEChatsRemoveMessageTail).toBe(true);
  });

  test('the menu composition gates default to the stock menus (MENU-03/05)', async() => {
    const {exterayondSettings, setExterayondSetting, resetExterayondSettings} = await loadStore();
    // * Android's defaults for the wired menu items are all true: a fresh
    // * client renders the stock menus (reactions strip, copy link, favorites,
    // * the header menu's boost and linked-chat rows)
    const keys = ['Reactions', 'CopyLink', 'AddToFavorites', 'ChatMenuItemBoostGroup', 'ChatMenuItemLinkedChat'] as const;
    for(const key of keys) {
      expect(exterayondSettings[key]).toBe(true);
    }

    // * off hides the item from its owner menu; the store keeps the value
    for(const key of keys) setExterayondSetting(key, false);
    for(const key of keys) {
      expect(exterayondSettings[key]).toBe(false);
    }

    // * reset restores the stock menus
    resetExterayondSettings();
    for(const key of keys) {
      expect(exterayondSettings[key]).toBe(true);
    }
  });

  test('the newer menu composition gates default to the stock surfaces (075: MENU-06/07/08)', async() => {
    const {exterayondSettings, setExterayondSetting, resetExterayondSettings} = await loadStore();
    // * Android's defaults for the wired media-viewer, selection-bar and
    // * text-style items are all true: a fresh client renders the stock
    // * viewer menu, selection bar and formatting tooltip
    const keys = [
      'MediaViewerMenuItemForward',
      'ActionBarButtonForward',
      'TextBold',
      'TextItalic',
      'TextUnderline',
      'TextStrikethrough',
      'TextQuote',
      'TextSpoiler',
      'TextLink',
      'TextCreateDate'
    ] as const;
    for(const key of keys) {
      expect(exterayondSettings[key]).toBe(true);
    }

    for(const key of keys) setExterayondSetting(key, false);
    for(const key of keys) {
      expect(exterayondSettings[key]).toBe(false);
    }

    resetExterayondSettings();
    for(const key of keys) {
      expect(exterayondSettings[key]).toBe(true);
    }
  });

  test('clamps out-of-range and non-finite values', async() => {
    const {clampExterayondSetting, OE_DEFAULTS} = await loadStore();
    expect(clampExterayondSetting('OEAppearanceAvatarCorners', 999)).toBe(28);
    expect(clampExterayondSetting('OEAppearanceAvatarCorners', -3)).toBe(0);
    expect(clampExterayondSetting('OEAppearanceAvatarCorners', 14.6)).toBe(15);
    expect(clampExterayondSetting('OEAppearanceSectionRadius', NaN)).toBe(OE_DEFAULTS.OEAppearanceSectionRadius);
    expect(clampExterayondSetting('OEAppearanceSectionRadius', Infinity)).toBe(OE_DEFAULTS.OEAppearanceSectionRadius);
    expect(clampExterayondSetting('stickerSize', 12.75)).toBe(12.75);
    expect(clampExterayondSetting('stickerSize', -1)).toBe(4);
    expect(clampExterayondSetting('stickerSize', 100)).toBe(20);
    expect(clampExterayondSetting('stickerSize', NaN)).toBe(14);
    expect(clampExterayondSetting('OEPlayerCoverStyle', 4)).toBe(3);
    expect(clampExterayondSetting('OEPlayerCoverStyle', -1)).toBe(0);
    expect(clampExterayondSetting('OEPlayerCoverSize', 40)).toBe(60);
    expect(clampExterayondSetting('OEPlayerCoverRadius', 99)).toBe(48);
    expect(clampExterayondSetting('OEPlayerTitleAlign', 2)).toBe(1);
    expect(clampExterayondSetting('OEPlayerTitleSize', 3)).toBe(2);
    expect(clampExterayondSetting('OEPlayerControlsSize', -5)).toBe(0);
    expect(clampExterayondSetting('OEPlayerMiniCover', 3)).toBe(2);
    expect(clampExterayondSetting('OEPlayerMiniShape', -1)).toBe(0);
    expect(clampExterayondSetting('OEPlayerMiniProgress', 7)).toBe(3);
    // * the theme palette is a boolean since acceptance round 1 (F-2): numbers
    // * and strings fall back like any non-boolean value
    expect(clampExterayondSetting('OEAppearanceThemePalette', true)).toBe(true);
    expect(clampExterayondSetting('OEAppearanceThemePalette', 1 as any)).toBe(false);
    expect(clampExterayondSetting('OEAppearanceThemePalette', 'yes' as any)).toBe(false);
  });

  test('the player style mappings follow Android PlayerStyle', async() => {
    const {playerCoverSizeFraction, playerControlsScale, playerTitleSizes, getPlayerCoverStyle} = await loadStore();
    expect(playerCoverSizeFraction(100)).toBe(1);
    expect(playerCoverSizeFraction(60)).toBe(0.6);
    expect(playerCoverSizeFraction(85)).toBe(0.85);
    // * PlayerStyle.controlsScale: 0 compact 0.84, 1 normal 1, 2 large 1.14
    expect(playerControlsScale(0)).toBe(0.84);
    expect(playerControlsScale(1)).toBe(1);
    expect(playerControlsScale(2)).toBe(1.14);
    // * PlayerSheet.applyStyle title sizes: 0 22/15, 1 26/16, 2 31/17
    expect(playerTitleSizes(0)).toEqual([22, 15]);
    expect(playerTitleSizes(1)).toEqual([26, 16]);
    expect(playerTitleSizes(2)).toEqual([31, 17]);
    expect(getPlayerCoverStyle(2)).toBe(2);
    expect(getPlayerCoverStyle(9)).toBe(3);
  });

  test('the mini-player gates default to the stock plate and map PlayerStyle.miniProgress', async() => {
    const {
      exterayondSettings, setExterayondSetting, resetExterayondSettings,
      getPlayerMiniCover, getPlayerMiniShape, miniProgressLineVisible
    } = await loadStore();
    // * Android's defaults: the artist, the next-track and the close buttons
    // * show (the plate is the stock one); the cover and the shape are the
    // * stock rounded look
    expect(exterayondSettings.OEPlayerMiniArtist).toBe(true);
    expect(exterayondSettings.OEPlayerMiniNext).toBe(true);
    expect(exterayondSettings.OEPlayerMiniClose).toBe(true);
    expect(exterayondSettings.OEPlayerMiniCover).toBe(0);
    expect(exterayondSettings.OEPlayerMiniShape).toBe(0);
    expect(exterayondSettings.OEPlayerMiniProgress).toBe(0);

    // * off hides the row's surface; reset restores the stock plate
    for(const key of ['OEPlayerMiniArtist', 'OEPlayerMiniNext', 'OEPlayerMiniClose'] as const) {
      setExterayondSetting(key, false);
      expect(exterayondSettings[key]).toBe(false);
    }
    resetExterayondSettings();
    expect(exterayondSettings.OEPlayerMiniArtist).toBe(true);
    expect(exterayondSettings.OEPlayerMiniNext).toBe(true);
    expect(exterayondSettings.OEPlayerMiniClose).toBe(true);

    // * PlayerStyle.miniProgress: 0 ring, 1 line, 2 none, 3 border — only
    // * mode 1 (line) renders the bottom MediaProgressLine; 0 draws the ring,
    // * 3 draws the border fill, and 2 renders nothing
    expect(miniProgressLineVisible(0)).toBe(false);
    expect(miniProgressLineVisible(1)).toBe(true);
    expect(miniProgressLineVisible(2)).toBe(false);
    expect(miniProgressLineVisible(3)).toBe(false);
    expect(miniProgressLineVisible(9)).toBe(false);
    expect(getPlayerMiniCover(1)).toBe(1);
    expect(getPlayerMiniCover(5)).toBe(2);
    expect(getPlayerMiniShape(2)).toBe(2);
    expect(getPlayerMiniShape(-3)).toBe(0);
  });

  test('link modes match the Android two-flag contract and All wins conflicts', async() => {
    const {getOpenLinkConfirmation, setOpenLinkConfirmation, setExterayondSetting, exterayondSettings, resetExterayondSettings} = await loadStore();
    expect(getOpenLinkConfirmation()).toBe(0);
    setOpenLinkConfirmation(1);
    expect(exterayondSettings.ConfirmAllLinks).toBe(true);
    expect(exterayondSettings.SkipOpenLinkConfirm).toBe(false);
    setExterayondSetting('SkipOpenLinkConfirm', true);
    expect(getOpenLinkConfirmation()).toBe(1);
    setOpenLinkConfirmation(2);
    expect(exterayondSettings.ConfirmAllLinks).toBe(false);
    expect(exterayondSettings.SkipOpenLinkConfirm).toBe(true);
    for(const value of [-1, 3, 0.5, NaN]) setOpenLinkConfirmation(value);
    expect(getOpenLinkConfirmation()).toBe(2);
    resetExterayondSettings();
    expect(getOpenLinkConfirmation()).toBe(0);
  });

  test('the hashtag search page follows the Android chat/channel key split', async() => {
    const {getHashtagSearchType, setExterayondSetting, resetExterayondSettings} = await loadStore();
    // * 0 is the stock default: no type picked, the search opens on this chat
    expect(getHashtagSearchType(false)).toBeUndefined();
    expect(getHashtagSearchType(true)).toBeUndefined();
    setExterayondSetting('SearchHashtagDefaultPageChat', 1);
    setExterayondSetting('SearchHashtagDefaultPageChannel', 2);
    expect(getHashtagSearchType(false)).toBe('my');
    expect(getHashtagSearchType(true)).toBe('public');
    setExterayondSetting('SearchHashtagDefaultPageChat', 2);
    expect(getHashtagSearchType(false)).toBe('public');
    // * out-of-range values clamp to the ends of the Android 0..2 range
    setExterayondSetting('SearchHashtagDefaultPageChat', 5);
    expect(getHashtagSearchType(false)).toBe('public');
    setExterayondSetting('SearchHashtagDefaultPageChannel', -1);
    expect(getHashtagSearchType(true)).toBeUndefined();
    resetExterayondSettings();
    expect(getHashtagSearchType(true)).toBeUndefined();
    expect(getHashtagSearchType(false)).toBeUndefined();
  });

  test('the wallpaper pattern gate draws only pattern records while enabled', async() => {
    const {wallpaperDrawsPattern, setExterayondSetting, resetExterayondSettings} = await loadStore();
    const pattern = {_: 'wallPaper', slug: 'pattern', pFlags: {pattern: true}} as any;
    const image = {_: 'wallPaper', slug: 'photo1', pFlags: {}} as any;

    // * the default is stock: pattern records draw, everything else never does
    expect(wallpaperDrawsPattern(pattern)).toBe(true);
    expect(wallpaperDrawsPattern(image)).toBe(false);
    expect(wallpaperDrawsPattern(undefined)).toBe(false);
    // * an explicit override cannot make a non-pattern record draw
    expect(wallpaperDrawsPattern(image, true)).toBe(false);

    // * off is Android's intensity 0: no pattern layer, the gradient only
    setExterayondSetting('OEAppearanceWallpaperPattern', false);
    expect(wallpaperDrawsPattern(pattern)).toBe(false);

    resetExterayondSettings();
    expect(wallpaperDrawsPattern(pattern)).toBe(true);
  });

  test('the wallpaper pattern toggle announces itself on the live channel', async() => {
    const {setExterayondSetting} = await loadStore();
    const rootScope = (await import('@lib/rootScope')).default;
    const events: string[] = [];
    const listener = ({key}: {key: string}) => events.push(key);
    rootScope.addEventListener('exterayond_settings_updated', listener);

    setExterayondSetting('OEAppearanceWallpaperPattern', false);
    setExterayondSetting('OEAppearanceWallpaperPattern', false); // * unchanged: no event
    setExterayondSetting('SortByUnread', true); // * not a live key: no event
    expect(events).toEqual(['OEAppearanceWallpaperPattern']);

    setExterayondSetting('OEAppearanceWallpaperPattern', true);
    expect(events).toEqual(['OEAppearanceWallpaperPattern', 'OEAppearanceWallpaperPattern']);
    rootScope.removeEventListener('exterayond_settings_updated', listener);
  });

  test('the double-tap action follows the direction and keeps the Android enum (CHAT-10)', async() => {
    const {
      resolveDoubleTapAction,
      DOUBLE_TAP_ACTIONS,
      DOUBLE_TAP_INCOMING_OPTIONS,
      DOUBLE_TAP_OUTGOING_OPTIONS,
      doubleTapActionLangKey,
      setExterayondSetting
    } = await loadStore();

    // * the direction picks the key (ChatActivity.onDoubleClick's isOutOwner branch)
    expect(resolveDoubleTapAction(false, {DoubleTapAction: 4, DoubleTapActionOut: 0} as any)).toBe(4);
    expect(resolveDoubleTapAction(true, {DoubleTapAction: 4, DoubleTapActionOut: 0} as any)).toBe(0);
    // * the live store is the default source
    setExterayondSetting('DoubleTapActionOut', DOUBLE_TAP_ACTIONS.FORWARD);
    expect(resolveDoubleTapAction(true)).toBe(DOUBLE_TAP_ACTIONS.FORWARD);
    setExterayondSetting('DoubleTapActionOut', 1);

    // * the enum is Android's DoubleTap.kt verbatim
    expect(DOUBLE_TAP_ACTIONS).toEqual({
      NONE: 0,
      SEND_REACTIONS: 1,
      SHOW_REACTIONS: 2,
      TRANSLATE: 3,
      REPLY: 4,
      SAVE: 5,
      REPEAT: 6,
      REPEAT_AS_COPY: 7,
      EDIT: 8,
      TRANSLATE_LLM: 9,
      DELETE: 10,
      FORWARD: 11,
      DOWNLOAD: 12,
      COPY: 13
    });

    // * the hub lists are Android's showDoubleTapOptions minus the LLM
    // * translate (no web provider); the outgoing list alone appends Edit
    expect(DOUBLE_TAP_INCOMING_OPTIONS).not.toContain(DOUBLE_TAP_ACTIONS.TRANSLATE_LLM);
    expect(DOUBLE_TAP_INCOMING_OPTIONS).not.toContain(DOUBLE_TAP_ACTIONS.EDIT);
    expect(DOUBLE_TAP_OUTGOING_OPTIONS).toContain(DOUBLE_TAP_ACTIONS.EDIT);
    expect(DOUBLE_TAP_INCOMING_OPTIONS[0]).toBe(DOUBLE_TAP_ACTIONS.NONE);
    expect(DOUBLE_TAP_OUTGOING_OPTIONS[DOUBLE_TAP_OUTGOING_OPTIONS.length - 1]).toBe(DOUBLE_TAP_ACTIONS.DELETE);

    // * an imported Android-only value passes through and labels as Disable
    // * in the selector's fallback, never faked into another action
    expect(resolveDoubleTapAction(false, {DoubleTapAction: 9, DoubleTapActionOut: 1} as any)).toBe(9);
    expect(doubleTapActionLangKey(9)).toBe('Disable');
    expect(doubleTapActionLangKey(DOUBLE_TAP_ACTIONS.SEND_REACTIONS)).toBe('Exterayond.DoubleTap.SendReactions');
    expect(doubleTapActionLangKey(DOUBLE_TAP_ACTIONS.REPEAT)).toBe('Exterayond.MenuRepeat');
  });

  test('the custom themes gate drops the peer theme and wallpaper when off', async() => {
    const {resolveChatThemeOverride} = await loadStore();
    const wallPaper = {_: 'wallPaper', id: 7, pFlags: {}, settings: {_: 'wallPaperSettings', pFlags: {}}} as any;
    const theme = {_: 'theme', emoticon: '🎉', settings: []} as any;
    const getThemeByEmoticon = (emoticon: string) => emoticon === '🎉' ? theme : undefined;

    // * on (the default, stock Web K): a channel theme emoticon replaces the wallpaper
    const themed = {_: 'channelFull', wallpaper: wallPaper, theme_emoticon: '🎉'} as any;
    expect(resolveChatThemeOverride(themed, true, getThemeByEmoticon)).toEqual({theme, wallPaper: undefined});

    // * a wallpaper-only chat keeps its wallpaper; a userFull reads its own theme field
    const plain = {_: 'channelFull', wallpaper: wallPaper} as any;
    expect(resolveChatThemeOverride(plain, true, getThemeByEmoticon)).toEqual({theme: undefined, wallPaper});
    const userFull = {_: 'userFull', theme: {_: 'chatTheme', emoticon: '🎉'}} as any;
    expect(resolveChatThemeOverride(userFull, true, getThemeByEmoticon).theme).toBe(theme);

    // * an emoticon with no account theme keeps the wallpaper record
    const unknownEmoticon = {_: 'channelFull', wallpaper: wallPaper, theme_emoticon: '🐍'} as any;
    expect(resolveChatThemeOverride(unknownEmoticon, true, getThemeByEmoticon)).toEqual({theme: undefined, wallPaper});

    // * an emoticon carried by the wallpaper record itself resolves too
    const recordEmoticon = {_: 'channelFull', wallpaper: {...wallPaper, settings: {_: 'wallPaperSettings', pFlags: {}, emoticon: '🎉'}}} as any;
    expect(resolveChatThemeOverride(recordEmoticon, true, getThemeByEmoticon).theme).toBe(theme);

    // * off drops both — Android ChatActivity.setupChatTheme's early return
    expect(resolveChatThemeOverride(themed, false, getThemeByEmoticon)).toEqual({theme: undefined, wallPaper: undefined});
    expect(resolveChatThemeOverride(undefined, true, getThemeByEmoticon)).toEqual({theme: undefined, wallPaper: undefined});
  });

  test('Forced MD3 composes the Android settings and resets their original defaults', async() => {
    const {getMd3StyleCount, setAllMd3Styles, exterayondSettings, setExterayondSetting, resetExterayondSettings} = await loadStore();
    expect(getMd3StyleCount()).toBe(5);
    setAllMd3Styles(false);
    expect(getMd3StyleCount()).toBe(0);
    expect(exterayondSettings.SwitchStyle).toBe(0);
    setAllMd3Styles(true);
    expect(getMd3StyleCount()).toBe(9);
    expect(exterayondSettings.SliderStyle).toBe(2);
    expect(exterayondSettings.SwitchStyle).toBe(3);
    setExterayondSetting('SwitchStyle', 2);
    expect(getMd3StyleCount()).toBe(9);
    resetExterayondSettings();
    expect(getMd3StyleCount()).toBe(5);
  });

  test('the ninth MD3 part (dialogs) and QR scanner are included in the 9/9 master count', async() => {
    const {getMd3StyleCount, setAllMd3Styles, exterayondSettings, setExterayondSetting, resetExterayondSettings} = await loadStore();
    expect(exterayondSettings.OEAppearanceMd3Dialogs).toBe(false);
    expect(exterayondSettings.OEAppearanceMd3QrScanner).toBe(false);
    expect(getMd3StyleCount()).toBe(5);

    setAllMd3Styles(true);
    expect(exterayondSettings.OEAppearanceMd3Dialogs).toBe(true);
    expect(exterayondSettings.OEAppearanceMd3QrScanner).toBe(true);
    expect(getMd3StyleCount()).toBe(9);
    setExterayondSetting('OEAppearanceMd3Dialogs', false);
    expect(getMd3StyleCount()).toBe(8);

    resetExterayondSettings();
    expect(exterayondSettings.OEAppearanceMd3Dialogs).toBe(false);
    expect(exterayondSettings.OEAppearanceMd3QrScanner).toBe(false);
  });

  test('boolean settings reject non-boolean values', async() => {
    const {clampExterayondSetting, OE_DEFAULTS} = await loadStore();
    expect(clampExterayondSetting('OEChatsHideCallButton', true)).toBe(true);
    expect(clampExterayondSetting('OEChatsHideCallButton', 1 as any)).toBe(OE_DEFAULTS.OEChatsHideCallButton);
    expect(clampExterayondSetting('DisableDialogsFloatingButton', true)).toBe(true);
    expect(clampExterayondSetting('DisableDialogsFloatingButton', 'yes' as any)).toBe(false);
    expect(clampExterayondSetting('showSeconds', 1 as any)).toBe(false);
    expect(clampExterayondSetting('showSeconds', 'yes' as any)).toBe(false);
    expect(clampExterayondSetting('HidePhone', 'yes' as any)).toBe(true);
    expect(clampExterayondSetting('OEChatsRemoveMessageTail', 'yes' as any)).toBe(OE_DEFAULTS.OEChatsRemoveMessageTail);
  });

  test('the 087 ghost keys: the send parameters ride the worker push, the UI keys ride the ghost event (packet 087)', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const rootScope = (await import('@lib/rootScope')).default;
    const payloads: any[] = [];
    const originalManagers = rootScope.managers;
    rootScope.managers = {
      appMessagesManager: {setExterayondGhostFlags: (flags: any) => payloads.push(flags)}
    } as any;
    const ghostEvents: string[] = [];
    const listener = ({key}: {key: string}) => ghostEvents.push(key);
    rootScope.addEventListener('exterayond_ghost_mode_changed', listener);

    // * GHOST-08/09: the send invokes read them worker-side — a change pushes
    setExterayondSetting('silentMessageByDefault', true);
    expect(payloads[payloads.length - 1].silentMessageByDefault).toBe(true);
    setExterayondSetting('ghostScheduledSend', true);
    expect(payloads[payloads.length - 1].ghostScheduledSend).toBe(true);
    // * the UI keys never push (no worker consumer)
    const pushed = payloads.length;
    setExterayondSetting('showGhostInDrawer', true);
    expect(payloads.length).toBe(pushed);

    // * GHOST-10/11: the drawer item and the indicator are tab-side, the
    // * indicator follows them through the ghost event
    const before = ghostEvents.length;
    setExterayondSetting('showGhostInDrawer', true); // * unchanged now: no event
    setExterayondSetting('showGhostModeStatus', true);
    expect(ghostEvents.slice(before)).toEqual(['showGhostModeStatus']);

    // * a lock announces too (a locked flag leaves the active check)
    setExterayondSetting('sendUploadProgressLocked', true);
    expect(ghostEvents).toContain('sendUploadProgressLocked');

    // * an unchanged key announces nothing
    const beforeUnchanged = ghostEvents.length;
    setExterayondSetting('showGhostModeStatus', true);
    expect(ghostEvents.length).toBe(beforeUnchanged);

    // * a reset that moved indicator-relevant keys announces once, with 'reset'
    setExterayondSetting('showGhostModeStatus', false);
    ghostEvents.length = 0;
    resetExterayondSettings();
    expect(ghostEvents).toEqual(['reset']);

    rootScope.removeEventListener('exterayond_ghost_mode_changed', listener);
    rootScope.managers = originalManagers;
  });

  // * the cross-tab sync rides the window's own storage event: a test
  // * simulates ANOTHER tab by writing the stubbed record and dispatching
  const storageEvent = () => new StorageEvent('storage', {
    key: STORAGE_KEY,
    newValue: localStorageStub.values[STORAGE_KEY] ?? null
  });

  test('a remote tab\'s write applies the moved keys through the store\'s contracts (cross-tab sync)', async() => {
    const {exterayondSettings, setExterayondSetting} = await loadStore();
    const rootScope = (await import('@lib/rootScope')).default;
    // * a local state to differ from
    setExterayondSetting('OEAppearanceAttachedSidebar', true);
    setExterayondSetting('HideStoriesFromHeader', false);
    const payloads: any[] = [];
    const originalManagers = rootScope.managers;
    rootScope.managers = {
      appMessagesManager: {setExterayondGhostFlags: (flags: any) => payloads.push(flags), setSortByUnread: vi.fn()}
    } as any;
    const liveEvents: string[] = [];
    const liveListener = ({key}: {key: string}) => liveEvents.push(key);
    rootScope.addEventListener('exterayond_settings_updated', liveListener);

    // * another tab wrote: two live keys moved back to stock, the send
    // * parameter moved away from its default — the record is the shared truth
    localStorageStub.setItem(STORAGE_KEY, JSON.stringify({
      OEAppearanceAttachedSidebar: false,
      HideStoriesFromHeader: true,
      silentMessageByDefault: true
    }));
    window.dispatchEvent(storageEvent());
    expect(exterayondSettings.OEAppearanceAttachedSidebar).toBe(false);
    expect(exterayondSettings.HideStoriesFromHeader).toBe(true);
    expect(exterayondSettings.silentMessageByDefault).toBe(true);
    // * the live keys announced tab-side (GHOST-08's key rides both channels:
    // * the send menu rebuilds on the live event, the hook reads the push) —
    // * the same split a local write uses
    expect(liveEvents).toEqual(['HideStoriesFromHeader', 'OEAppearanceAttachedSidebar', 'silentMessageByDefault']);
    expect(payloads[payloads.length - 1].silentMessageByDefault).toBe(true);

    rootScope.removeEventListener('exterayond_settings_updated', liveListener);
    rootScope.managers = originalManagers;
  });

  test('a record identical to the memory announces nothing (the self-write echo guard)', async() => {
    const {setExterayondSetting} = await loadStore();
    const rootScope = (await import('@lib/rootScope')).default;
    setExterayondSetting('OEAppearanceAttachedSidebar', true);
    const payloads: any[] = [];
    const originalManagers = rootScope.managers;
    rootScope.managers = {
      appMessagesManager: {setExterayondGhostFlags: (flags: any) => payloads.push(flags), setSortByUnread: vi.fn()}
    } as any;
    const liveEvents: string[] = [];
    const liveListener = ({key}: {key: string}) => liveEvents.push(key);
    rootScope.addEventListener('exterayond_settings_updated', liveListener);
    const ghostEvents: string[] = [];
    const ghostListener = ({key}: {key: string}) => ghostEvents.push(key);
    rootScope.addEventListener('exterayond_ghost_mode_changed', ghostListener);

    // * the record equals the memory: another tab's write-back and the
    // * legacy-key migration write of an equal record look like this —
    // * nothing moved, nothing announced, no push, no echo loop
    window.dispatchEvent(storageEvent());
    expect(liveEvents).toEqual([]);
    expect(ghostEvents).toEqual([]);
    expect(payloads).toEqual([]);

    rootScope.removeEventListener('exterayond_settings_updated', liveListener);
    rootScope.removeEventListener('exterayond_ghost_mode_changed', ghostListener);
    rootScope.managers = originalManagers;
  });

  test('a remote master-toggle move pushes the worker once with the final state (cross-tab coalescing)', async() => {
    const {exterayondSettings, isExterayondGhostModeActive} = await loadStore();
    const rootScope = (await import('@lib/rootScope')).default;
    const payloads: any[] = [];
    const originalManagers = rootScope.managers;
    rootScope.managers = {
      appMessagesManager: {setExterayondGhostFlags: (flags: any) => payloads.push(flags), setSortByUnread: vi.fn()}
    } as any;

    // * another tab toggled Ghost Mode on: its record carries the five
    // * essentials in their ghost state
    localStorageStub.setItem(STORAGE_KEY, JSON.stringify({
      sendReadMessagePackets: false,
      sendReadStoriesPackets: false,
      sendOnlinePackets: false,
      sendUploadProgress: false,
      sendOfflinePacketAfterOnline: true
    }));
    window.dispatchEvent(storageEvent());
    // * one coalesced push carrying the final state, not five per-key pushes
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toMatchObject({sendReadMessagePackets: false, sendOfflinePacketAfterOnline: true});
    expect(isExterayondGhostModeActive()).toBe(true);

    rootScope.managers = originalManagers;
  });

  test('a remote reset mirrors the reset: defaults, one reset ghost event, the worker re-pushed', async() => {
    const {exterayondSettings, setExterayondSetting} = await loadStore();
    const rootScope = (await import('@lib/rootScope')).default;
    setExterayondSetting('sendReadMessagePackets', false);
    setExterayondSetting('OEAppearanceAttachedSidebar', true);
    const payloads: any[] = [];
    const originalManagers = rootScope.managers;
    rootScope.managers = {
      appMessagesManager: {setExterayondGhostFlags: (flags: any) => payloads.push(flags), setSortByUnread: vi.fn()}
    } as any;
    const ghostEvents: string[] = [];
    const ghostListener = ({key}: {key: string}) => ghostEvents.push(key);
    rootScope.addEventListener('exterayond_ghost_mode_changed', ghostListener);

    // * the record's removal is another tab's reset — the only remover of
    // * this key — so the event mirrors the reset's own announcements
    localStorageStub.removeItem(STORAGE_KEY);
    window.dispatchEvent(new StorageEvent('storage', {key: STORAGE_KEY, newValue: null}));
    expect(exterayondSettings.sendReadMessagePackets).toBe(true);
    expect(exterayondSettings.OEAppearanceAttachedSidebar).toBe(false);
    // * the reset's ghost contract: one 'reset' event, not per-key events
    expect(ghostEvents).toEqual(['reset']);
    // * the flags re-pushed once, at defaults
    expect(payloads).toHaveLength(1);
    expect(payloads[0].sendReadMessagePackets).toBe(true);

    rootScope.removeEventListener('exterayond_ghost_mode_changed', ghostListener);
    rootScope.managers = originalManagers;
  });

  test('a storage event for another key is ignored', async() => {
    const {exterayondSettings} = await loadStore();
    const rootScope = (await import('@lib/rootScope')).default;
    const liveEvents: string[] = [];
    const liveListener = ({key}: {key: string}) => liveEvents.push(key);
    rootScope.addEventListener('exterayond_settings_updated', liveListener);

    localStorageStub.setItem(STORAGE_KEY, JSON.stringify({HideStoriesFromHeader: false}));
    // * other records of the app (and a whole-storage clear, key null) are
    // * not the store's record — the handler never runs for them
    window.dispatchEvent(new StorageEvent('storage', {key: 'exterayond-exteraless-settings', newValue: '{}'}));
    window.dispatchEvent(new StorageEvent('storage', {key: null, newValue: null}));
    expect(exterayondSettings.HideStoriesFromHeader).toBe(true);
    expect(liveEvents).toEqual([]);

    rootScope.removeEventListener('exterayond_settings_updated', liveListener);
  });

  test('reset restores defaults and clears only the exterayond preferences record', async() => {
    const {OE_DEFAULTS, exterayondSettings, setExterayondSetting, resetExterayondSettings} = await loadStore();
    localStorageStub.setItem('unrelated-preferences', 'keep');
    localStorageStub.setItem('plugin_settings_example', 'keep');
    setExterayondSetting('OEAppearanceAvatarCorners', 4);
    setExterayondSetting('OEChatsRemoveMessageTail', false);
    setExterayondSetting('OEChatsBottomButton', 2);
    setExterayondSetting('showSeconds', true);
    setExterayondSetting('HidePhone', false);

    resetExterayondSettings();

    expect({...exterayondSettings}).toEqual(OE_DEFAULTS);
    expect(localStorageStub.getItem(STORAGE_KEY)).toBeNull();
    expect(localStorageStub.getItem('unrelated-preferences')).toBe('keep');
    expect(localStorageStub.getItem('plugin_settings_example')).toBe('keep');
    expect({...((await loadStore()).exterayondSettings)}).toEqual(OE_DEFAULTS);
  });

  test('reset dispatches exterayond_settings_changed when values actually moved', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const rootScope = (await import('@lib/rootScope')).default;
    const events: any[] = [];
    const listener = (payload: any) => events.push(payload);
    rootScope.addEventListener('exterayond_settings_changed', listener);

    try {
      // * already at defaults: reset emits nothing
      resetExterayondSettings();
      expect(events).toEqual([]);

      setExterayondSetting('OEAppearanceAvatarCorners', 12);
      events.length = 0;
      resetExterayondSettings();
      expect(events).toEqual([{key: 'reset', value: true}]);
    } finally {
      rootScope.removeEventListener('exterayond_settings_changed', listener);
    }
  });

  test('reset applies defaults in memory when browser storage refuses removal', async() => {
    const {OE_DEFAULTS, exterayondSettings, setExterayondSetting, resetExterayondSettings} = await loadStore();
    setExterayondSetting('OEAppearanceAvatarCorners', 4);
    const remove = vi.spyOn(localStorageStub, 'removeItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });
    try {
      expect(() => resetExterayondSettings()).not.toThrow();
      expect({...exterayondSettings}).toEqual(OE_DEFAULTS);
    } finally {
      remove.mockRestore();
    }
  });

  test('a persisted record is loaded back', async() => {
    localStorageStub.setItem(STORAGE_KEY, JSON.stringify({
      OEAppearanceAvatarCorners: 12,
      OEAppearanceSectionRadius: 0,
      showSeconds: true
    }));

    const {exterayondSettings} = await loadStore();
    expect(exterayondSettings.OEAppearanceAvatarCorners).toBe(12);
    expect(exterayondSettings.OEAppearanceSectionRadius).toBe(0);
    expect(exterayondSettings.showSeconds).toBe(true);
  });

  test('a corrupt or untrusted record falls back to defaults and clamps', async() => {
    localStorageStub.setItem(STORAGE_KEY, JSON.stringify({
      OEAppearanceAvatarCorners: 500,
      OEAppearanceSectionRadius: 'not a number',
      OEChatsRemoveMessageTail: 'yes',
      showSeconds: 'yes',
      somethingElse: true
    }));

    const {exterayondSettings} = await loadStore();
    expect(exterayondSettings.OEAppearanceAvatarCorners).toBe(28);
    expect(exterayondSettings.OEAppearanceSectionRadius).toBe(20);
    expect(exterayondSettings.OEChatsRemoveMessageTail).toBe(true);
    expect(exterayondSettings.showSeconds).toBe(false);
  });

  test('garbage storage is ignored', async() => {
    localStorageStub.setItem(STORAGE_KEY, 'not json at all');
    const {exterayondSettings} = await loadStore();
    expect(exterayondSettings.OEAppearanceAvatarCorners).toBe(28);
  });

  test('a legacy pre-rename record migrates to the new key and is removed', async() => {
    localStorageStub.setItem('exterayond-exteraless-settings', JSON.stringify({OEAppearanceAvatarCorners: 10}));
    const {exterayondSettings} = await loadStore();
    expect(exterayondSettings.OEAppearanceAvatarCorners).toBe(10);
    expect(JSON.parse(localStorageStub.getItem(STORAGE_KEY)).OEAppearanceAvatarCorners).toBe(10);
    expect(localStorageStub.getItem('exterayond-exteraless-settings')).toBeNull();
  });

  test('the new key wins over a stale legacy record', async() => {
    localStorageStub.setItem('exterayond-exteraless-settings', JSON.stringify({OEAppearanceAvatarCorners: 5}));
    localStorageStub.setItem(STORAGE_KEY, JSON.stringify({OEAppearanceAvatarCorners: 12}));
    const {exterayondSettings} = await loadStore();
    expect(exterayondSettings.OEAppearanceAvatarCorners).toBe(12);
    expect(localStorageStub.getItem('exterayond-exteraless-settings')).not.toBeNull();
  });

  test('setting a value clamps it and writes the record back', async() => {
    const {setExterayondSetting} = await loadStore();
    setExterayondSetting('OEAppearanceAvatarCorners', 100);
    setExterayondSetting('OEChatsRemoveMessageTail', false);
    const persisted = JSON.parse(localStorageStub.getItem(STORAGE_KEY));
    expect(persisted.OEAppearanceAvatarCorners).toBe(28);
    expect(persisted.OEAppearanceSectionRadius).toBe(20);
    expect(persisted.OEChatsRemoveMessageTail).toBe(false);
  });
});

describe('exteraless CSS mappings', () => {
  test('avatarCorners 0..28 maps to 0%..50% border radius', async() => {
    const {avatarCornersToRadiusPercent} = await loadStore();
    expect(avatarCornersToRadiusPercent(28)).toBe('50%');
    expect(avatarCornersToRadiusPercent(14)).toBe('25%');
    expect(avatarCornersToRadiusPercent(0)).toBe('0%');
    // * out-of-range input clamps like the store would
    expect(avatarCornersToRadiusPercent(99)).toBe('50%');
  });

  test('forum avatars scale with avatarCorners by the Android CORNER_TYPE_FORUM 42/64', async() => {
    const {avatarForumRadiusToCss} = await loadStore();
    // * the default 28 keeps Web K's own forum radius (the variable is unset)
    expect(avatarForumRadiusToCss(28, false)).toBeUndefined();
    expect(avatarForumRadiusToCss(28, true)).toBeUndefined();
    // * Android: value = size * corners / 56, forum = value * 42 / 64
    expect(avatarForumRadiusToCss(14, false)).toBe(25 * 42 / 64 + '%');
    expect(avatarForumRadiusToCss(0, false)).toBe('0%');
    // * singleCornerRadius unifies the shapes: the plain radius
    expect(avatarForumRadiusToCss(14, true)).toBe('25%');
    // * out-of-range input clamps like the store would
    expect(avatarForumRadiusToCss(99, false)).toBeUndefined();
  });

  test('sectionRadius keeps Web K stock at the Android default, applies pixels otherwise', async() => {
    const {sectionRadiusToCss} = await loadStore();
    expect(sectionRadiusToCss(20)).toBeUndefined();
    expect(sectionRadiusToCss(21)).toBe('21px');
    expect(sectionRadiusToCss(0)).toBe('0px');
    expect(sectionRadiusToCss(28)).toBe('28px');
  });
});

describe('the compact GIF decision (MEDIA-10, ChatMessageCell dp(120))', () => {
  test('a GIF document takes the compact box with the setting on, everything else never does', async() => {
    const {gifMediaBox, OE_COMPACT_GIF_SIZE, setExterayondSetting, resetExterayondSettings} = await loadStore();
    const stock = {width: 480, height: 480} as any;

    // * off (the Android default): every box passes through untouched
    expect(gifMediaBox('gif', stock)).toEqual({box: stock, compact: false});
    expect(gifMediaBox('gif', stock).box).toBe(stock);

    // * on: only a GIF document compacts, to the Android dp(120)
    setExterayondSetting('ShowSmallGIF', true);
    const compacted = gifMediaBox('gif', stock);
    expect(compacted.compact).toBe(true);
    expect(compacted.box.width).toBe(OE_COMPACT_GIF_SIZE);
    expect(compacted.box.height).toBe(OE_COMPACT_GIF_SIZE);

    // * the other media types keep the regular box even with the setting on
    expect(gifMediaBox('video', stock).compact).toBe(false);
    expect(gifMediaBox('round', stock).compact).toBe(false);
    expect(gifMediaBox('voice', stock).compact).toBe(false);

    // * an explicit flag wins over the live store (the caller's own decision)
    expect(gifMediaBox('gif', stock, false).compact).toBe(false);
    expect(gifMediaBox('gif', stock, true).compact).toBe(true);

    resetExterayondSettings();
    expect(gifMediaBox('gif', stock).compact).toBe(false);
  });
});

describe('the per-message Report contexts (W-3, ChatActivity:50200)', () => {
  test('showReport broadens the stock chat gate to any chat peer or a bot, never a human chat', async() => {
    const {verifyReportContext} = await loadStore();
    // * the stock gate: the web's own isChannel (channels and supergroups)
    expect(verifyReportContext(true, false, false, false)).toBe(true);
    // * with the setting off nothing beyond the stock gate shows
    expect(verifyReportContext(false, true, false, false)).toBe(false);
    expect(verifyReportContext(false, false, true, false)).toBe(false);

    // * Android `currentChat != null || currentUser.bot`: any chat peer or a
    // * bot — a basic group, and a bot conversation — with the setting on
    expect(verifyReportContext(false, true, false, true)).toBe(true);
    expect(verifyReportContext(false, false, true, true)).toBe(true);
    expect(verifyReportContext(true, true, false, true)).toBe(true);

    // * a private conversation with a human is never a Report context
    expect(verifyReportContext(false, false, false, true)).toBe(false);
  });
});

describe('the per-message History contexts (W-5, ChatActivity:50237, 50722)', () => {
  test('verifyViewHistoryContext requires showViewHistory, non-broadcast default group mode, non-starter message, and a real sender', async() => {
    const {verifyViewHistoryContext} = await loadStore();
    const base = {
      showViewHistory: true,
      isAnyGroup: true,
      isMonoforum: false,
      isDefaultChatMode: true,
      isThreadStarter: false,
      hasFromPeer: true,
      isOutgoing: false,
      isEphemeral: false
    };

    expect(verifyViewHistoryContext(base)).toBe(true);
    expect(verifyViewHistoryContext({...base, showViewHistory: false})).toBe(false);
    expect(verifyViewHistoryContext({...base, isAnyGroup: false})).toBe(false);
    expect(verifyViewHistoryContext({...base, isMonoforum: true})).toBe(false);
    expect(verifyViewHistoryContext({...base, isDefaultChatMode: false})).toBe(false);
    expect(verifyViewHistoryContext({...base, isThreadStarter: true})).toBe(false);
    expect(verifyViewHistoryContext({...base, hasFromPeer: false})).toBe(false);
    expect(verifyViewHistoryContext({...base, isOutgoing: true})).toBe(false);
    expect(verifyViewHistoryContext({...base, isEphemeral: true})).toBe(false);
  });
});

describe('the MENU-05 channel CopyLink row context (ChatActivity:50320)', () => {
  test('the toggle off keeps the row for the message kinds whose only share path it is', async() => {
    const {verifyCopyLinkContext} = await loadStore();
    expect(verifyCopyLinkContext(true, false, false)).toBe(true);
    expect(verifyCopyLinkContext(false, false, false)).toBe(false);
    // * Android's `isAnyKindOfSticker() || isPoll()`: a sticker, a poll
    expect(verifyCopyLinkContext(false, true, false)).toBe(true);
    expect(verifyCopyLinkContext(false, false, true)).toBe(true);
  });
});

describe('the CHAT-10 double-tap Show Reactions mark (ChatActivity:33145)', () => {
  test('the mark rides the event object only — no state can leak into a later open', async() => {
    const {markDoubleTapMenuEvent, isDoubleTapMenuEvent} = await loadStore();
    const marked = new Event('contextmenu');
    const plain = new MouseEvent('contextmenu');
    expect(isDoubleTapMenuEvent(marked)).toBe(false);
    expect(isDoubleTapMenuEvent(plain)).toBe(false);
    markDoubleTapMenuEvent(marked);
    expect(isDoubleTapMenuEvent(marked)).toBe(true);
    expect(isDoubleTapMenuEvent(plain)).toBe(false);
  });
});

describe('exteraless settings application (jsdom)', () => {
  beforeEach(() => {
    localStorageStub.clear();
  });

  // * the store's effect owns the root custom properties and classes; these
  // * are the runtime contract the SCSS choke points read. Solid runs the
  // * effect on its own queue, so every write is awaited a tick
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  test('the effect applies the CSS variables and root classes', async() => {
    const {setExterayondSetting} = await loadStore();
    const root = document.documentElement;

    // * Android defaults: circle avatars, squircle FAB, no message tails
    expect(root.style.getPropertyValue('--oe-avatar-radius')).toBe('50%');
    expect(root.style.getPropertyValue('--oe-fab-radius')).toBe('28.571%');
    expect(root.style.getPropertyValue('--oe-section-radius')).toBe('');
    expect(root.classList.contains('oe-remove-message-tail')).toBe(true);
    expect(root.classList.contains('oe-single-corner-radius')).toBe(false);
    expect(root.classList.contains('oe-hide-title-status')).toBe(false);
    setExterayondSetting('OEAppearanceHideActionBarStatus', true);
    await flush();
    expect(root.classList.contains('oe-hide-title-status')).toBe(true);
    setExterayondSetting('OEAppearanceHideActionBarStatus', false);
    await flush();
    expect(root.classList.contains('oe-hide-title-status')).toBe(false);

    setExterayondSetting('OEAppearanceAvatarCorners', 7);
    await flush();
    expect(root.style.getPropertyValue('--oe-avatar-radius')).toBe('12.5%');

    setExterayondSetting('OEChatsRemoveMessageTail', false);
    await flush();
    expect(root.classList.contains('oe-remove-message-tail')).toBe(false);

    setExterayondSetting('OEAppearanceSquareFab', false);
    await flush();
    expect(root.style.getPropertyValue('--oe-fab-radius')).toBe('');

    setExterayondSetting('OEAppearanceSingleCornerRadius', true);
    await flush();
    expect(root.classList.contains('oe-single-corner-radius')).toBe(true);

    setExterayondSetting('OEAppearanceSectionRadius', 8);
    await flush();
    expect(root.style.getPropertyValue('--oe-section-radius')).toBe('8px');
  });

  test('the glass outline style drives its root classes and clamps (LOOK-15)', async() => {
    const {setExterayondSetting, resetExterayondSettings, exterayondSettings} = await loadStore();
    const root = document.documentElement;

    // * GLARE is the stock rendering: no class at all
    resetExterayondSettings();
    await flush();
    expect(root.classList.contains('oe-glass-outline-solid')).toBe(false);
    expect(root.classList.contains('oe-glass-outline-hidden')).toBe(false);

    setExterayondSetting('OEAppearanceGlassOutlineStyle', 1);
    await flush();
    expect(root.classList.contains('oe-glass-outline-solid')).toBe(true);
    expect(root.classList.contains('oe-glass-outline-hidden')).toBe(false);

    setExterayondSetting('OEAppearanceGlassOutlineStyle', 2);
    await flush();
    expect(root.classList.contains('oe-glass-outline-solid')).toBe(false);
    expect(root.classList.contains('oe-glass-outline-hidden')).toBe(true);

    // * Android's integer() backup validation range: 0..2 (EtgBackup.java:408)
    setExterayondSetting('OEAppearanceGlassOutlineStyle', 5);
    await flush();
    expect(exterayondSettings.OEAppearanceGlassOutlineStyle).toBe(2);
    expect(root.classList.contains('oe-glass-outline-hidden')).toBe(true);

    setExterayondSetting('OEAppearanceGlassOutlineStyle', 0);
    await flush();
    expect(root.classList.contains('oe-glass-outline-solid')).toBe(false);
    expect(root.classList.contains('oe-glass-outline-hidden')).toBe(false);
  });

  test('the floating new-chat preference is a live root class and reset clears it', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const root = document.documentElement;

    expect(root.classList.contains('oe-hide-new-chat-button')).toBe(false);

    setExterayondSetting('DisableDialogsFloatingButton', true);
    await flush();
    expect(root.classList.contains('oe-hide-new-chat-button')).toBe(true);

    setExterayondSetting('DisableDialogsFloatingButton', false);
    await flush();
    expect(root.classList.contains('oe-hide-new-chat-button')).toBe(false);

    setExterayondSetting('DisableDialogsFloatingButton', true);
    await flush();
    resetExterayondSettings();
    await flush();
    expect(root.classList.contains('oe-hide-new-chat-button')).toBe(false);
  });

  test('the centered header title and the system font follow the Android defaults and reset', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const root = document.documentElement;

    // * Android defaults: OEAppearanceCenterTitle false, TypefaceUseDefault true
    expect(root.classList.contains('oe-center-title')).toBe(false);
    expect(root.classList.contains('oe-system-font')).toBe(true);

    setExterayondSetting('OEAppearanceCenterTitle', true);
    setExterayondSetting('TypefaceUseDefault', false);
    await flush();
    expect(root.classList.contains('oe-center-title')).toBe(true);
    expect(root.classList.contains('oe-system-font')).toBe(false);

    setExterayondSetting('OEChatsWideChannelPosts', true);
    await flush();
    expect(root.classList.contains('oe-wide-posts')).toBe(true);

    resetExterayondSettings();
    await flush();
    expect(root.classList.contains('oe-center-title')).toBe(false);
    expect(root.classList.contains('oe-system-font')).toBe(true);
    expect(root.classList.contains('oe-wide-posts')).toBe(false);
  });

  test('the stories strip hiding follows the Android default and resets off', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const root = document.documentElement;

    // * Android NaConfig.HideStoriesFromHeader defaults to true: the strip is hidden
    expect(root.classList.contains('oe-hide-stories')).toBe(true);

    setExterayondSetting('HideStoriesFromHeader', false);
    await flush();
    expect(root.classList.contains('oe-hide-stories')).toBe(false);

    setExterayondSetting('HideStoriesFromHeader', true);
    await flush();
    expect(root.classList.contains('oe-hide-stories')).toBe(true);

    resetExterayondSettings();
    await flush();
    expect(root.classList.contains('oe-hide-stories')).toBe(true);
  });

  test('the dialogs search bar class toggles live and resets off (HIDE-04)', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const root = document.documentElement;

    expect(root.classList.contains('oe-hide-dialogs-search-bar')).toBe(false);

    setExterayondSetting('HideDialogsSearchField', true);
    await flush();
    expect(root.classList.contains('oe-hide-dialogs-search-bar')).toBe(true);

    resetExterayondSettings();
    await flush();
    expect(root.classList.contains('oe-hide-dialogs-search-bar')).toBe(false);
  });

  test('the AI editor and message summary hide classes toggle live and reset off (HIDE-17, HIDE-18)', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const root = document.documentElement;

    expect(root.classList.contains('oe-hide-ai-editor')).toBe(false);
    expect(root.classList.contains('oe-hide-message-summary')).toBe(false);

    setExterayondSetting('OEAppearanceHideAiEditor', true);
    setExterayondSetting('OEAppearanceHideMessageSummary', true);
    await flush();
    expect(root.classList.contains('oe-hide-ai-editor')).toBe(true);
    expect(root.classList.contains('oe-hide-message-summary')).toBe(true);

    resetExterayondSettings();
    await flush();
    expect(root.classList.contains('oe-hide-ai-editor')).toBe(false);
    expect(root.classList.contains('oe-hide-message-summary')).toBe(false);
  });

  test('pickHighestHlsLevelIndex picks the highest resolution and breaks ties on bitrate (MEDIA-08)', async() => {
    const {pickHighestHlsLevelIndex} = await loadStore();
    expect(pickHighestHlsLevelIndex(undefined)).toBe(-1);
    expect(pickHighestHlsLevelIndex([])).toBe(-1);
    expect(pickHighestHlsLevelIndex([
      {height: 360, bitrate: 500_000},
      {height: 1080, bitrate: 2_500_000},
      {height: 1080, bitrate: 4_000_000},
      {height: 720, bitrate: 1_500_000}
    ])).toBe(2);
  });

  test('makeGoogleMapsUrl switches between Google Maps and OpenStreetMap via useOSMDroidMap (MAP-01)', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const {default: makeGoogleMapsUrl, makeMapUrl} = await import('@helpers/makeGoogleMapsUrl');
    const geo = {_: 'geoPoint', lat: 51.5074, long: -0.1278, access_hash: 0} as any;

    expect(makeMapUrl(geo, false)).toBe('https://maps.google.com/maps?q=51.5074,-0.1278');
    expect(makeMapUrl(geo, true)).toBe('https://www.openstreetmap.org/?mlat=51.5074&mlon=-0.1278#map=16/51.5074/-0.1278');
    expect(makeGoogleMapsUrl(geo)).toBe('https://maps.google.com/maps?q=51.5074,-0.1278');

    setExterayondSetting('useOSMDroidMap', true);
    expect(makeGoogleMapsUrl(geo)).toBe('https://www.openstreetmap.org/?mlat=51.5074&mlon=-0.1278#map=16/51.5074/-0.1278');

    resetExterayondSettings();
    expect(makeGoogleMapsUrl(geo)).toBe('https://maps.google.com/maps?q=51.5074,-0.1278');
  });

  test('TabTitleType clamps between 0 and 2 and defaults to 0 (LOOK-26)', async() => {
    const {exterayondSettings, setExterayondSetting, resetExterayondSettings} = await loadStore();
    expect(exterayondSettings.TabTitleType).toBe(0);

    setExterayondSetting('TabTitleType', 2);
    expect(exterayondSettings.TabTitleType).toBe(2);

    setExterayondSetting('TabTitleType', 99 as any);
    expect(exterayondSettings.TabTitleType).toBe(2);

    setExterayondSetting('TabTitleType', -3 as any);
    expect(exterayondSettings.TabTitleType).toBe(0);

    resetExterayondSettings();
    expect(exterayondSettings.TabTitleType).toBe(0);
  });

  test('reaction visibility updates live and reset clears all three categories', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const flags = [
      ['OEChatsHideReactionsPrivate', 'oe-hide-reactions-private'],
      ['OEChatsHideReactionsChannels', 'oe-hide-reactions-channels'],
      ['OEChatsHideReactionsGroups', 'oe-hide-reactions-groups']
    ] as const;
    for(const [key, className] of flags) {
      setExterayondSetting(key, true);
      await flush();
      expect(document.documentElement.classList.contains(className)).toBe(true);
    }
    resetExterayondSettings();
    await flush();
    for(const [, className] of flags) expect(document.documentElement.classList.contains(className)).toBe(false);
  });

  test('hiding the sender selector applies live and reset restores it', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    setExterayondSetting('hideSendAsChannel', true);
    await flush();
    expect(document.documentElement.classList.contains('oe-hide-send-as')).toBe(true);
    resetExterayondSettings();
    await flush();
    expect(document.documentElement.classList.contains('oe-hide-send-as')).toBe(false);
    expect(document.documentElement.classList.contains('oe-remove-message-tail')).toBe(true);
  });

  test('the attached sidebar is a live root class and reset restores the float', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const root = document.documentElement;

    // * the default is stock: the sidebar floats
    expect(root.classList.contains('oe-attached-sidebar')).toBe(false);

    setExterayondSetting('OEAppearanceAttachedSidebar', true);
    await flush();
    expect(root.classList.contains('oe-attached-sidebar')).toBe(true);

    setExterayondSetting('OEAppearanceAttachedSidebar', false);
    await flush();
    expect(root.classList.contains('oe-attached-sidebar')).toBe(false);

    setExterayondSetting('OEAppearanceAttachedSidebar', true);
    await flush();
    resetExterayondSettings();
    await flush();
    expect(root.classList.contains('oe-attached-sidebar')).toBe(false);
  });

  test('the attached sidebar toggle raises the one-shot layout animation class', async() => {
    const {setExterayondSetting} = await loadStore();
    const root = document.documentElement;

    setExterayondSetting('OEAppearanceAttachedSidebar', true);
    await flush();
    expect(root.classList.contains('oe-attached-sidebar')).toBe(true);
    expect(root.classList.contains('oe-sidebar-layout-animate')).toBe(true);

    // * the class drops once the transition settles (500ms after the flip)
    await new Promise((resolve) => setTimeout(resolve, 550));
    expect(root.classList.contains('oe-sidebar-layout-animate')).toBe(false);

    // * effect re-runs without a flip (another setting changed) re-add nothing
    setExterayondSetting('OEAppearanceAvatarCorners', 7);
    await flush();
    expect(root.classList.contains('oe-sidebar-layout-animate')).toBe(false);
    setExterayondSetting('OEAppearanceAvatarCorners', 28);
  });

  test('the MD3 dialogs chrome class follows the ninth part and reset restores stock', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const root = document.documentElement;

    // * the default is stock byte-for-byte: no class on the root
    expect(root.classList.contains('oe-md3-dialogs')).toBe(false);

    setExterayondSetting('OEAppearanceMd3Dialogs', true);
    await flush();
    expect(root.classList.contains('oe-md3-dialogs')).toBe(true);

    setExterayondSetting('OEAppearanceMd3Dialogs', false);
    await flush();
    expect(root.classList.contains('oe-md3-dialogs')).toBe(false);

    setExterayondSetting('OEAppearanceMd3Dialogs', true);
    await flush();
    resetExterayondSettings();
    await flush();
    expect(root.classList.contains('oe-md3-dialogs')).toBe(false);
  });

  test('the channel gift button hiding is off by default, live, and reset clears it', async() => {
    const {setExterayondSetting, resetExterayondSettings} = await loadStore();
    const root = document.documentElement;

    // * Android NaConfig.HideGiftButtonInChannel defaults to false: stock plate
    expect(root.classList.contains('oe-hide-channel-gift-button')).toBe(false);

    setExterayondSetting('HideGiftButtonInChannel', true);
    await flush();
    expect(root.classList.contains('oe-hide-channel-gift-button')).toBe(true);

    setExterayondSetting('HideGiftButtonInChannel', false);
    await flush();
    expect(root.classList.contains('oe-hide-channel-gift-button')).toBe(false);

    setExterayondSetting('HideGiftButtonInChannel', true);
    await flush();
    resetExterayondSettings();
    await flush();
    expect(root.classList.contains('oe-hide-channel-gift-button')).toBe(false);
  });

  test('AyuMoments DeletedMarkColor clamps to 0..0xffffff, updates CSS var/root classes, and pushes worker flags', async() => {
    const setExterayondAyuFlags = vi.fn();
    const {clampExterayondSetting, exterayondSettings, setExterayondSetting, resetExterayondSettings} = await loadStore();
    const rootScope = (await import('@lib/rootScope')).default;
    const originalManagers = rootScope.managers;
    rootScope.managers = {
      appMessagesManager: {
        setSortByUnread: vi.fn(),
        setExterayondGhostFlags: vi.fn(),
        setExterayondAyuFlags
      }
    } as any;

    try {
      const root = document.documentElement;

      expect(clampExterayondSetting('DeletedMarkColor', -5)).toBe(0);
      expect(clampExterayondSetting('DeletedMarkColor', 0x1ffffff)).toBe(0xffffff);
      expect(clampExterayondSetting('DeletedMarkColor', 0x336699)).toBe(0x336699);
      expect(clampExterayondSetting('SaveDeletedExceptionsMode', -1)).toBe(0);
      expect(clampExterayondSetting('SaveDeletedExceptionsMode', 5)).toBe(1);
      expect(clampExterayondSetting('SaveEditedExceptionsMode', -1)).toBe(0);
      expect(clampExterayondSetting('SaveEditedExceptionsMode', 3)).toBe(1);

      await flush();
      expect(root.classList.contains('oe-ayu-translucent-deleted')).toBe(true);
      expect(root.classList.contains('oe-ayu-deleted-icon')).toBe(true);
      expect(root.style.getPropertyValue('--oe-ayu-deleted-color')).toBe('');

      setExterayondSetting('DeletedMarkColor', 0xff3366);
      setExterayondSetting('TranslucentDeletedMessages', false);
      setExterayondSetting('UseDeletedIcon', false);
      await flush();

      expect(exterayondSettings.DeletedMarkColor).toBe(0xff3366);
      expect(root.style.getPropertyValue('--oe-ayu-deleted-color')).toBe('#ff3366');
      expect(root.classList.contains('oe-ayu-translucent-deleted')).toBe(false);
      expect(root.classList.contains('oe-ayu-deleted-icon')).toBe(false);

      setExterayondSetting('EnableSaveDeletedMessages', true);
      setExterayondSetting('SaveDeletedExceptionsMode', 1);
      setExterayondSetting('SaveDeletedExceptions', '10,-200');
      setExterayondSetting('SaveLocalLastSeen', true);
      setExterayondSetting('OEAyuSaveReadDate', true);
      expect(setExterayondAyuFlags).toHaveBeenLastCalledWith(expect.objectContaining({
        EnableSaveDeletedMessages: true,
        EnableSaveEditsHistory: false,
        SaveDeletedExceptionsMode: 1,
        SaveDeletedExceptions: '10,-200',
        SaveEditedExceptionsMode: 0,
        SaveEditedExceptions: '',
        SaveLocalLastSeen: true,
        OEAyuSaveReadDate: true
      }));

      resetExterayondSettings();
      await flush();
      expect(root.style.getPropertyValue('--oe-ayu-deleted-color')).toBe('');
      expect(root.classList.contains('oe-ayu-translucent-deleted')).toBe(true);
      expect(root.classList.contains('oe-ayu-deleted-icon')).toBe(true);
    } finally {
      rootScope.managers = originalManagers;
    }
  });

  test('ShowOnlineStatus toggles root class and resolves 4-tier online indicators (CHAT-25)', async() => {
    const {
      exterayondSettings,
      setExterayondSetting,
      resetExterayondSettings,
      getOnlineIndicatorTier,
      resolveDialogOnlineIndicator
    } = await loadStore();

    const root = document.documentElement;
    expect(exterayondSettings.ShowOnlineStatus).toBe(false);
    expect(root.classList.contains('oe-show-online-status')).toBe(false);

    const now = 1_700_000_000;
    const onlineStatus = {_: 'userStatusOnline', expires: now + 120} as const;
    const recent15 = {_: 'userStatusOffline', was_online: now - 10 * 60} as const;
    const recent30 = {_: 'userStatusOffline', was_online: now - 20 * 60} as const;
    const recent60 = {_: 'userStatusOffline', was_online: now - 45 * 60} as const;
    const older = {_: 'userStatusOffline', was_online: now - 61 * 60} as const;
    const hidden = {_: 'userStatusRecently', pFlags: {}} as const;

    // Off: group tiers suppressed, dialog keeps stock online only
    expect(getOnlineIndicatorTier(onlineStatus, now)).toBeUndefined();
    expect(getOnlineIndicatorTier(recent15, now)).toBeUndefined();
    expect(resolveDialogOnlineIndicator(onlineStatus, now)).toEqual({visible: true});
    expect(resolveDialogOnlineIndicator(recent15, now)).toEqual({visible: false});

    setExterayondSetting('ShowOnlineStatus', true);
    await flush();
    expect(root.classList.contains('oe-show-online-status')).toBe(true);

    // On: 4-tier thresholds match AndroidUtil.getOnlineColor
    expect(getOnlineIndicatorTier(onlineStatus, now)).toBe('online');
    expect(getOnlineIndicatorTier(recent15, now)).toBe('recent-15');
    expect(getOnlineIndicatorTier(recent30, now)).toBe('recent-30');
    expect(getOnlineIndicatorTier(recent60, now)).toBe('recent-60');
    expect(getOnlineIndicatorTier(older, now)).toBeUndefined();
    expect(getOnlineIndicatorTier(hidden, now)).toBeUndefined();
    expect(getOnlineIndicatorTier(false, now)).toBeUndefined();
    expect(getOnlineIndicatorTier(undefined, now)).toBeUndefined();

    // Dialog keeps stock online dot without tier override, adds recent tiers
    expect(resolveDialogOnlineIndicator(onlineStatus, now)).toEqual({visible: true});
    expect(resolveDialogOnlineIndicator(recent15, now)).toEqual({visible: true, tier: 'recent-15'});
    expect(resolveDialogOnlineIndicator(recent30, now)).toEqual({visible: true, tier: 'recent-30'});
    expect(resolveDialogOnlineIndicator(recent60, now)).toEqual({visible: true, tier: 'recent-60'});
    expect(resolveDialogOnlineIndicator(older, now)).toEqual({visible: false});

    resetExterayondSettings();
    await flush();
    expect(exterayondSettings.ShowOnlineStatus).toBe(false);
    expect(root.classList.contains('oe-show-online-status')).toBe(false);
  });
});
