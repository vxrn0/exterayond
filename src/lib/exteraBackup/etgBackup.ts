/**
 * The `.extera` import/export contract, ported from exteraless
 * `backup/EtgBackup.java` and aligned with `exteraGram v13.2.2` / `exteraless v13.3.1`.
 * JSON, top-level sections named after the SharedPreferences files (`exteraconfig`,
 * `pillstackconfig`, `mainconfig`), bidirectional sync of `custompills` and `aiConfig`
 * (roles, active role, temperature, insertAsQuote, showResponseOnly — never API keys).
 *
 * Security: `pluginsSafeMode`, `pluginsDevMode`, and `pluginsDisableArtOpts` are
 * strictly excluded from both export and import (matching `PreferencesUtils.java:77-82`).
 */
import {OE_DEFAULTS, clampExterayondSetting, exterayondSettings, setExterayondSetting, getStickerTimeMode, setStickerTimeMode} from '@stores/exterayondSettings';
import type {ExterayondSettings, ExterayondSettingsKey} from '@stores/exterayondSettings';
import type {FormatterArguments} from '@lib/langPack';
import {isArchiveHidden, setArchiveHidden} from '@stores/exterayondPreferences';
import {applyMainMenuHalf, isMainMenuCustomized, resolveMainMenuLayout, isMenuIdArray, remapExteraGramMenuIds} from '@stores/exterayondMenuLayout';
import {importCustomPillsJson, loadCustomPills, type CustomPillDefinition} from '@lib/exterayondCustomPills';
import {countRecognizedAiConfigKeys, exportAiConfigForBackup, importAiConfigFromBackup} from '@lib/exterayondAi';
import {invisibleEncryptor} from './invisibleEncryptor';

export const EXTENSION = '.extera';

export const SECTION_EXTERA = 'exteraconfig';
export const SECTION_PILLS = 'pillstackconfig';
export const SECTION_MAIN = 'mainconfig';
export const SECTION_AI_CONFIG = 'aiConfig';
export const SECTION_CUSTOM_PILLS = 'custompills';

export type BackupSection = typeof SECTION_EXTERA | typeof SECTION_PILLS | typeof SECTION_MAIN;

type Kind = 'bool' | 'int' | 'float' | 'string';

type SupportedEntry = {
  section: BackupSection,
  /** canonical key the exteraGram format uses */
  key: string,
  /** legacy or alternate key names accepted on import */
  aliases?: string[],
  /** import-only fallback (never written on export) */
  importOnly?: boolean,
  /** skip if canonical key is already present in the section */
  skipIfKeyPresent?: string,
  kind: Kind,
  min?: number,
  max?: number,
  /** HideArchive uses Web K's native setting; StickerTimeMode composes two Android flags;
   *  the two main-menu aliases bridge into the single `OEAppearanceMainMenuLayout` string. */
  storeKey: ExterayondSettingsKey | 'HideArchive' | 'StickerTimeMode' | 'MainMenuLayoutHalf' | 'MainMenuHiddenHalf',
  /** int keys with different numbering: our value ↔ exteraGram's */
  toEtg?: (ours: number) => number | boolean | null,
  toOurs?: (etg: number) => number | null,
  /** a string entry's own shape check, beyond "is a string" (EtgBackup's Predicates) */
  validate?: (value: string) => boolean
};

/** Security-excluded keys: never exported, never applied, never counted. */
export const EXCLUDED_SECURITY_KEYS = new Set<string>([
  'pluginsSafeMode',
  'pluginsDevMode',
  'pluginsDisableArtOpts'
]);

/** Keys that distinguish an exteraGram v13.2.2 export from an exteraless export. */
const EXTERAGRAM_FLAVOR_KEYS = [
  'widePostsInChannels',
  'widePostsInFeed',
  'tabCounterMode',
  'transitionAnimation',
  'headerBlurStyle',
  'newFabStyle',
  'newProfileActionsStyle',
  'stickerCornerRoundness',
  'hideNavigationBarLabels',
  'showForwardsCount'
];

/** Keys present only in exteraless exports. */
const EXTERALESS_ONLY_KEYS = [
  'iosChatHeader',
  'iosNavigationBarStyle',
  'profileMusicCard',
  'ethTargetCurrency',
  'eurTargetCurrency',
  'goldTargetCurrency'
];

