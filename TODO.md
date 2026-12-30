# exterayond TODO

Single source of truth for **exterayond** Release 1.0 progress, audited against **exteraless Release 1 (`v13.3.1`, `996db78`)** and **exteraGram (`v13.2.2`, `b4d852f4`)** source code (updated 2026-12-30, base commit `e5a06f4bd`, live at `https://exterayond.pages.dev`).

> **Scope update (2026-12-30):** **Material You & Built-in Icon Packs (`ICONS-07..12`)** and **Appearance Color / Material You Theme Engine Overhaul (`THEME-01`)** were promoted to top-priority user-directed tracks. Earlier (2026-12-29): **Channel Feed (`FEED`)** and **Custom Translator (`TRANS`)** are **re-enabled** in the active backlog by user decision. **Speech-to-Text (`STT-01..06`)** stays **excluded** (users rely on built-in OS/keyboard dictation such as Gboard).

## Overview & Honest Parity

| Reference Target | Verified Code Parity | Notes |
| --- | --- | --- |
| **`exteraless v13.3.1` (Release 1)** | **~55–60%** *(~68–72% vs old `8b7ec40` pin)* | 134 overlay files changed after `8b7ec40` (34 new + 100 modified); 525 config entries extracted. |
| **`exteraGram v13.2.2` (`b4d852f4`)** | **~38–42%** *(~60–65% on `12.9.0`-era core)* | 484 files / 33 packages; `.extera` now syncs `aiConfig` and `custompills` bidirectionally alongside `exteraconfig` / `pillstackconfig` / `mainconfig`. |
| **Desktop / Web-Exclusive (`DW-01..13`)** | **13 / 13 (100%)** | `exterayond` leads Android on desktop UX, Gecko/Firefox WebRTC, Boss-Key, Command Palette, Split View, `user.css`, PiP, and ad removal. |
| **User-Directed (`V-1..V-4`, `W-1..W-7`)** | **11 / 11 (100%)** | Shipped in `main`. |

**Locked rules:** browser-only desktop client (Linux, BSD, macOS, Windows; zero extra backend), Telegram Web K + Solid foundation, `off = stock` for ported toggles, independent implementation (never copy `exteraGram` code or branding/logo), `.extera` (`EtgBackup`) compatibility, and **truth in `TODO.md`** (never mark dead/partial flags `[x]`).

---

## 1. P0 — Release 1.0 Blockers (Bugs, Dead Code & Security)

Fix these before tagging Release 1.0:

- [x] **Mini-player voice progress regression (`audio.tsx`):** fixed — `progressLine` now always renders when `!isMusic() || !OEAppearanceMd3MiniPlayer || miniProgressLineVisible()`.
- [x] **`WavyProgressLine` wave direction (`wavyProgressLine.ts:139`):** fixed — changed `- this.phase` to `+ this.phase` to match `exteraless v13.3.1` `WavySeekBar.java:207`.
- [x] **Dead AI replacement toggles (`OEAiReplaceEditor`, `OEAiReplaceSummary`):** wired into `exterayondAiAssistant.tsx` (`onApply`), `richMessageInput/ai.tsx`, `markupTooltip.ts`, `solidMessageBody.tsx` (with `AbortController`), and `translatableMessage.ts`.
- [x] **Dead plugin hook emitters & `.elyx`/`.eaf` ZIP loader:**
  - Wired `emitMessageRender` (`bubbles.ts`), `emitDialogRowRender` (`appDialogsManager.ts`), and `emitOutgoingMessage` (`chat/input.ts`).
  - Passed `{peerId, mid}` context to `menuItemsFor` in `src/components/chat/contextMenu.ts:2258`.
  - Emitted plugin lifecycle events `STOP` / `PAUSE` / `RESUME` alongside `START` (`bootstrapIm.ts`).
  - Unpacked `.elyx` / `.eaf` ZIP archives via `fflate` in `extractPluginArchive` (`manager.ts` + `exterayondPluginsTab.tsx`) with zip-bomb guards, `manifest.json` header synthesis, and clear error on Android-only Python/DEX archives.
