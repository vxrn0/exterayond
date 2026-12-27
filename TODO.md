# exterayond TODO

Single source of truth for **exterayond** progress, ported **exteraGram / exteraless** features, **Desktop / Web-exclusive (`DW-*`)** track, and recent changes (updated 2026-12-22, live at `https://exterayond.pages.dev`).

## Overview & Progress

| Track | Completed | Implemented / Pending Acceptance | Open / Remaining | Excluded / Class 3 / Native |
| --- | --- | --- | --- | --- |
| **exteraGram / exteraless Catalog (296)** | **126** | ~30 (`BACKUP`, `OTHER-01`, `LOOK-18..23`, `PLAYER-*`, `PILLS-02..04`, `MENU-06..08`, `CHAT-37`) | ~55 (Tier 1–2 + `PLAYER`/`LYRICS`, `EMOJI-02..04`, `AI-01..13`) | ~85 (`TRANS`, `STT`, `FEED`, `FOLD-01..09`, Class 3) |
| **User-Directed (`V-1..V-4`, `W-1..W-7`)** | **10** (`V-1..V-4`, `W-1..W-6`) | — | **1** (`W-7` Canvas decorations) | — |
| **Desktop / Web-Exclusive (`DW-01..13`)** | **13** (`DW-01..13`) | — | **0** | — |
| **Plugins & Elyx Compatibility** | Runtime scaffold (`src/plugins/runtime.ts`) | — | Deferred **last** by user decision | Android JNI/reflection hooks surfaced unsupported |

**Locked rules:** browser-only desktop client (Linux, BSD, macOS, Windows; zero extra backend), Telegram Web K + Solid foundation, `off = stock` for ported toggles, `.extera` (`EtgBackup`) key compatibility, and **Plugins / Elyx pinned last**.

---

## 1. Shipped & Live

- **General & Maps (`GEN-02..07, 12, 14`, `MAP-01`, `OTHER-03, 05`):** exact numbers, message seconds, Zalgo filter, relative last seen, hide phone, ID & DC (Telegram/Bot API), `SortByUnread`, `hideArchive`, Google Maps / OpenStreetMap selector, settings reset, Experimental sensitive content toggle.
- **Appearance, MD3 & Accent Palette (`LOOK-01..03, 05, 07, 08, 10..12, 14, 15, 26, 27`, `V-1..V-4`, `W-6`):** avatar & forum corner radius, single corner radius, group sender mini-avatars, centered titles, square/round FAB, system fonts, per-chat custom themes toggle, section radius, separated headers, frosted menus & glass outline styles, `TabTitleType` icons/text, `bubbleRadius`, wallpaper pattern gate, attached/floating sidebar, MD3 chrome, near-black Material theme palette, wallpaper-free HSV accent color picker.
- **Folders (`FOLD-10..13`):** hide All tab, hide folder names, folder rail width & tab sync.
- **Chats, Input & Search (`CHAT-01..06, 10, 11, 14, 16, 17, 20..28, 30..36, 38, 40`, `W-1..W-5`):** unread badge options, reply/mention behavior, double-tap/context menu actions (Add to Saved Messages, Copy Photo, Report, Message Details JSON popup, Sender View History), sticker/emoji sizing, `DisableGlobalSearch`, `ShowOnlineStatus` 4-tier indicators, inline calculator (`CHAT-17`), confirmations.
- **Hide & Ad Removal (`HIDE-01..18, 21, 22`, `DW-01`):** hidden UI elements/search bar (`HideDialogsSearchField`), AI Editor & Message Summary hide toggles (`OEAppearanceHideAiEditor`, `OEAppearanceHideMessageSummary`), and **unconditional ad removal** (`DW-01`).
- **Media (`MEDIA-01, 08, 10, 13..15, 17`):** including `OEChatsPreferOriginalQuality` highest-HLS level selection.
- **Ghost Mode (`GHOST-01..12`):** read/typing/online/story packet suppression, locked flags, send-offline/without-reading, topbar indicator.
- **AyuMoments (`AYU-01..05, 07..14, 17..21`):** IndexedDB `exterayond_ayu_db` deleted/edited message history, saved last seen & read dates, exception filters, JSON export/import/clear, story open confirmation.
- **Icon Packs (`ICONS-01..06`):** `.icons` ZIP import/export, IndexedDB pack store, custom pack creation, searchable in-app Icon Pack Editor, priority ordering.
- **Pill Stack (`PILLS-01, 06, 08, 09, 12`):** search bar pill strip, live `CachePill`, `GhostPill`, `LastSeenPill`, reset to default.

