/**
 * The `.extera` import/export contract, ported from exteraless
 * `backup/EtgBackup.java` (a byte-port of exteraGram 12.9.0
 * `PreferencesUtils`). JSON, top-level sections named after the
 * SharedPreferences files (`exteraconfig`, `pillstackconfig`, `mainconfig`),
 * pretty-printed; values validated like the Android reader does — a foreign
 * file is untrusted.
 *
 * Keys with a web target are read from and applied to the exteraless settings
 * store; the rest of the Android key set is recognized by name and reported as
 * unsupported — never applied, never faked.
 */
import {OE_DEFAULTS, clampExterayondSetting, exterayondSettings, setExterayondSetting, getStickerTimeMode, setStickerTimeMode} from '@stores/exterayondSettings';
import type {ExterayondSettings, ExterayondSettingsKey} from '@stores/exterayondSettings';
import type {FormatterArguments} from '@lib/langPack';
import {isArchiveHidden, setArchiveHidden} from '@stores/exterayondPreferences';
import {applyMainMenuHalf, isMainMenuCustomized, resolveMainMenuLayout, isMenuIdArray} from '@stores/exterayondMenuLayout';
import {PLUGINS_DEVELOPER_MODE_KEY, pluginsManager} from '@plugins/manager';
import {invisibleEncryptor} from './invisibleEncryptor';

export const EXTENSION = '.extera';

export const SECTION_EXTERA = 'exteraconfig';
export const SECTION_PILLS = 'pillstackconfig';
export const SECTION_MAIN = 'mainconfig';

export type BackupSection = typeof SECTION_EXTERA | typeof SECTION_PILLS | typeof SECTION_MAIN;

type Kind = 'bool' | 'int' | 'float' | 'string';

