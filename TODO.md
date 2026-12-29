# exterayond TODO

Single source of truth for **exterayond** Release 1.0 progress, audited against **exteraless Release 1 (`v13.3.1`, `996db78`)** and **exteraGram (`v13.2.2`, `b4d852f4`)** source code (updated 2026-12-29, base commit `56d37834f`, live at `https://exterayond.pages.dev`).

> **Scope update (2026-12-30):** **Material You & Built-in Icon Packs (`ICONS-07..12`)** and **Appearance Color / Material You Theme Engine Overhaul (`THEME-01`)** were promoted to top-priority user-directed tracks. Earlier (2026-12-29): **Channel Feed (`FEED`)** and **Custom Translator (`TRANS`)** are **re-enabled** in the active backlog by user decision. **Speech-to-Text (`STT-01..06`)** stays **excluded** (users rely on built-in OS/keyboard dictation such as Gboard).

## Overview & Honest Parity

| Reference Target | Verified Code Parity | Notes |
| --- | --- | --- |
| **`exteraless v13.3.1` (Release 1)** | **~55–60%** *(~68–72% vs old `8b7ec40` pin)* | 134 overlay files changed after `8b7ec40` (34 new + 100 modified); 525 config entries extracted. |
| **`exteraGram v13.2.2` (`b4d852f4`)** | **~38–42%** *(~60–65% on `12.9.0`-era core)* | 484 files / 33 packages; `.extera` missing 69 active `exteraconfig` keys and 2 sections (`aiConfig`, `custompills`). |
| **Desktop / Web-Exclusive (`DW-01..13`)** | **13 / 13 (100%)** | `exterayond` leads Android on desktop UX, Gecko/Firefox WebRTC, Boss-Key, Command Palette, Split View, `user.css`, PiP, and ad removal. |
| **User-Directed (`V-1..V-4`, `W-1..W-7`)** | **11 / 11 (100%)** | Shipped in `main`. |

**Locked rules:** browser-only desktop client (Linux, BSD, macOS, Windows; zero extra backend), Telegram Web K + Solid foundation, `off = stock` for ported toggles, independent implementation (never copy `exteraGram` code or branding/logo), `.extera` (`EtgBackup`) compatibility, and **truth in `TODO.md`** (never mark dead/partial flags `[x]`).

---

## 1. P0 — Release 1.0 Blockers (Bugs, Dead Code & Security)

Fix these before tagging Release 1.0:

- [ ] **Mini-player voice progress regression (`audio.tsx`):** with default `OEPlayerMiniProgress = 0` (Ring), `miniProgressLineVisible()` returns `false` and the SVG ring only renders for `isMusic() && OEAppearanceMd3MiniPlayer`, so voice messages and non-MD3 mini-player lose their progress bar completely. Always render `progressLine` when `!isMusic() || !OEAppearanceMd3MiniPlayer`.
- [ ] **`WavyProgressLine` wave direction (`wavyProgressLine.ts:139`):** change `- this.phase` to `+ this.phase` to match `exteraless v13.3.1` `WavySeekBar.java:207`.
- [ ] **Dead AI replacement toggles (`OEAiReplaceEditor`, `OEAiReplaceSummary`):** currently stored and toggled in `exterayondAiSettings.tsx` with **0 consumers**. Wire them into `richMessageInput/ai.tsx`, `markupTooltip.ts`, `solidMessageBody.tsx`, and `translatableMessage.ts` (replacing native AI actions when toggled on).
- [ ] **Dead plugin hook emitters & `.elyx`/`.eaf` ZIP loader:**
  - Wire `emitMessageRender`, `emitDialogRowRender`, and `emitOutgoingMessage` (currently **0 call sites** in `src/`).
  - Pass `{peerId, mid}` context to `emitContextMenu` in `src/components/chat/contextMenu.ts:2258` (currently called with no args).
  - Emit plugin lifecycle events `STOP` / `PAUSE` / `RESUME` in addition to `START`.
  - Unpack `.elyx` / `.eaf` ZIP archives via `fflate` in `exterayondPluginsTab.tsx` (currently calls `readAsText(file)` and fails on binary archives); clearly report if an archive only contains Python/DEX with no JS entry.