---

## 2. Implemented — Awaiting User Acceptance

Wired and unit-tested in `main`; pending live account or desktop visual sign-off:

- [ ] **Cloud Settings Sync (`BACKUP-01..05`):** `@exteralesscloudbot` KV sync (`src/lib/exteraCloud.ts`).
- [ ] **`.extera` Backup Export/Import (`OTHER-01`):** `.extera` JSON validation & key mapping (`src/lib/exteraBackup/etgBackup.ts`).
- [ ] **URL Tracking Stripper (`CHAT-37`):** click-through verification on tracking URLs.
- [ ] **MD3 Chrome Visual Review (`LOOK-18..23`):** loading indicators, sliders, switches, chat header, navigation, list items.
- [ ] **MD3 Full & Mini Player (`PLAYER-01..30`, `LYRICS-01..03`):** implemented end-to-end (dynamic artwork palette, solid/gradient/blur backgrounds, cover extend, pause scale, block order, save-to-profile heart button, shuffle/speed/more actions, inline Lyrics with `.lrc` parser + opt-in LRCLIB, inline Queue with equalizer & jump, mini-player SVG ring/border progress, compact height, previous toggle, cover tint); pending desktop visual sign-off.
- [ ] **Pill Stack Ordering & Scroll (`PILLS-02..04`):** drag reorder & wheel/key scroll check once >1 pill is registered.
- [ ] **Formatting Context Menu (`MENU-06`):** 8/13 `textStyle` options wired.

---

## 3. Next Up — exteraGram / exteraless Features

### Tier 1 — Quick Wins
- [ ] **`HIDE-20` — Premium Effects Visibility (8 toggles):** granular toggles for animated/premium message effects.
- [ ] **`LOOK-13` — Section Dividers:** hidden / hairlines / segmented card spacing.
- [ ] **`MENU-07` & `MENU-08` — Media Viewer & Multi-Select Action Menus:** complete remaining menu toggles (1/6 and 1/5 wired).
- [ ] **`CHAT-39` — AdGuard Tracking Filter Sync & Reset:** update/reset built-in tracking-param rule list.
- [ ] **`OTHER-04` — Local Premium UI Mode:** client-side UI preview (never fakes paid server actions).
- [ ] **`OTHER-06` — Delete Account Flow:** wire native account deletion entry if needed beyond stock Web K.

### Tier 2 — Medium Features
- [ ] **`LOOK-06` & `W-7` — Seasonal Canvas Effects:** snow & fireworks overlays for header / chat background.
- [ ] **`LOOK-24` & `LOOK-25` — iOS-Style Chat Header & Navigation Bar:** optional iOS header/nav styling variants.
- [ ] **`CHAT-07` — Send Locked Premium Emoji as Stickers:** fallback conversion when sending custom emoji without Premium.
- [ ] **`CHAT-18` — Currency Calculations (`@calcmulabot`):** inline currency conversion alongside `CHAT-17`.
- [ ] **`CHAT-19` — Click to Toggle Voice / Video Note Recording Mode:** composer record button mode toggle.
- [ ] **`MEDIA-16` — Voice Noise Suppression / Enhancement:** Web Audio / `MediaTrackConstraints` noise suppression & gain for recordings.
- [ ] **`MAP-02..04` — Map Previews, Drift Fix & Push Diagnostics:** Telegram/Yandex/off preview selector, coordinate drift option, browser push diagnostics.
- [ ] **`THEME-01` & `THEME-02` — Monet Palettes & Profile Music Card:** Telemone/Classic palette math (`THEME-01`) and profile music card (`THEME-02`).
- [ ] **`PILLS-05, 10, 11` — Weather, DC Ping & Currency/Crypto Rate Pills:** explicit source selection + manager-level transport ping primitive.

