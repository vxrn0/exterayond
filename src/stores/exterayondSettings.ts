import {batch, createEffect, createRoot} from 'solid-js';
import {createStore, unwrap} from 'solid-js/store';
import {hotEffect, hotListen} from '@helpers/hotModule';
import {makeMediaSize, MediaSize} from '@helpers/mediaSize';
import rootScope from '@lib/rootScope';
import {applyGhostMode, isGhostModeActive} from '@lib/exterayondGhost';
import type {ExterayondGhostFlags} from '@lib/exterayondGhost';
import type {ExterayondAyuFlags} from '@lib/exterayondAyu';
import type {LangPackKey} from '@lib/langPack';
import type {ChatFull, ChatTheme, UserFull, UserStatus, WallPaper} from '@layer';

/**
 * exteraless Preferences — the `OE*` settings store.
 *
 * Keys, types, defaults and ranges are the Android configs verbatim
 * (`TMessagesProj/src/main/kotlin/app/exteraless/`, read via
 * `git -C .research/android show HEAD:<path>`); the record is a namespaced
 * browser record with no account or session material. Only the settings with
 * a wired web behavior live here — the rest arrive with their slices,
 * classified in docs/exteraless-map.md.
 */

/** Android `AppearanceConfig.AVATAR_CORNERS_MAX`. */
export const OE_AVATAR_CORNERS_MAX = 28;

/**
 * Android `AppearanceConfig.sectionRadius` default. On the web this is the
 * neutral value: it keeps Web K's own stock section radius, so the slider at
 * its Android default does not restyle every card on first run.
 */
export const OE_SECTION_RADIUS_STOCK = 20;

/** Android `UIUtil.fabCornerRadius`: the Material squircle is 16 of a 56 FAB. */
export const OE_FAB_SQUIRCLE_RADIUS = '28.571%';

/**
 * Android `ChatsConfig.stickerShape`: 0 as-is, 1 rounded (dp(6)), 2 as the
 * message bubble (the bubble's big corner radius).
 */
export const OE_STICKER_SHAPE_ROUNDED_RADIUS = '6px';
/**
 * The "as the bubble" sticker shape follows the live bubbleRadius: the var
 * sits on the root next to the sticker radius, so the slider moves both —
 * the literal is only the stock fallback (the bubble's big corner at the
 * stock radius 17).
 */
export const OE_STICKER_SHAPE_BUBBLE_RADIUS = 'var(--oe-bubble-radius, 15px)';

/** Android `PlayerStyle.COVER_SIZE_MIN`/`COVER_SIZE_MAX` (a percentage). */
export const OE_PLAYER_COVER_SIZE_MIN = 60;
export const OE_PLAYER_COVER_SIZE_MAX = 100;
/** Android `PlayerStyle.COVER_RADIUS_MAX`. */
export const OE_PLAYER_COVER_RADIUS_MAX = 48;

/** Android NaConfig.ShowSmallGIF: `ChatMessageCell` pins a GIF's cell to `w = h = dp(120)`. */
export const OE_COMPACT_GIF_SIZE = 120;