type SupportedEntry = {
  section: BackupSection,
  /** the key the exteraGram format uses */
  key: string,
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

/** The Android key set the format carries beyond the web's reach: recognized, reported, never applied. */
export const KNOWN_UNSUPPORTED_KEYS: string[] = [
  // exteraconfig (Neko/Na/Android-bound targets)
  'uploadSpeedBoost',
  'archiveOnPull', 'disableUnarchiveSwipe',
  // * newChatHeaderStyle moved here from SUPPORTED (packet 091): the flat
  // * full-width header has no honest web surface — class 3
  'newChatHeaderStyle',
  'doNotUseProxy',
  'iosNavigationBarStyle', 'iosChatHeader', 'profileMusicCard',
  'gooeyAvatarAnimation', 'navigationDrawer', 'immersiveDrawerAnimation', 'showFeedTab',
  'hideKeyboardOnScroll',
  // * showCopyPhotoButton / showSaveMessageButton / showReportButton moved to
  // * SUPPORTED (packet 055)
  'showClearButton',
  'groupMessageMenu', 'extendedFramesPerSecond', 'cameraStabilization',
  'cameraMirrorMode', 'rememberLastUsedCamera', 'startWithWideAngleCamera', 'staticZoom',
  'swipeToPip', 'unmuteWithVolumeButtons',
  'useSystemIconShape', 'useGoogleCrashlytics',
  // * glassOutlineStyle moved to SUPPORTED (packet 096): the hub row exists
  'inAppVibration', 'titleText', 'downloadSpeedBoost', 'tabletMode',
  'doubleTapSeekDuration', 'cameraType', 'videoMessagesCamera',
  // * doubleTapAction / doubleTapActionOutOwner moved to SUPPORTED (packet 089):
  // * Android's EtgBackup DOES export them, under its exteraGram remap tables
  'translationProvider',
  'predictiveBackIntensity', 'flashWarmth', 'flashIntensity',
  'dividerStyle', 'bottomNavigationBarMode',
  'unlimitedRecentStickers', 'quickAdminShortcuts',
  'targetLang',
  // * the download-save path, the six pill currency targets and the
  // * back-animation style: real EtgBackup entries (EtgBackup.java:436-443,
  // * :475) whose Android surfaces do not exist on the web (the browser owns
  // * downloads, the web pill registry backs no crypto pill, Web K has no
  // * back-animation style setting)
  'customSavePath',
  'gramTargetCurrency', 'btcTargetCurrency', 'usdTargetCurrency',
  'ethTargetCurrency', 'eurTargetCurrency', 'goldTargetCurrency',
  'springAnimations',
  // * the plugin flags with a web target moved to SUPPORTED; the two without
  // * one (compact view, art options) stay recognized-but-unsupported
  'pluginsCompactView', 'pluginsDisableArtOpts',
  // mainconfig (NagramX)
  'ChatSwipeAction', 'mediaColumnsCount', 'fons_size'
];
/**
 * Android `EtgBackup.isPillsLayout`: empty is fine, then comma-separated
 * positive ints (1..100000), no duplicates, at most 100 of them, 4096 chars.
 */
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

/**
 * Android's double-tap remap tables (EtgBackup.java:421-426), the numbers
 * verbatim. exteraGram numbers the double-tap actions differently from the
 * Nagram `DoubleTap` enum the web store keeps (0..12), and the sets do not
 * match, so only the common actions transfer:
 * - `toOurs` indexes by exteraGram's value; Android's -1 ("nothing to
 *   transfer") becomes `null` — the import reports such a value as
 *   unsupported instead of Android's silent drop (Android counts it applied),
 *   per the module contract. The entry's 0..8 / 0..9 range check runs first,
 *   so a validated value is always inside the table.
 * - `toEtg` maps our value → exteraGram's; a value outside the pairs exports
 *   nothing (Android's reader returns null), so the incoming side's
 *   web-only values — the LLM translate, repeat-as-copy, edit, forward,
 *   download — never enter the format half-mapped.
 */
const DOUBLE_TAP_REMAP = {
  incoming: {
    toOurs: [0, 2, 4, -1, -1, 5, 6, 10, 3],
    toEtg: {0: 0, 1: 1, 2: 1, 3: 8, 4: 2, 5: 5, 6: 6, 10: 7} as {[ours: number]: number}
  },
  outgoing: {
    toOurs: [0, 2, 4, -1, -1, 8, 5, 6, 10, 3],
    toEtg: {0: 0, 1: 1, 2: 1, 3: 9, 4: 2, 5: 6, 6: 7, 8: 5, 10: 8} as {[ours: number]: number}
  }
};

/** Android remap's import half: the -1 sentinel (and any out-of-table value) leaves the key unapplied. */
const remapToOurs = (table: readonly number[], etg: number): number | null => {
  const ours = table[etg];
  return ours !== undefined && ours >= 0 ? ours : null;
};

/**
 * Android's folder tab-title remap (EtgBackup.java):
 * exteraGram `tabIcons`: 0 = icons+text, 1 = text, 2 = icons.
 * NekoConfig `TabTitleType`: 0 = text, 1 = icons, 2 = icons+text.
 */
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
  // * Android exports NaConfig.getHideStoriesFromHeader() under this alias (EtgBackup.java:326)
  {section: SECTION_EXTERA, key: 'hideStories', kind: 'bool', storeKey: 'HideStoriesFromHeader'},
  {section: SECTION_EXTERA, key: 'hideDialogsSearchBar', kind: 'bool', storeKey: 'HideDialogsSearchField'},
  {section: SECTION_EXTERA, key: 'hideFloatingButton', kind: 'bool', storeKey: 'DisableDialogsFloatingButton'},
  {section: SECTION_EXTERA, key: 'senderMiniAvatars', kind: 'bool', storeKey: 'OEAppearanceSenderMiniAvatars'},
  {section: SECTION_EXTERA, key: 'squareFab', kind: 'bool', storeKey: 'OEAppearanceSquareFab'},
  // * Android exports NaConfig.centerActionBarTitle under this alias (EtgBackup.java:325)
  {section: SECTION_EXTERA, key: 'centerTitle', kind: 'bool', storeKey: 'OEAppearanceCenterTitle'},
  // * Android exports NekoConfig.typeface under this alias (EtgBackup.java:339)
  {section: SECTION_EXTERA, key: 'useSystemFonts', kind: 'bool', storeKey: 'TypefaceUseDefault'},
  {section: SECTION_EXTERA, key: 'sectionsSeparatedHeaders', kind: 'bool', storeKey: 'OEAppearanceSeparateHeaders'},
  {section: SECTION_EXTERA, key: 'newLoadingStyle', kind: 'bool', storeKey: 'OEAppearanceNewLoadingStyle'},
  {section: SECTION_EXTERA, key: 'newNavigationBarStyle', kind: 'bool', storeKey: 'OEAppearanceNewNavigationBarStyle'},
  {section: SECTION_EXTERA, key: 'newSliderStyle', kind: 'bool', storeKey: 'SliderStyle', toEtg: (value) => value === 2, toOurs: (value) => value ? 2 : 0},
  {section: SECTION_EXTERA, key: 'newSwitchStyle', kind: 'bool', storeKey: 'SwitchStyle', toEtg: (value) => value >= 2, toOurs: (value) => value ? 3 : 0},
  {section: SECTION_EXTERA, key: 'customThemes', kind: 'bool', storeKey: 'OEAppearanceCustomThemes'},
  {section: SECTION_EXTERA, key: 'glassMessageMenu', kind: 'bool', storeKey: 'OEAppearanceGlassMessageMenu'},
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
  // * Android exports NekoConfig.showRepeat under this alias (EtgBackup.java:371)
  {section: SECTION_EXTERA, key: 'showRepeatMessageButton', kind: 'bool', storeKey: 'showRepeat'},
  {section: SECTION_EXTERA, key: 'alwaysSendInHD', kind: 'bool', storeKey: 'OEChatsAlwaysSendInHD'},
  {section: SECTION_EXTERA, key: 'preferOriginalQuality', kind: 'bool', storeKey: 'OEChatsPreferOriginalQuality'},
  {section: SECTION_EXTERA, key: 'inlineMathResult', kind: 'bool', storeKey: 'OEChatsInlineMathResult'},
  // * Android hides the attach panel's camera tile; the web attach menu has
  // * none, so the applied flag is a documented no-op (kept for round-trips)
  {section: SECTION_EXTERA, key: 'hideCameraTile', kind: 'bool', storeKey: 'OEChatsHideCameraTile'},
  // * Android widens a broadcast channel's posts (EtgBackup.java:365)
  {section: SECTION_EXTERA, key: 'wideChannelPosts', kind: 'bool', storeKey: 'OEChatsWideChannelPosts'},
  // * the same treatment in the Feed; the web has no feed, so the applied
  // * flag is a documented no-op (kept for round-trips)
  {section: SECTION_EXTERA, key: 'wideFeedPosts', kind: 'bool', storeKey: 'OEChatsWideFeedPosts'},
  {section: SECTION_EXTERA, key: 'pauseOnMinimizeVoice', kind: 'bool', storeKey: 'OEChatsPauseVoice'},
  {section: SECTION_EXTERA, key: 'pauseOnMinimizeRound', kind: 'bool', storeKey: 'OEChatsPauseRound'},
  // * Android maps NekoConfig.autoPauseVideo; the persisted key is the contract
  {section: SECTION_EXTERA, key: 'pauseOnMinimizeVideo', kind: 'bool', storeKey: 'AutoPauseVideo'},
  {section: SECTION_EXTERA, key: 'hideStickerTime', kind: 'bool', storeKey: 'HideTimeForSticker'},
  // * the message-menu toggles with a web item behind them (packet 055)
  {section: SECTION_EXTERA, key: 'showSaveMessageButton', kind: 'bool', storeKey: 'showAddToSavedMessages'},
  {section: SECTION_EXTERA, key: 'showCopyPhotoButton', kind: 'bool', storeKey: 'CopyPhoto'},
  {section: SECTION_EXTERA, key: 'showReportButton', kind: 'bool', storeKey: 'showReport'},
  // * showDetailsButton (W-4) drives the message-details popup;
  // * showHistoryButton (W-5) drives the sender-history item
  {section: SECTION_EXTERA, key: 'showDetailsButton', kind: 'bool', storeKey: 'showMessageDetails'},
  {section: SECTION_EXTERA, key: 'showHistoryButton', kind: 'bool', storeKey: 'showViewHistory'},
  {section: SECTION_EXTERA, key: 'stickerSize', kind: 'float', min: 4, max: 20, storeKey: 'stickerSize'},
  {section: SECTION_EXTERA, key: 'stickerTimeMode', kind: 'int', min: 0, max: 2, storeKey: 'StickerTimeMode'},
  {section: SECTION_EXTERA, key: 'bottomButton', kind: 'int', min: 0, max: 2, storeKey: 'OEChatsBottomButton'},
  // * Android's alias is a boolean: true = counters on (maps to the default
  // * mode 1, "Except muted"), false = off (mode 2); mode 0 ("All chats")
  // * cannot be distinguished from 1 in .extera format
  {section: SECTION_EXTERA, key: 'tabCounter', kind: 'bool', storeKey: 'IgnoreUnreadCount', toEtg: (value) => value !== 2, toOurs: (value) => value ? 1 : 2},
  // * Android exports AppearanceConfig.glassOutlineStyle under the same name
  // * (EtgBackup.java:408, integer 0..2): the outline style of the glass
  // * surfaces — GLARE (stock) / SOLID (divider ring, shadow off) / HIDDEN
  {section: SECTION_EXTERA, key: 'glassOutlineStyle', kind: 'int', min: 0, max: 2, storeKey: 'OEAppearanceGlassOutlineStyle'},
  {section: SECTION_EXTERA, key: 'stickerShape', kind: 'int', min: 0, max: 2, storeKey: 'OEChatsStickerShape'},
  // * the double-tap actions through Android's exteraGram remap tables above
  // * (EtgBackup.java:421-426), next to stickerShape like the Java source
  {section: SECTION_EXTERA, key: 'doubleTapAction', kind: 'int', min: 0, max: 8, storeKey: 'DoubleTapAction',
    toEtg: (ours) => DOUBLE_TAP_REMAP.incoming.toEtg[ours] ?? null,
    toOurs: (etg) => remapToOurs(DOUBLE_TAP_REMAP.incoming.toOurs, etg)},
  {section: SECTION_EXTERA, key: 'doubleTapActionOutOwner', kind: 'int', min: 0, max: 9, storeKey: 'DoubleTapActionOut',
    toEtg: (ours) => DOUBLE_TAP_REMAP.outgoing.toEtg[ours] ?? null,
    toOurs: (etg) => remapToOurs(DOUBLE_TAP_REMAP.outgoing.toOurs, etg)},
  {section: SECTION_EXTERA, key: 'avatarCorners', kind: 'float', min: 0, max: 28, storeKey: 'OEAppearanceAvatarCorners'},
  {section: SECTION_EXTERA, key: 'sectionRadius', kind: 'float', min: 0, max: 28, storeKey: 'OEAppearanceSectionRadius'},
  // * Android exports SharedConfig.bubbleRadius under the same name in the
  // * mainconfig section (EtgBackup.addMainConfigEntries, KIND_INT 0..17)
  {section: SECTION_MAIN, key: 'bubbleRadius', kind: 'int', min: 0, max: 17, storeKey: 'bubbleRadius'},
  // * Android exports PillStackConfig.infiniteScrolling under this alias (EtgBackup.java:391)
  {section: SECTION_EXTERA, key: 'infiniteScrolling', kind: 'bool', storeKey: 'OEPillInfiniteScrolling'},
  // * the pill layout strings, exteraGram's names under the pillstack section
  // * (EtgBackup.java:444-445), validated by EtgBackup.isPillsLayout
  {section: SECTION_PILLS, key: 'activePills', kind: 'string', storeKey: 'OEPillActivePills', validate: isPillsLayout},
  {section: SECTION_PILLS, key: 'hiddenPills', kind: 'string', storeKey: 'OEPillHiddenPills', validate: isPillsLayout},
  // * Android's drawer halves export as exteraGram JSON arrays
  // * (EtgBackup.addMainMenuEntries, `isIdArray` validation); both bridge into
  // * the single `OEAppearanceMainMenuLayout` "visible;hidden" string
  {section: SECTION_EXTERA, key: 'mainMenuLayout', kind: 'string', storeKey: 'MainMenuLayoutHalf', validate: (value) => isMenuIdArray(value, true)},
  {section: SECTION_EXTERA, key: 'mainMenuHiddenItems', kind: 'string', storeKey: 'MainMenuHiddenHalf', validate: (value) => isMenuIdArray(value, false)}
];