- [x] **`SensitiveRequestConfirmation` (`security/`):** added `src/lib/security/sensitiveRequestConfirmation.ts`, intercepted sensitive TL/manager calls in `getProxiedManagers.ts`, and tracked plugin execution depth in `plugins/runtime.ts`.
- [x] **`.extera` (`EtgBackup`) contract & security fixes (`src/lib/exteraBackup/etgBackup.ts`):**
  - **Security:** stopped exporting and applying `pluginsSafeMode`, `pluginsDevMode`, and `pluginsDisableArtOpts` (excluded via `EXCLUDED_SECURITY_KEYS`).
  - **Renames:** accepts `widePostsInChannels` (alias `wideChannelPosts`), `tabCounterMode` (int `0..2` with legacy `tabCounter` bool fallback), and recognizes `transitionAnimation`.
  - **New `v13.3.1` / `v13.2.2` keys:** added `inlineResults`, `inlineCurrencyRates`, `inlineUnitConversion`, `inlineTimeZones`, `inlineDigitGrouping`; remapped `inlineMathResult` to calculator sub-flag with real unit/timezone/digit-grouping evaluators.
  - **Promoted out of `KNOWN_UNSUPPORTED_KEYS`:** `dividerStyle` (aligned `0=Hidden, 1=Hairlines, 2=Segments/Stock` + one-time localStorage migration), `iosChatHeader`, `iosNavigationBarStyle`, `profileMusicCard`, and all 6 `*TargetCurrency` keys.
  - **`DOUBLE_TAP_REMAP`:** fixed `FORWARD` (`4 <-> 11`) and `COPY` (`3 <-> 13`), wired `DOUBLE_TAP_ACTIONS.COPY` in `bubbles.ts`.
  - **Sections:** recognizes `aiConfig` (camelCase) and `custompills` (lowercase) and reports them as unsupported when non-empty.
  - **ID collision:** detects `exteraGram` flavor and remaps `MainMenuItem` ID `107 -> 109` via `remapExteraGramMenuIds`.
- [x] **Pill Stack completion (`PILLS-02`, `PILLS-11`):**
  - Added ↑/↓ reorder buttons and drag-and-drop in `exterayondPillStackTab.tsx` (`movePill` / `reorderActivePill`).
  - Added `GOLD` (`12`) pill (`pax-gold`), fixed `GRAM` price (`gram-2`, fallback `0.003` separate from `TON = 5.5`), and added target-currency selection (`OEPill*TargetCurrency`).
- [x] **Appearance Color & Monet engine overhaul (`THEME-01`):** decoupled `OEAppearancePaletteMode = 1` from `OEAppearanceThemePalette`, replaced HSL hacks with perceptual OKLCH Material 3 tonal engine (`src/lib/exterayondOklchPalette.ts`) for Light & Dark themes with WCAG `enforceLinkContrast (>= 4.5)`, expanded Web K + `--oe-m3-*` CSS tokens + `.night` mirror overrides, and shipped unified Color Engine UI with live swatches and reset.
- [x] **Ghost Mode `ghostScheduledSend` (`appMessagesManager.ts`):** allowed scheduled send in Saved Messages and bots + added `ScheduledGuard` (`markGhostScheduledGuard` / `isGhostScheduledGuardActive`) to suppress immediate read-after-send.
- [x] **`OEMapFixCoordinateDrift` default:** flipped default from `false` to `true` to match `exteraless v13.3.1` `NekoConfig.java:296`.
- [x] **Do not count no-op keys as applied:** demoted `hideCameraTile`, `wideFeedPosts`, and `widePostsInFeed` out of `SUPPORTED` into `KNOWN_UNSUPPORTED_KEYS` (until `FEED` lands).

---

## 2. Conflicts, Divergences & Default Mismatches

### 2.1. Breaking Structural Conflicts