export const OE_DEFAULTS = {
  OEAppearanceAvatarCorners: OE_AVATAR_CORNERS_MAX,
  OEAppearanceSectionRadius: OE_SECTION_RADIUS_STOCK,
  OEAppearanceSingleCornerRadius: false,
  OEAppearanceSquareFab: true,
  OEAppearanceSeparateHeaders: true,
  OEAppearanceHideActionBarStatus: false,
  OEAppearanceSenderMiniAvatars: true,
  OEAppearanceCustomThemes: true,
  OEAppearanceGlassMessageMenu: true,
  /**
   * Android AppearanceConfig.glassOutlineStyle (int 0..2, default 0):
   * 0 GLARE — the stock look with the menu shadow, 1 SOLID — a solid outline
   * in the divider color with the shadow off, 2 HIDDEN — no outline and no
   * shadow (blur3/GlassOutlineStyle.java).
   */
  OEAppearanceGlassOutlineStyle: 0,
  /**
   * Android AppearanceConfig.centerTitle, migrated to NaConfig's
   * centerActionBarTitle: the sidebar header title is centered.
   */
  OEAppearanceCenterTitle: false,
  /**
   * Android NekoConfig.typeface (`TypefaceUseDefault`, default true): the
   * interface uses the platform's fonts instead of the bundled Roboto.
   */
  TypefaceUseDefault: true,
  OEAppearanceNewLoadingStyle: true,
  SliderStyle: 2,
  /**
   * Android `NaConfig.SwitchStyle` defaults to 2 (`SWITCH_STYLE_MD3`), while
   * `OpenExteraAppearanceActivity` / `EtgBackup` toggle to 3 (`SWITCH_STYLE_M3`);
   * any value `>= 2` enables MD3 switches.
   */
  SwitchStyle: 2,
  OEAppearanceNewNavigationBarStyle: false,
  OEAppearanceM3ListItems: false,
  /**
   * The ninth MD3 part (web-side, packet 065): the M3 modal chrome — popup
   * and dialog cards, context-menu cards and the search field. Counted in
   * `getMd3StyleCount()` / `getMd3StyleTotal()` alongside `OEAppearanceMd3QrScanner`
   * for the full 9/9 MD3 set. Off keeps the stock chrome byte-for-byte.
   */
  OEAppearanceMd3Dialogs: false,
  /**
   * MD3 QR scanner / QR display popup styling (9th MD3 component).
   */
  OEAppearanceMd3QrScanner: false,
  /**
   * Android NaConfig folder-tab counter mode: 0 all chats, 1 except muted
   * (the effective default through NaConfig's legacy preference), 2 off.
   */
  IgnoreUnreadCount: 1,
  /**
   * Android NekoConfig.tabsTitleType (`TabTitleType`, default 0): folder tab
   * presentation — 0 text only (stock Web K), 1 icons only, 2 text with icons.
   */
  TabTitleType: 0,
  OEAppearanceMd3Player: true,
  OEAppearanceMd3MiniPlayer: true,
  /**
   * Android `PlayerStyleEditor` keys (`AppearanceConfig.kt` 281–323). Cover
   * style: 0 card, 1 wide, 2 full, 3 disc; title align: 0 start, 1 centered;
   * title size: 0 small, 1 medium, 2 large; controls size: 0 compact,
   * 1 normal, 2 large. Android EtgBackup exports none of them.
   */
  OEPlayerCoverStyle: 0,
  OEPlayerCoverSize: 100,
  OEPlayerCoverRadius: 28,
  OEPlayerDiscSpin: true,
  /**
   * Android `OEPlayerCoverSwipe` (default true): the card and disc covers drag
   * horizontally to switch the track (`PlayerSheet.onCoverTouch`, which returns
   * early for the other cover styles). Off restores the stock cover, which has
   * no gesture; Android EtgBackup exports none of the player keys.
   */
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
  /**
   * Android `PlayerStyleEditor`'s mini-player rows (`AppearanceConfig.kt`
   * 335–359), consumed by `PlayerMiniView.applyStyle` over the pinned-audio
   * plate. Cover: 0 rounded, 1 round, 2 hidden; shape: 0 rounded (the card's
   * 20px), 1 pill, 2 square (dp(10)); progress: 0 ring, 1 line, 2 none,
   * 3 border; colors: 0 cover, 1 theme. Android EtgBackup exports none of them.
   */
  OEPlayerMiniCover: 0,
  OEPlayerMiniShape: 0,
  OEPlayerMiniProgress: 0,
  OEPlayerMiniColors: 1,
  OEPlayerMiniCompact: false,
  /** Android `OEPlayerMiniArtist` (default true): the plate's artist line. */
  OEPlayerMiniArtist: true,
  /** Android `OEPlayerMiniPrevious` (default false): the plate's previous-track button. */
  OEPlayerMiniPrevious: false,
  /** Android `OEPlayerMiniNext` (default true): the plate's next-track button. */
  OEPlayerMiniNext: true,
  /** `SpeedPitch`: when true, sets `media.preservesPitch = false` (nightcore / slowed+reverb). */
  OEPlayerIndependentPitch: false,
  /** Actions row style: 0 Classic (separate pills), 1 Actions Island (single pill group). */
  OEPlayerActionsStyle: 0,
  /** Dock the MD3 mini player as a full-width top bar flush with the chat column. */
  OEPlayerMiniTop: false,
  /** Optional Web Audio AnalyserNode rhythm glow/scale background in the MD3 player. */
  OEPlayerRhythmBackground: false,
  /** `ReverseImageSearch`: 0 Google Lens, 1 Yandex, 2 Bing, 3 TinEye. */
  OEReverseImageEngine: 0,
  /** `InlineResults`: 0 radians (default), 1 degrees for sin/cos/tan. */
  OEChatsInlineAngleUnit: 0,
  /** Android `OEPlayerMiniClose` (default true): the plate's close button. */
  OEPlayerMiniClose: true,
  OEChatsRemoveMessageTail: true,
  OEChatsHideCallButton: false,
  OEChatsHideChannelSearchButton: false,
  /** Android `NaConfig.disableDialogsFloatingButton`; the persisted name is the contract. */
  DisableDialogsFloatingButton: false,
  /** Android `NekoConfig.disableNumberRounding`: exact counts instead of `1.2K`/`1.2M`. */
  DisableNumberRounding: false,
  /** Android NaConfig.ZalgoFilter. */
  ZalgoFilter: false,
  /** Android NaConfig keys and defaults. */
  UseEditedIcon: true,
  HideShareButtonInChannel: false,
  /**
   * Android NaConfig.HideGiftButtonInChannel: the channel "can't write" plate
   * loses its gift button (ChatActivity's bottomChannelButtonsLayout BUTTON_GIFT).
   */
  HideGiftButtonInChannel: false,
  /** Android NaConfig: 0 hidden, 1 Telegram API, 2 Bot API. */
  IdDcType: 1,
  DontSendGreetingSticker: true,
  DontAutoPlayNextVoice: false,
  HidePremiumSection: false,
  HideHelpSection: true,
  DisableTrending: true,
  hideGroupSticker: false,
  hideSendAsChannel: false,
  /** Android NaConfig; only preselects an available revoke checkbox. */
  DeleteChatForBothSides: true,
  /** Android NekoConfig.confirmAVMessage: a recording's release pauses for preview instead of sending. */
  ConfirmAVMessage: false,
  AskBeforeCalling: true,
  /** Android NekoConfig.repeatConfirm: the "Repeat" action asks before it forwards (default true). */
  repeatConfirm: true,
  /** Android NekoConfig.showRepeat: the message menu gains the "Repeat" action. */
  showRepeat: false,
  /**
   * Android NaConfig.ShowReactions ("Reactions", default true): the message
   * context menu's reactions strip. Off drops the strip, except for the menu
   * the double-tap Show Reactions action (CHAT-10) opens — Android's
   * `|| onDoubleTapped` escape (`ChatActivity:33145`), carried by the
   * synthetic event's mark (see `markDoubleTapMenuEvent`).
   */
  Reactions: true,
  /**
   * Android NaConfig.ShowCopyLink ("CopyLink", default true): the message
   * context menu's "Copy Message Link" item.
   */
  CopyLink: true,
  /**
   * Android NaConfig.ShowAddToFavorites ("AddToFavorites", default true): the
   * message context menu's favorites item for stickers and GIFs — the add
   * direction only, like Android's gate (`DeleteFromFavorites` always shows
   * for an already favorited sticker).
   */
  AddToFavorites: true,
  /**
   * Android NaConfig.ChatMenuItemBoostGroup (default true): the chat header
   * menu's boost item (the web's own BoostChannel/BoostGroup rows).
   */
  ChatMenuItemBoostGroup: true,
  /**
   * Android NaConfig.ChatMenuItemLinkedChat (default true): the chat header
   * menu's linked-chat item (the web's own "View Discussion" row).
   */
  ChatMenuItemLinkedChat: true,
  ChatMenuItemToBeginning: false,
  ChatMenuItemGoToMessage: false,
  ChatMenuItemHideTitle: false,
  ChatMenuItemDeleteOwnMessages: false,
  /**
   * Android NaConfig.MediaViewerMenuItemForward ("Forward", default true):
   * the media viewer menu's Forward item (PhotoViewer:6175). The web gates
   * its own viewer menu's Forward row; the other five MediaViewerMenuItem*
   * keys have no web menu item and stay unstored.
   */
  MediaViewerMenuItemForward: true,
  MediaViewerMenuItemDownload: true,
  MediaViewerMenuItemCopy: true,
  MediaViewerMenuItemEdit: true,
  MediaViewerMenuItemDelete: true,
  MediaViewerMenuItemRotate: true,
  MediaViewerMenuItemNoQuoteForward: false,
  MediaViewerMenuItemScanQRCode: false,
  MediaViewerMenuItemSetProfilePhoto: true,
  /**
   * Android NaConfig.ActionBarButtonForward ("Forward", default true): the
   * forward button of the selection action bar (ChatActivity:11327), plus
   * Delete/SendNow (stock visible = true) and opt-in Copy/Save (default false
   * so off = stock plate byte-for-byte).
   */
  ActionBarButtonForward: true,
  ActionBarButtonDelete: true,
  ActionBarButtonSendNow: true,
  ActionBarButtonCopy: false,
  ActionBarButtonSave: false,
  ActionBarButtonEdit: false,
  ActionBarButtonReply: false,
  ActionBarButtonSelectBetween: false,
  ShowCopyAsSticker: false,
  ShowReplyInPrivate: false,
  ShowRepeatAsCopy: false,
  ShowShareMessages: true,
  ShowAdminActions: true,
  ShowChangePermissions: true,
  DefaultDeleteMenuBanUsers: false,
  DefaultDeleteMenuReportSpam: false,
  DefaultDeleteMenuDeleteAll: false,
  /**
   * Android NaConfig's text-style menu keys (`TextBold`, `TextItalic`,
   * `TextUnderline`, `TextStrikethrough`, `TextQuote`, `TextSpoiler`,
   * `TextLink`, `TextCreateDate` — all bool, default true,
   * ChatActivity:29548+) plus Web K's remaining formatting tooltip buttons
   * (`TextMonospace`, `TextHighlight`, `TextSubscript`, `TextSuperscript`).
   * The 13th tooltip item (AI editor) is gated by `OEAppearanceHideAiEditor`.
   */
  TextBold: true,
  TextItalic: true,
  TextUnderline: true,
  TextStrikethrough: true,
  TextQuote: true,
  TextSpoiler: true,
  TextLink: true,
  TextCreateDate: true,
  TextMonospace: true,
  TextHighlight: true,
  TextSubscript: true,
  TextSuperscript: true,
  DisableClickCommandToSend: false,
  DateOfForwardedMsg: false,
  ShowTimeHint: false,
  ConfirmAllLinks: false,
  SkipOpenLinkConfirm: false,
  /** Android NekoConfig.disableLinkPreviewByDefault: fresh compositions skip the preview fetch and send with no_webpage. */
  DisableLinkPreviewByDefault: false,
  /**
   * Android NaConfig.FixLinkPreview (default true): the URL used to fetch the
   * composer's link preview is rewritten by the page preview rules
   * (x.com → fixupx.com); the sent text is never rewritten.
   */
  FixLinkPreview: true,
  /**
   * Android NaConfig.HideStoriesFromHeader (default true): the dialogs' stories
   * strip in the chat list header is never shown (DialogsActivity.updateStoriesVisibility).
   */
  HideStoriesFromHeader: true,
  /**
   * Android NaConfig.HideDialogsSearchField (default false): hides the chat
   * list search bar when idle; active search still reveals it on desktop.
   */
  HideDialogsSearchField: false,
  /**
   * Android AppearanceConfig.hideAiEditor (default false): hides the AI
   * editor button in the composer, rich editor toolbar, and formatting tooltip.
   */
  OEAppearanceHideAiEditor: false,
  /**
   * Android AppearanceConfig.hideMessageSummary (default false): hides the
   * per-message AI summary button.
   */
  OEAppearanceHideMessageSummary: false,
  /**
   * Android NaConfig.DisableGlobalSearch (default false): the chat list search
   * shows no server-wide results — only the user's own chats, contacts and
   * their messages (DialogsSearchAdapter.globalResultsAllowed).
   */
  DisableGlobalSearch: false,
  /**
   * Android NaConfig.SortByUnread (default false): unread-priority dialogs
   * (unread, unmuted, with mentions or reactions) sort above read ones in the
   * chat list, under the pinned ones (MessagesController's dialog comparators,
   * ChatsHelper.isUnreadSortPriority).
   */
  SortByUnread: false,
  /**
   * Android's wallpaper pattern control is Telegram's own pattern dimming —
   * the wallpaper record's `settings.intensity` (0..100, the wallpaper
   * editor's "Intensity" seekbar, `ThemePreviewActivity`), not an exteraless
   * config key (`EtgBackup` exports no alias). The web toggle maps onto that
   * dimension: off is intensity 0 — the background renderer draws the
   * wallpaper's color/gradient only — and on (the default) keeps the record's
   * own intensity, the stock rendering.
   */
  OEAppearanceWallpaperPattern: true,
  /**
   * Web-only adaptation (user-directed look & feel): Android has no floating
   * panels — its navigation drawer runs the app's full height. Off (the
   * default) keeps Web K's stock floating sidebar; on attaches the left
   * panel to the window edges (no page margins, no outer rounding, no
   * shadow), while the inner section cards keep their radius. No Android key
   * exists, so `EtgBackup` exports none.
   */
  OEAppearanceAttachedSidebar: false,
  /**
   * Theme palette (user-directed look & feel, V-4; a single toggle since
   * acceptance round 1 F-2 — the Stock/Exteraless/AMOLED selector is gone and
   * AMOLED is removed): off (the default) keeps the theme's own surfaces, on
   * applies the near-black Material palette to dark themes — with every
   * surface tinted from the accent color or an explicit background pick
   * (F-3, Material-You). See `exterayondThemePalette.ts`.
   */
  OEAppearanceThemePalette: false,
  /**
   * Android NekoConfig.hideAllTab (default false): the folder tab bar drops
   * the "All chats" tab while real folders remain (FilterTabsView).
   */
  HideAllTab: false,
  /**
   * Android ChatsConfig.wideChannelPosts (default false): a broadcast
   * channel's posts stretch their bubble to the full row width
   * (ChatMessageCell.applyWideChannelPostWidth).
   */
  OEChatsWideChannelPosts: false,
  /**
   * Android ChatsConfig.wideFeedPosts (default false): stretch post cards
   * inside the Channel Feed tab to the full column width.
   */
  OEChatsWideFeedPosts: false,
  /**
   * Channel Feed (`FEED-01..06`, `v13.3.1` Feed Categories):
   * unified chronological stream of subscribed broadcast channels.
   * `off = stock`: hidden from the menu unless `OEShowFeedTab` is enabled.
   */
  OEShowFeedTab: false,
  OEShowFeedUnreadCounter: true,
  OEFeedCategories: '',
  OEFeedExcludedPeers: '',
  /**
   * Android NaConfig: the page a hashtag search opens on — 0 this chat,
   * 1 my messages, 2 public posts. The chat key applies everywhere, the
   * channel key to public broadcast channels.
   */
  SearchHashtagDefaultPageChat: 0,
  SearchHashtagDefaultPageChannel: 0,
  /** Neko float, 4..20; 14 preserves Web K's default sticker dimensions. */
  stickerSize: 14,
  OEChatsStickerShape: 1,
  OEChatsBottomButton: 1,
  OEChatsAlwaysSendInHD: true,
  /**
   * Android ChatsConfig.preferOriginalQuality (default false): picks the
   * highest available HLS stream resolution instead of adaptive auto-start.
   */
  OEChatsPreferOriginalQuality: false,
  /**
   * Android ChatsConfig.inlineMathResult (default true): suggests calculated
   * results for trailing arithmetic expressions ending with `=` in the composer.
   */
  OEChatsInlineMathResult: true,
  /**
   * Android NekoConfig.useOSMDroidMap (default false): false = Google Maps,
   * true = OpenStreetMap for geo-location links.
   */
  useOSMDroidMap: false,
  /**
   * Android ChatsConfig.hideCameraTile. Web K's attach menu has no camera
   * tile, so the setting's outcome is the base's permanent behavior; the key
   * stays in the record for `.extera` backup compatibility (no UI row).
   */
  OEChatsHideCameraTile: false,
  OEChatsStickerTimeSide: false,
  HideTimeForSticker: false,
  OEChatsShowResultsBeforeVoting: false,
  /**
   * Android `NaConfig.ShowOnlineStatus` (`AndroidUtil.getOnlineColor` @ `8b7ec40`,
   * CHAT-25): renders the 4-tier online / recently-seen dot on group chat
   * sender avatars and extends dialog list avatars with recently-seen tiers.
   */
  ShowOnlineStatus: false,
  OEChatsStripTrackingOnOpen: true,
  OEChatsStripTrackingOnPaste: true,
  OEChatsReplyColors: true,
  OEChatsReplyEmoji: true,
  OEChatsReplyBackground: true,
  OEChatsHideReactionsChannels: false,
  OEChatsHideReactionsGroups: false,
  OEChatsHideReactionsPrivate: false,
  /** Comma-separated favorite reaction emojis; empty = stock default. */
  OEChatsQuickReactions: '',
  OEChatsPauseVoice: false,
  OEChatsPauseRound: false,
  /**
   * Android NaConfig.ShowSmallGIF (default false; the persisted name is the
   * contract): a GIF document's chat media renders inside the compact
   * `dp(120)` box (`ChatMessageCell`). EtgBackup exports no alias.
   */
  ShowSmallGIF: false,
  /**
   * Android NaConfig.DoubleTapAction / DoubleTapActionOut (ints, defaults 1 =
   * send the quick reaction): the CHAT-10 double-tap action by direction.
   * The enum is `xyz.nextalone.nagram.helper.DoubleTap`'s (0..12); the values
   * the web cannot back with a real handler resolve to a no-op, never faked.
   * Android EtgBackup exports both under its exteraGram remap tables
   * (`doubleTapAction`, `doubleTapActionOutOwner`, EtgBackup.java:421-426) —
   * the web backup carries the same tables (packet 089), so only the common
   * actions transfer and a web-only value exports nothing.
   */
  DoubleTapAction: 1,
  DoubleTapActionOut: 1,
  /** Android NekoConfig.autoPauseVideo: pause video playback when the tab hides. */
  AutoPauseVideo: true,
  OERelativeLastSeen: false,
  OEAddCommaAfterMention: true,
  /** Android `NekoConfig.showSeconds`: the persisted name is the contract, so no OE* alias. */
  showSeconds: false,
  /** Android `NekoConfig.hidePhone`: local display only. */
  HidePhone: true,
  /**
   * Android `PillStackConfig` (PillStackConfig.kt, the exteraGram pill stack
   * port): the serialized pill layout — comma-separated pill ids, the same
   * ids exteraGram uses (`PillType.java`). `OEPillActivePills` defaults to
   * `DEFAULT_ACTIVE` ("5,6" — the pills that need no network: cache, proxy),
   * `OEPillHiddenPills` starts empty. On the web only the pills the client can
   * really back render (`exterayondPills.ts`); unregistered ids stay in the
   * stored strings, exactly Android's dormant-pill behavior.
   */
  OEPillActivePills: '5,6',
  OEPillHiddenPills: '',
  /** Android `PillStackConfig.infiniteScrolling`: wrap the pill strip around. */
  OEPillInfiniteScrolling: true,
  /** Android `PillStackConfig.lastActivePillId`: the pill the strip restores (-1 none). */
  OEPillLastActiveId: -1,
  /**
   * Android `AppearanceConfig.mainMenuLayout` (`MainMenuLayout.java`): the
   * main menu layout — `"visible;hidden"`, comma-separated `MainMenuItem` ids
   * (the exteraGram scheme), DIVIDER(-1) in the visible half only; empty =
   * not customized = the stock menu. The web consumes it over the left
   * sidebar's tools menu (`exterayondMenuLayout.ts`).
   */
  OEAppearanceMainMenuLayout: '',
  /**
   * Android NekoConfig.showAddToSavedMessages: the message context menu gains
   * "Add to Saved Messages" — a direct forward to the own chat (the same
   * handler the double-tap Save uses), Android's conditions apply (not the
   * self chat, forwardable).
   */
  showAddToSavedMessages: false,
  /**
   * Android NaConfig.showCopyPhoto (the persisted name is the contract): the
   * message context menu gains "Copy Photo" for clipboard-copyable media.
   */
  CopyPhoto: false,
  /**
   * Android NekoConfig.showReport: the per-message "Report" item also shows
   * for incoming messages outside channels (where the stock item lives).
   */
  showReport: false,
  /**
   * Android NekoConfig.showMessageDetails (`W-4`, ChatActivity:48307, 51064):
   * adds "Details" to the message context menu to inspect IDs, dates, media
   * metadata, and raw JSON.
   */
  showMessageDetails: false,
  /**
   * Android NekoConfig.showViewHistory (W-5, ChatActivity:48310, 50237): adds
   * "History" to the message context menu in non-broadcast groups/discussions
   * to open in-chat search filtered by that message's sender.
   */
  showViewHistory: false,
  /**
   * Android `SharedConfig.bubbleRadius` (the mainconfig section, 0..17,
   * default 17): the message bubble's far corner radius in px; Android's
   * tail-side corners clamp to min(6, radius). The default keeps Web K's own
   * bubble geometry (the stock 15px/5px pair ≈ Android's 17/6dp at mdpi).
   */
  bubbleRadius: 17,
  /**
   * Ghost Mode (packets 081–082, 087): Android `NekoConfig`'s ghost block,
   * the five "essentials" and their long-press locks (GHOST-01..06,
   * GHOST-12), the names and defaults verbatim. Client-side suppression
   * only: see `src/lib/exterayondGhost.ts` for the contract. Android
   * `EtgBackup` exports none of the ghost keys (verified against
   * EtgBackup.java), so no backup alias exists. The locks are master-toggle
   * bookkeeping (GHOST-12).
   */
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
  /**
   * Android `NekoConfig.markReadAfterSend` (default true) — GHOST-07 (packet
   * 084): with read receipts suppressed, a message-send marks the dialog
   * read on the server right away ("Read on Interact"). Not a master-toggle
   * essential — it rides the ghost-flags push because the worker-side send
   * hook reads it (`src/lib/exterayondGhost.ts`).
   */
  markReadAfterSend: true,
  /**
   * Android `NaConfig.silentMessageByDefault` ("SilentMessageByDefault",
   * default false) — GHOST-08 (packet 087): outgoing messages send without
   * sound unless the send was explicit about it. The send invokes read it
   * worker-side (`ghostSilentByDefault`), so it rides the ghost-flags push;
   * the send menu's item flips to "Send with Sound" while it is on.
   */
  silentMessageByDefault: false,
  /**
   * Android `NaConfig.ghostScheduledSend` ("GhostScheduledSend", default
   * false) — GHOST-09 (packet 087): while online packets are suppressed,
   * ordinary sends are re-routed through the scheduled-send primitive 12
   * seconds ahead (Android's `shouldSendAsGhostScheduled` trick). Worker-side
   * for the same reason.
   */
  ghostScheduledSend: false,
  /**
   * Android `NekoConfig.showGhostInDrawer` (default false) — GHOST-10
   * (packet 087): the burger-menu item ("Shortcuts" row on Android, the item
   * itself titled Enable/Disable Ghost) is shown while it is on. Tab-side
   * only — the menu re-reads it on every open.
   */
  showGhostInDrawer: false,
  /**
   * Android `NekoConfig.showGhostModeStatus` (default false) — GHOST-11
   * (packet 087): the ghost icon beside the chat topbar title while Ghost
   * Mode is active (Android's title status drawable). Tab-side only; the
   * topbar re-reads it on the ghost event.
   */
  showGhostModeStatus: false,
  /**
   * Android `IconPacksConfig.kt` (`ICONS-01..06`):
   * - `OEIconPacksEnabled`: master switch (default false; stock Web K untouched).
   * - `OEIconPacksActive`: comma-separated active pack IDs in priority order (first = highest).
   * - `OEIconPacksEditing`: pack ID currently open in the icon editor, or empty.
   */
  OEIconPacksEnabled: false,
  OEIconPacksActive: '',
  OEIconPacksEditing: '',
  /**
   * Built-in base icon set (`ICONS-07`):
   * 0 = Default / Stock, 1 = Solar Icon Set, 2 = Remix Icon, 3 = Material Symbols Rounded.
   */
  OEAppearanceBaseIconPack: 0,
  /**
   * JSON map of direct icon replacements for `.extera` (`iconReplacements`) backup sync.
   */
  OEIconReplacements: '',
  /**
   * Custom Translator (`TRANS-01..18` + `TranslateBeforeSend`):
   * 0 = Native Telegram, 1 = Google, 2 = Yandex, 3 = MyMemory, 4 = DeepL, 5 = AI Assistant.
   * DeepL API key is stored strictly in localStorage (`exterayond_deepl_api_key`).
   */
  OETransProvider: 0,
  OETransTargetLang: '',
  OETransAutoEnabled: false,
  OETransDoNotTranslate: '',
  OETransKeepOriginal: false,
  OETransBeforeSendEnabled: false,
  OETransBeforeSendLang: 'en',
  OETransDeepLUseFreeApi: true,
  /**
   * Android `NaConfig` AyuMoments Phase 1 (`AYU-01..02, 04..05, 07..08, 12..14, 19`):
   * local deleted-message retention, edit history, chat-type/bot filters, and
   * deleted bubble mark appearance. Off by default (`EnableSaveDeletedMessages`
   * and `EnableSaveEditsHistory` both false = zero overhead, stock Web K).
   */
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
  OEAyuSaveMedia: false,
  OEAyuSaveMediaPrivate: true,
  OEAyuSaveMediaGroups: true,
  OEAyuSaveMediaChannels: false,
  OEAyuSaveMediaBots: false,
  OEAyuSaveMediaSaved: false,
  OEAyuForwardProtectedAsCopy: false,
  OEAyuFiltersEnabled: false,
  ReplyToDeletedAsQuote: true,
  AskBeforeOpeningStory: false,
  TranslucentDeletedMessages: true,
  UseDeletedIcon: true,
  CustomDeletedMark: '',
  DeletedMarkColor: 0,
  /**
   * Desktop / Web-exclusive (`DW-09`): compact desktop density and configurable
   * message column max width (`696` matches stock `CHAT_WIDTH_MAX`).
   */
  OEDesktopChatColumnWidth: 696,
  OEDesktopChatColumnFullWidth: false,
  OEDesktopCompactDensity: false,
  /**
   * Desktop / Web-exclusive (`DW-08`): enable custom `user.css` injection.
   * CSS source lives in localStorage key `exterayond_user_css`.
   */
  OEDesktopUserCssEnabled: false,
  /**
   * Desktop / Web-exclusive (`DW-07`): multi-account Alt+1..4 shortcuts,
   * work-safe privacy tab title/favicon, and always-on dynamic unread favicon.
   */
  OEDesktopAccountShortcuts: false,
  OEDesktopPrivacyTabTitle: false,
  OEDesktopPrivacyTabTitleText: 'Document',
  OEDesktopDynamicFavicon: false,
  /**
   * Desktop / Web-exclusive (`DW-12`): local visual privacy screen / Boss-Key
   * lock (`Ctrl+Shift+L`). Not cryptographic encryption of account storage.
   */
  OEDesktopBossKeyEnabled: false,
  OEDesktopBossKeyIdleMinutes: 0,
  OEDesktopBossKeyBlurBackdrop: true,
  /**
   * Desktop / Web-exclusive (`DW-05`): keyboard-first Command Palette (`Ctrl+K` / `Cmd+K`).
   */
  OEDesktopCommandPalette: true,
  /**
   * Desktop / Web-exclusive (`DW-11`): Document Picture-in-Picture polish
   * (auto-return toggle and persisted popout dimensions).
   */
  OEDesktopPipAutoReturn: true,
  OEDesktopPipWidth: 430,
  OEDesktopPipHeight: 760,
  /**
   * Desktop / Web-exclusive (`DW-06`): wide-desktop Split View / Dual-Chat Pane.
   */
  OEDesktopSplitView: false,
  OEDesktopSplitViewRatio: 50,
  OEDesktopSplitViewPeerId: '',
  /**
   * `HIDE-20`: granular Premium Effects Visibility toggles (all default false = stock).
   */
  OEHidePremiumEffectsAvatars: false,
  OEHidePremiumEffectsProfile: false,
  OEHidePremiumEffectsReplies: false,
  OEHidePremiumEffectsStickers: false,
  OEHidePremiumEffectsReactions: false,
  OEHidePremiumEffectsStatuses: false,
  OEHidePremiumEffectsEmojiAnimations: false,
  OEHidePremiumEffectsWallpapers: false,
  /**
   * `LOOK-13`: section divider style aligned to Android enum (0 = hidden, 1 = hairlines, 2 = segments/stock cards).
   */
  OEAppearanceDividerStyle: 2,
  /**
   * `OTHER-04`: Local Premium UI preview only (never fakes server-side paid features).
   */
  OEOtherLocalPremium: false,
  /**
   * Custom Emoji Fonts & Packs (`EMOJI-02..04`): off by default = stock emoji rendering.
   */
  OEEmojiCustomFontEnabled: false,
  OEEmojiPackId: '',
  /**
   * Built-in AI Assistant (`AI-01..13`): off by default = stock behavior.
   * API keys are NEVER stored here or in `.extera`/Cloud backups — they live
   * strictly in localStorage (`exterayond_ai_api_key`).
   */
  OEAiEnabled: false,
  OEAiBaseUrl: 'https://api.openai.com/v1',
  OEAiModel: 'gpt-4o-mini',
  OEAiSystemPrompt: '',
  OEAiReplaceEditor: false,
  OEAiReplaceSummary: false,
  OEAiTemperature: 0.7,
  OEAiInsertAsQuote: false,
  OEAiShowResponseOnly: false,
  OEAiActiveProviderId: '',
  OEAiActiveRoleId: '',
  /**
   * Seasonal canvas effects (`LOOK-06` & `W-7`): 0 Off, 1 Snow, 2 Fireworks.
   * Scope: 0 Header, 1 Chat, 2 Both.
   */
  OELookSeasonalEffect: 0,
  OELookSeasonalScope: 0,
  /** Event/seasonal override (`0=Default, 1=Snow, 2=Fireworks, 3=Blossom, 4=Autumn`). */
  OEAppearanceEventType: 0,
  OEAppearanceShowForwardsCount: false,
  /** Header blur style: 0 Default, 1 Progressive mask-image blur. */
  OEAppearanceHeaderBlurStyle: 0,
  /** Sticker corner roundness override: 0 Default, 1 Slight (6px), 2 Medium (12px), 3 Round (20px). */
  OEAppearanceStickerCornerRoundness: 0,
  OEAppearanceNewFabStyle: false,
  OEAppearanceNewProfileActionsStyle: false,
  OEAppearanceHideNavBarLabels: false,
  OEChatsShowSpoilersDirectly: false,
  OEChatsSendCommentAfterForward: false,
  OEChatsIgnoreBlocked: false,
  /** Name order: 0 Default, 1 First Last, 2 Last First. */
  OEGeneralNameOrder: 0,
  OEGeneralRememberAllBackMessages: false,
  /** iOS-style translucent chat header & navigation bar (`LOOK-24`, `LOOK-25`). */
  OEAppearanceIosChatHeader: false,
  OEAppearanceIosNavBar: false,
  /** Settings row icon badge style: 0 Telegram (stock), 1 Material You colored, 2 Material You accent, 3 Minimal. */
  OEAppearanceRowIconStyle: 0,
  /**
   * Theme palette derivation mode (`THEME-01`): 0 Classic Material, 1 Monet / Tonal.
   */
  OEAppearancePaletteMode: 0,
  /** Monet tonal style (`THEME-01`): 0 Telemone (vivid), 1 Classic (calm). */
  OEAppearanceMonetStyle: 0,
  /** Seed color source (`THEME-01`): 0 Accent, 1 Wallpaper, 2 Custom. */
  OEAppearanceColorSeedSource: 0,
  /** Custom seed color hex (`#rrggbb`) when seed source is Custom. */
  OEAppearanceCustomSeedHex: '',
  /**
   * Profile music card (`THEME-02`): shows the enhanced profile music card with
   * inline play/pause toggle and metadata polish.
   */
  OEAppearanceProfileMusicCard: true,
  /**
   * Pill stack external data providers (`PILLS-05, 11`): explicit opt-in for
   * Open-Meteo weather and Frankfurter/CoinGecko exchange rates.
   */
  OEPillWeatherCity: '',
  OEPillWeatherUnit: 0,
  OEPillExternalDataEnabled: false,
  OEPillGramTargetCurrency: 'USD',
  OEPillBtcTargetCurrency: 'USD',
  OEPillUsdTargetCurrency: 'EUR',
  OEPillEthTargetCurrency: 'USD',
  OEPillEurTargetCurrency: 'USD',
  OEPillGoldTargetCurrency: 'USD',
  /**
   * Inline results master & sub-flags (split from legacy `inlineMathResult`).
   */
  OEChatsInlineResults: true,
  /**
   * Inline currency calculation (`CHAT-18`): evaluates `<amount> <FROM> to <TO>=`
   * using cached live rates (if opted in) or clearly marked static fallback rates.
   */
  OEChatsInlineCurrency: false,
  OEChatsInlineUnitConversion: true,
  OEChatsInlineTimeZones: true,
  OEChatsInlineDigitGrouping: false,
  OEChatsInlineAutoTargetCurrency: false,
  OEChatsInlineGhostPreview: false,
  /**
   * Send locked Premium emoji as sticker fallback (`CHAT-07`).
   */
  OEChatsSendPremiumEmojiAsSticker: false,
  /**
   * Click record button to toggle voice / video note mode (`CHAT-19`); hold to record.
   */
  OEChatsClickToggleRecordMode: false,
  /**
   * Voice recording audio processing (`MEDIA-16`).
   */
  OEMediaVoiceNoiseSuppression: false,
  OEMediaVoiceGainBoost: false,
  /**
   * Map previews and coordinate drift fix (`MAP-02..03`):
   * `OEMapPreviewProvider`: 0 Telegram, 1 Yandex Static Maps, 2 Off.
   */
  OEMapPreviewProvider: 0,
  OEMapFixCoordinateDrift: true,
  /**
   * Multi-account Bot Privacy Routing (`v13.3.1`):
   * routes opening bot chats to a preferred signed-in account or asks first.
   */
  OEGeneralBotPrivacyEnabled: false,
  OEGeneralBotPrivacyAlwaysAsk: true,
  OEGeneralBotPrivacyUserId: '',
  /**
   * Startup folder (`MODE_FIRST = 0`, `MODE_LAST = 1`, `MODE_SPECIFIC = 2`).
   * Mode 0 preserves stock Web K boot behavior.
   */
  OEGeneralStartupFolderMode: 0,
  OEGeneralStartupFolderId: 0,
  OEGeneralStartupFolderLastId: 0,
  /**
   * Local custom emoji/icon badges on folder tabs for non-Premium users.
   */
  OEAppearanceLocalPremiumFolderIcons: false,
  /**
   * Chat composer & view utility toggles (`off = stock`).
   */
  OEChatsKeepAttachButton: false,
  OEChatsHideMoneyButton: false,
  OEChatsUnreadCapsule: false,
  OEChatsDontAutoplayWidgets: false,
  OEChatsDisableMarkdown: false,
  /** Comma-separated formatting tooltip button order; empty = stock order. */
  OEChatsTextStyleOrder: '',
  /**
   * Appearance drawer/header & Instant View utilities (`off = stock`).
   */
  OEAppearanceHideAccountsSection: false,
  /** Left sidebar / app header title mode: 0 Stock/Telegram, 1 Name, 2 Username, 3 Exterayond, 4 Custom. */
  OEAppearanceTitleText: 0,
  OEAppearanceTitleCustomText: '',
  OEAppearanceHideIvSummary: false,
  /** Plugin list sort mode: 0 Name, 1 Enabled, 2 Recent. */
  OEPluginsSortMode: 0,
  /** Comma-separated user IDs whose browser Web Push notifications are muted locally. */
  OEGeneralMutedPushAccounts: '',
  /** Optional configurable horizontal swipe actions on message bubbles. */
  OEChatsSwipeActionsEnabled: false,
  /** 0=Off, 1=Reply, 2=Forward, 3=Copy, 4=Delete. */
  OEChatsSwipeLeftAction: 1,
  OEChatsSwipeRightAction: 0
} as const;

