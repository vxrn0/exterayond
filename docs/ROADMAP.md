# exterayond Unified Roadmap

Single prioritized view of **exterayond** progress across ported **exteraGram / exteraless** features and **Desktop / Web-exclusive** (`DW-*`) features.

- **Updated:** 2026-12-13 (`00ee96b03`, live at `https://exterayond.pages.dev`)
- **Detailed audit archive (all 296 catalog IDs + Android source links):** [exterayond-feature-checklist.md](exterayond-feature-checklist.md)
- **Frozen Android source snapshot (`exteraless@8b7ec40`):** [exteraless-feature-inventory.md](exteraless-feature-inventory.md)
- **Session log & runbooks:** [tasks/CURRENT.md](tasks/CURRENT.md), [tasks/progress.md](tasks/progress.md), [verification.md](verification.md)

## Overview & Progress

| Track | Completed | Implemented / Pending Acceptance | Open / Remaining | Excluded / Class 3 / Native |
| --- | --- | --- | --- | --- |
| **exteraGram / exteraless Catalog (296)** | **124** | ~30 (`BACKUP`, `OTHER-01`, `LOOK-18..23`, `PLAYER-*`, `PILLS-02..04`, `MENU-06..08`, `CHAT-37`) | ~57 (incl. `AI-01..13`, small/medium `Tier 1–2`, `PLAYER`/`LYRICS`, `EMOJI-02..04`) | ~85 (incl. `TRANS`, `STT`, `FEED`, `FOLD-01..09`, mobile/hardware/Class 3) |
| **User-Directed (`V-1..V-4`, `W-1..W-7`)** | **10** (`V-1..V-4`, `W-1..W-6`) | — | **1** (`W-7` Canvas decorations) | — |
| **Desktop / Web-Exclusive (`DW-01..13`)** | **3** (`DW-01..03`) | — | **10** (`DW-04..13`) | — |
| **Plugins & Elyx Compatibility** | Runtime scaffold (`src/plugins/runtime.ts`) | — | Deferred **last** by user decision | Android JNI/reflection hooks surfaced unsupported |

**Locked product rules:** browser-only desktop client (Linux, BSD, macOS, Windows; zero extra backend), Telegram Web K + Solid foundation, `off = stock` for every ported toggle, and **Plugins / Elyx pushed to the end** of the backlog.

---

## 1. Shipped & Live on `exterayond.pages.dev`

All items below are wired into the codebase, covered by CI checks, and deployed:

- **General & Maps:** `GEN-02..07` (exact numbers, message seconds, Zalgo filter, relative last seen, hide phone, ID & DC in Telegram/Bot API formats), `GEN-12` (`SortByUnread`), `GEN-14` (`hideArchive`), `MAP-01` (Google Maps / OpenStreetMap), `OTHER-03` (client settings reset), `OTHER-05` (sensitive content toggle in Experimental).
- **Appearance, MD3 & Accent Palette:** `LOOK-01..03` (avatar radius + forum scaling, single corner radius, group sender mini-avatars), `LOOK-05` (centered titles), `LOOK-07` (square/round FAB), `LOOK-08` (system fonts), `LOOK-10` (per-chat custom themes toggle), `LOOK-11..12` (section radius & separated headers), `LOOK-14..15` (frosted menus & glass outline style), `LOOK-26` (`TabTitleType` icons/text), `LOOK-27`, `V-1..V-4` (pattern gate, attached sidebar, MD3 chrome, near-black Material theme palette + wallpaper-free HSV accent color picker with `applyNewTheme` persistence & `preset:*` accuracy), `W-6` (`bubbleRadius`).
- **Folders:** `FOLD-10..13` (hide All tab, hide folder names, folder rail width/tabs behavior).
- **Chats, Input & Search:** `CHAT-01..06, 10, 11, 14, 16, 20..28, 30..36, 38, 40` (unread badge ignore, reply/mention behavior, double-tap/menu actions, sticker/emoji sizing, `DisableGlobalSearch`, `ShowOnlineStatus`, sticker/message confirmations, etc.), `CHAT-17` (`OEChatsInlineMathResult` inline calculator), `W-1..W-5` (Add to Saved Messages, Copy Photo, Report button, Message Details JSON popup, Sender View History).
- **Hide Elements & Ad Removal:** `HIDE-01..18, 21, 22` (hidden reactions/buttons/search bar/`HideDialogsSearchField`, AI Editor & Message Summary hide toggles `OEAppearanceHideAiEditor` / `OEAppearanceHideMessageSummary`, etc.) + **`DW-01`** (unconditional sponsored ad removal across channel bubbles, bot topbars, search peers, and promo UI).
- **Media:** `MEDIA-01, 08, 10, 13..15, 17` (including `OEChatsPreferOriginalQuality` highest-HLS level selection).
- **Ghost Mode:** `GHOST-01..12` (read/typing/online/story packet suppression, locked flags, send-offline/without-reading, topbar indicator).
- **AyuMoments:** `AYU-01..05, 07..14, 17..21` (IndexedDB `exterayond_ayu_db` deleted/edited history, saved last seen & read dates, exception lists, JSON export/import/clear, story confirmation).
- **Icon Packs:** `ICONS-01..06` (`.icons` ZIP import/export, IndexedDB pack store, custom pack creation, searchable in-app Icon Pack Editor, priority ordering).
- **Pill Stack:** `PILLS-01, 06, 12` (search bar pill strip, live `CachePill`, reset to default).