| Conflict Area | `exteraless v13.3.1` | `exteraGram v13.2.2` | `exterayond` (current) | Impact / Resolution |
| --- | --- | --- | --- | --- |
| **`MainMenuItem` ID `107`** | `GHOST_MODE = 107`, `WALLET = 109` | **`WALLET = 107`** (no `GHOST_MODE`) | `GHOST_MODE = 107`, `WALLET = 109` | **Resolved:** `detectExteraGramFlavor` + `remapExteraGramMenuIds` remaps `107 -> 109` on exteraGram imports. |
| **`dividerStyle` enum & default** | `0=HIDDEN, 1=LINE` *(default)*, `2=SEGMENTS` | `0=HIDDEN, 1=LINE` *(default)*, `2=SEGMENTS` | `0=hidden, 1=hairlines, 2=stock cards` *(default)* | **Resolved:** enum aligned `0 ↔ 2`, one-time `exterayond-divider-enum-v2` migration, promoted to `SUPPORTED`. |
| **`inlineMathResult` semantics** | Master = `inlineResults`; `inlineMathResult` = calculator sub-flag | Master = `inlineResults`; `inlineMathResult` = calculator sub-flag | Split: `OEChatsInlineResults` master + 5 sub-flags | **Resolved:** real evaluators for math, currency, units, time zones, and digit grouping. |
| **`inlineTimeZones` / `inlineDigitGrouping` upstream clash** | `true` / `false` | **`false` / `true`** | `true` / `false` *(exteraless defaults)* | **Resolved:** explicit defaults chosen; imported values preserved faithfully. |
| **`pluginsSafeMode` / `pluginsDevMode` security** | Check before sync | **Excluded from `.extera`** (`PreferencesUtils.java:78-82`) | **Excluded (`EXCLUDED_SECURITY_KEYS`)** | **Resolved:** never exported, applied, or counted. |
| **`.extera` section casing** | `exteraconfig`, `pillstackconfig`, `mainconfig` | Adds **`aiConfig`** *(camelCase!)* and **`custompills`** *(lowercase!)* | Bidirectional sync | **Resolved:** `custompills` and `aiConfig` round-trip in `etgBackup.ts`. |
| **Renamed config keys** | Keeps legacy aliases | `widePostsInChannels` / `widePostsInFeed`, `tabCounterMode`, `transitionAnimation` | Aliases wired (bidirectional) | **Resolved:** `widePostsInChannels`, `widePostsInFeed`, `showFeedTab`, and `tabCounterMode` bidirectional; `transitionAnimation` recognized. |
| **`DOUBLE_TAP_REMAP`** | `COPY=3`, `FORWARD=4` | `COPY=3`, `FORWARD=4` | `COPY (3 <-> 13)`, `FORWARD (4 <-> 11)` | **Resolved:** both directions mapped cleanly. |
| **Android-only `exteraGram` keys absent in `exteraless`** | Missing | Has `headerBlurStyle`, `newFabStyle`, `newProfileActionsStyle`, `stickerCornerRoundness`, `hideNavigationBarLabels`, `showForwardsCount` | Recognized as unsupported | Track separately as optional P2 items; never fake in backup. |
| **`exteraless`-only keys absent in `exteraGram`** | Has `iosChatHeader`, `iosNavigationBarStyle`, `profileMusicCard`, `eth`/`eur`/`goldTargetCurrency` | Absent | All promoted to `SUPPORTED` | **Resolved:** full `exteraless` round-trip compatibility. |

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
| `widePostsInFeed` | `true` | — | `false` *(wired in Channel Feed)* |
| `OEMapFixCoordinateDrift` | — | `true` | `true` *(aligned)* |
| `MD3_STYLE_COUNT` | — | `9` (`+ QrScanner`) | `9` (`+ QrScanner`, `+ web-only Md3Dialogs`) |
| `OEAppearanceSectionRadius` / `bubbleRadius` | `20` / `17` dp | `20` / `17` dp | `20` / `17` unset CSS vars (stock fallback), jumping sharply at `19`/`21` and `16` |
| `NekoConfig.ignoreContentRestrictions` | — | `true` | Follows server `sensitive_enabled` |
| `OEOtherLocalPremium` | — | Status + profile colors + `tg://emoji?id=` | Badge + local emoji status + OKLCH profile colors + `tg://emoji?id=` fallback |