export type ExterayondSettingsKey = keyof typeof OE_DEFAULTS;
/** The stored kind of a setting: `number` for sliders, `boolean` for switches, `string` for serialized lists. */
export type ExterayondSettings = {
  [K in ExterayondSettingsKey]:
    (typeof OE_DEFAULTS)[K] extends boolean ? boolean :
    (typeof OE_DEFAULTS)[K] extends number ? number : string
};
export type ExterayondSettingValue<K extends ExterayondSettingsKey> = ExterayondSettings[K];

type NumericKey = {
  [K in ExterayondSettingsKey]: (typeof OE_DEFAULTS)[K] extends number ? K : never
}[ExterayondSettingsKey];

const NUMERIC_RANGES: {[K in NumericKey]: readonly [min: number, max: number]} = {
  OEAppearanceAvatarCorners: [0, OE_AVATAR_CORNERS_MAX],
  OEAppearanceSectionRadius: [0, OE_AVATAR_CORNERS_MAX],
  OEAppearanceGlassOutlineStyle: [0, 2],
  SliderStyle: [0, 2],
  SwitchStyle: [0, 3],
  OEChatsStickerShape: [0, 2],
  OEChatsBottomButton: [0, 2],
  IdDcType: [0, 2],
  IgnoreUnreadCount: [0, 2],
  TabTitleType: [0, 2],
  SearchHashtagDefaultPageChat: [0, 2],
  SearchHashtagDefaultPageChannel: [0, 2],
  stickerSize: [4, 20],
  OEPlayerCoverStyle: [0, 3],
  OEPlayerCoverSize: [OE_PLAYER_COVER_SIZE_MIN, OE_PLAYER_COVER_SIZE_MAX],
  OEPlayerCoverRadius: [0, OE_PLAYER_COVER_RADIUS_MAX],
  OEPlayerTitleAlign: [0, 1],
  OEPlayerTitleSize: [0, 2],
  OEPlayerControlsSize: [0, 2],
  OEPlayerColors: [0, 1],
  OEPlayerBackground: [0, 2],
  OEPlayerMiniCover: [0, 2],
  OEPlayerMiniShape: [0, 2],
  OEPlayerMiniProgress: [0, 3],
  OEPlayerMiniColors: [0, 1],
  OEPlayerActionsStyle: [0, 1],
  DoubleTapAction: [0, 13],
  DoubleTapActionOut: [0, 13],
  /** The pill ids are 1..15 (`PillType`); -1 is Android's "none" sentinel. */
  OEPillLastActiveId: [-1, 15],
  /** Android `SharedConfig.bubbleRadius` (EtgBackup mainconfig KIND_INT 0..17). */
  bubbleRadius: [0, 17],
  /** Android `NaConfig.deletedMarkColor` (0 = theme default, otherwise 24-bit RGB). */
  DeletedMarkColor: [0, 0xffffff],
  /** Android `NaConfig.saveDeletedExceptionsMode` / `saveEditedExceptionsMode` (0 = exclude, 1 = include only). */
  SaveDeletedExceptionsMode: [0, 1],
  SaveEditedExceptionsMode: [0, 1],
  /** Desktop / Web-exclusive (`DW-09`): max chat column width in px. */
  OEDesktopChatColumnWidth: [600, 1600],
  /** Desktop / Web-exclusive (`DW-12`): idle auto-lock minutes (0 = off). */
  OEDesktopBossKeyIdleMinutes: [0, 30],
  /** Desktop / Web-exclusive (`DW-11`): Document PiP dimensions. */
  OEDesktopPipWidth: [320, 900],
  OEDesktopPipHeight: [400, 1200],
  /** Desktop / Web-exclusive (`DW-06`): Split View primary pane width ratio (%). */
  OEDesktopSplitViewRatio: [30, 70],
  /** `LOOK-13`: section divider style (0 = hidden, 1 = hairlines, 2 = segments/stock cards). */
  OEAppearanceDividerStyle: [0, 2],
  /** Seasonal canvas effects (`LOOK-06` & `W-7`). */
  OELookSeasonalEffect: [0, 2],
  OELookSeasonalScope: [0, 2],
  OEAppearanceEventType: [0, 4],
  OEAppearanceHeaderBlurStyle: [0, 1],
  OEAppearanceStickerCornerRoundness: [0, 3],
  OEGeneralNameOrder: [0, 2],
  /** Theme palette mode (`THEME-01`). */
  OEAppearancePaletteMode: [0, 1],
  OEAppearanceMonetStyle: [0, 1],
  OEAppearanceColorSeedSource: [0, 3],
  /** Built-in base icon set (`ICONS-07`): 0 stock, 1 Solar, 2 Remix, 3 Material Symbols. */
  OEAppearanceBaseIconPack: [0, 3],
  /** Settings row icon badge style: 0 Telegram (stock), 1 Material You colored, 2 Material You accent, 3 Minimal. */
  OEAppearanceRowIconStyle: [0, 3],
  /** Custom Translator provider (`TRANS-01..18`): 0 TG, 1 Google, 2 Yandex, 3 MyMemory, 4 DeepL, 5 AI. */
  OETransProvider: [0, 5],
  /** Reverse image search engine: 0 Google Lens, 1 Yandex, 2 Bing, 3 TinEye. */
  OEReverseImageEngine: [0, 3],
  /** Inline math trig unit: 0 radians, 1 degrees. */
  OEChatsInlineAngleUnit: [0, 1],
  /** Pill stack weather unit (`PILLS-05`): 0 Celsius, 1 Fahrenheit. */
  OEPillWeatherUnit: [0, 1],
  /** Map preview provider (`MAP-02`): 0 Telegram, 1 Yandex, 2 Off. */
  OEMapPreviewProvider: [0, 2],
  /** Startup folder mode: 0 First, 1 Last, 2 Specific. */
  OEGeneralStartupFolderMode: [0, 2],
  OEGeneralStartupFolderId: [0, 999999],
  OEGeneralStartupFolderLastId: [0, 999999],
  /** Header title text mode: 0 Stock/Telegram, 1 Name, 2 Username, 3 Exterayond, 4 Custom. */
  OEAppearanceTitleText: [0, 4],
  /** Built-in AI Assistant sampling temperature (`0.0..2.0`). */
  OEAiTemperature: [0, 2],
  /** Plugin list sort mode: 0 Name, 1 Enabled, 2 Recent. */
  OEPluginsSortMode: [0, 2],
  OEChatsSwipeLeftAction: [0, 4],
  OEChatsSwipeRightAction: [0, 4]
};