---

## 2. Implemented — Awaiting User Acceptance

Code and unit tests are in `main`; entries stay unchecked in [the feature checklist](exterayond-feature-checklist.md) until verified on a real account or desktop visual review ([verification.md](verification.md)):

- [ ] **Cloud Settings Sync (`BACKUP-01..05`):** `@exteralesscloudbot` KV sync (`src/lib/exteraCloud.ts`, runbook 8.5).
- [ ] **`.extera` Backup Export/Import (`OTHER-01`):** `.extera` JSON validation & key mapping (`src/lib/exteraBackup/etgBackup.ts`, runbook 6.1–6.3).
- [ ] **URL Tracking Stripper (`CHAT-37`):** click-through check on tracking links.
- [ ] **MD3 Chrome Visual Review (`LOOK-18..23`):** loading indicators, sliders, switches, chat header, navigation, list items.
- [ ] **MD3 Full & Mini Player (`PLAYER-01..06, 08..10, 12, 15..17, 20, 22..24, 27, 29, 30`):** visual polish check & remaining partial modes.
- [ ] **Pill Stack Ordering & Scroll (`PILLS-02..04`):** drag/reorder + scroll check once >1 pill is registered.
- [ ] **Formatting Context Menu (`MENU-06`):** 8/13 options wired (`textStyle`).

---

## 3. Next Up — Portable exteraGram / exteraless Features

### Tier 1 — Quick Wins (Independent Controls & Small Hooks)
- [ ] **`PILLS-08` — Ghost Mode Pill:** unblocked by `GHOST-01..12`; register pill in web Pill Stack registry.
- [ ] **`PILLS-09` — Local Last Seen Pill:** unblocked by `AYU-09`; register pill in web Pill Stack registry.
- [ ] **`HIDE-20` — Premium Effects Visibility (8 toggles):** granular visibility filters for animated/premium decorations.
- [ ] **`LOOK-13` — Section Dividers:** hidden / hairlines / segmented card spacing.
- [ ] **`MENU-07` & `MENU-08` — Media Viewer & Multi-Select Action Menus:** complete remaining menu toggles (currently 1/6 and 1/5 wired).
- [ ] **`CHAT-39` — AdGuard Tracking Filter Sync & Reset:** refresh/reset built-in tracking-param rule list.
- [ ] **`OTHER-04` — Local Premium UI Mode:** client-side UI unlock preview (no paid server actions).
- [ ] **`OTHER-06` — Delete Account Flow:** wire native account deletion entry if needed beyond Web K defaults.

### Tier 2 — Medium Features
- [ ] **`LOOK-06` & `W-7` — Seasonal Canvas Effects:** snow & fireworks overlays for header / chat background.
- [ ] **`LOOK-24` & `LOOK-25` — iOS-Style Chat Header & Navigation Bar:** optional iOS header/nav styling variants.
- [ ] **`CHAT-07` — Send Locked Premium Emoji as Stickers:** fallback conversion when sending custom emoji without Premium.
- [ ] **`CHAT-18` — Currency Calculations (`@calcmulabot`):** inline currency math helper alongside `CHAT-17`.
- [ ] **`CHAT-19` — Click to Toggle Voice / Video Note Recording Mode:** composer record button mode toggle.
- [ ] **`MEDIA-16` — Voice Noise Suppression / Enhancement:** Web Audio / `MediaTrackConstraints` noise suppression & gain for recordings.
- [ ] **`MAP-02..04` — Map Previews, Drift Fix & Push Diagnostics:** Telegram/Yandex/off preview selector, coordinate drift option, browser push permission diagnostics.
- [ ] **`THEME-01` & `THEME-02` — Monet Palettes & Profile Music Card:** Telemone/Classic palette math (`THEME-01`) and profile music showcase card (`THEME-02`).
- [ ] **`PILLS-05, 10, 11` — Weather, DC Ping & Currency/Crypto Rate Pills:** requires explicit weather/rate source selection and manager-level transport ping primitive.

### Tier 3 — Large Subsystems (Deferred Until Tiers 1–2 Clear)
- [ ] **Music Player Completion & Lyrics (`PLAYER-07, 11, 13, 18, 19`, `LYRICS-01..03`):** cover extension, profile music button, block reordering, artwork palette extraction, background modes, queue management UI, embedded `.lrc`/tag lyrics, LRCLIB search.
- [ ] **Custom Emoji Fonts & Packs (`EMOJI-02..04`):** custom emoji `.ttf`/font loading, downloadable catalog, pack switcher.
- [ ] **Built-in AI Assistant (`AI-01..13`):** under review (target focus: custom OpenAI-compatible provider, editor/summary replacement, and plugin security summaries).
- [ ] **Plugins & Elyx Compatibility (`PLUGINS` — PINNED LAST):** complete plugin settings UI, manager polish, and safe browser runtime extensions on top of `src/plugins/runtime.ts`. Always scheduled **after** core client features.