### Tier 3 — Large Subsystems
- [x] **Music Player Completion & Lyrics (`PLAYER-07, 11, 13, 18, 19`, `LYRICS-01..03`):** cover extension, profile music button, block order, artwork palette, background modes, queue UI, `.lrc` tags, opt-in LRCLIB search (see Section 2 for visual sign-off).
- [ ] **Custom Emoji Fonts & Packs (`EMOJI-02..04`):** custom emoji `.ttf` font loading, downloadable catalog, pack switcher.
- [ ] **Built-in AI Assistant (`AI-01..13`):** under review (custom OpenAI-compatible provider, editor/summary replacement, plugin security summaries).
- [ ] **Plugins & Elyx Compatibility (`PLUGINS` — PINNED LAST):** complete plugin settings UI, manager polish, and safe browser runtime extensions on `src/plugins/runtime.ts`. Always scheduled **after** core client features.

---

## 4. Desktop / Web-Exclusive Features (`DW-01..13`)

Tailored to desktop browsers, tiling/floating WMs, keyboard workflows, and Web APIs:

- [x] **DW-01 — Unconditional Ad Removal:** disables sponsored channel messages, bot sponsored topbars, search sponsored peers, and Premium ad toggles regardless of Premium status (`a4d377ac3`, `510e2cc45`).
- [x] **DW-02 — Floating / Attached Left Sidebar (`V-2`):** `OEAppearanceAttachedSidebar` toggles drawer margins/corners and synced column widths.
- [x] **DW-03 — Wallpaper-Free Seed-Color Accent Picker & Material Palette (`V-4`):** HSV `ColorPicker`, immediate `applyNewTheme` persistence, and near-black Material tinting without forcing pattern wallpapers.
- [x] **DW-04 — Auto Deploy Version Stamp & PWA Update Prompt:** stamps `VITE_DEPLOY_SHA` / `App.versionFull` and `dist-pages/version` via [scripts/deploy-version.mjs](scripts/deploy-version.mjs) + [scripts/assemble-pages.mjs](scripts/assemble-pages.mjs), and compares `+<sha>` deploy stamps in [src/lib/exterayondUpdates.ts](src/lib/exterayondUpdates.ts) (`b8213de96`, `712c27b69`).
- [x] **DW-05 — Keyboard-First Command Palette (`Ctrl+K` / `Cmd+K`):** instant launcher across chats, folders, settings search (`src/lib/settingsSearch/`), accounts, and exterayond commands with fuzzy matching, prefix filters (`@`/`#`/`,`/`>`), and MRU history.
- [x] **DW-06 — Wide-Desktop Split View / Dual-Chat Pane:** independent side-by-side second `Chat` pane (`>= 1440px`) with draggable resize splitter, swap panes, Saved Messages shortcut, chat picker, and dialog context menu entry.
- [x] **DW-07 — Multi-Account Quick Switcher (`Alt+1..4`), Privacy Tab Title & App Badging:** keyboard account switching, live `navigator.setAppBadge` / always-on dynamic unread favicon, and generic work-safe window title/favicon override.
- [x] **DW-08 — Custom User CSS (`user.css`) Editor:** editor modal in Appearance with `css-tree` syntax validation, desktop presets, import/export `.css`, live apply, and `?safecss=1` recovery URL.
- [x] **DW-09 — Desktop Compact Density & Configurable Chat Column Width:** slider for max message-column width (`600px..1600px` or `100%`) plus scoped compact desktop density styles.
- [x] **DW-10 — Client-Side Chat & AyuMoments Export:** paginated exporter supporting Markdown, JSON, and standalone searchable HTML (with AyuMoments deleted/edited history) via File System Access API / Blob fallback.
- [x] **DW-11 — Document Picture-in-Picture Popout Polish:** persisted PiP window dimensions, auto-return toggle, and dedicated always-on-top MD3 Music Player mini-popout with palette tinting and synced lyrics.
- [x] **DW-12 — Local Privacy Screen / Boss-Key Lock (`Ctrl+Shift+L`):** instant blur/lock overlay, idle auto-lock timer, privacy tab title override, and optional local SHA-256 salted PIN (visual shield only).
- [x] **DW-13 — WebRTC Voice & Video Calls (Gecko/Firefox Enablement & Diagnostics):** removed blanket `!IS_FIREFOX` gate in `webrtcSupport.ts`, skipped local SDP munging for Gecko in `fixLocalOffer.ts`, switched Gecko DataChannel SDP to RFC 8841 (`UDP/DTLS/SCTP` + `a=sctp-port`) in `sdpBuilder.ts`, fixed session-level transport/fingerprint parsing in `parseMediaSectionInfo.ts` and `sdpCommon.ts`, and added live capability + engine + mic/camera test popup (`exterayondCallDiagnostics.tsx`).