/**
 * The plugin flags with a web target travel inside the backup but live in the
 * plugin manager's own storage, not the settings store (PluginsConstants).
 */
const PLUGIN_FLAG_KEYS = ['pluginsSafeMode', 'pluginsDevMode'] as const;

const readPluginFlag = (key: typeof PLUGIN_FLAG_KEYS[number]): boolean =>
  key === 'pluginsSafeMode' ?
    pluginsManager.isSafeMode() :
    (() => {
      try {
        return globalThis.localStorage?.getItem(PLUGINS_DEVELOPER_MODE_KEY) === 'true';
      } catch(e) {
        return false;
      }
    })();

const applyPluginFlag = (key: typeof PLUGIN_FLAG_KEYS[number], value: boolean): void => {
  if(key === 'pluginsSafeMode') {
    pluginsManager.setSafeMode(value);
    return;
  }

  try {
    globalThis.localStorage?.setItem(PLUGINS_DEVELOPER_MODE_KEY, value ? 'true' : 'false');
  } catch(e) {}
};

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

  // * like the Android reader: ints are exact integers, floats are finite
  // * numbers, both inside the entry's range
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

  // * Android EtgBackup.sectionOf: exteraGram names its per-account prefs
  // * `mainconfig2`, … — when the plain section is missing, the first
  // * suffixed one answers for mainconfig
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