---

## 4. Desktop / Web-Exclusive Features (`DW-*`)

Features tailored specifically to desktop browsers, tiling/floating WMs, keyboard workflows, and Web platform APIs (no direct Android equivalent required):

- [x] **DW-01 — Unconditional Ad Removal** (`a4d377ac3`, `510e2cc45`): disables sponsored channel messages (`getSponsoredMessage`), bot sponsored topbar plates (`topbarSponsored.tsx`), sponsored global search peers (`getSponsoredPeers`), and Premium ad toggles — always active regardless of Premium status.
- [x] **DW-02 — Floating / Attached Left Sidebar (`V-2`):** `OEAppearanceAttachedSidebar` switches Web K's docked drawer margins/corners between floating and full-height attached panel (`updateColumnWidths` synced).
- [x] **DW-03 — Wallpaper-Free Seed-Color Accent Picker & Material Palette (`V-4`):** HSV `ColorPicker` with `applyNewTheme` immediate persistence and near-black Material tinting (`OEAppearanceThemePalette`) without forcing pattern wallpapers onto clean chats.
- [ ] **DW-04 — Auto Deploy Version Stamp & PWA Update Prompt:** stamp build commit/timestamp into `dist-pages/version` inside [assemble-pages.mjs](../scripts/assemble-pages.mjs) so [exterayondUpdates.ts](../src/lib/exterayondUpdates.ts) detects new Cloudflare Pages deploys and prompts open tabs/PWAs to reload.
- [ ] **DW-05 — Keyboard-First Command Palette (`Ctrl+K` / `Cmd+K`):** quick launcher to jump to chats/folders, toggle Ghost Mode, switch themes, or open any Exterayond setting without touching the mouse.
- [ ] **DW-06 — Wide-Desktop Split View / Dual-Chat Pane:** optional side-by-side second chat or Saved Messages column on wide screens (`>= 1440px`).
- [ ] **DW-07 — Multi-Account Quick Switcher (`Alt+1..4`), Privacy Tab Title & App Badging:** instant keyboard account switching, `navigator.setAppBadge` / dynamic unread favicon badge, and "Work-safe / Generic tab title" toggle hiding chat names from window titles.
- [ ] **DW-08 — Custom User CSS (`user.css`) Editor:** sandboxed custom stylesheet editor in Appearance with live apply and `?safecss=1` recovery URL for desktop/WM ricing (Hyprland, Sway, KDE, macOS).
- [ ] **DW-09 — Desktop Compact Density & Configurable Chat Column Width:** slider for max message-column width (`600px..100%`) on ultrawide monitors plus tighter desktop row/padding density.
- [ ] **DW-10 — Client-Side Chat & AyuMoments Export:** export selected chats, threads, or saved deleted/edited history to Markdown, JSON, or standalone HTML via Blob / File System Access API.
- [ ] **DW-11 — Document Picture-in-Picture Popout Polish:** reliable always-on-top compact chat or music player window via Chromium Document PiP (`requestWindow`).
- [ ] **DW-12 — Local Privacy Screen / Boss-Key Lock (`Ctrl+Shift+L`):** instant blurred/hidden screen overlay with idle auto-lock timer, lightweight compared to full Telegram passcode lock.
- [ ] **DW-13 — WebRTC Voice & Video Calls (Long-Term R&D):** port Web A's `tgcalls` WebRTC signaling and media stack into Web K (separate major project after core features).

---

## 5. Excluded, Cut, or Class 3 Summary

These groups remain unchecked in [exterayond-feature-checklist.md](exterayond-feature-checklist.md) with recorded verdicts and are **not** planned:

| Group / IDs | Status | Reason |
| --- | --- | --- |
| **`TRANS-01..18`** | **Cut** | Custom translator subsystem removed on 2026-12-01; Web K native translation is used (`GEN-01` verdict also recorded). |
| **`STT-01..06`** | **Deferred** | Custom speech-to-text providers & offline Vosk deferred per user instruction (Packet 103). |
| **`FEED-01..06`, `THEME-03`** | **Excluded** | Channel Feed tab excluded per user instruction (Packet 103). |
| **`AYU-06, 15, 16`** | **Excluded** | Story ghost session, WAL mode, and multi-message local edits excluded per user instruction. |
| **`FOLD-01..09`, `GEN-15..16`, `LOOK-09`, `CHAT-15, 41`** | **Class 3** | Mobile swipe/pull gestures, APK-only badges, and Android folder chrome without desktop Web K counterpart. |
| **`GEN-08..11, 13`, `HIDE-19`, `MEDIA-02..07, 09, 11, 12`, `OTHER-02`, `PILLS-07`, `BACKUP-06`** | **Class 3** | Android download boost / filesystem paths / CameraX / Crashlytics / SOCKS proxy / Cocoon AI / AI API keys backup. |
| **`CHAT-29`, `EMOJI-01`, `GEN-17`** | **Web K Native / Split** | Web K already includes reply stack (`followStack`), system emoji font stack, and profile saved music (`Last.fm` scrobbler Class 3). |