> **Note on `exteraGram v13.2.2`'s own bug:** 14 delegates (`defaultProfileTab`, `tabCounterMode`, `headerBlurStyle`, `inlineAngleUnit`, `inlineMeasureSystem`, `lyricsProgress`, `lyricsSubtitle`, `playerMode`, `exportTypes`, `exportFullChats`, `exportMediaTypes`, `exportFormat`, `tabletLeftFraction`, plus `LongPref` `exportSizeLimit`) are dropped by `exteraGram`'s own `PreferencesUtils.java` validator — do not assume `.extera` files from `v13.2.2` always contain them.

---

## 3. Active Feature Backlog

### 3.1. User-Prioritized & Re-enabled Tracks
- [x] **Material You & Built-in Icon Packs (`ICONS-07..12`):**
  - **Built-in icon sets (zero manual ZIP hunting):** lazy-loaded selectable base packs (`OEAppearanceBaseIconPack` in `src/lib/exterayondBuiltInIconPacks.ts` + `src/lib/iconPacksData/*.ts` from Iconify): `0 = Default / Stock`, `1 = Solar` (`629/653`), `2 = Remix` (`644/653`), `3 = Material Symbols Rounded` (`647/653`), with inline preview glyphs so `packId === 0` pays 0 KB on initial load.
  - **Dynamic Material You / Monet tinting (`src/lib/exterayondIconPacks.ts`):** `isMonochromeSvgDataUrl` renders monochrome SVGs via CSS `mask-image` + `background-color: currentColor` (keeping `background-image` for multicolor/raster assets) so icons dynamically inherit theme/Monet/danger/disabled colors.
  - **Expanded coverage & dynamic tracking:** expanded `ANDROID_TO_WEB_ICON_MAP` to 380+ verified Android drawable aliases -> `src/icons.ts`, added `data-oe-icon` tracking in `src/components/sendingStatusIcon.ts:390`.
  - **Visual Pack Preview & Live Icon Picker:** added live-tinted preview strips on built-in and custom pack cards in `src/components/sidebarLeft/tabs/exterayondIconPacksTab.tsx`, plus `startIconPickerMode` (`src/lib/exterayondIconPicker.ts`) to click any UI icon and jump straight into editing it in the active custom pack.
  - **`.extera` backup sync (`src/lib/exteraBackup/etgBackup.ts`):** wired `iconPack` (`OEAppearanceBaseIconPack`) and `iconReplacements` (`OEIconReplacements`).
- [x] **Appearance Color & Material You Theme Engine Overhaul (`THEME-01`):**
  - Perceptual OKLCH M3 tonal engine (`src/lib/exterayondOklchPalette.ts`) for Light & Dark themes with WCAG `enforceLinkContrast (>= 4.5)` and `Telemone` / `Classic` styles.
  - Full Web K + `--oe-m3-*` token coverage, `.night` mirror overrides, `:root.oe-monet-active` styling, and zero-leak inline restore on Stock.
  - Unified Appearance Color Engine UI (`Stock` / `Material Dark` / `Material You (Monet)`), Seed Source (`Accent` / `Wallpaper` / `Custom`), live contrast-checked swatch strip, and clean Reset to Stock row.