- [ ] **`SensitiveRequestConfirmation` (`security/`):** intercept sensitive TL requests triggered by plugins or risky UI flows (Stars, Gifts, Payments, Wallet transfers, `exportSecretPhrase`, `deleteAccount`, `resetAuthorization`, `editCreator`, `deleteChannel`, username changes) and require an explicit `confirmationPopup`.
- [ ] **`.extera` (`EtgBackup`) contract & security fixes (`src/lib/exteraBackup/etgBackup.ts`):**
  - **Security:** STOP exporting and applying `pluginsSafeMode` and `pluginsDevMode` (explicitly excluded by `exteraGram v13.2.2` `PreferencesUtils.java:77-82`). Remove `pluginsDisableArtOpts` from `KNOWN_UNSUPPORTED_KEYS` or mark as excluded.
  - **Renames:** accept `widePostsInChannels` (alias legacy `wideChannelPosts`) and `widePostsInFeed` (alias legacy `wideFeedPosts`); support `tabCounterMode` (keep legacy `tabCounter` alias) and `transitionAnimation`.
  - **New `v13.3.1` / `v13.2.2` keys:** add `inlineResults`, `inlineCurrencyRates`, `inlineUnitConversion`, `inlineTimeZones`, `inlineDigitGrouping`; remap `inlineMathResult` to calculator sub-flag (not master).
  - **Promote implemented keys out of `KNOWN_UNSUPPORTED_KEYS`:** `dividerStyle` (with `0↔2` remap), `iosChatHeader`, `iosNavigationBarStyle`, `profileMusicCard`.
  - **`DOUBLE_TAP_REMAP`:** fix `FORWARD` (`4 -> 11`) instead of `-1` (and evaluate `COPY` `3`).
  - **Sections:** recognize `aiConfig` (camelCase!) and `custompills` (report as unsupported until implemented, instead of silently dropping).
  - **ID collision:** handle `MainMenuItem` ID `107` collision (see Section 2).
- [ ] **Pill Stack completion (`PILLS-02`, `PILLS-11`):**
  - Add reorder UI (↑/↓ buttons and/or drag-and-drop) in `exterayondPillStackTab.tsx` (currently click only moves to end).
  - Add `GOLD` (`12`) pill, fix `GRAM` price (currently hardcoded `TON = 5.5` in `exterayondPillProviders.ts`), and add target-currency selection (unlocking `*TargetCurrency` keys in `etgBackup.ts`).
- [ ] **Appearance Color & Monet engine overhaul (`THEME-01`):** fix broken coupling where `OEAppearancePaletteMode = 1` (Monet) does nothing when `OEAppearanceThemePalette = false`, replace crude HSL surface tinting (`src/stores/exterayondThemePalette.ts`) with perceptual HCT/OKLCH Material 3 tonal palettes for both Light & Dark themes, add `enforceLinkContrast (>= 4.5)`, and untangle the priority conflict with `AccentColorSection` / chat background color (full scope in Section 3.1).
- [ ] **Ghost Mode `ghostScheduledSend` (`appMessagesManager.ts:7551`):** allow scheduled send in Saved Messages and bots + add `ScheduledGuard` behavior matching `exteraless v13.3.1`.
- [ ] **`OEMapFixCoordinateDrift` default:** flip default from `false` to `true` to match `exteraless v13.3.1` `NekoConfig.java:296`.
- [ ] **Do not count no-op keys as applied:** stop `OEChatsWideFeedPosts` (until `FEED` lands) and `OEChatsHideCameraTile` from silently reporting as applied in `.extera` import counts.

---

## 2. Conflicts, Divergences & Default Mismatches

### 2.1. Breaking Structural Conflicts