/** A value of the wrong type or out of range falls back like an untrusted import. */
const clampAnySetting = (key: ExterayondSettingsKey, value: unknown): boolean | number | string => {
  const fallback = OE_DEFAULTS[key];
  if(typeof fallback === 'number') {
    const [min, max] = NUMERIC_RANGES[key as NumericKey];
    if(typeof value !== 'number' || !Number.isFinite(value)) {
      return fallback;
    }

    const isFloat = key === 'stickerSize' || key === 'OEAiTemperature';
    return Math.max(min, Math.min(max, isFloat ? Math.round(value * 100) / 100 : Math.round(value)));
  }

  if(typeof fallback === 'string') {
    return typeof value === 'string' ? value : fallback;
  }

  return typeof value === 'boolean' ? value : fallback;
};

export const clampExterayondSetting = <K extends ExterayondSettingsKey>(key: K, value: ExterayondSettingValue<K>): ExterayondSettingValue<K> => {
  return clampAnySetting(key, value) as ExterayondSettingValue<K>;
};

const STORAGE_KEY = 'exterayond-settings';
/** The pre-rename key; its record migrates to STORAGE_KEY once, on load. */
const LEGACY_STORAGE_KEY = 'exterayond-exteraless-settings';

/**
 * Parses a persisted record with the boot's validation: unknown keys are
 * dropped, a wrong-typed or out-of-range value falls back to its default —
 * an untrusted record never applies raw. Every known key is answered, an
 * absent one with its default: the record, not the tab, is the shared truth.
 */
const parsePersisted = (raw: string): Partial<ExterayondSettings> => {
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch(e) {
    return {};
  }

  const out = {} as Record<ExterayondSettingsKey, boolean | number | string>;
  if(parsed && typeof parsed === 'object') {
    for(const key of Object.keys(OE_DEFAULTS) as ExterayondSettingsKey[]) {
      out[key] = clampAnySetting(key, parsed[key]);
    }
  }

  return out as Partial<ExterayondSettings>;
};

const DIVIDER_ENUM_MIGRATION_KEY = 'exterayond-divider-enum-v2';

const readPersisted = (): Partial<ExterayondSettings> => {
  let raw: string;
  try {
    raw = globalThis.localStorage?.getItem(STORAGE_KEY) ?? '';
    // * one-time migration from the pre-rename key: the user's record must
    // * survive the debrand, so the legacy record is read and re-persisted
    // * under the new key when the new one has nothing
    if(!raw) {
      raw = globalThis.localStorage?.getItem(LEGACY_STORAGE_KEY) ?? '';
      if(raw) {
        globalThis.localStorage?.setItem(STORAGE_KEY, raw);
        globalThis.localStorage?.removeItem(LEGACY_STORAGE_KEY);
      }
    }
    if(raw && globalThis.localStorage?.getItem(DIVIDER_ENUM_MIGRATION_KEY) !== '1') {
      const parsed = JSON.parse(raw);
      if(parsed && typeof parsed === 'object') {
        if(parsed.OEAppearanceDividerStyle === 0) {
          parsed.OEAppearanceDividerStyle = 2;
          raw = JSON.stringify(parsed);
          globalThis.localStorage?.setItem(STORAGE_KEY, raw);
        } else if(parsed.OEAppearanceDividerStyle === 2) {
          parsed.OEAppearanceDividerStyle = 0;
          raw = JSON.stringify(parsed);
          globalThis.localStorage?.setItem(STORAGE_KEY, raw);
        }
      }
      globalThis.localStorage?.setItem(DIVIDER_ENUM_MIGRATION_KEY, '1');
    } else if(!raw && globalThis.localStorage) {
      globalThis.localStorage.setItem(DIVIDER_ENUM_MIGRATION_KEY, '1');
    }
  } catch(e) {
    return {};
  }

  return raw ? parsePersisted(raw) : {};
};

const persist = (settings: ExterayondSettings) => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch(e) {
    // * a full or blocked localStorage keeps the settings for the session
  }
};

/**
 * The dialogs storage lives in the worker, where the tab's Solid store does
 * not exist: the GEN-12 flag reaches it through the managers proxy (a queued
 * call until the worker answers), once per account session and on every
 * change. `user_auth` fires when an account's session restores or signs in;
 * `account_switched` when this tab shows another account whose worker-side
 * storage has only its own copy.
 */
const pushSortByUnread = () => {
  try {
    void rootScope.managers?.appMessagesManager.setSortByUnread(exterayondSettings.SortByUnread as boolean);
  } catch(e) {
    // * no managers yet (tests, early import): the next auth event pushes it
  }
};

/** The store keys the Ghost Mode suppression consumes (the five essentials, Android's ghostToggleItems). */
export const GHOST_FLAG_KEYS = [
  'sendReadMessagePackets',
  'sendReadStoriesPackets',
  'sendOnlinePackets',
  'sendUploadProgress',
  'sendOfflinePacketAfterOnline'
] as const satisfies readonly ExterayondSettingsKey[];

/**
 * The store keys pushed into the worker: the five essentials, GHOST-07's
 * `markReadAfterSend` and GHOST-08/09's send-parameter keys — the
 * send-pipeline hook and the send invokes read them worker-side too.
 */
const GHOST_WORKER_KEYS = [
  ...GHOST_FLAG_KEYS,
  'markReadAfterSend',
  'silentMessageByDefault',
  'ghostScheduledSend'
] as const satisfies readonly ExterayondSettingsKey[];

/** The store key of an essential's master-toggle lock (GHOST-12). */
export const GHOST_LOCKED_OF: Record<typeof GHOST_FLAG_KEYS[number], ExterayondSettingsKey> = {
  sendReadMessagePackets: 'sendReadMessagePacketsLocked',
  sendReadStoriesPackets: 'sendReadStoriesPacketsLocked',
  sendOnlinePackets: 'sendOnlinePacketsLocked',
  sendUploadProgress: 'sendUploadProgressLocked',
  sendOfflinePacketAfterOnline: 'sendOfflinePacketAfterOnlineLocked'
};

/**
 * The store keys the GHOST-11 topbar indicator follows: the essentials (the
 * master toggle moves them), their locks (a locked flag leaves the active
 * check) and the indicator's own toggle. `showGhostInDrawer` only drives the
 * burger-menu item, which re-reads the store on every open.
 */
const GHOST_INDICATOR_KEYS = [
  ...GHOST_FLAG_KEYS,
  ...Object.values(GHOST_LOCKED_OF),
  'showGhostModeStatus'
] as const satisfies readonly ExterayondSettingsKey[];

/**
 * Ghost Mode reaches the worker's managers the same way the GEN-12 flag
 * does: pushed once per account session and on every change (the
 * suppression gates read the worker-side state in
 * `@lib/exterayondGhost`, never the store).
 */
const pushGhostFlags = () => {
  try {
    void rootScope.managers?.appMessagesManager.setExterayondGhostFlags({
      sendReadMessagePackets: exterayondSettings.sendReadMessagePackets as boolean,
      sendReadStoriesPackets: exterayondSettings.sendReadStoriesPackets as boolean,
      sendOnlinePackets: exterayondSettings.sendOnlinePackets as boolean,
      sendUploadProgress: exterayondSettings.sendUploadProgress as boolean,
      sendOfflinePacketAfterOnline: exterayondSettings.sendOfflinePacketAfterOnline as boolean,
      markReadAfterSend: exterayondSettings.markReadAfterSend as boolean,
      silentMessageByDefault: exterayondSettings.silentMessageByDefault as boolean,
      ghostScheduledSend: exterayondSettings.ghostScheduledSend as boolean
    });
  } catch(e) {
    // * no managers yet (tests, early import): the next auth event pushes it
  }
};

const AYU_WORKER_KEYS = [
  'EnableSaveDeletedMessages',
  'EnableSaveEditsHistory',
  'SaveDeletedExceptionsMode',
  'SaveDeletedExceptions',
  'SaveEditedExceptionsMode',
  'SaveEditedExceptions',
  'SaveInArchivedChats',
  'SaveDeletedInPrivateChats',
  'SaveDeletedInGroups',
  'SaveDeletedInChannels',
  'SaveDeletedMessageForBotUser',
  'SaveDeletedMessageForBot',
  'SaveLocalLastSeen',
  'OEAyuSaveReadDate',
  'OEAyuSaveMedia',
  'OEAyuSaveMediaPrivate',
  'OEAyuSaveMediaGroups',
  'OEAyuSaveMediaChannels',
  'OEAyuSaveMediaBots',
  'OEAyuSaveMediaSaved'
] as const satisfies readonly (keyof ExterayondAyuFlags)[];