- [x] **Channel Feed (`FEED-01..06`, `THEME-03`, `v13.3.1` Feed Categories):** unified broadcast channels feed tab (`src/components/sidebarLeft/tabs/exterayondFeedTab.tsx`, `src/lib/exterayondFeed.ts`) with category chips/manager, unread counter, explicit mark-visible-read (Ghost-safe), sidebar menu entry gated by `OEShowFeedTab`, and `OEChatsWideFeedPosts` / `showFeedTab` / `showFeedUnreadCounter` / `widePostsInFeed` wired in UI + `etgBackup.ts`.
- [x] **Custom Translator (`TRANS-01..18` + `TranslateBeforeSend`):** multi-provider browser-only engine (`src/lib/exterayondTranslator.ts`: Telegram Native / Google GTX / Yandex / MyMemory / DeepL Free-or-Pro with local-only key / AI Assistant) with LRU cache, `targetLang` & `translationProvider` `.extera` backup sync, keep-original option, language exclusions, composer `TranslateBeforeSend` (`chat/input.ts`), and settings UI in `language.tsx`. *(Browser CORS applies to third-party public endpoints.)*

### 3.2. P1 — High-Value Parity (`exteraless v13.3.1` + `exteraGram v13.2.2`)
- [x] **Full `InlineResults` (`=`):** `0x`/`0b`/`0o` radix literals, `$`/`€`/`₽`/`£`/`¥`/`₴`/`₸` symbols, `XTR` Telegram Stars, 65+ cities, `OEChatsInlineAngleUnit` deg/rad toggle, auto target currency, ghost preview text, and settings UI in Chats tab (`src/lib/exterayondInlineMath.ts`, `src/components/chat/input.ts`, `exterayondChatsTab.tsx`).
- [x] **`MessageExport` (PNG screenshot composer, from `exteraGram`):** Canvas PNG renderer (up to 100 messages, light/dark presets, `showAuthors`/`showTime`/`showSource`/`blurText`/`watermark`), preview modal (`exterayondMessageExport.tsx` + sandbox story), and context menu / selection bar wiring (`openMessageExport.ts`, `contextMenu.ts`, `selection.ts`).
- [x] **`CustomPillStore` (`custompills`, from `exteraGram`):** up to 50 HTTPS JSON pills (IDs `10000..10999`, safe JSONPath-lite, `{value}` templates, color rules, import/export), live pill stack rendering (`pillStack.ts`, `exterayondPills.ts`), CRUD editor UI in `exterayondPillStackTab.tsx`, and bidirectional `.extera` `custompills` sync (`etgBackup.ts`).
- [x] **MD3 Player & Lyrics upgrade:** word-by-word `<mm:ss.xx>` + TTML + `yrc` parsing with ELRC cache, `LyricsPlus` -> `Better Lyrics` -> `lyrics.ovh` fallback chain *(external CORS applies to third-party providers)*, smooth karaoke word-highlight rendering, 600×600 iTunes cover fallback, `OEPlayerIndependentPitch` (`preservesPitch` toggle), Actions Island (`OEPlayerActionsStyle`), `OEPlayerMiniTop` docked top mini-player, and WeakMap-backed Web Audio `AnalyserNode` rhythm background (`OEPlayerRhythmBackground`).
- [x] **Multi-account routing (`v13.3.1`):** `CrossAccountForwardHelper` (`exterayondCrossAccountForward.ts` + picker popup/sandbox story + message context menu entry when multiple accounts are signed in; *sends text/caption and/or public `t.me` permalink — raw media files cannot be sent cross-account*) and `BotAccountRouter` (`exterayondBotRouter.ts`, `OEGeneralBotPrivacyEnabled`, `AlwaysAsk`, `UserId`, `appImManager.setInnerPeer` interception, General tab controls).
- [x] **Chat, Folder & Media utilities:**
  - `StartupFolder` (`MODE_FIRST`, `MODE_LAST`, specific `filterId`) and `LocalPremiumFolderIcons` (`exterayondFolderIcons.ts`, `foldersTabs.tsx`, `folderItem.tsx`, `appDialogsManager.ts`).
  - `FORUM_MODE_SIDEBAR` (`3`) per-forum compact topic sidebar (`exterayondForumMode.ts`, `exterayondForumSidebar.tsx`, `dialogsContextMenu.ts`, `chat.ts`).
  - `ReverseImageSearch` (Google Lens, Yandex, Bing, TinEye) wired into message context menu (`contextMenu.ts`).
  - `VideoSubtitlesHelper` (`.srt`/`.vtt` -> `<track>` injector) wired into media viewer (`mediaViewer/index.ts`).
  - `OEChatsKeepAttachButton`, `OEChatsHideMoneyButton`, `OEChatsUnreadCapsule`, `OEChatsDontAutoplayWidgets`, `DisableMarkdown` + `TextStyleOrder`, `HideAccountsSection`, `OEAppearanceTitleText`, `OEAppearanceHideIvSummary`, and `OEAppearanceMd3QrScanner` (MD3 style count **`9/9`**).