| Conflict Area | `exteraless v13.3.1` | `exteraGram v13.2.2` | `exterayond` (`56d37834f`) | Impact / Resolution |
| --- | --- | --- | --- | --- |
| **`MainMenuItem` ID `107`** | `GHOST_MODE = 107`, `WALLET = 109` | **`WALLET = 107`** (no `GHOST_MODE`) | `GHOST_MODE = 107`, `WALLET = 109` | Importing `mainMenuLayout` from `exteraGram v13.2.2` silently swaps Wallet with Ghost Mode. Detect schema flavor or warn on ID `107`. |
| **`dividerStyle` enum & default** | `0=HIDDEN, 1=LINE` *(default)*, `2=SEGMENTS` | `0=HIDDEN, 1=LINE` *(default)*, `2=SEGMENTS` | `0=cards` *(default)*, `1=hairlines, 2=hidden` | **`0 ↔ 2` inverted** and wrong default. Migrate localStorage + align enum to Android + move to `SUPPORTED` in `etgBackup.ts`. |
| **`inlineMathResult` semantics** | Master = `inlineResults`; `inlineMathResult` = calculator sub-flag | Master = `inlineResults`; `inlineMathResult` = calculator sub-flag | `inlineMathResult` = master switch | Disabling only calculator on mobile turns off the entire inline suite in `exterayond`. Split keys and remap cleanly. |
| **`inlineTimeZones` / `inlineDigitGrouping` upstream clash** | `true` / `false` | **`false` / `true`** | Sub-flags missing | Upstream forks disagree on defaults — pick explicit web defaults and preserve imported values faithfully. |
| **`pluginsSafeMode` / `pluginsDevMode` security** | Check before sync | **Excluded from `.extera`** (`PreferencesUtils.java:78-82`) | **Exported & applied** from untrusted `.extera` | Security risk: untrusted backup can disable Safe Mode or enable Dev Mode. Remove from backup apply/export. |
| **`.extera` section casing** | `exteraconfig`, `pillstackconfig`, `mainconfig` | Adds **`aiConfig`** *(camelCase!)* and **`custompills`** *(lowercase!)* | Only original 3 sections | Silently drops AI roles and custom pills on import. |
| **Renamed config keys** | Keeps legacy aliases | `widePostsInChannels` / `widePostsInFeed`, `tabCounterMode`, `transitionAnimation` | Old `wideChannelPosts`, `wideFeedPosts`, `tabCounter`, `springAnimations` | Values dropped bidirectionally when exchanging `.extera` with `exteraGram v13.2.2`. |
| **`DOUBLE_TAP_REMAP`** | `COPY=3`, `FORWARD=4` | `COPY=3`, `FORWARD=4` | Both remapped to `-1` (`etgBackup.ts:127-136`) | `DOUBLE_TAP_ACTIONS.FORWARD (11)` already exists in `exterayond` but gets lost on import. |
| **Android-only `exteraGram` keys absent in `exteraless`** | Missing | Has `headerBlurStyle`, `newFabStyle`, `newProfileActionsStyle`, `stickerCornerRoundness`, `hideNavigationBarLabels`, `showForwardsCount` | Missing | Track separately as optional P2 items; never fake in backup. |
| **`exteraless`-only keys absent in `exteraGram`** | Has `iosChatHeader`, `iosNavigationBarStyle`, `profileMusicCard`, `eth`/`eur`/`goldTargetCurrency` | Absent | Partially present (stuck in `KNOWN_UNSUPPORTED_KEYS`) | Safe to promote in `etgBackup.ts` with `exteraless` compatibility. |

### 2.2. Default & Behavioral Mismatches