/** The Android key set the format carries beyond the web's reach: recognized, reported, never applied. */
export const KNOWN_UNSUPPORTED_KEYS: string[] = [
  // exteraconfig (Neko/Na/Android-bound targets or pending web tracks)
  'uploadSpeedBoost',
  'archiveOnPull', 'disableUnarchiveSwipe',
  'newChatHeaderStyle',
  'doNotUseProxy',
  'gooeyAvatarAnimation', 'navigationDrawer', 'immersiveDrawerAnimation',
  'hideKeyboardOnScroll',
  // No-op keys kept out of SUPPORTED so they never report as applied:
  'hideCameraTile',
  'showClearButton',
  'groupMessageMenu', 'extendedFramesPerSecond', 'cameraStabilization',
  'cameraMirrorMode', 'rememberLastUsedCamera', 'startWithWideAngleCamera', 'staticZoom',
  'swipeToPip', 'unmuteWithVolumeButtons',
  'useSystemIconShape', 'useGoogleCrashlytics',
  'inAppVibration', 'downloadSpeedBoost', 'tabletMode',
  'doubleTapSeekDuration', 'cameraType', 'videoMessagesCamera',
  'predictiveBackIntensity', 'flashWarmth', 'flashIntensity',
  'bottomNavigationBarMode',
  'unlimitedRecentStickers', 'quickAdminShortcuts',
  'customSavePath',
  'springAnimations', 'transitionAnimation',
  'pluginsCompactView',
  // exteraGram v13.2.2-only visual keys (optional P2)
  'headerBlurStyle', 'newFabStyle', 'newProfileActionsStyle',
  'stickerCornerRoundness', 'hideNavigationBarLabels', 'showForwardsCount',
  // mainconfig (NagramX)
  'ChatSwipeAction', 'mediaColumnsCount', 'fons_size'
];

const isPillsLayout = (value: string): boolean => {
  if(!value) return true;
  if(value.length > 4096) return false;
  const seen = new Set<number>();
  for(const part of value.split(',')) {
    const id = Number(part.trim());
    if(!Number.isInteger(id) || id <= 0 || id > 100000 || seen.has(id)) {
      return false;
    }

    seen.add(id);
  }

  return seen.size <= 100;
};

const isCurrencyCode = (value: string): boolean => /^[A-Z]{3,4}$/.test(value);

const isIconReplacementsJson = (value: string): boolean => {
  if(!value) return true;
  if(value.length > 262144) return false;
  try {
    const parsed = JSON.parse(value);
    return !!parsed && typeof parsed === 'object' && !Array.isArray(parsed);
  } catch(e) {
    return false;
  }
};

/**
 * Android's double-tap remap tables (EtgBackup.java:421-426).
 * COPY (3) maps to `DOUBLE_TAP_ACTIONS.COPY` (13), and FORWARD (4) maps to
 * `DOUBLE_TAP_ACTIONS.FORWARD` (11).
 */
const DOUBLE_TAP_REMAP = {
  incoming: {
    toOurs: [0, 2, 4, 13, 11, 5, 6, 10, 3],
    toEtg: {0: 0, 1: 1, 2: 1, 3: 8, 4: 2, 5: 5, 6: 6, 10: 7, 11: 4, 13: 3} as {[ours: number]: number}
  },
  outgoing: {
    toOurs: [0, 2, 4, 13, 11, 8, 5, 6, 10, 3],
    toEtg: {0: 0, 1: 1, 2: 1, 3: 9, 4: 2, 5: 6, 6: 7, 8: 5, 10: 8, 11: 4, 13: 3} as {[ours: number]: number}
  }
};

const remapToOurs = (table: readonly number[], etg: number): number | null => {
  const ours = table[etg];
  return ours !== undefined && ours >= 0 ? ours : null;
};

const TAB_ICONS_REMAP = {
  toOurs: [2, 0, 1] as const,
  toEtg: {0: 1, 1: 2, 2: 0} as {[ours: number]: number}
};