const pushAyuFlags = () => {
  try {
    void rootScope.managers?.appMessagesManager.setExterayondAyuFlags({
      EnableSaveDeletedMessages: exterayondSettings.EnableSaveDeletedMessages as boolean,
      EnableSaveEditsHistory: exterayondSettings.EnableSaveEditsHistory as boolean,
      SaveDeletedExceptionsMode: exterayondSettings.SaveDeletedExceptionsMode as number,
      SaveDeletedExceptions: exterayondSettings.SaveDeletedExceptions as string,
      SaveEditedExceptionsMode: exterayondSettings.SaveEditedExceptionsMode as number,
      SaveEditedExceptions: exterayondSettings.SaveEditedExceptions as string,
      SaveInArchivedChats: exterayondSettings.SaveInArchivedChats as boolean,
      SaveDeletedInPrivateChats: exterayondSettings.SaveDeletedInPrivateChats as boolean,
      SaveDeletedInGroups: exterayondSettings.SaveDeletedInGroups as boolean,
      SaveDeletedInChannels: exterayondSettings.SaveDeletedInChannels as boolean,
      SaveDeletedMessageForBotUser: exterayondSettings.SaveDeletedMessageForBotUser as boolean,
      SaveDeletedMessageForBot: exterayondSettings.SaveDeletedMessageForBot as boolean,
      SaveLocalLastSeen: exterayondSettings.SaveLocalLastSeen as boolean,
      OEAyuSaveReadDate: exterayondSettings.OEAyuSaveReadDate as boolean,
      OEAyuSaveMedia: exterayondSettings.OEAyuSaveMedia as boolean,
      OEAyuSaveMediaPrivate: exterayondSettings.OEAyuSaveMediaPrivate as boolean,
      OEAyuSaveMediaGroups: exterayondSettings.OEAyuSaveMediaGroups as boolean,
      OEAyuSaveMediaChannels: exterayondSettings.OEAyuSaveMediaChannels as boolean,
      OEAyuSaveMediaBots: exterayondSettings.OEAyuSaveMediaBots as boolean,
      OEAyuSaveMediaSaved: exterayondSettings.OEAyuSaveMediaSaved as boolean
    });
  } catch(e) {
    // * no managers yet (tests, early import): the next auth event pushes it
  }
};

/** Everything the worker-side consumers need from this store, pushed on auth. */
const pushWorkerState = () => {
  pushSortByUnread();
  pushGhostFlags();
  pushAyuFlags();
};

const [exterayondSettings, setExterayondSettings] = createStore<ExterayondSettings>({
  ...OE_DEFAULTS,
  ...readPersisted()
});

/**
 * The Ghost Mode essentials as the worker module reads them, with their
 * locks (GHOST-12) — the master toggle's inputs.
 */
const ghostModeState = () => {
  const flags = {} as ExterayondGhostFlags;
  const locked: Partial<Record<keyof ExterayondGhostFlags, boolean>> = {};
  for(const key of GHOST_FLAG_KEYS) {
    flags[key] = exterayondSettings[key] as boolean;
    locked[key] = exterayondSettings[GHOST_LOCKED_OF[key]] as boolean;
  }

  // * GHOST-07/08/09 ride the state but are no master-toggle inputs: the
  // * toggle (Android's setGhostMode) never moves them
  flags.markReadAfterSend = exterayondSettings.markReadAfterSend as boolean;
  flags.silentMessageByDefault = exterayondSettings.silentMessageByDefault as boolean;
  flags.ghostScheduledSend = exterayondSettings.ghostScheduledSend as boolean;

  return {flags, locked};
};

/** Whether the unlocked essentials all sit in their ghost state (Android `isGhostModeActive`). */
export const isExterayondGhostModeActive = () => {
  const {flags, locked} = ghostModeState();
  return isGhostModeActive(flags, locked);
};

/**
 * The worker-push coalescing: a multi-key write — the master toggle's batch,
 * a cross-tab apply — touches up to five worker-read keys, and each write
 * would push on its own. Inside the callback the pushes defer, and one
 * synchronous flush at the end carries the final state. The flush stays
 * synchronous on purpose: the worker processes the manager calls in order,
 * and GHOST-04's status rewrite reads the flags when the request arrives —
 * a microtask queue would put the push behind the toggle's own status
 * packet and let it leave with stale flags.
 */
let ghostPushDeferDepth = 0;
let ghostPushDeferred = false;

const runWithGhostPushCoalesced = <T>(write: () => T): T => {
  ghostPushDeferDepth++;
  try {
    return write();
  } finally {
    ghostPushDeferDepth--;
    if(ghostPushDeferDepth === 0 && ghostPushDeferred) {
      ghostPushDeferred = false;
      pushGhostFlags();
    }
  }
};

/**
 * The master toggle (GHOST-01, Android `NekoConfig.setGhostMode`):
 * unlocked essentials move to the ghost (on) or stock (off) targets, the
 * locked ones keep their values; each change pushes the flags into the
 * worker. Android's `toggleGhostMode` then sends a status request — an
 * *online* packet: entering the mode the just-enabled suppression rewrites
 * it to offline (GHOST-04), leaving it really goes online. Returns whether
 * anything actually moved (a fully-locked toggle is a no-op, and the UI's
 * success toast must not fire for it — Android shakes instead).
 */
export const setExterayondGhostMode = (enabled: boolean): boolean => {
  const {flags, locked} = ghostModeState();
  const next = applyGhostMode(flags, locked, enabled);
  // * essentials already at their target (all locked, or the mode re-set)
  // * store nothing — and Android's status request rides a real move too,
  // * not a no-op toggle
  const anyChanged = runWithGhostPushCoalesced(() => {
    let changed = false;
    batch(() => {
      for(const key of GHOST_FLAG_KEYS) {
        if(exterayondSettings[key] !== next[key]) {
          changed = true;
          setExterayondSetting(key, next[key] as never);
        }
      }
    });
    return changed;
  });

  if(anyChanged) {
    try {
      void rootScope.managers?.appUsersManager.updateMyOnlineStatus(false);
    } catch(e) {
      // * no managers yet: the next natural status ping applies the rewrite
    }
  }

  return anyChanged;
};

if(typeof document !== 'undefined' && typeof rootScope?.addEventListener === 'function') {
  // * hotListen keeps a hot re-run of this module from stacking a second
  // * pair of listeners (scripts/import-graph.mjs)
  hotListen(import.meta.hot, rootScope, 'user_auth', pushWorkerState);
  hotListen(import.meta.hot, rootScope, 'account_switched', pushWorkerState);
}

/**
 * The settings whose consumers re-read the store from this event; no new bus,
 * no effect per row or message.
 */
const LIVE_EVENT_KEYS: ExterayondSettingsKey[] = [
  'DisableNumberRounding', 'IgnoreUnreadCount', 'HideAllTab', 'OEAppearanceWallpaperPattern',
  'OEAppearanceThemePalette', 'OEAppearancePaletteMode', 'OEPillActivePills', 'OEPillHiddenPills',
  'OEPillWeatherCity', 'OEPillWeatherUnit', 'OEPillExternalDataEnabled', 'OEAppearanceMainMenuLayout',
  'HideStoriesFromHeader', 'silentMessageByDefault', 'OEAppearanceAttachedSidebar',
  'MediaViewerMenuItemForward', 'MediaViewerMenuItemDownload', 'MediaViewerMenuItemCopy',
  'MediaViewerMenuItemEdit', 'MediaViewerMenuItemDelete', 'MediaViewerMenuItemRotate',
  'ActionBarButtonForward', 'ActionBarButtonDelete', 'ActionBarButtonSendNow',
  'ActionBarButtonCopy', 'ActionBarButtonSave', 'OEOtherLocalPremium',
  'hideGroupSticker', 'OEIconPacksEnabled', 'OEIconPacksActive', 'OEIconPacksEditing',
  'OEAppearanceBaseIconPack', 'OEIconReplacements',
  'OEShowFeedTab', 'OEShowFeedUnreadCounter', 'OEFeedCategories', 'OEFeedExcludedPeers', 'OEChatsWideFeedPosts',
  'OETransProvider', 'OETransTargetLang', 'OETransAutoEnabled', 'OETransDoNotTranslate', 'OETransKeepOriginal',
  'OETransBeforeSendEnabled', 'OETransBeforeSendLang', 'OETransDeepLUseFreeApi',
  'OEEmojiCustomFontEnabled', 'OEEmojiPackId',
  'OEAppearanceLocalPremiumFolderIcons',
  'OEChatsKeepAttachButton', 'OEChatsHideMoneyButton', 'OEChatsUnreadCapsule',
  'OEChatsDontAutoplayWidgets', 'OEChatsDisableMarkdown', 'OEChatsTextStyleOrder',
  'OEAppearanceHideAccountsSection', 'OEAppearanceTitleText', 'OEAppearanceTitleCustomText',
  'OEAppearanceHideIvSummary', 'OEAppearanceMd3QrScanner'
];

/** Sets one setting (validated) and writes the whole record back. */
const setExterayondSetting = <K extends ExterayondSettingsKey>(key: K, value: ExterayondSettingValue<K>) => {
  const clamped = clampExterayondSetting(key, value);
  const previous = exterayondSettings[key];
  setExterayondSettings({[key]: clamped} as Partial<ExterayondSettings>);
  persist(unwrap(exterayondSettings));
  if(previous !== clamped) {
    // * the generic announcement the extera cloud's auto-sync debounce reads
    // * (every key, unlike the per-key live event below)
    rootScope.dispatchEventSingle('exterayond_settings_changed', {key, value: clamped});
  }
  if(LIVE_EVENT_KEYS.includes(key) && previous !== clamped) {
    rootScope.dispatchEventSingle('exterayond_settings_updated', {key, value: clamped});
  }
  if(key === 'OEOtherLocalPremium' && previous !== clamped && rootScope.myId) {
    rootScope.dispatchEvent('peer_title_edit', {peerId: rootScope.myId});
  }
  if(key === 'SortByUnread' && previous !== clamped) {
    pushSortByUnread();
  }
  if((GHOST_WORKER_KEYS as readonly ExterayondSettingsKey[]).includes(key) && previous !== clamped) {
    // * a multi-key write (the master toggle's batch, a cross-tab apply)
    // * defers its pushes — runWithGhostPushCoalesced folds them into ONE
    // * push carrying the final state, so the worker never sees an
    // * intermediate half-ghost state; a plain single-key write pushes now
    if(ghostPushDeferDepth > 0) {
      ghostPushDeferred = true;
    } else {
      pushGhostFlags();
    }
  }
  // * GHOST-11: the topbar indicator is vanilla DOM, so the store announces
  // * the ghost state the way the live keys do
  if((GHOST_INDICATOR_KEYS as readonly ExterayondSettingsKey[]).includes(key) && previous !== clamped) {
    rootScope.dispatchEventSingle('exterayond_ghost_mode_changed', {key, value: clamped});
  }
  if((AYU_WORKER_KEYS as readonly ExterayondSettingsKey[]).includes(key) && previous !== clamped) {
    pushAyuFlags();
  }
};

/** Disables all AyuMoments features + Ghost Mode in one shot (`AYU-19`, Android `disableAllRow`). */
export const disableAllAyuFeatures = () => {
  setExterayondSetting('EnableSaveDeletedMessages', false);
  setExterayondSetting('EnableSaveEditsHistory', false);
  setExterayondSetting('SaveDeletedMessageForBotUser', false);
  setExterayondSetting('SaveDeletedMessageForBot', false);
  setExterayondSetting('SaveLocalLastSeen', false);
  setExterayondSetting('OEAyuSaveReadDate', false);
  setExterayondSetting('OEAyuSaveMedia', false);
  setExterayondSetting('OEAyuForwardProtectedAsCopy', false);
  setExterayondSetting('OEAyuFiltersEnabled', false);
  setExterayondSetting('AskBeforeOpeningStory', false);
  setExterayondSetting('TranslucentDeletedMessages', false);
  setExterayondSetting('UseDeletedIcon', false);
  setExterayondGhostMode(false);
};

/** Reset this client's OE preferences; Telegram settings and account data have other records. */
const resetExterayondSettings = () => {
  const previous = {...exterayondSettings};
  setExterayondSettings({...OE_DEFAULTS} as Partial<ExterayondSettings>);
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch(e) {
    // Some storage implementations refuse removal but still allow replacement.
    persist(unwrap(exterayondSettings));
  }

  for(const key of LIVE_EVENT_KEYS) {
    if(previous[key] !== OE_DEFAULTS[key]) {
      rootScope.dispatchEventSingle('exterayond_settings_updated', {key, value: OE_DEFAULTS[key]});
    }
  }

  if(previous.SortByUnread !== OE_DEFAULTS.SortByUnread) {
    pushSortByUnread();
  }

  // * every worker-read key re-pushes, not just the essentials: GHOST-07's
  // * markReadAfterSend and GHOST-08/09's send parameters ride the same
  // * payload, and a reset that moved only one of them would otherwise leave
  // * the worker's flags stale until the next session event
  for(const key of GHOST_WORKER_KEYS) {
    if(previous[key] !== OE_DEFAULTS[key]) {
      pushGhostFlags();
      break;
    }
  }

  for(const key of AYU_WORKER_KEYS) {
    if(previous[key] !== OE_DEFAULTS[key]) {
      pushAyuFlags();
      break;
    }
  }

  if(GHOST_INDICATOR_KEYS.some((key) => previous[key] !== OE_DEFAULTS[key])) {
    rootScope.dispatchEventSingle('exterayond_ghost_mode_changed', {key: 'reset', value: false});
  }

  if((Object.keys(OE_DEFAULTS) as ExterayondSettingsKey[]).some((key) => previous[key] !== OE_DEFAULTS[key])) {
    rootScope.dispatchEventSingle('exterayond_settings_changed', {key: 'reset', value: true});
  }
  if(previous.OEOtherLocalPremium !== OE_DEFAULTS.OEOtherLocalPremium && rootScope.myId) {
    rootScope.dispatchEvent('peer_title_edit', {peerId: rootScope.myId});
  }
};

/**
 * Cross-tab sync: the native `storage` event is the whole surface — no
 * BroadcastChannel, no server. It fires only in the OTHER tabs of the same
 * origin, so a tab's own writes never echo back here. The remote record is
 * re-read with the boot's validation (a racing write fires its own event and
 * the newest record wins — a stale event re-reads into a no-op), and only
 * the keys that actually moved are applied through `setExterayondSetting`:
 * the same contract a local write uses. The live keys announce tab-side, the
 * locks announce, the send parameters and the ghost flags push worker-side
 * (one coalesced push per apply), and a remote reset mirrors the reset's own
 * announcement shape. A record identical to the memory — the legacy-key
 * migration write of another tab, the write-back of a tab applying this
 * tab's event — moves nothing and announces nothing, which is what keeps
 * the tabs from echoing each other forever.
 */