| Key / Parameter | `exteraGram v13.2.2` | `exteraless v13.3.1` | `exterayond` (`OE_DEFAULTS`) |
| --- | --- | --- | --- |
| `tabCounterMode` / `IgnoreUnreadCount` | `0` (ALL) | — | `1` (UNMUTED) |
| `filterZalgo` / `ZalgoFilter` | `true` | — | `false` |
| `hidePhoneNumber` / `HidePhone` | `false` | — | `true` *(safer on desktop screenshots)* |
| `hideStories` / `HideStoriesFromHeader` | `false` | — | `true` |
| `disableGreetingSticker` | `false` | — | `true` |
| `hideShareButton` / `HideShareButtonInChannel` | `true` | — | `false` |
| `showCopyPhotoButton` / `CopyPhoto` | `true` | — | `false` |
| `showReportButton` / `showReport` | `true` | — | `false` |
| `stickerSize` | `12.0` | — | `14` |
| `bottomButton` / `OEChatsBottomButton` | `2` | — | `1` |
| `widePostsInFeed` | `true` | — | `false` *(no-op until `FEED` lands)* |
| `OEMapFixCoordinateDrift` | — | `true` | `false` |
| `MD3_STYLE_COUNT` | — | `9` (`+ QrScanner`) | `7` (`+ web-only Md3Dialogs`) |
| `OEAppearanceSectionRadius` / `bubbleRadius` | `20` / `17` dp | `20` / `17` dp | `20` / `17` unset CSS vars (stock fallback), jumping sharply at `19`/`21` and `16` |
| `NekoConfig.ignoreContentRestrictions` | — | `true` | Follows server `sensitive_enabled` |
| `OEOtherLocalPremium` | — | Status + profile colors + `tg://emoji?id=` | Own-name star badge only |

> **Note on `exteraGram v13.2.2`'s own bug:** 14 delegates (`defaultProfileTab`, `tabCounterMode`, `headerBlurStyle`, `inlineAngleUnit`, `inlineMeasureSystem`, `lyricsProgress`, `lyricsSubtitle`, `playerMode`, `exportTypes`, `exportFullChats`, `exportMediaTypes`, `exportFormat`, `tabletLeftFraction`, plus `LongPref` `exportSizeLimit`) are dropped by `exteraGram`'s own `PreferencesUtils.java` validator — do not assume `.extera` files from `v13.2.2` always contain them.

---

## 3. Active Feature Backlog

### 3.1. User-Prioritized & Re-enabled Tracks
- [ ] **Material You & Built-in Icon Packs (`ICONS-07..12`):**
  - **Built-in icon sets (zero manual ZIP hunting):** ship one-click selectable base packs (`OEAppearanceBaseIconPack`) matching `BaseIconPacks` (`0 = Default / Stock`, `1 = Solar Icon Set`, `2 = Remix Icon`) **plus `3 = Material Symbols Rounded` (Material You / MD3 native icon set)**, lazy-loaded cleanly so `Default = stock`.
  - **Dynamic Material You / Monet tinting (`src/lib/exterayondIconPacks.ts`):** switch monochrome SVG rendering from `background-image` + `color: transparent` to CSS `mask-image` + `background-color: currentColor` (preserving `background-image` only for multicolor PNG/WebP/colored SVG assets) so icons dynamically inherit light/dark theme colors, Monet palettes, active accents, disabled opacity, and danger red.
  - **Full Web K & Android `.icons` coverage:** expand `ANDROID_TO_WEB_ICON_MAP` in `src/lib/exterayondIconPacks.ts` from 76 entries to full `BaseIconPacks` / Android drawable parity (~500+ keys → `src/icons.ts`), fix dynamic icon updates that omit `data-oe-icon` (e.g., `src/components/sendingStatusIcon.ts:390`), and ensure all Web K `.tgico` / sidebar / chat / header / player / folder icons respond cleanly.
  - **Visual Pack Preview & Live Icon Picker (`src/components/sidebarLeft/tabs/exterayondIconPacksTab.tsx`):** add preview strips (`IconPackPreviewView`) on every pack card showing key Material You / chat / nav icons, plus interactive on-screen icon picker mode (`IconPickerController` + `ReplaceIconBottomSheet` web analog) to click any UI icon and replace/reset it directly.
  - **`.extera` backup sync (`src/lib/exteraBackup/etgBackup.ts`):** wire bidirectional mapping for `iconPack` (`exteraGram`) and `iconReplacements` (`exteraless` / `NaConfig`).