export const etgBackup = {
  /** Builds a backup in the exteraGram format; `encrypt` wraps it in invisible characters. */
  buildBackup(encrypt: boolean, settings: ExterayondSettings): string {
    const root: Record<string, Record<string, unknown>> = {};
    for(const entry of SUPPORTED) {
      const ours = entry.storeKey === 'HideArchive' ? isArchiveHidden() :
        entry.storeKey === 'StickerTimeMode' ? getStickerTimeMode(settings) :
        // * an uncustomized menu exports nothing: writing the empty halves
        // * would import back as `";"` — a customized key that collapses the
        // * target's menu to the web-only composites (and wipes Android's
        // * own layout on its import). Stock = nothing to transfer.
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

    (root[SECTION_EXTERA] ??= {})['pluginsSafeMode'] = readPluginFlag('pluginsSafeMode');
    (root[SECTION_EXTERA] ??= {})['pluginsDevMode'] = readPluginFlag('pluginsDevMode');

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
      // * Android's reader strips line breaks before the encrypted check —
      // * a re-saved file's trailing newline must not break the decrypt
      const stripped = content.replace(/\r?\n/g, '');
      const text = invisibleEncryptor.isEncrypted(stripped) ? invisibleEncryptor.decode(stripped) : stripped;
      const parsed = JSON.parse(text);
      if(!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

      const root = parsed as Record<string, Record<string, unknown>>;

      const known = new Map(SUPPORTED.map((entry) => [entry.key, entry]));
      const unsupportedSet = new Set<string>();
      let knownCount = 0;
      for(const sectionName of [SECTION_EXTERA, SECTION_PILLS, SECTION_MAIN]) {
        const section = sectionOf(root, sectionName);
        if(!section) continue;

        for(const key of Object.keys(section)) {
          const entry = known.get(key);
          if(entry) {
            // * a supported key counts once it has a value of the right shape
            // * and maps to a supported target (unmapped -1 double-tap values
            // * are skipped by applyBackup and reported unsupported)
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
          } else if((PLUGIN_FLAG_KEYS as readonly string[]).includes(key) &&
            typeof section[key] === 'boolean') {
            // * the plugin flags are Android entries too (EtgBackup.pluginFlag);
            // * countKnownKeys counts them, so a flags-only export is a backup
            knownCount++;
          } else if(KNOWN_UNSUPPORTED_KEYS.includes(key)) {
            unsupportedSet.add(key);
          }
        }
      }

      return {root, knownCount, unsupported: [...unsupportedSet]};
    } catch(e) {
      return null;
    }
  },

  /** Applies everything that passed validation; returns the count and the unsupported key names. */
  applyBackup(root: Record<string, Record<string, unknown>>, apply: (key: ExterayondSettingsKey, value: boolean | number | string) => void): ApplyResult {
    let applied = 0;
    const unsupported: string[] = [];

    for(const entry of SUPPORTED) {
      const section = sectionOf(root, entry.section);
      if(!section) continue;
      const value = section[entry.key];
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
        applyMainMenuHalf(entry.storeKey === 'MainMenuLayoutHalf' ? 'layout' : 'hidden', JSON.parse(value as string) as number[]);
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
          unsupported.push(entry.key);
          continue;
        }

        numeric = mapped;
      }

      // * The store kind decides the shape of a remapped numeric value.
      if(typeof OE_DEFAULTS[entry.storeKey] === 'boolean') {
        apply(entry.storeKey, numeric !== 0);
      } else {
        apply(entry.storeKey, clampExterayondSetting(entry.storeKey, numeric));
      }

      applied++;
    }

    // * the plugin flags: applied to the manager, counted like the rest
    const extera = sectionOf(root, SECTION_EXTERA);
    if(extera) {
      for(const key of PLUGIN_FLAG_KEYS) {
        const value = extera[key];
        if(typeof value === 'boolean') {
          applyPluginFlag(key, value);
          applied++;
        }
      }
    }
    for(const key of KNOWN_UNSUPPORTED_KEYS) {
      if(
        sectionOf(root, SECTION_EXTERA)?.[key] !== undefined ||
        sectionOf(root, SECTION_PILLS)?.[key] !== undefined ||
        sectionOf(root, SECTION_MAIN)?.[key] !== undefined
      ) {
        unsupported.push(key);
      }
    }

    return {applied, unsupported};
  }
};

// * ── the store-connected facade the hub uses ───────────────────────────────

export const buildExteraBackup = (encrypt: boolean): string =>
  etgBackup.buildBackup(encrypt, exterayondSettings as typeof OE_DEFAULTS & Record<string, boolean | number | string>);

export const applyExteraBackup = (root: Record<string, Record<string, unknown>>): ApplyResult =>
  etgBackup.applyBackup(root, (key, value) => setExterayondSetting(key, value as never));

/**
 * The import report the hub shows (packet 080): Android's "applied N"
 * bulletin, extended — when the file carried Android-only keys — with their
 * names, per the module contract ("recognized by name and reported as
 * unsupported"). One toast either way, so the applied count never gets
 * replaced by a second toast.
 */
export const backupImportReport = (result: ApplyResult): {
  langPackKey: 'Exterayond.Backup.Applied' | 'Exterayond.Backup.Unsupported',
  langPackArguments: FormatterArguments
} => result.unsupported.length
  ? {
    langPackKey: 'Exterayond.Backup.Unsupported',
    langPackArguments: [result.applied, result.unsupported.length, result.unsupported.join(', ')]
  }
  : {langPackKey: 'Exterayond.Backup.Applied', langPackArguments: [result.applied]};