const onStorageChanged = (event: StorageEvent) => {
  if(event.key !== STORAGE_KEY) return;
  const remote = readPersisted();
  // * the record's only remover is the store's own reset, so a removal is
  // * mirrored as one: the same per-key live announcements, one 'reset'
  // * ghost event, the worker keys re-pushed. The mirror's own re-remove
  // * stays silent everywhere — a no-op removal fires no event, and the
  // * original tab re-reads into a record it already matches
  if(event.newValue === null && !globalThis.localStorage?.getItem(STORAGE_KEY)) {
    resetExterayondSettings();
    return;
  }

  runWithGhostPushCoalesced(() => {
    for(const key of Object.keys(OE_DEFAULTS) as ExterayondSettingsKey[]) {
      const target = remote[key] ?? OE_DEFAULTS[key];
      if(exterayondSettings[key] !== target) {
        setExterayondSetting(key, target as never);
      }
    }
  });
};

if(typeof document !== 'undefined') {
  // * the cross-tab sync above rides the window's own storage event
  hotListen(import.meta.hot, window, 'storage', onStorageChanged);
}

const useExterayondSettings = () => [exterayondSettings, setExterayondSetting] as const;

/** Android ChatsConfig composes its side flag with NekoConfig.HideTimeForSticker. */
export const getStickerTimeMode = (settings: Pick<ExterayondSettings, 'HideTimeForSticker' | 'OEChatsStickerTimeSide'> = exterayondSettings) =>
  settings.HideTimeForSticker ? 2 : settings.OEChatsStickerTimeSide ? 1 : 0;

export type OnlineIndicatorTier = 'online' | 'recent-15' | 'recent-30' | 'recent-60';

/**
 * AndroidUtil.getOnlineColor (CHAT-25, AndroidUtil.java:81-101):
 * maps a regular non-self user's UserStatus (as returned by appUsersManager.getUserStatus)
 * to the 4-tier dot color, or undefined when off / ineligible / offline > 60m.
 */
export function getOnlineIndicatorTier(
  status: UserStatus | false | undefined | null,
  nowSec: number = Math.floor(Date.now() / 1000),
  enabled: boolean = exterayondSettings.ShowOnlineStatus
): OnlineIndicatorTier | undefined {
  if(!enabled || !status) {
    return undefined;
  }
  const ts = status._ === 'userStatusOnline' ?
    status.expires :
    status._ === 'userStatusOffline' ?
      status.was_online :
      0;
  if(!ts) {
    return undefined;
  }
  const diff = ts - nowSec;
  if(diff > 0) return 'online';
  if(diff > -15 * 60) return 'recent-15';
  if(diff > -30 * 60) return 'recent-30';
  if(diff > -60 * 60) return 'recent-60';
  return undefined;
}

/**
 * DialogCell.java:5299-5312: keeps stock online dot when userStatusOnline
 * (tier undefined so active-dialog white styling stays stock), and falls back
 * to the recently-seen tier dot when ShowOnlineStatus is enabled.
 */
export function resolveDialogOnlineIndicator(
  status: UserStatus | false | undefined | null,
  nowSec: number = Math.floor(Date.now() / 1000),
  enabled: boolean = exterayondSettings.ShowOnlineStatus
): {visible: boolean, tier?: OnlineIndicatorTier} {
  if(status && status._ === 'userStatusOnline') {
    return {visible: true};
  }
  const tier = getOnlineIndicatorTier(status, nowSec, enabled);
  if(tier) {
    return {visible: true, tier};
  }
  return {visible: false};
}

/**
 * The double-tap action enum (CHAT-10), `xyz.nextalone.nagram.helper.DoubleTap`
 * verbatim. The web dispatches what it can back with a real handler;
 * `TRANSLATE_LLM` has no web translator provider and resolves to a no-op.
 */
export const DOUBLE_TAP_ACTIONS = {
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
} as const;

/**
 * The actions the hub's incoming selector offers, in Android's
 * `showDoubleTapOptions(false)` order minus `TRANSLATE_LLM` (no web provider).
 * The outgoing list appends `EDIT`, exactly Android's `if (outgoing)` branch.
 */
export const DOUBLE_TAP_INCOMING_OPTIONS: readonly number[] = [
  DOUBLE_TAP_ACTIONS.NONE,
  DOUBLE_TAP_ACTIONS.SEND_REACTIONS,
  DOUBLE_TAP_ACTIONS.SHOW_REACTIONS,
  DOUBLE_TAP_ACTIONS.COPY,
  DOUBLE_TAP_ACTIONS.TRANSLATE,
  DOUBLE_TAP_ACTIONS.REPLY,
  DOUBLE_TAP_ACTIONS.FORWARD,
  DOUBLE_TAP_ACTIONS.SAVE,
  DOUBLE_TAP_ACTIONS.DOWNLOAD,
  DOUBLE_TAP_ACTIONS.REPEAT,
  DOUBLE_TAP_ACTIONS.REPEAT_AS_COPY,
  DOUBLE_TAP_ACTIONS.DELETE
];

export const DOUBLE_TAP_OUTGOING_OPTIONS: readonly number[] = [
  ...DOUBLE_TAP_INCOMING_OPTIONS.slice(0, DOUBLE_TAP_INCOMING_OPTIONS.indexOf(DOUBLE_TAP_ACTIONS.DELETE)),
  DOUBLE_TAP_ACTIONS.EDIT,
  DOUBLE_TAP_ACTIONS.DELETE
];

/** The lang key of an action's hub label — Android's own titles where they exist. */
export const doubleTapActionLangKey = (action: number): LangPackKey => {
  switch(action) {
    case DOUBLE_TAP_ACTIONS.SEND_REACTIONS:
      return 'Exterayond.DoubleTap.SendReactions';
    case DOUBLE_TAP_ACTIONS.SHOW_REACTIONS:
      return 'Exterayond.DoubleTap.ShowReactions';
    case DOUBLE_TAP_ACTIONS.TRANSLATE:
      return 'TranslateMessage';
    case DOUBLE_TAP_ACTIONS.REPLY:
      return 'Reply';
    case DOUBLE_TAP_ACTIONS.SAVE:
      return 'Exterayond.DoubleTap.Save';
    case DOUBLE_TAP_ACTIONS.DOWNLOAD:
      return 'Exterayond.DoubleTap.Download';
    case DOUBLE_TAP_ACTIONS.REPEAT:
      return 'Exterayond.MenuRepeat';
    case DOUBLE_TAP_ACTIONS.REPEAT_AS_COPY:
      return 'Exterayond.DoubleTap.RepeatAsCopy';
    case DOUBLE_TAP_ACTIONS.EDIT:
      return 'Edit';
    case DOUBLE_TAP_ACTIONS.DELETE:
      return 'Delete';
    case DOUBLE_TAP_ACTIONS.FORWARD:
      return 'Forward';
    case DOUBLE_TAP_ACTIONS.COPY:
      return 'Copy';
    default:
      return 'Disable';
  }
};

/**
 * The double-tap decision (CHAT-10, ChatActivity.onDoubleClick's
 * `messageObject.isOutOwner() ? getDoubleTapActionOut() : getDoubleTapAction()`):
 * the direction picks the key, the stored value passes through — an imported
 * Android-only value (the LLM translate) resolves to itself and the web
 * dispatcher no-ops on it, never faked.
 */
export const resolveDoubleTapAction = (
  isOutgoing: boolean,
  settings: Pick<ExterayondSettings, 'DoubleTapAction' | 'DoubleTapActionOut'> = exterayondSettings
): number => isOutgoing ? settings.DoubleTapActionOut : settings.DoubleTapAction;

/**
 * The CHAT-10 double-tap Show Reactions action opens the message menu through
 * a synthetic contextmenu (bubbles.ts); the MENU-05 Reactions composition
 * gate must let that menu carry the strip even with the toggle off —
 * Android's `onDoubleTapped` createMenu argument (passed at
 * ChatActivity:2283, read at ChatActivity:33145 as
 * `getShowReactions().Bool() || onDoubleTapped`). A WeakSet over the event
 * objects: the mark dies with the event, so no state can leak into a later
 * right-click.
 */
const doubleTapMenuEvents = new WeakSet<Event>();

export const markDoubleTapMenuEvent = (event: Event) => {
  doubleTapMenuEvents.add(event);
};

export const isDoubleTapMenuEvent = (event: Event) => doubleTapMenuEvents.has(event);

/**
 * The message menu's channel CopyLink row (MENU-05, ChatActivity:50320 — the
 * non-grouped menu, which is the composition the web menu carries): the
 * toggle off keeps the row for the message kinds whose only share path it is
 * — a sticker of any kind (`isAnyKindOfSticker()`, the web's document
 * `sticker` flag) or a poll (`isPoll()`). Android also keeps it for emoji-only
 * texts (TYPE_EMOJIS); the web has no detector for that shape, so those
 * follow the toggle — a documented limit.
 */
export const verifyCopyLinkContext = (copyLink: boolean, isSticker: boolean, isPoll: boolean): boolean =>
  copyLink || isSticker || isPoll;

/**
 * The per-message Report's contexts (W-entry, Android ChatActivity:50200):
 * the stock item shows in a chat peer — the web's own stock gate is
 * `isChannel` (channels and supergroups) — and `showReport` broadens it to
 * any chat peer or a bot (`currentChat != null || currentUser.bot`), never to
 * a private conversation with a human. With the setting off the answer is
 * exactly the stock one.
 */
export const verifyReportContext = (
  isChannel: boolean,
  isAnyChat: boolean,
  isBot: boolean,
  showReport: boolean
): boolean => isChannel || (showReport && (isAnyChat || isBot));

export interface ViewHistoryContextParams {
  showViewHistory: boolean;
  isAnyGroup: boolean;
  isMonoforum: boolean;
  isDefaultChatMode: boolean;
  isThreadStarter: boolean;
  hasFromPeer: boolean;
  isOutgoing: boolean;
  isEphemeral: boolean;
}

/**
 * The per-message History button gate (W-5, Android ChatActivity:50237, 50722):
 * Android's `allowViewHistory` requires a non-broadcast group chat (`currentChat
 * != null && !currentChat.broadcast`) in default mode (`chatMode == 0` — here
 * Chat or Discussion, excluding Scheduled/Pinned/Logs/Saved/Welcome) and skips
 * the thread-starter post (`threadMessageObjects.contains(message)`). We also
 * require a real sender (`from_id` + `fromId`) and exclude unsent outgoing or
 * ephemeral messages so `initSearch({filterPeerId})` always has a valid peer.
 */
export const verifyViewHistoryContext = ({
  showViewHistory,
  isAnyGroup,
  isMonoforum,
  isDefaultChatMode,
  isThreadStarter,
  hasFromPeer,
  isOutgoing,
  isEphemeral
}: ViewHistoryContextParams): boolean =>
  showViewHistory &&
  isAnyGroup &&
  !isMonoforum &&
  isDefaultChatMode &&
  !isThreadStarter &&
  hasFromPeer &&
  !isOutgoing &&
  !isEphemeral;

/**
 * Gate for the `W-4` ("Details") message context menu item: visible whenever
 * `NekoConfig.showMessageDetails` is enabled and a message object is attached.
 */
export const verifyMessageDetailsContext = (
  showMessageDetails: boolean,
  message: unknown
): boolean => Boolean(showMessageDetails && message && typeof message === 'object');

/**
 * Picks the highest-resolution (tie-breaking on bitrate) HLS level index for
 * `MEDIA-08` (`OEChatsPreferOriginalQuality`), or `-1` when levels are empty.
 */
export const pickHighestHlsLevelIndex = (
  levels: ReadonlyArray<{height?: number, bitrate?: number}> | undefined
): number => {
  if(!levels?.length) return -1;
  let bestIdx = 0;
  let bestHeight = levels[0]?.height ?? 0;
  let bestBitrate = levels[0]?.bitrate ?? 0;
  for(let i = 1; i < levels.length; i++) {
    const height = levels[i]?.height ?? 0;
    const bitrate = levels[i]?.bitrate ?? 0;
    if(height > bestHeight || (height === bestHeight && bitrate > bestBitrate)) {
      bestIdx = i;
      bestHeight = height;
      bestBitrate = bitrate;
    }
  }
  return bestIdx;
};

export const getOpenLinkConfirmation = () => exterayondSettings.ConfirmAllLinks ? 1 : exterayondSettings.SkipOpenLinkConfirm ? 2 : 0;

/**
 * The wallpaper-pattern gate (V-1): whether a wallpaper record contributes a
 * pattern layer — the record is a pattern (`pFlags.pattern`) and the
 * exteraless toggle lets it draw. Off means the background renderer falls
 * back to the wallpaper's color/gradient, Android's intensity 0.
 */
export const wallpaperDrawsPattern = (
  wallPaper: WallPaper | undefined,
  patternEnabled: boolean = exterayondSettings.OEAppearanceWallpaperPattern
): boolean => patternEnabled && !!(wallPaper as WallPaper.wallPaper)?.pFlags?.pattern;

/**
 * The per-chat custom-theme resolution (LOOK-10, Android's
 * `ChatThemeController.getDialogWallpaper` + `ChatActivity.setupChatTheme`):
 * with the setting on (the stock Web K default) a chat wears the theme
 * emoticon and wallpaper that were set for it on another client; with it off
 * the chat stays in the app's own theme — the peer's theme and wallpaper are
 * dropped, exactly `setupChatTheme`'s early return. An emoticon whose theme
 * is not in the account's theme list keeps the wallpaper record (the theme
 * path wins only when it resolves).
 */