- [ ] **Appearance Color & Material You Theme Engine Overhaul (`THEME-01`):**
  - **Perceptual HCT / OKLCH M3 tonal engine (`src/stores/exterayondThemePalette.ts`):** replace the 7-variable `rgbaToHsla` hack (`deriveMonetTone` / `tintPaletteSurface`) with proper Material 3 tonal roles (`surfaceContainerLowest..Highest`, `primary`, `onPrimary`, `primaryContainer`, `onPrimaryContainer`, `secondaryContainer`, `outline`, `outlineVariant`) for both Light and Dark themes, plus WCAG `enforceLinkContrast (>= 4.5)` matching `MonetHelper.java` and `Telemone` vs `Classic` style options.
  - **Full Web K visual token coverage:** wire derived M3 tokens into outgoing message bubbles, links, active tabs/pills/chips, switches/sliders, FAB/primary buttons, unread badges, hover/selection states, and `.night` mirror overlays without leaking into stock mode when disabled.
  - **Clean, unified Appearance color UX (`src/components/sidebarLeft/tabs/exterayondAppearanceTab.tsx`):** replace the confusing pair of coupled controls (`ThemePalette` toggle + `PaletteMode` dropdown fighting with `AccentColorSection` and solid chat background color) with a single clear Color Engine selector (`Stock` / `Material Dark` / `Material You (Monet)`), an explicit seed source choice (`Accent` / `Wallpaper` / `Custom`), live contrast-checked preview swatches, and clean reset back to stock Web K.
- [ ] **Channel Feed (`FEED-01..06`, `THEME-03`, `v13.3.1` Feed Categories):** unified broadcast channels feed tab, feed categories/filtering, unread counter (`showFeedUnreadCounter`), and wire `OEChatsWideFeedPosts` / `widePostsInFeed`.
- [ ] **Custom Translator (`TRANS-01..18` + `TranslateBeforeSend`):** multi-provider translation (Google / Yandex / Microsoft / DeepL / AI / native TG), auto-translate rules, language exclusions, and composer translate-before-send wrapper.

### 3.2. P1 — High-Value Parity (`exteraless v13.3.1` + `exteraGram v13.2.2`)
- [ ] **Full `InlineResults` (`=`):** units (`InlineUnits`), time zones / 50+ cities (`InlineTime`), radix (`0x`/`0b`), Telegram Stars (`XTR`), `$`/`€`/`₽` symbols, auto target currency, digit grouping, degrees/radians, ghost preview text, and dedicated settings screen (`InlineResultsActivity`).
- [ ] **`MessageExport` (PNG screenshot composer, from `exteraGram`):** render up to 100 selected messages to Canvas/SVG → PNG with blur/hide text & replies, theme presets, and `watermark`/`source`/`authors`/`time` toggles.
- [ ] **`CustomPillStore` (`custompills`, from `exteraGram`):** up to 50 user-defined HTTPS REST/JSONPath pills (IDs `10000..10999`) with templates, conditional color rules, tap actions, editor, and import/export.
- [ ] **MD3 Player & Lyrics upgrade:** word-by-word `<mm:ss.xx>` + TTML/YAML/`yrc` parsing (stop stripping `WORD_TIME_RE` in `md3PlayerLyrics.ts`), extra providers (`Better Lyrics`, `Paxsenix`, `Binimum`, `LyricsPlus`, `LrcMux`, plus Deezer/NetEase/QQ where CORS permits), Apple Music/iTunes cover fallback, `OEPlayerActionsStyle` (`ACTIONS_ISLAND`), `OEPlayerMiniTop`, Web Audio `AnalyserNode` rhythm background (`playerRhythmBackground`), and independent `SpeedPitch` (`preservesPitch = false`).
- [ ] **Multi-account routing (`v13.3.1`):** `CrossAccountForwardHelper` (forward messages to chats on another signed-in account) and `BotAccountRouter` (`OEGeneralBotPrivacyEnabled`, `AlwaysAsk`, `UserId`).
- [ ] **Chat, Folder & Media utilities:**
  - `StartupFolder` (`MODE_FIRST`, `MODE_LAST`, specific `filterId`).
  - `LocalPremiumFolderIcons` (`OEAppearanceLocalPremiumFolderIcons`).
  - `FORUM_MODE_SIDEBAR` (`3`) per-forum view mode in context menu.
  - `ReverseImageSearch` (Yandex / Google / Bing / TinEye on photos).
  - `VideoSubtitlesHelper` (local `.srt` / `.vtt` subtitles overlay on `<video>`).
  - `OEChatsKeepAttachButton`, `OEChatsHideMoneyButton`, `OEChatsUnreadCapsule`, `OEChatsDontAutoplayWidgets`, `DisableMarkdown` + `TextStyleOrder`, `HideAccountsSection`, `OEAppearanceTitleText`, `OEAppearanceHideIvSummary`, `OEAppearanceMd3QrScanner` (bringing MD3 count to `9/9`).