---

## 5. Excluded, Cut & Class 3

| Group / IDs | Status | Reason |
| --- | --- | --- |
| **`TRANS-01..18`** | **Cut** | Custom translator subsystem removed on 2026-12-01; Web K native translation used (`GEN-01` also Class 3). |
| **`STT-01..06`** | **Deferred** | Custom speech-to-text & Vosk deferred per user instruction (system desktop dictation preferred). |
| **`FEED-01..06`, `THEME-03`** | **Excluded** | Channel Feed tab excluded per user instruction. |
| **`AYU-06, 15, 16`** | **Excluded** | Story ghost session, WAL mode, and multi-message local edits excluded per user instruction. |
| **`FOLD-01..09`, `GEN-15..16`, `LOOK-09`, `CHAT-15, 41`** | **Class 3** | Mobile swipe/pull gestures, APK-only badges, and Android folder chrome without desktop counterpart. |
| **`GEN-08..11, 13`, `HIDE-19`, `MEDIA-02..07, 09, 11, 12`, `OTHER-02`, `PILLS-07`, `BACKUP-06`** | **Class 3** | Android download boost, filesystem paths, CameraX, Crashlytics, SOCKS proxy, Cocoon AI, AI API keys backup. |
| **`CHAT-29`, `EMOJI-01`, `GEN-17`** | **Native / Split** | Web K already includes reply stack (`followStack`), system emoji fonts, and profile saved music (`Last.fm` Class 3). |

---

## 6. Recent Changes

- **2026-12-22 (`7e1e2e843`..`712c27b69`):** registered `GhostPill` (`PILLS-08`) and `LastSeenPill` (`PILLS-09`) in the search pill strip; added commit-SHA deploy version stamping and comparison (`DW-04`).
- **2026-12-13 (`5f8c84719`..`b7b860853`, `0b2da3100`):** synced Cloudflare Pages deployments to GitHub Deployments/check runs; removed content-box clip causing rotated outline on sending clock.
- **2026-12-13 (`766561a4d`..`00ee96b03`):** fixed `Appearance > Accent Color` (`applyNewTheme` ordering via `onBeforeApply`, HSV `ColorPicker` math, `changeColorAccent` `isDarkTheme` + `#000000` `NaN`, verbatim `preset:*` accents, removed forced `materialWallpaperFromAccent`, fixed top dragger clipping, added tests).
- **2026-12-12 (`a4d377ac3`, `510e2cc45`):** unconditional ad removal across channels, bots, global search, and promo UI.
- **2026-12-12 (Packets 107–116):** ported `OTHER-05`, `HIDE-04`, `LOOK-26`, `W-4`, `HIDE-17`, `HIDE-18`, `MEDIA-08`, `MAP-01`, `CHAT-17` (Inline Math), and `LOOK-10`, plus Class-3 sweep.
- **2026-11-30..2026-12-06 (Packets 101–106):** Cloud Sync (`BACKUP-01..05`), Beta 3 MD3 chrome polish, Icon Packs (`ICONS-01..06`), AyuMoments (`AYU-01..05, 07..14, 17..21`), `W-5` (`showViewHistory`), `CHAT-25` (`ShowOnlineStatus`).