export const resolveChatThemeOverride = <T extends {emoticon?: string}>(
  fullPeer: ChatFull | UserFull | undefined,
  customThemesEnabled: boolean,
  getThemeByEmoticon: (emoticon: string) => T | undefined
): {theme: T | undefined, wallPaper: WallPaper | undefined} => {
  if(!fullPeer || !customThemesEnabled) {
    return {theme: undefined, wallPaper: undefined};
  }

  let wallPaper = unwrap((fullPeer as ChatFull.channelFull).wallpaper);
  const emoticon = (fullPeer as ChatFull.channelFull).theme_emoticon ||
    ((fullPeer as UserFull.userFull).theme as ChatTheme.chatTheme)?.emoticon ||
    (wallPaper && wallPaper.settings?.emoticon);

  const theme = getThemeByEmoticon(emoticon);
  if(emoticon && theme) {
    wallPaper = undefined;
  }

  return {theme, wallPaper};
};

/**
 * Android's hashtag search default page (`ChatActivity`, per open): a public
 * broadcast channel reads `SearchHashtagDefaultPageChannel`, everything else
 * `SearchHashtagDefaultPageChat`; 0 this chat (Web K's stock default), 1 my
 * messages, 2 public posts. Out-of-range values clamp like the store does.
 */
export const getHashtagSearchType = (publicChannel: boolean): 'my' | 'public' | undefined => {
  const key: 'SearchHashtagDefaultPageChannel' | 'SearchHashtagDefaultPageChat' =
    publicChannel ? 'SearchHashtagDefaultPageChannel' : 'SearchHashtagDefaultPageChat';
  const page = clampExterayondSetting(key, exterayondSettings[key]);
  return page === 1 ? 'my' : page === 2 ? 'public' : undefined;
};

const MD3_BOOLEAN_KEYS = [
  'OEAppearanceNewLoadingStyle',
  'OEAppearanceNewNavigationBarStyle', 'OEAppearanceM3ListItems',
  'OEAppearanceMd3Player', 'OEAppearanceMd3MiniPlayer',
  'OEAppearanceMd3Dialogs', 'OEAppearanceMd3QrScanner'
] as const;

export const getMd3StyleCount = () => MD3_BOOLEAN_KEYS.filter((key) => exterayondSettings[key]).length +
  Number(exterayondSettings.SliderStyle === 2) + Number(exterayondSettings.SwitchStyle >= 2);

export const getMd3StyleTotal = () => MD3_BOOLEAN_KEYS.length + 2;

export const setAllMd3Styles = (enabled: boolean) => batch(() => {
  for(const key of MD3_BOOLEAN_KEYS) setExterayondSetting(key, enabled);
  setExterayondSetting('SliderStyle', enabled ? 2 : 0);
  setExterayondSetting('SwitchStyle', enabled ? 3 : 0);
});

export const setOpenLinkConfirmation = (mode: number) => {
  if(!Number.isInteger(mode) || mode < 0 || mode > 2) return;
  batch(() => {
    setExterayondSetting('ConfirmAllLinks', mode === 1);
    setExterayondSetting('SkipOpenLinkConfirm', mode === 2);
  });
};

export const setStickerTimeMode = (mode: number, apply: typeof setExterayondSetting = setExterayondSetting) => {
  if(!Number.isInteger(mode) || mode < 0 || mode > 2) return;
  batch(() => {
    apply('HideTimeForSticker', mode === 2);
    apply('OEChatsStickerTimeSide', mode === 1);
  });
};

/** Android tablet sizing, normalized to Web K's stock size at the default 14. */
export const getStickerScale = (value = exterayondSettings.stickerSize) => 1 + (value - 14) / 16;

export const isPushMutedForAccount = (userId: PeerId | number | string | undefined): boolean => {
  if(!userId) return false;
  const target = String(userId);
  return exterayondSettings.OEGeneralMutedPushAccounts
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
  .includes(target);
};

export const setPushMutedForAccount = (userId: PeerId | number | string | undefined, muted: boolean): void => {
  if(!userId) return;
  const target = String(userId);
  const current = new Set(
    exterayondSettings.OEGeneralMutedPushAccounts
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  );
  if(muted) current.add(target);
  else current.delete(target);
  setExterayondSetting('OEGeneralMutedPushAccounts', Array.from(current).join(','));
};