- [ ] **AyuMoments Phase 2:** `AyuFilter` (Regex filters), `MessageSavingSaveMedia` (+ 5 chat types), persistent pre-cache so deleted messages not currently in RAM are not lost, dedicated `AyuViewDeleted` viewer modal, `ForwardProtectedAsCopy`.
- [ ] **AI Assistant Phase 2:** multi-provider list, custom `roles` (matching `aiConfig.roles` schema), conversation history, `temperature` (`0.0..2.0`), `insertAsQuote`, `showResponseOnly`.

### 3.3. P2 — Polish & Secondary Parity
- [ ] **Bookmarks (`BookmarksActivity` / `ShowAddToBookmark`).**
- [ ] **Full `OEOtherLocalPremium` depth:** local emoji status, local profile colors/patterns (`LocalPeerColorHelper`), and `tg://emoji?id=` fallback (or rename honestly to "Local Premium Badge").
- [ ] **Quick/favorite reactions editor (`reactions/`), `profilecolor/` OKLCH palette, `MessageEmojiPacks`.**
- [ ] **Context/action menu extras:** `ActionBarButton{Edit,Reply,SelectBetween}`, `MediaViewerMenuItem{NoQuoteForward,ScanQRCode,SetProfilePhoto}`, `ChatMenuItem{ToBeginning,GoToMessage,HideTitle,DeleteOwnMessages}`, `ShowCopyAsSticker`, `ShowReplyInPrivate`, `ShowRepeatAsCopy`, `ShowShareMessages`, `ShowAdminActions`, `ShowChangePermissions`, `DefaultDeleteMenu*`.
- [ ] **Appearance & behavior polish:** `showForwardsCount`, `headerBlurStyle` (progressive mask-image), `stickerCornerRoundness` (`0..3`), `newFabStyle`, `newProfileActionsStyle`, `hideNavigationBarLabels`, `eventType` (`0..4`), `ShowSpoilersDirectly`, `SendCommentAfterForward`, `IgnoreBlocked`, `NameOrder`, `RememberAllBackMessages`.
- [ ] **Plugins UX:** `PluginSortMode`, post-install `NewBadge`, plugin dependency notice in install dialog.
- [ ] **Per-account Web Push toggle (`AccountNotifications`) & local `peerSettings.registration_month` display.**
- [ ] **Optional `swipeActions` (touch/trackpad) & full Takeout media archive export (FS Access API).**

---

## 4. Shipped & Live (Verified in `main`)

- **Desktop / Web-Exclusive (`DW-01..13`):** unconditional ad removal (`DW-01`), floating/attached left sidebar (`DW-02`), wallpaper-free HSV accent picker & Material palette (`DW-03`), deploy SHA version stamp & update check (`DW-04`), Command Palette `Ctrl+K` (`DW-05`), wide-desktop Split View (`DW-06`), `Alt+1..4` + Privacy Tab Title + dynamic unread favicon (`DW-07`), validated `user.css` editor with `?safecss=1` (`DW-08`), compact density & configurable chat column width (`DW-09`), client-side MD/JSON/HTML chat & AyuMoments export (`DW-10`), Document PiP persistence & Music Player mini-popout (`DW-11`), Boss-Key local privacy lock `Ctrl+Shift+L` (`DW-12`), Firefox/Gecko WebRTC calls enablement + Call Diagnostics (`DW-13`).
- **Core Settings & Hubs:** General & Maps (`GEN-02..07, 12, 14`, `MAP-01..04` incl. Push Diagnostics), Appearance & MD3 (`LOOK-01..03, 05..08, 10..15, 24..27`, `THEME-02`, `V-1..V-4`, `W-6..W-7`), Folders (`FOLD-10..13`), Chats & Menus (`CHAT-01..07, 10..11, 14, 16..17, 19..28, 30..40`, `MENU-06` 13/13, `MENU-07` 6/6, `MENU-08` 5/5, `W-1..W-5`), Hide & Effects (`HIDE-01..18, 20..22`), Media (`MEDIA-01, 08, 10, 13..17`), Ghost Mode (`GHOST-01..08, 10..12`), AyuMoments Phase 1 (`AYU-02..05, 07..14, 17..21`), Icon Packs `.icons` container & basic editor (`ICONS-01..06`; built-in Material You/Solar/Remix packs & dynamic tinting tracked in Section 3.1), Custom Emoji Fonts (`EMOJI-02..04` IndexedDB + catalog + upload), Standalone AI Assistant (`AI` client + SSE streaming + local-only key), Other (`OTHER-03..06`), and Plugins interactive settings UI.