const SUPPORTED: SupportedEntry[] = [
  {section: SECTION_EXTERA, key: 'disableGreetingSticker', kind: 'bool', storeKey: 'DontSendGreetingSticker'},
  {section: SECTION_EXTERA, key: 'showIdAndDc', kind: 'int', min: 0, max: 2, storeKey: 'IdDcType'},
  {section: SECTION_EXTERA, key: 'replaceEditedWithIcon', kind: 'bool', storeKey: 'UseEditedIcon'},
  {section: SECTION_EXTERA, key: 'hideShareButton', kind: 'bool', storeKey: 'HideShareButtonInChannel'},
  {section: SECTION_EXTERA, key: 'hideAllChats', kind: 'bool', storeKey: 'HideAllTab'},
  {section: SECTION_EXTERA, key: 'filterZalgo', kind: 'bool', storeKey: 'ZalgoFilter'},
  {section: SECTION_EXTERA, key: 'hideArchiveFolder', kind: 'bool', storeKey: 'HideArchive'},
  {section: SECTION_EXTERA, key: 'hidePhoneNumber', kind: 'bool', storeKey: 'HidePhone'},
  {section: SECTION_EXTERA, key: 'disableNumberRounding', kind: 'bool', storeKey: 'DisableNumberRounding'},
  {section: SECTION_EXTERA, key: 'formatTimeWithSeconds', kind: 'bool', storeKey: 'showSeconds'},
  {section: SECTION_EXTERA, key: 'relativeLastSeen', kind: 'bool', storeKey: 'OERelativeLastSeen'},
  {section: SECTION_EXTERA, key: 'singleCornerRadius', kind: 'bool', storeKey: 'OEAppearanceSingleCornerRadius'},
  {section: SECTION_EXTERA, key: 'hideActionBarStatus', kind: 'bool', storeKey: 'OEAppearanceHideActionBarStatus'},
  {section: SECTION_EXTERA, key: 'hideStories', kind: 'bool', storeKey: 'HideStoriesFromHeader'},
  {section: SECTION_EXTERA, key: 'hideDialogsSearchBar', kind: 'bool', storeKey: 'HideDialogsSearchField'},
  {section: SECTION_EXTERA, key: 'hideFloatingButton', kind: 'bool', storeKey: 'DisableDialogsFloatingButton'},
  {section: SECTION_EXTERA, key: 'senderMiniAvatars', kind: 'bool', storeKey: 'OEAppearanceSenderMiniAvatars'},
  {section: SECTION_EXTERA, key: 'squareFab', kind: 'bool', storeKey: 'OEAppearanceSquareFab'},
  {section: SECTION_EXTERA, key: 'centerTitle', kind: 'bool', storeKey: 'OEAppearanceCenterTitle'},
  {section: SECTION_EXTERA, key: 'titleText', kind: 'int', min: 0, max: 4, storeKey: 'OEAppearanceTitleText'},
  {section: SECTION_EXTERA, key: 'useSystemFonts', kind: 'bool', storeKey: 'TypefaceUseDefault'},
  {section: SECTION_EXTERA, key: 'sectionsSeparatedHeaders', kind: 'bool', storeKey: 'OEAppearanceSeparateHeaders'},
  {section: SECTION_EXTERA, key: 'newLoadingStyle', kind: 'bool', storeKey: 'OEAppearanceNewLoadingStyle'},
  {section: SECTION_EXTERA, key: 'newNavigationBarStyle', kind: 'bool', storeKey: 'OEAppearanceNewNavigationBarStyle'},
  {section: SECTION_EXTERA, key: 'newSliderStyle', kind: 'bool', storeKey: 'SliderStyle', toEtg: (value) => value === 2, toOurs: (value) => value ? 2 : 0},
  {section: SECTION_EXTERA, key: 'newSwitchStyle', kind: 'bool', storeKey: 'SwitchStyle', toEtg: (value) => value >= 2, toOurs: (value) => value ? 3 : 0},
  {section: SECTION_EXTERA, key: 'customThemes', kind: 'bool', storeKey: 'OEAppearanceCustomThemes'},
  {section: SECTION_EXTERA, key: 'glassMessageMenu', kind: 'bool', storeKey: 'OEAppearanceGlassMessageMenu'},
  {section: SECTION_EXTERA, key: 'dividerStyle', kind: 'int', min: 0, max: 2, storeKey: 'OEAppearanceDividerStyle'},
  {section: SECTION_EXTERA, key: 'iosChatHeader', kind: 'bool', storeKey: 'OEAppearanceIosChatHeader'},
  {section: SECTION_EXTERA, key: 'iosNavigationBarStyle', kind: 'bool', storeKey: 'OEAppearanceIosNavBar'},
  {section: SECTION_EXTERA, key: 'profileMusicCard', kind: 'bool', storeKey: 'OEAppearanceProfileMusicCard'},
  {section: SECTION_EXTERA, key: 'addCommaAfterMention', kind: 'bool', storeKey: 'OEAddCommaAfterMention'},
  {section: SECTION_EXTERA, key: 'removeMessageTail', kind: 'bool', storeKey: 'OEChatsRemoveMessageTail'},
  {section: SECTION_EXTERA, key: 'hideSendAsPeer', kind: 'bool', storeKey: 'hideSendAsChannel'},
  {section: SECTION_EXTERA, key: 'replyColors', kind: 'bool', storeKey: 'OEChatsReplyColors'},
  {section: SECTION_EXTERA, key: 'replyEmoji', kind: 'bool', storeKey: 'OEChatsReplyEmoji'},
  {section: SECTION_EXTERA, key: 'replyBackground', kind: 'bool', storeKey: 'OEChatsReplyBackground'},
  {section: SECTION_EXTERA, key: 'hideReactionsInPrivateChats', kind: 'bool', storeKey: 'OEChatsHideReactionsPrivate'},
  {section: SECTION_EXTERA, key: 'hideReactionsInChannels', kind: 'bool', storeKey: 'OEChatsHideReactionsChannels'},
  {section: SECTION_EXTERA, key: 'hideReactionsInGroups', kind: 'bool', storeKey: 'OEChatsHideReactionsGroups'},
  {section: SECTION_EXTERA, key: 'showResultsBeforeVoting', kind: 'bool', storeKey: 'OEChatsShowResultsBeforeVoting'},
  {section: SECTION_EXTERA, key: 'showOnlineStatus', kind: 'bool', storeKey: 'ShowOnlineStatus'},
  {
    section: SECTION_EXTERA,
    key: 'tabIcons',
    kind: 'int',
    min: 0,
    max: 2,
    storeKey: 'TabTitleType',
    toOurs: (value) => remapToOurs(TAB_ICONS_REMAP.toOurs, value as number),
    toEtg: (value) => TAB_ICONS_REMAP.toEtg[value as number] ?? null
  },
  {section: SECTION_EXTERA, key: 'showRepeatMessageButton', kind: 'bool', storeKey: 'showRepeat'},
  {section: SECTION_EXTERA, key: 'alwaysSendInHD', kind: 'bool', storeKey: 'OEChatsAlwaysSendInHD'},
  {section: SECTION_EXTERA, key: 'preferOriginalQuality', kind: 'bool', storeKey: 'OEChatsPreferOriginalQuality'},
  // Inline results suite: master + sub-flags
  {section: SECTION_EXTERA, key: 'inlineResults', kind: 'bool', storeKey: 'OEChatsInlineResults'},
  {section: SECTION_EXTERA, key: 'inlineMathResult', kind: 'bool', storeKey: 'OEChatsInlineMathResult'},
  {section: SECTION_EXTERA, key: 'inlineCurrencyRates', kind: 'bool', storeKey: 'OEChatsInlineCurrency'},
  {section: SECTION_EXTERA, key: 'inlineUnitConversion', kind: 'bool', storeKey: 'OEChatsInlineUnitConversion'},
  {section: SECTION_EXTERA, key: 'inlineTimeZones', kind: 'bool', storeKey: 'OEChatsInlineTimeZones'},
  {section: SECTION_EXTERA, key: 'inlineDigitGrouping', kind: 'bool', storeKey: 'OEChatsInlineDigitGrouping'},
  // Renamed key with legacy alias
  {section: SECTION_EXTERA, key: 'widePostsInChannels', aliases: ['wideChannelPosts'], kind: 'bool', storeKey: 'OEChatsWideChannelPosts'},
  {section: SECTION_EXTERA, key: 'showFeedTab', kind: 'bool', storeKey: 'OEShowFeedTab'},
  {section: SECTION_EXTERA, key: 'showFeedUnreadCounter', kind: 'bool', storeKey: 'OEShowFeedUnreadCounter'},
  {section: SECTION_EXTERA, key: 'widePostsInFeed', aliases: ['wideFeedPosts'], kind: 'bool', storeKey: 'OEChatsWideFeedPosts'},
  {section: SECTION_EXTERA, key: 'pauseOnMinimizeVoice', kind: 'bool', storeKey: 'OEChatsPauseVoice'},
  {section: SECTION_EXTERA, key: 'pauseOnMinimizeRound', kind: 'bool', storeKey: 'OEChatsPauseRound'},
  {section: SECTION_EXTERA, key: 'pauseOnMinimizeVideo', kind: 'bool', storeKey: 'AutoPauseVideo'},
  {section: SECTION_EXTERA, key: 'hideStickerTime', kind: 'bool', storeKey: 'HideTimeForSticker'},
  {section: SECTION_EXTERA, key: 'showSaveMessageButton', kind: 'bool', storeKey: 'showAddToSavedMessages'},
  {section: SECTION_EXTERA, key: 'showCopyPhotoButton', kind: 'bool', storeKey: 'CopyPhoto'},
  {section: SECTION_EXTERA, key: 'showReportButton', kind: 'bool', storeKey: 'showReport'},
  {section: SECTION_EXTERA, key: 'showDetailsButton', kind: 'bool', storeKey: 'showMessageDetails'},
  {section: SECTION_EXTERA, key: 'showHistoryButton', kind: 'bool', storeKey: 'showViewHistory'},
  {section: SECTION_EXTERA, key: 'stickerSize', kind: 'float', min: 4, max: 20, storeKey: 'stickerSize'},
  {section: SECTION_EXTERA, key: 'stickerTimeMode', kind: 'int', min: 0, max: 2, storeKey: 'StickerTimeMode'},
  {section: SECTION_EXTERA, key: 'bottomButton', kind: 'int', min: 0, max: 2, storeKey: 'OEChatsBottomButton'},
  // Canonical v13.2.2 integer counter mode + legacy bool alias on import only
  {section: SECTION_EXTERA, key: 'tabCounterMode', kind: 'int', min: 0, max: 2, storeKey: 'IgnoreUnreadCount'},
  {
    section: SECTION_EXTERA,
    key: 'tabCounter',
    importOnly: true,
    skipIfKeyPresent: 'tabCounterMode',
    kind: 'bool',
    storeKey: 'IgnoreUnreadCount',
    toOurs: (value) => value ? 1 : 2
  },
  {section: SECTION_EXTERA, key: 'glassOutlineStyle', kind: 'int', min: 0, max: 2, storeKey: 'OEAppearanceGlassOutlineStyle'},
  {section: SECTION_EXTERA, key: 'stickerShape', kind: 'int', min: 0, max: 2, storeKey: 'OEChatsStickerShape'},
  {section: SECTION_EXTERA, key: 'doubleTapAction', kind: 'int', min: 0, max: 8, storeKey: 'DoubleTapAction',
    toEtg: (ours) => DOUBLE_TAP_REMAP.incoming.toEtg[ours] ?? null,
    toOurs: (etg) => remapToOurs(DOUBLE_TAP_REMAP.incoming.toOurs, etg)},
  {section: SECTION_EXTERA, key: 'doubleTapActionOutOwner', kind: 'int', min: 0, max: 9, storeKey: 'DoubleTapActionOut',
    toEtg: (ours) => DOUBLE_TAP_REMAP.outgoing.toEtg[ours] ?? null,
    toOurs: (etg) => remapToOurs(DOUBLE_TAP_REMAP.outgoing.toOurs, etg)},
  {section: SECTION_EXTERA, key: 'avatarCorners', kind: 'float', min: 0, max: 28, storeKey: 'OEAppearanceAvatarCorners'},
  {section: SECTION_EXTERA, key: 'sectionRadius', kind: 'float', min: 0, max: 28, storeKey: 'OEAppearanceSectionRadius'},
  {section: SECTION_EXTERA, key: 'gramTargetCurrency', kind: 'string', storeKey: 'OEPillGramTargetCurrency', validate: isCurrencyCode},
  {section: SECTION_EXTERA, key: 'btcTargetCurrency', kind: 'string', storeKey: 'OEPillBtcTargetCurrency', validate: isCurrencyCode},
  {section: SECTION_EXTERA, key: 'usdTargetCurrency', kind: 'string', storeKey: 'OEPillUsdTargetCurrency', validate: isCurrencyCode},
  {section: SECTION_EXTERA, key: 'ethTargetCurrency', kind: 'string', storeKey: 'OEPillEthTargetCurrency', validate: isCurrencyCode},
  {section: SECTION_EXTERA, key: 'eurTargetCurrency', kind: 'string', storeKey: 'OEPillEurTargetCurrency', validate: isCurrencyCode},
  {section: SECTION_EXTERA, key: 'goldTargetCurrency', kind: 'string', storeKey: 'OEPillGoldTargetCurrency', validate: isCurrencyCode},
  {section: SECTION_MAIN, key: 'bubbleRadius', kind: 'int', min: 0, max: 17, storeKey: 'bubbleRadius'},
  {section: SECTION_EXTERA, key: 'infiniteScrolling', kind: 'bool', storeKey: 'OEPillInfiniteScrolling'},
  {section: SECTION_PILLS, key: 'activePills', kind: 'string', storeKey: 'OEPillActivePills', validate: isPillsLayout},
  {section: SECTION_PILLS, key: 'hiddenPills', kind: 'string', storeKey: 'OEPillHiddenPills', validate: isPillsLayout},
  {section: SECTION_EXTERA, key: 'mainMenuLayout', kind: 'string', storeKey: 'MainMenuLayoutHalf', validate: (value) => isMenuIdArray(value, true)},
  {section: SECTION_EXTERA, key: 'mainMenuHiddenItems', kind: 'string', storeKey: 'MainMenuHiddenHalf', validate: (value) => isMenuIdArray(value, false)},
  {section: SECTION_EXTERA, key: 'iconPack', kind: 'int', min: 0, max: 3, storeKey: 'OEAppearanceBaseIconPack'},
  {section: SECTION_EXTERA, key: 'iconReplacements', kind: 'string', storeKey: 'OEIconReplacements', validate: isIconReplacementsJson},
  {section: SECTION_EXTERA, key: 'translationProvider', kind: 'int', min: 0, max: 5, storeKey: 'OETransProvider'},
  {section: SECTION_EXTERA, key: 'targetLang', kind: 'string', storeKey: 'OETransTargetLang'}
];