/** Parses comma/whitespace-separated favorite reaction emojis. */
export const parseQuickReactions = (raw: string = exterayondSettings.OEChatsQuickReactions): string[] => {
  if(!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for(const token of raw.split(/[\s,]+/)) {
    const emoji = token.trim();
    if(emoji && !seen.has(emoji)) {
      seen.add(emoji);
      out.push(emoji);
    }
  }
  return out;
};

/**
 * avatarCorners 0..28 → the avatar border-radius percentage: 28 = the stock
 * circle (50%), 0 = square. Android scales every avatar's round radius by
 * corners/28 (`ImageReceiver.applyRoundRadiusInternal`); the single CSS choke
 * point `.avatar` (scss/partials/_avatar.scss) plays that role on the web.
 */
export const avatarCornersToRadiusPercent = (corners: number) => {
  return clampExterayondSetting('OEAppearanceAvatarCorners', corners) / OE_AVATAR_CORNERS_MAX * 50 + '%';
};

/**
 * avatarCorners on forum avatars. Android's `getAvatarCorners` scales the
 * forum radius by 42/64 of the normal one (CORNER_TYPE_FORUM) unless
 * `singleCornerRadius` unifies the shapes; the community scale (40/72) has no
 * web counterpart — Web K renders no separate community avatar class.
 * Undefined at the default 28: Web K's own forum radius
 * (`--avatar-border-radius-forum`) stays, like every stock default.
 */
export const avatarForumRadiusToCss = (corners: number, singleCorner: boolean): string | undefined => {
  const clamped = clampExterayondSetting('OEAppearanceAvatarCorners', corners);
  if(clamped >= OE_AVATAR_CORNERS_MAX) {
    return undefined;
  }

  const radius = clamped / OE_AVATAR_CORNERS_MAX * 50;
  return (singleCorner ? radius : radius * 42 / 64) + '%';
};

/**
 * sectionRadius 0..28dp → the section-card border radius. The Android default
 * keeps Web K's stock radius (no property set, the SCSS fallback applies);
 * every other value applies directly as pixels.
 */
export const sectionRadiusToCss = (radius: number) => {
  const clamped = clampExterayondSetting('OEAppearanceSectionRadius', radius);
  return clamped === OE_SECTION_RADIUS_STOCK ? undefined : clamped + 'px';
};

/**
 * stickerShape 0..2 → the sticker media's border radius: 0 as-is, 1 rounded
 * (dp(6), `ChatMessageCell`), 2 as the message bubble ($bubble-border-radius-big).
 */
export const stickerShapeToCss = (shape: number) => {
  const clamped = clampExterayondSetting('OEChatsStickerShape', shape);
  if(clamped === 1) {
    return OE_STICKER_SHAPE_ROUNDED_RADIUS;
  }

  return clamped === 2 ? OE_STICKER_SHAPE_BUBBLE_RADIUS : '0px';
};

/** Android `PlayerStyle.coverSize()`: a 60..100 percentage as a 0.6..1 fraction. */
export const playerCoverSizeFraction = (value = exterayondSettings.OEPlayerCoverSize) =>
  clampExterayondSetting('OEPlayerCoverSize', value) / 100;

/** Android `PlayerStyle.controlsScale()`: 0 compact 0.84, 1 normal 1, 2 large 1.14. */
export const playerControlsScale = (value = exterayondSettings.OEPlayerControlsSize) => {
  const clamped = clampExterayondSetting('OEPlayerControlsSize', value);
  return clamped === 0 ? 0.84 : clamped === 2 ? 1.14 : 1;
};

/**
 * Android `PlayerSheet.applyStyle` title sizes: 0 small 22/15, 1 medium 26/16,
 * 2 large 31/17 (title/artist, dp).
 */
export const playerTitleSizes = (value = exterayondSettings.OEPlayerTitleSize): readonly [title: number, artist: number] => {
  const clamped = clampExterayondSetting('OEPlayerTitleSize', value);
  return clamped === 0 ? [22, 15] : clamped === 2 ? [31, 17] : [26, 16];
};

/**
 * Android `SharedConfig.bubbleRadius` → the bubble corners: the far corners
 * take the radius in px, the tail-side corners clamp to min(6, radius)
 * (`MessageDrawable`: `nearRad = min(6, bubbleRadius)`). The default 17
 * yields undefined — Web K's own bubble geometry stays (the stock 15px far /
 * 5px tail pair ≈ Android's 17/6dp), so a reset never restyles a bubble.
 */
export const bubbleRadiusToCss = (radius: number = exterayondSettings.bubbleRadius): {far: string, tail: string} | undefined => {
  const clamped = clampExterayondSetting('bubbleRadius', radius);
  if(clamped === 17) return undefined;
  return {far: clamped + 'px', tail: Math.min(6, clamped) + 'px'};
};

/**
 * The compact-GIF decision (MEDIA-10, `ChatMessageCell`'s
 * `w = h = dp(120)`): with `ShowSmallGIF` on, a GIF document's chat media
 * renders inside the compact box instead of the regular one. The web box is
 * a maximum — the media keeps its aspect ratio inside it, while Android
 * pins a square cell and fills it; the web keeps the aspect (the declared
 * adaptation). Only the standalone chat media takes it — grouped albums and
 * the GIFs search grid compute their sizes elsewhere, like Android's group
 * layout does.
 */
export const gifMediaBox = (
  docType: string,
  box: MediaSize,
  showSmallGIF: boolean = exterayondSettings.ShowSmallGIF
): {box: MediaSize, compact: boolean} => showSmallGIF && docType === 'gif'
  ? {box: makeMediaSize(OE_COMPACT_GIF_SIZE, OE_COMPACT_GIF_SIZE), compact: true}
  : {box, compact: false};

/**
 * Android `PlayerStyle.coverStyle()`: card, wide, full, disc. */
export const getPlayerCoverStyle = (value = exterayondSettings.OEPlayerCoverStyle) =>
  clampExterayondSetting('OEPlayerCoverStyle', value);

/** Android `PlayerStyle.miniCover()`: 0 rounded, 1 round, 2 hidden. */
export const getPlayerMiniCover = (value = exterayondSettings.OEPlayerMiniCover) =>
  clampExterayondSetting('OEPlayerMiniCover', value);

/** Android `PlayerStyle.miniShape()`: 0 rounded, 1 pill, 2 square. */
export const getPlayerMiniShape = (value = exterayondSettings.OEPlayerMiniShape) =>
  clampExterayondSetting('OEPlayerMiniShape', value);

/**
 * MENU-06: the composer formatting tooltip's buttons and their Android
 * `Text*` keys (NaConfig, all default true). The tooltip's remaining buttons
 * — monospace, highlight, subscript, superscript — have no 1:1 Android key
 * and stay ungated; Android's Translate/Monospace/MonoCode/CreateMention/
 * Regular have no web button (see the checklist's MENU-06).
 */
export const FORMAT_TOOLTIP_TOGGLE_KEYS = {
  bold: 'TextBold',
  italic: 'TextItalic',
  underline: 'TextUnderline',
  strikethrough: 'TextStrikethrough',
  quote: 'TextQuote',
  spoiler: 'TextSpoiler',
  link: 'TextLink',
  date: 'TextCreateDate',
  monospace: 'TextMonospace',
  highlight: 'TextHighlight',
  subscript: 'TextSubscript',
  superscript: 'TextSuperscript'
} as const satisfies Record<string, ExterayondSettingsKey>;

export type TextStyleButtonId = keyof typeof FORMAT_TOOLTIP_TOGGLE_KEYS;

export const DEFAULT_TEXT_STYLE_ORDER: readonly TextStyleButtonId[] = [
  'bold',
  'italic',
  'underline',
  'strikethrough',
  'quote',
  'spoiler',
  'date',
  'link',
  'monospace',
  'highlight',
  'subscript',
  'superscript'
];

/** Parses `OEChatsTextStyleOrder` into a validated full button order. */
export const getTextStyleOrder = (raw: string = exterayondSettings.OEChatsTextStyleOrder): TextStyleButtonId[] => {
  if(!raw) return [...DEFAULT_TEXT_STYLE_ORDER];
  const validSet = new Set<string>(DEFAULT_TEXT_STYLE_ORDER);
  const result: TextStyleButtonId[] = [];
  for(const part of raw.split(',')) {
    const id = part.trim() as TextStyleButtonId;
    if(validSet.has(id) && !result.includes(id)) {
      result.push(id);
    }
  }
  for(const id of DEFAULT_TEXT_STYLE_ORDER) {
    if(!result.includes(id)) result.push(id);
  }
  return result;
};

/** Serializes a text-style button order; returns empty string when equal to stock default. */
export const formatTextStyleOrder = (order: readonly TextStyleButtonId[]): string => {
  const value = order.join(',');
  return value === DEFAULT_TEXT_STYLE_ORDER.join(',') ? '' : value;
};

/** Android `PlayerStyle.order()`: 0 progress, 1 controls, 2 actions. */
export const DEFAULT_PLAYER_BLOCK_ORDER = [0, 1, 2] as const;

export const getPlayerBlockOrder = (raw: string = exterayondSettings.OEPlayerOrder): number[] => {
  if(!raw) return [...DEFAULT_PLAYER_BLOCK_ORDER];
  const result: number[] = [];
  for(const part of raw.split(',')) {
    const block = Number.parseInt(part.trim(), 10);
    if(block >= 0 && block <= 2 && !result.includes(block)) {
      result.push(block);
    }
  }
  for(const block of DEFAULT_PLAYER_BLOCK_ORDER) {
    if(!result.includes(block)) result.push(block);
  }
  return result;
};

/** Android `PlayerStyle.setOrder()`: stores empty string for default `0,1,2`. */
export const formatPlayerBlockOrder = (order: number[]): string => {
  const value = order.join(',');
  return value === '0,1,2' ? '' : value;
};

/** Android `PlayerStyle.miniProgress()`: 0 ring, 1 line, 2 none, 3 border. */
export const getPlayerMiniProgress = (value = exterayondSettings.OEPlayerMiniProgress) =>
  clampExterayondSetting('OEPlayerMiniProgress', value);

/** Only the line mode (1) renders the bottom MediaProgressLine (0 ring, 2 none, 3 border). */
export const miniProgressLineVisible = (value = exterayondSettings.OEPlayerMiniProgress) =>
  clampExterayondSetting('OEPlayerMiniProgress', value) === 1;

if(typeof document !== 'undefined') {
  // * one effect owns the custom properties and the root classes: every
  // * consumer reads them in CSS. The store's properties are read directly —
  // * an unwrap() snapshot would track nothing and freeze the effect at its
  // * first run. hotEffect keeps a hot edit of this module from running a
  // * second root
  hotEffect(import.meta.hot, () => createRoot((dispose) => {
    // * F-6: the attach/detach toggle eases its margins — a one-shot root
    // * class stands only while the toggle settles, so the folders-rail
    // * offset and every resize path stay instant
    let previousAttachedSidebar = exterayondSettings.OEAppearanceAttachedSidebar;
    let sidebarAnimateTimer: ReturnType<typeof setTimeout>;

    createEffect(() => {
      const {classList, style} = document.documentElement;

      if(exterayondSettings.OEAppearanceAttachedSidebar !== previousAttachedSidebar) {
        previousAttachedSidebar = exterayondSettings.OEAppearanceAttachedSidebar;
        classList.add('oe-sidebar-layout-animate');
        clearTimeout(sidebarAnimateTimer);
        // * the class drops when the eased properties settle on the column
        // * they animate (all four run --transition-standard-in, so the
        // * first end means all of them), with the timeout as the fallback
        // * for the no-transition paths (animations off, reduced level)
        const column = document.getElementById('column-left');
        const onSettled = (e: TransitionEvent) => {
          if(e.target !== column || !['margin-block', 'margin-inline-start', 'border-radius', 'box-shadow'].includes(e.propertyName)) {
            return;
          }
          column.removeEventListener('transitionend', onSettled);
          classList.remove('oe-sidebar-layout-animate');
        };
        column?.addEventListener('transitionend', onSettled);
        // * --transition-standard-in is .3s at full animation level
        sidebarAnimateTimer = setTimeout(() => {
          column?.removeEventListener('transitionend', onSettled);
          classList.remove('oe-sidebar-layout-animate');
        }, 500);
      }

      // * every property read here is what the effect tracks
      style.setProperty('--oe-avatar-radius', avatarCornersToRadiusPercent(exterayondSettings.OEAppearanceAvatarCorners));
      const forumRadius = avatarForumRadiusToCss(
        exterayondSettings.OEAppearanceAvatarCorners,
        exterayondSettings.OEAppearanceSingleCornerRadius
      );
      if(forumRadius === undefined) {
        style.removeProperty('--oe-avatar-radius-forum');
      } else {
        style.setProperty('--oe-avatar-radius-forum', forumRadius);
      }
      classList.toggle('oe-single-corner-radius', exterayondSettings.OEAppearanceSingleCornerRadius);
      classList.toggle('oe-hide-title-status', exterayondSettings.OEAppearanceHideActionBarStatus);

      if(exterayondSettings.OEAppearanceSquareFab) {
        style.setProperty('--oe-fab-radius', OE_FAB_SQUIRCLE_RADIUS);
      } else {
        style.removeProperty('--oe-fab-radius');
      }

      const sectionRadius = sectionRadiusToCss(exterayondSettings.OEAppearanceSectionRadius);
      if(sectionRadius === undefined) {
        style.removeProperty('--oe-section-radius');
      } else {
        style.setProperty('--oe-section-radius', sectionRadius);
      }

      // * OEAppearanceSeparateHeaders has no root class: `Section` owns the
      // * behavior per element (`is-separated`, driven from the store
      // * directly in section.tsx)

      classList.toggle('oe-remove-message-tail', exterayondSettings.OEChatsRemoveMessageTail);

      classList.toggle('oe-sticker-time-side', exterayondSettings.OEChatsStickerTimeSide);
      classList.toggle('oe-hide-sticker-time', exterayondSettings.HideTimeForSticker);
      classList.toggle('oe-hide-new-chat-button', exterayondSettings.DisableDialogsFloatingButton);
      classList.toggle('oe-edited-icon', exterayondSettings.UseEditedIcon);
      classList.toggle('oe-hide-channel-share-button', exterayondSettings.HideShareButtonInChannel);
      classList.toggle('oe-hide-channel-gift-button', exterayondSettings.HideGiftButtonInChannel);
      classList.toggle('oe-hide-call-button', exterayondSettings.OEChatsHideCallButton);
      classList.toggle('oe-hide-send-as', exterayondSettings.hideSendAsChannel);
      classList.toggle('oe-hide-channel-search-button', exterayondSettings.OEChatsHideChannelSearchButton);
      classList.toggle('oe-hide-stories', exterayondSettings.HideStoriesFromHeader);
      classList.toggle('oe-hide-dialogs-search-bar', exterayondSettings.HideDialogsSearchField);
      classList.toggle('oe-hide-ai-editor', exterayondSettings.OEAppearanceHideAiEditor);
      classList.toggle('oe-hide-message-summary', exterayondSettings.OEAppearanceHideMessageSummary);
      classList.toggle('oe-wide-posts', exterayondSettings.OEChatsWideChannelPosts);
      classList.toggle('oe-wide-feed-posts', exterayondSettings.OEChatsWideFeedPosts);
      classList.toggle('oe-hide-reactions-private', exterayondSettings.OEChatsHideReactionsPrivate);
      classList.toggle('oe-hide-reactions-channels', exterayondSettings.OEChatsHideReactionsChannels);
      classList.toggle('oe-hide-reactions-groups', exterayondSettings.OEChatsHideReactionsGroups);

      // * the replyColors / replyEmoji / replyBackground trio defaults to true;
      // * the classes mark only the off states, so the default adds nothing
      classList.toggle('oe-no-glass-menus', !exterayondSettings.OEAppearanceGlassMessageMenu);
      // * the glass outline style (LOOK-15): GLARE (0) is the stock rendering
      // * and adds no class; SOLID (1) / HIDDEN (2) restyle the shadow+outline
      classList.toggle('oe-glass-outline-solid', exterayondSettings.OEAppearanceGlassOutlineStyle === 1);
      classList.toggle('oe-glass-outline-hidden', exterayondSettings.OEAppearanceGlassOutlineStyle === 2);
      classList.toggle('oe-center-title', exterayondSettings.OEAppearanceCenterTitle);
      classList.toggle('oe-system-font', exterayondSettings.TypefaceUseDefault);
      classList.toggle('oe-attached-sidebar', exterayondSettings.OEAppearanceAttachedSidebar);
      classList.toggle('oe-md3-loading', exterayondSettings.OEAppearanceNewLoadingStyle);
      classList.toggle('oe-md3-sliders', exterayondSettings.SliderStyle === 2);
      classList.toggle('oe-md3-switches', exterayondSettings.SwitchStyle >= 2);
      classList.toggle('oe-md3-navigation', exterayondSettings.OEAppearanceNewNavigationBarStyle);
      classList.toggle('oe-md3-list-items', exterayondSettings.OEAppearanceM3ListItems);
      classList.toggle('oe-md3-mini-player', exterayondSettings.OEAppearanceMd3MiniPlayer);
      // * the mini-player shape/cover rows (PLAYER-22/23): the classes only
      // * carry a look inside the `oe-md3-mini-player` block, so with the MD3
      // * mini player off they change nothing and the plate stays stock
      classList.toggle('oe-md3-mini-shape-pill', getPlayerMiniShape() === 1);
      classList.toggle('oe-md3-mini-shape-square', getPlayerMiniShape() === 2);
      classList.toggle('oe-md3-mini-cover-round', getPlayerMiniCover() === 1);
      classList.toggle('oe-md3-mini-cover-hidden', getPlayerMiniCover() === 2);
      classList.toggle('oe-md3-mini-compact', exterayondSettings.OEPlayerMiniCompact);
      classList.toggle('oe-md3-mini-top', exterayondSettings.OEPlayerMiniTop);
      classList.toggle('oe-md3-mini-colors-cover', exterayondSettings.OEPlayerMiniColors === 0);
      classList.toggle('oe-md3-mini-progress-ring', getPlayerMiniProgress() === 0);
      classList.toggle('oe-md3-mini-progress-line', getPlayerMiniProgress() === 1);
      classList.toggle('oe-md3-mini-progress-none', getPlayerMiniProgress() === 2);
      classList.toggle('oe-md3-mini-progress-border', getPlayerMiniProgress() === 3);
      classList.toggle('oe-md3-dialogs', exterayondSettings.OEAppearanceMd3Dialogs);
      classList.toggle('oe-md3-qr-scanner', exterayondSettings.OEAppearanceMd3QrScanner);
      classList.toggle('oe-keep-attach-button', exterayondSettings.OEChatsKeepAttachButton);
      classList.toggle('oe-hide-money-button', exterayondSettings.OEChatsHideMoneyButton);
      classList.toggle('oe-unread-capsule', exterayondSettings.OEChatsUnreadCapsule);
      classList.toggle('oe-hide-iv-summary', exterayondSettings.OEAppearanceHideIvSummary);
      classList.toggle('oe-no-reply-colors', !exterayondSettings.OEChatsReplyColors);
      classList.toggle('oe-no-reply-emoji', !exterayondSettings.OEChatsReplyEmoji);
      classList.toggle('oe-no-reply-background', !exterayondSettings.OEChatsReplyBackground);

      const bubbleRadius = bubbleRadiusToCss(exterayondSettings.bubbleRadius);
      if(bubbleRadius === undefined) {
        style.removeProperty('--oe-bubble-radius');
        style.removeProperty('--oe-bubble-tail-radius');
      } else {
        style.setProperty('--oe-bubble-radius', bubbleRadius.far);
        style.setProperty('--oe-bubble-tail-radius', bubbleRadius.tail);
      }

      style.setProperty('--oe-sticker-radius', stickerShapeToCss(exterayondSettings.OEChatsStickerShape));
      const roundness = exterayondSettings.OEAppearanceStickerCornerRoundness;
      if(roundness > 0) {
        const px = roundness === 1 ? '6px' : roundness === 2 ? '12px' : '20px';
        style.setProperty('--oe-sticker-radius', px);
      }
      classList.toggle('oe-show-forwards-count', exterayondSettings.OEAppearanceShowForwardsCount);
      classList.toggle('oe-header-blur-progressive', exterayondSettings.OEAppearanceHeaderBlurStyle === 1);
      classList.toggle('oe-new-fab-style', exterayondSettings.OEAppearanceNewFabStyle);
      classList.toggle('oe-new-profile-actions-style', exterayondSettings.OEAppearanceNewProfileActionsStyle);
      classList.toggle('oe-hide-nav-bar-labels', exterayondSettings.OEAppearanceHideNavBarLabels);
      classList.toggle('oe-show-spoilers-directly', exterayondSettings.OEChatsShowSpoilersDirectly);
      classList.toggle(
        'oe-icon-packs-enabled',
        exterayondSettings.OEIconPacksEnabled || exterayondSettings.OEAppearanceBaseIconPack > 0
      );
      classList.toggle('oe-ayu-translucent-deleted', exterayondSettings.TranslucentDeletedMessages);
      classList.toggle('oe-ayu-deleted-icon', exterayondSettings.UseDeletedIcon);
      classList.toggle('oe-show-online-status', exterayondSettings.ShowOnlineStatus);
      classList.toggle('oe-desktop-compact-density', exterayondSettings.OEDesktopCompactDensity);
      classList.toggle('oe-hide-fx-avatars', exterayondSettings.OEHidePremiumEffectsAvatars);
      classList.toggle('oe-hide-fx-profile', exterayondSettings.OEHidePremiumEffectsProfile);
      classList.toggle('oe-hide-fx-replies', exterayondSettings.OEHidePremiumEffectsReplies);
      classList.toggle('oe-hide-fx-stickers', exterayondSettings.OEHidePremiumEffectsStickers);
      classList.toggle('oe-hide-fx-reactions', exterayondSettings.OEHidePremiumEffectsReactions);
      classList.toggle('oe-hide-fx-statuses', exterayondSettings.OEHidePremiumEffectsStatuses);
      classList.toggle('oe-hide-fx-emoji-animations', exterayondSettings.OEHidePremiumEffectsEmojiAnimations);
      classList.toggle('oe-hide-fx-wallpapers', exterayondSettings.OEHidePremiumEffectsWallpapers);
      classList.toggle('oe-dividers-hidden', exterayondSettings.OEAppearanceDividerStyle === 0);
      classList.toggle('oe-dividers-hairlines', exterayondSettings.OEAppearanceDividerStyle === 1);
      classList.toggle('oe-local-premium', exterayondSettings.OEOtherLocalPremium);
      classList.toggle('oe-ios-chat-header', exterayondSettings.OEAppearanceIosChatHeader);
      classList.toggle('oe-ios-nav-bar', exterayondSettings.OEAppearanceIosNavBar);
      classList.toggle('oe-row-icons-m3-colored', exterayondSettings.OEAppearanceRowIconStyle === 1);
      classList.toggle('oe-row-icons-m3-accent', exterayondSettings.OEAppearanceRowIconStyle === 2);
      classList.toggle('oe-row-icons-minimal', exterayondSettings.OEAppearanceRowIconStyle === 3);
      classList.toggle('oe-hide-profile-music-card', !exterayondSettings.OEAppearanceProfileMusicCard);
      if(exterayondSettings.DeletedMarkColor) {
        style.setProperty('--oe-ayu-deleted-color', '#' + ((exterayondSettings.DeletedMarkColor >>> 0) & 0xffffff).toString(16).padStart(6, '0'));
      } else {
        style.removeProperty('--oe-ayu-deleted-color');
      }
    });

    return dispose;
  }));
}

export {
  exterayondSettings,
  setExterayondSettings,
  setExterayondSetting,
  resetExterayondSettings,
  useExterayondSettings
};

// * a self-accepting module, like the other singletons: an edit hot-updates it
// * (the dev transform keeps the store across evaluations) instead of
// * reloading the page (scripts/import-graph.mjs)
if(import.meta.hot) import.meta.hot.accept();