---

## 5. Pending Live Acceptance (Deferred)

Wired in `main`; verify on a real account & desktop browsers before release:

- [ ] **Cloud Sync (`BACKUP-01..05`)** via `@exteralesscloudbot` & **`.extera` import/export (`OTHER-01`)** (after Section 1 fixes).
- [ ] **URL Tracking Stripper (`CHAT-37, 39`)** click-through & AdGuard sync/reset.
- [ ] **MD3 Chrome (`LOOK-18..23`)**, **MD3 Full & Mini Player (`PLAYER-01..30`)**, and **Lyrics `Auto` chip** (user confirmed Lyrics works; auto-fetch chip awaits sign-off).
- [ ] **Desktop features (`DW-05..13`)**: live 1-on-1 & group WebRTC calls on **Firefox/Gecko**, Split View at `>= 1440px`, Music Player PiP, Boss-Key Lock, Command Palette.
- [ ] **Custom Emoji Fonts (`EMOJI-02..04`)**: note Twemoji GitHub Release download may hit CORS in some browsers (manual upload works).

---

## 6. Excluded & True Class 3

- **Excluded by User Decision:**
  - **`STT-01..06`** — custom speech-to-text / Vosk / `SystemSttTranscriber` (users rely on OS/keyboard dictation such as Gboard).
  - **`AYU-06, 15, 16`** — story ghost session, WAL mode, multi-message local edits.
- **True Class 3 (Android / Hardware / OS / Browser-blocked / Private Backend):**
  - Android hardware & sensors: `GlyphConfig` (Nothing LED), CameraX (`camera/*`), `unmuteWithVolumeButtons`, `DisableProximityEvents`, `inAppVibration`, `AppIconsActivity`, `useSystemIconShape`, `IconPacksNotificationIcon`.
  - Android OS / network / filesystem: `OpenArchiveOnPull`, `DoNotUnarchiveBySwipe`, `HideKeyboardOnChatScroll`, `customSavePath`, `downloadSpeedBoost`/`uploadBoost`, `dnsType`/`customDoH`/`useIPv6`, `proxy/` (system VPN/network-type auto-disable & GeoIP), `PushServiceType` (FCM/UnifiedPush), `CrashReports`, `FLAG_SECURE`, `PlayerDecoder` (MediaCodec), `customAudioBitrate`, `TabletMode`, `predictiveBackIntensity`, `transitionAnimation`, `gooeyAvatarAnimation`, `immersiveDrawerAnimation`, `newChatHeaderStyle`, `SwipeToPip`.
  - `adblock/` (`libetgadblock.so` WebView interceptor — blocked by browser iframe/CORS; Telegram ads already removed via `DW-01`).
  - Secret chats (`TL_messages_sendEncrypted*`), `OnDeviceBackend` (Gemini Nano), Chaquopy Python / DEX / Xposed / JNI plugin execution.
  - Private `exteraGram` backend & branding: `api/`, `badges/`, `nowplaying/`, `regdate/` (`@exteraAuthBot` backend), `components/supporter/`, `exteraGram` name/logo (`ADDITIONAL_TERMS.md`).