- [x] **AyuMoments Phase 2:** ReDoS-safe `AyuFilter` regex filters (`exterayondAyu.ts`, `solidMessageBody.tsx`), `MessageSavingSaveMedia` (+ 5 chat types), LRU persistent pre-cache rescue & deleted message RPCs (`appMessagesManager.ts`), dedicated `exterayondDeletedMessages.tsx` viewer modal (+ sandbox story + topbar button), `ForwardProtectedAsCopy`, and settings UI in `exterayondAyuMomentsTab.tsx`.
- [x] **AI Assistant Phase 2:** multi-provider list, custom `roles` (matching `aiConfig.roles` schema), conversation history, `temperature` (`0.0..2.0`), `insertAsQuote`, `showResponseOnly`, settings/assistant UI (`exterayondAiSettings.tsx`, `exterayondAiAssistant.tsx`), and bidirectional `.extera` `aiConfig` sync (`etgBackup.ts`).

### 3.3. P2 — Polish & Secondary Parity
- [x] **Bookmarks (`BookmarksActivity` / `ShowAddToBookmark`):** local store (`src/lib/exterayondBookmarks.ts`), message context menu toggle (`contextMenu.ts`), and `exterayondBookmarksTab.tsx` accessible from Other settings.
- [x] **Full `OEOtherLocalPremium` depth:** local custom emoji status, OKLCH profile colors/patterns, `tg://emoji?id=` fallback (`internalLinkProcessor.ts`), and `exterayondLocalPremium.tsx` configuration popup (+ sandbox story).
- [x] **Quick/favorite reactions editor (`exterayondChatsTab.tsx`, `quickReaction.ts`) and `MessageEmojiPacks` popup (`exterayondMessageEmojiPacks.tsx` + sandbox story + context menu entry).**
- [x] **Context/action menu extras:** `ActionBarButton{Edit,Reply,SelectBetween}`, `MediaViewerMenuItem{NoQuoteForward,ScanQRCode,SetProfilePhoto}` *(note: `ScanQRCode` relies on browser `BarcodeDetector` support)*, `ChatMenuItem{ToBeginning,GoToMessage,HideTitle,DeleteOwnMessages}`, `ShowCopyAsSticker`, `ShowReplyInPrivate`, `ShowRepeatAsCopy`, `ShowShareMessages`, `ShowAdminActions`, `ShowChangePermissions`, and `DefaultDeleteMenu*`.
- [x] **Appearance & behavior polish:** `showForwardsCount`, `headerBlurStyle` (progressive mask-image), `stickerCornerRoundness` (`0..3`), `newFabStyle`, `newProfileActionsStyle`, `hideNavigationBarLabels`, `eventType` (`0..4`), `ShowSpoilersDirectly`, `SendCommentAfterForward`, `IgnoreBlocked`, `NameOrder`, `RememberAllBackMessages`, and corresponding UI controls in Appearance/Chats/General tabs.
- [x] **Plugins UX:** `PluginSortMode`, post-install `NewBadge`, and plugin dependency notice in `exterayondPluginsTab.tsx` + `src/plugins/manager.ts`.
- [x] **Per-account Web Push mute toggle (`AccountNotifications`, `uiNotificationsManager.ts`, `exterayondGeneralTab.tsx`) & local `peerSettings.registration_month` display (`peerProfile.tsx`).**
- [x] **Configurable horizontal `swipeActions` (`bubbles.ts`, `exterayondChatsTab.tsx`) & Takeout media archive export (`exterayondExporter.ts`, `exterayondExport.tsx`).**