export type ReadBackupResult = {
  root: Record<string, Record<string, unknown>>,
  /** keys the format knows, with a value of the right shape */
  knownCount: number,
  unsupported: string[]
};

export type ApplyResult = {
  applied: number,
  unsupported: string[]
};

const isExpected = (entry: SupportedEntry, value: unknown): boolean => {
  if(entry.kind === 'bool') return typeof value === 'boolean';
  if(entry.kind === 'string') return typeof value === 'string' && value.length <= 1024 * 1024 &&
    (entry.validate?.(value) ?? true);

  if(typeof value !== 'number' || !Number.isFinite(value)) return false;
  if(entry.kind === 'int' && !Number.isInteger(value)) return false;
  if(entry.min !== undefined && value < entry.min) return false;
  if(entry.max !== undefined && value > entry.max) return false;
  return true;
};

const sectionOf = (root: Record<string, Record<string, unknown>>, section: string): Record<string, unknown> | undefined => {
  const value = root[section];
  if(value && typeof value === 'object' && !Array.isArray(value)) {
    return value;
  }

  if(section !== SECTION_MAIN) {
    return undefined;
  }

  for(const key of Object.keys(root)) {
    if(/^mainconfig\d+$/.test(key)) {
      const suffixed = root[key];
      if(suffixed && typeof suffixed === 'object' && !Array.isArray(suffixed)) {
        return suffixed;
      }
    }
  }

  return undefined;
};

const isNonEmptyObject = (value: unknown): boolean =>
  !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0;

const extractBackupCustomPills = (rawSection: unknown): CustomPillDefinition[] => {
  if(!rawSection) return [];
  let candidates: unknown[] = [];
  if(Array.isArray(rawSection)) {
    candidates = rawSection;
  } else if(typeof rawSection === 'object') {
    const obj = rawSection as Record<string, unknown>;
    if(Array.isArray(obj.pills)) {
      candidates = obj.pills;
    } else if(typeof obj.pills === 'string') {
      try {
        const parsed = JSON.parse(obj.pills);
        if(Array.isArray(parsed)) candidates = parsed;
      } catch{}
    } else {
      candidates = Object.values(obj);
    }
  }
  return candidates.filter((item): item is CustomPillDefinition =>
    !!item &&
    typeof item === 'object' &&
    typeof (item as CustomPillDefinition).name === 'string' &&
    typeof (item as CustomPillDefinition).url === 'string' &&
    typeof (item as CustomPillDefinition).jsonPath === 'string' &&
    typeof (item as CustomPillDefinition).template === 'string'
  );
};

/** Looks up `entry.key` first, then any legacy aliases in order. */
const lookupEntryValue = (section: Record<string, unknown>, entry: SupportedEntry): {foundKey: string, value: unknown} | undefined => {
  if(entry.skipIfKeyPresent && section[entry.skipIfKeyPresent] !== undefined) {
    return undefined;
  }
  if(section[entry.key] !== undefined) {
    return {foundKey: entry.key, value: section[entry.key]};
  }
  if(entry.aliases) {
    for(const alias of entry.aliases) {
      if(section[alias] !== undefined) {
        return {foundKey: alias, value: section[alias]};
      }
    }
  }
  return undefined;
};