---

## 4. Shipped & Live (Verified in `main`)

- **Desktop / Web-Exclusive (`DW-01..13`):** unconditional ad removal (`DW-01`), floating/attached left sidebar (`DW-02`), wallpaper-free HSV accent picker & Material palette (`DW-03`), deploy SHA version stamp & update check (`DW-04`), Command Palette `Ctrl+K` (`DW-05`), wide-desktop Split View (`DW-06`), `Alt+1..4` + Privacy Tab Title + dynamic unread favicon (`DW-07`), validated `user.css` editor with `?safecss=1` (`DW-08`), compact density & configurable chat column width (`DW-09`), client-side MD/JSON/HTML chat & AyuMoments export (`DW-10`), Document PiP persistence & Music Player mini-popout (`DW-11`), Boss-Key local privacy lock `Ctrl+Shift+L` (`DW-12`), Firefox/Gecko WebRTC calls enablement + Call Diagnostics (`DW-13`).
- **Core Settings & Hubs:** General & Maps (`GEN-02..07, 12, 14`, `MAP-01..04` incl. Push Diagnostics), Appearance & MD3 (`LOOK-01..03, 05..08, 10..15, 24..27`, `THEME-02`, `V-1..V-4`, `W-6..W-7`, MD3 `9/9`), Folders (`FOLD-10..13`, StartupFolder, LocalPremiumFolderIcons), Chats & Menus (`CHAT-01..07, 10..11, 14, 16..17, 19..28, 30..40`, `MENU-06` 13/13, `MENU-07` 6/6, `MENU-08` 5/5, `W-1..W-5`, swipe actions, Bookmarks), Hide & Effects (`HIDE-01..18, 20..22`), Media (`MEDIA-01, 08, 10, 13..17`, Reverse Image Search, Video Subtitles), Ghost Mode (`GHOST-01..08, 10..12`), AyuMoments Phase 1 & 2 (`AYU-02..05, 07..14, 17..21`, regex filters, media saving, LRU pre-cache, deleted viewer), Icon Packs (`.icons` container & editor `ICONS-01..06`, plus lazy-loaded built-in `materialYou` `647/653`, `solar` `629/653`, `remix` `644/653` & dynamic mask tinting `ICONS-07..12`), Custom Emoji Fonts (`EMOJI-02..04` IndexedDB + catalog + upload), AI Assistant Phase 1 & 2 (multi-provider, custom roles, history, SSE streaming, local-only key), Other (`OTHER-03..06`, Local Premium depth), and Plugins interactive settings UI + sort/new badge/dependency notice.
- **Cloudflare Pages Reliability:**
  - `public/_headers`: immutable 1-year caching for hashed bundles/assets at root and `/assets/*`, detaching (`! Cache-Control`) back to `no-cache, no-store, must-revalidate` for entry HTML (`/`, `/index.html`, `/404.html`, `/embed.html`), service worker (`/sw.js`, `/sw-*`), `/version`, manifests, and unhashed worker scripts/WASM (`decoderWorker`, `encoderWorker`, `recorder`, `waveWorker`), plus 1-hour caching for `/changelogs/*`.
  - `public/404.html`: standalone light/dark 404 page so Cloudflare Pages returns a real `404` instead of SPA-falling back to `200 index.html` for missing hashed JS/WASM chunks.
  - `scripts/assemble-pages.mjs`: assembles `dist-pages/` (`public` + `dist`, no sourcemaps), stamps deploy SHA into `version`, and asserts required entry/asset files including `404.html` and `_headers`.
  - `src/index.ts`: production `vite:preloadError` recovery listener that skips offline states, guards against reload loops with a `30s` cooldown in `sessionStorage` (`oe_preload_reload_ts`), and reloads stale tabs after new deploys.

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