/**
 * Heuristic to detect `exteraGram v13.2.2` exports where `MainMenuItem` ID 107
 * means Wallet instead of Ghost Mode.
 */
export const detectExteraGramFlavor = (root: Record<string, Record<string, unknown>>): boolean => {
  if(isNonEmptyObject(root[SECTION_AI_CONFIG]) || isNonEmptyObject(root[SECTION_CUSTOM_PILLS])) {
    return true;
  }
  const extera = sectionOf(root, SECTION_EXTERA);
  if(!extera) return false;

  if(EXTERALESS_ONLY_KEYS.some((key) => extera[key] !== undefined)) {
    return false;
  }

  for(const menuKey of ['mainMenuLayout', 'mainMenuHiddenItems'] as const) {
    const raw = extera[menuKey];
    if(typeof raw === 'string') {
      try {
        const ids = JSON.parse(raw);
        if(Array.isArray(ids) && (ids.includes(109) || ids.includes(110) || ids.includes(111))) {
          return false;
        }
      } catch(e) {}
    }
  }

  return EXTERAGRAM_FLAVOR_KEYS.some((key) => extera[key] !== undefined);
};

export const etgBackup = {
  /** Builds a backup in the exteraGram format; `encrypt` wraps it in invisible characters. */
  buildBackup(encrypt: boolean, settings: ExterayondSettings): string {
    const root: Record<string, Record<string, unknown>> = {};
    for(const entry of SUPPORTED) {
      if(entry.importOnly) continue;
      const ours = entry.storeKey === 'HideArchive' ? isArchiveHidden() :
        entry.storeKey === 'StickerTimeMode' ? getStickerTimeMode(settings) :
        entry.storeKey === 'MainMenuLayoutHalf' ? (isMainMenuCustomized() ? JSON.stringify(resolveMainMenuLayout().visible) : undefined) :
        entry.storeKey === 'MainMenuHiddenHalf' ? (isMainMenuCustomized() ? JSON.stringify(resolveMainMenuLayout().hidden) : undefined) :
        settings[entry.storeKey as ExterayondSettingsKey];
      if(ours === undefined) continue;

      let value: unknown = ours;
      if(entry.kind === 'float') value = Number(ours);
      else if(entry.toEtg) {
        const mapped = entry.toEtg(Number(ours));
        if(mapped === null) continue;
        value = mapped;
      }

      (root[entry.section] ??= {})[entry.key] = value;
    }

    const customPills = loadCustomPills();
    if(customPills.length > 0) {
      root[SECTION_CUSTOM_PILLS] = {pills: customPills};
    }

    const aiConfig = exportAiConfigForBackup();
    if(aiConfig) {
      root[SECTION_AI_CONFIG] = aiConfig as unknown as Record<string, unknown>;
    }

    const json = JSON.stringify(root, null, 2);
    return encrypt ? invisibleEncryptor.encode(json) : json;
  },

  generateBackupName(): string {
    let suffix = '';
    const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    for(let i = 0; i < 4; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }

    return `exterayond-${suffix}${EXTENSION}`;
  },

  /** Reads and decrypts a `.extera` body; plain JSON is accepted too. */
  readBackup(content: string): ReadBackupResult | null {
    try {
      const stripped = content.replace(/\r?\n/g, '');
      const text = invisibleEncryptor.isEncrypted(stripped) ? invisibleEncryptor.decode(stripped) : stripped;
      const parsed = JSON.parse(text);
      if(!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

      const root = parsed as Record<string, Record<string, unknown>>;

      const known = new Map<string, SupportedEntry>();
      for(const entry of SUPPORTED) {
        known.set(entry.key, entry);
        if(entry.aliases) {
          for(const alias of entry.aliases) known.set(alias, entry);
        }
      }

      const unsupportedSet = new Set<string>();
      let knownCount = 0;
      for(const sectionName of [SECTION_EXTERA, SECTION_PILLS, SECTION_MAIN]) {
        const section = sectionOf(root, sectionName);
        if(!section) continue;

        for(const key of Object.keys(section)) {
          if(EXCLUDED_SECURITY_KEYS.has(key)) continue;

          const entry = known.get(key);
          if(entry) {
            if(entry.skipIfKeyPresent && section[entry.skipIfKeyPresent] !== undefined) continue;
            if(isExpected(entry, section[key])) {
              const mapped = entry.toOurs ?
                entry.toOurs(entry.kind === 'bool' ? Number(section[key]) : section[key] as number) :
                undefined;
              if(entry.toOurs && mapped === null) {
                unsupportedSet.add(key);
              } else {
                knownCount++;
              }
            }
          } else if(KNOWN_UNSUPPORTED_KEYS.includes(key)) {
            unsupportedSet.add(key);
          }
        }
      }

      if(isNonEmptyObject(root[SECTION_AI_CONFIG])) {
        const aiCount = countRecognizedAiConfigKeys(root[SECTION_AI_CONFIG]);
        if(aiCount > 0) knownCount += aiCount;
        else unsupportedSet.add(SECTION_AI_CONFIG);
      }
      const customPillsInBackup = extractBackupCustomPills(root[SECTION_CUSTOM_PILLS]);
      if(customPillsInBackup.length > 0) {
        knownCount += customPillsInBackup.length;
      } else if(isNonEmptyObject(root[SECTION_CUSTOM_PILLS])) {
        unsupportedSet.add(SECTION_CUSTOM_PILLS);
      }

      return {root, knownCount, unsupported: [...unsupportedSet]};
    } catch(e) {
      return null;
    }
  },

  /** Applies everything that passed validation; returns the count and the unsupported key names. */
  applyBackup(root: Record<string, Record<string, unknown>>, apply: (key: ExterayondSettingsKey, value: boolean | number | string) => void): ApplyResult {
    let applied = 0;
    const unsupportedSet = new Set<string>();
    const isExteraGram = detectExteraGramFlavor(root);

    for(const entry of SUPPORTED) {
      const section = sectionOf(root, entry.section);
      if(!section) continue;
      const found = lookupEntryValue(section, entry);
      if(!found) continue;
      const {foundKey, value} = found;
      if(!isExpected(entry, value)) continue;

      if(entry.storeKey === 'HideArchive') {
        void setArchiveHidden(value as boolean);
        applied++;
        continue;
      }

      if(entry.storeKey === 'StickerTimeMode') {
        setStickerTimeMode(value as number, apply);
        applied++;
        continue;
      }

      if(entry.storeKey === 'MainMenuLayoutHalf' || entry.storeKey === 'MainMenuHiddenHalf') {
        let ids = JSON.parse(value as string) as number[];
        if(isExteraGram && ids.includes(107)) {
          ids = remapExteraGramMenuIds(ids);
        }
        applyMainMenuHalf(entry.storeKey === 'MainMenuLayoutHalf' ? 'layout' : 'hidden', ids);
        applied++;
        continue;
      }

      if(entry.kind === 'bool') {
        apply(entry.storeKey, entry.toOurs ? entry.toOurs(Number(value)) : value as boolean);
        applied++;
        continue;
      }

      if(entry.kind === 'string') {
        apply(entry.storeKey, value as string);
        applied++;
        continue;
      }

      let numeric = value as number;
      if(entry.toOurs) {
        const mapped = entry.toOurs(numeric);
        if(mapped === null) {
          unsupportedSet.add(foundKey);
          continue;
        }

        numeric = mapped;
      }

      if(typeof OE_DEFAULTS[entry.storeKey] === 'boolean') {
        apply(entry.storeKey, numeric !== 0);
      } else {
        apply(entry.storeKey, clampExterayondSetting(entry.storeKey, numeric));
      }

      applied++;
    }

    for(const key of KNOWN_UNSUPPORTED_KEYS) {
      if(
        sectionOf(root, SECTION_EXTERA)?.[key] !== undefined ||
        sectionOf(root, SECTION_PILLS)?.[key] !== undefined ||
        sectionOf(root, SECTION_MAIN)?.[key] !== undefined
      ) {
        unsupportedSet.add(key);
      }
    }

    if(isNonEmptyObject(root[SECTION_AI_CONFIG])) {
      const {appliedCount, settings: aiSettings} = importAiConfigFromBackup(root[SECTION_AI_CONFIG]);
      if(appliedCount > 0) {
        for(const [k, v] of Object.entries(aiSettings)) {
          apply(k as ExterayondSettingsKey, v as boolean | number | string);
        }
        applied += appliedCount;
      } else {
        unsupportedSet.add(SECTION_AI_CONFIG);
      }
    }
    const customPillsInBackup = extractBackupCustomPills(root[SECTION_CUSTOM_PILLS]);
    if(customPillsInBackup.length > 0) {
      try {
        const before = loadCustomPills().length;
        const after = importCustomPillsJson(JSON.stringify(customPillsInBackup));
        applied += Math.max(0, after - before) || customPillsInBackup.length;
      } catch{
        unsupportedSet.add(SECTION_CUSTOM_PILLS);
      }
    } else if(isNonEmptyObject(root[SECTION_CUSTOM_PILLS])) {
      unsupportedSet.add(SECTION_CUSTOM_PILLS);
    }

    return {applied, unsupported: [...unsupportedSet]};
  }
};

export const buildExteraBackup = (encrypt: boolean): string =>
  etgBackup.buildBackup(encrypt, exterayondSettings as typeof OE_DEFAULTS & Record<string, boolean | number | string>);

export const applyExteraBackup = (root: Record<string, Record<string, unknown>>): ApplyResult =>
  etgBackup.applyBackup(root, (key, value) => setExterayondSetting(key, value as never));

export const backupImportReport = (result: ApplyResult): {
  langPackKey: 'Exterayond.Backup.Applied' | 'Exterayond.Backup.Unsupported',
  langPackArguments: FormatterArguments
} => result.unsupported.length
  ? {
    langPackKey: 'Exterayond.Backup.Unsupported',
    langPackArguments: [result.applied, result.unsupported.length, result.unsupported.join(', ')]
  }
  : {langPackKey: 'Exterayond.Backup.Applied', langPackArguments: [result.applied]};
