import rootScope from '@lib/rootScope';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import {FOLDER_ID_ALL} from '@appManagers/constants';
import {getCurrentAccount} from '@lib/accounts/getCurrentAccount';
import AccountController from '@lib/accounts/accountController';
import type {ActiveAccountNumber} from '@lib/accounts/types';
import {
  exterayondSettings,
  isExterayondGhostModeActive,
  setExterayondGhostMode,
  setExterayondSetting
} from '@stores/exterayondSettings';
import {setAppSettings} from '@stores/appSettings';
import themeController from '@helpers/themeController';
import {
  getSettingsSearchPath,
  getSettingsSearchTitle,
  searchSettings,
  type SettingsSearchItem
} from '@lib/settingsSearch';
import {openSettingsSection} from '@lib/settingsSearch/navigate';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {lockBossScreen} from '@lib/exterayondBossLock';
import useFolders from '@stores/folders';
import getPeerTitle from '@components/wrappers/getPeerTitle';
import {toastNew} from '@components/toast';
import {IS_CALL_SUPPORTED} from '@lib/exterayondCommandPaletteEnv';
import I18n from '@lib/langPack';

export type PaletteCategory = 'all' | 'chats' | 'folders' | 'settings' | 'commands';

export interface PaletteItem {
  id: string;
  category: Exclude<PaletteCategory, 'all'>;
  title: string;
  subtitle?: string;
  icon: Icon;
  shortcut?: string;
  badge?: string;
  score: number;
  matches: number[];
  peerId?: PeerId;
  run: (options?: {shiftKey?: boolean}) => void | Promise<void>;
}

const MRU_STORAGE_KEY = 'exterayond_palette_mru';
const MRU_LIMIT = 20;

export function parsePaletteQuery(raw: string): {category: PaletteCategory; query: string} {
  const trimmed = raw.trimStart();
  if(trimmed.startsWith('@')) return {category: 'chats', query: trimmed.slice(1).trim()};
  if(trimmed.startsWith('#')) return {category: 'folders', query: trimmed.slice(1).trim()};
  if(trimmed.startsWith(',')) return {category: 'settings', query: trimmed.slice(1).trim()};
  if(trimmed.startsWith('>')) return {category: 'commands', query: trimmed.slice(1).trim()};
  return {category: 'all', query: trimmed.trim()};
}

export function fuzzyMatch(query: string, target: string): {score: number; matches: number[]} | undefined {
  if(!query) return {score: 0, matches: []};
  const q = query.toLowerCase();
  const t = target.toLowerCase();

  // Exact substring bonus
  const exactIndex = t.indexOf(q);
  if(exactIndex !== -1) {
    const matches: number[] = [];
    for(let i = 0; i < q.length; i++) matches.push(exactIndex + i);
    const wordStart = exactIndex === 0 || /[\s/_-]/.test(t[exactIndex - 1]);
    return {score: 120 + (wordStart ? 40 : 0) - exactIndex * 0.5, matches};
  }

  let qi = 0;
  let score = 0;
  let consecutive = 0;
  const matches: number[] = [];
  for(let ti = 0; ti < t.length && qi < q.length; ti++) {
    if(t[ti] === q[qi]) {
      matches.push(ti);
      consecutive++;
      const wordStart = ti === 0 || /[\s/_-]/.test(t[ti - 1]);
      score += 10 + consecutive * 6 + (wordStart ? 18 : 0);
      qi++;
    } else {
      consecutive = 0;
    }
  }

  if(qi < q.length) return undefined;
  return {score: score - t.length * 0.1, matches};
}

function readMru(): string[] {
  try {
    const raw = globalThis.localStorage?.getItem(MRU_STORAGE_KEY);
    if(!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch{
    return [];
  }
}

export function recordPaletteMru(id: string): void {
  try {
    const next = [id, ...readMru().filter((x) => x !== id)].slice(0, MRU_LIMIT);
    globalThis.localStorage?.setItem(MRU_STORAGE_KEY, JSON.stringify(next));
  } catch{}
}

function mruBoost(id: string, mru: string[]): number {
  const index = mru.indexOf(id);
  return index === -1 ? 0 : (MRU_LIMIT - index) * 4;
}

async function openExterayondTab(tabKey: 'AppExterayondTab' | 'AppExterayondAyuMomentsTab' | 'AppExterayondAppearanceTab' | 'AppExterayondGeneralTab' | 'AppExterayondOtherTab'): Promise<void> {
  const sidebarLeft = hotReloadGuard.appSidebarLeft;
  const TabClass = hotReloadGuard.tabs?.[tabKey];
  if(!sidebarLeft || !TabClass) return;
  const existing = sidebarLeft.getTab(TabClass);
  const tab = existing || sidebarLeft.createTab(TabClass);
  if(!existing) await tab.open();
}

async function openSettingsItem(item: SettingsSearchItem): Promise<void> {
  const sidebarLeft = hotReloadGuard.appSidebarLeft;
  const SettingsTab = hotReloadGuard.tabs?.AppSettingsTab;
  if(!sidebarLeft || !SettingsTab) return;
  const opened = sidebarLeft.getTab(SettingsTab);
  const settingsTab = opened || sidebarLeft.createTab(SettingsTab);
  if(!opened) await settingsTab.open();
  await openSettingsSection(item.sectionId, item.anchorLangKey, settingsTab, item.kind === 'menu');
}

export type CommandPaletteExtraCommand = {
  id: string;
  title: string;
  subtitle?: string;
  icon: Icon;
  shortcut?: string;
  keywords?: string;
  run: () => void | Promise<void>;
};

const extraCommands: CommandPaletteExtraCommand[] = [];

export function registerPaletteCommand(command: CommandPaletteExtraCommand): void {
  const idx = extraCommands.findIndex((c) => c.id === command.id);
  if(idx >= 0) extraCommands[idx] = command;
  else extraCommands.push(command);
}

let customSplitViewOpener: ((peerId: PeerId) => void | Promise<void>) | undefined;

export function registerPaletteSplitViewOpener(fn: (peerId: PeerId) => void | Promise<void>): void {
  customSplitViewOpener = fn;
}

export async function getCommandItems(query: string, mru: string[]): Promise<PaletteItem[]> {
  const ghostActive = isExterayondGhostModeActive();
  const isNight = themeController.isNight();
  const currentAccount = getCurrentAccount();

  const defs: CommandPaletteExtraCommand[] = [
    {
      id: 'cmd:ghost-mode',
      title: ghostActive ? I18n.format('Exterayond.Palette.Cmd.GhostOff', true) : I18n.format('Exterayond.Palette.Cmd.GhostOn', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'eyecross',
      keywords: 'ghost invisible stealth privacy',
      run: () => {
        setExterayondGhostMode(!ghostActive);
      }
    },
    {
      id: 'cmd:toggle-theme',
      title: isNight ? I18n.format('Exterayond.Palette.Cmd.LightTheme', true) : I18n.format('Exterayond.Palette.Cmd.DarkTheme', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'appearance_filled',
      keywords: 'theme dark light night day mode',
      run: () => {
        void setAppSettings('theme', isNight ? 'day' : 'night');
      }
    },
    {
      id: 'cmd:privacy-tab-title',
      title: exterayondSettings.OEDesktopPrivacyTabTitle ?
        I18n.format('Exterayond.Palette.Cmd.PrivacyTitleOff', true) :
        I18n.format('Exterayond.Palette.Cmd.PrivacyTitleOn', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'shield',
      keywords: 'privacy tab title work safe disguise boss',
      run: () => {
        setExterayondSetting('OEDesktopPrivacyTabTitle', !exterayondSettings.OEDesktopPrivacyTabTitle);
      }
    },
    {
      id: 'cmd:compact-density',
      title: exterayondSettings.OEDesktopCompactDensity ?
        I18n.format('Exterayond.Palette.Cmd.CompactOff', true) :
        I18n.format('Exterayond.Palette.Cmd.CompactOn', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'settings',
      keywords: 'compact density layout desktop spacing',
      run: () => {
        setExterayondSetting('OEDesktopCompactDensity', !exterayondSettings.OEDesktopCompactDensity);
      }
    },
    {
      id: 'cmd:boss-lock',
      title: I18n.format('Exterayond.Palette.Cmd.BossLock', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'lock_filled',
      shortcut: 'Ctrl+Shift+L',
      keywords: 'lock boss key privacy screen blur',
      run: () => lockBossScreen()
    },
    {
      id: 'cmd:client-pip',
      title: I18n.format('Exterayond.Palette.Cmd.ClientPip', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'pip',
      keywords: 'pip picture in picture popout floating window',
      run: async() => {
        const {default: openClientPip} = await import('@components/clientPip');
        void openClientPip();
      }
    },
    {
      id: 'cmd:music-pip',
      title: I18n.format('Exterayond.MusicPip.Open', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'pip_enter',
      keywords: 'music player pip mini popout audio floating',
      run: async() => {
        const {default: openMusicPip} = await import('@components/exterayondMusicPip');
        void openMusicPip();
      }
    },
    {
      id: 'cmd:user-css',
      title: I18n.format('Exterayond.UserCss.Title', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'monospace',
      keywords: 'css user.css theme style custom editor',
      run: async() => {
        const {default: showUserCss} = await import('@components/popups/exterayondUserCss');
        showUserCss();
      }
    },
    {
      id: 'cmd:open-exterayond',
      title: I18n.format('Exterayond.Palette.Cmd.OpenSettings', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'settings_filled',
      keywords: 'exterayond exteraless preferences hub settings',
      run: () => openExterayondTab('AppExterayondTab')
    },
    {
      id: 'cmd:open-ayu',
      title: I18n.format('Exterayond.Ayu', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'archive',
      keywords: 'ayu ayumoments deleted edited history',
      run: () => openExterayondTab('AppExterayondAyuMomentsTab')
    },
    {
      id: 'cmd:open-cloud',
      title: I18n.format('Exterayond.Cloud.Title', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'cloud',
      keywords: 'cloud sync backup restore',
      run: async() => {
        const {default: showCloud} = await import('@components/popups/exterayondCloud');
        showCloud();
      }
    },
    {
      id: 'cmd:check-updates',
      title: I18n.format('Exterayond.Updates', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'download',
      keywords: 'update version check release',
      run: async() => {
        const {default: showUpdates} = await import('@components/popups/exterayondUpdates');
        showUpdates();
      }
    },
    {
      id: 'cmd:export-chat',
      title: I18n.format('Exterayond.Export.Title', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'folder_download',
      keywords: 'export backup markdown json html history chat ayu',
      run: async() => {
        const {default: showExport} = await import('@components/popups/exterayondExport');
        showExport({initialScope: 'chat'});
      }
    },
    {
      id: 'cmd:call-diagnostics',
      title: I18n.format('Exterayond.Calls.Diagnostics', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'phone',
      keywords: 'call webrtc mic camera audio video diagnostics test opus dred',
      run: async() => {
        const {default: showDiagnostics} = await import('@components/popups/exterayondCallDiagnostics');
        showDiagnostics();
      }
    },
    {
      id: 'cmd:ai-assistant',
      title: I18n.format('Exterayond.Ai.Assistant.Title', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'ai_star1',
      keywords: 'ai assistant rewrite grammar translate tone prompt llm openai ollama',
      run: async() => {
        const {default: showAiAssistant} = await import('@components/popups/exterayondAiAssistant');
        showAiAssistant();
      }
    },
    {
      id: 'cmd:ai-summarize-chat',
      title: I18n.format('Exterayond.Ai.Cmd.SummarizeChat', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'ai_letters',
      keywords: 'ai summarize summary chat messages tldr recap',
      run: async() => {
        const {default: showAiAssistant} = await import('@components/popups/exterayondAiAssistant');
        showAiAssistant({initialMode: 'summarize', autoRun: true});
      }
    },
    {
      id: 'cmd:ai-settings',
      title: I18n.format('Exterayond.Ai.Settings.Title', true),
      subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
      icon: 'ai_style_tone',
      keywords: 'ai settings api key model base url provider openai openrouter groq ollama',
      run: async() => {
        const {default: showAiSettings} = await import('@components/popups/exterayondAiSettings');
        showAiSettings();
      }
    },
    ...extraCommands
  ];

  // Add signed-in account switch commands
  for(const slot of [1, 2, 3, 4] as ActiveAccountNumber[]) {
    if(slot === currentAccount) continue;
    try {
      const data = await AccountController.get(slot);
      if(!AccountController.isSignedIn(data)) continue;
      const name = [data.firstName, data.lastName].filter(Boolean).join(' ') || `Account ${slot}`;
      defs.push({
        id: `cmd:account-${slot}`,
        title: I18n.format('Exterayond.Palette.Cmd.SwitchAccount', true, [slot, name]),
        subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
        icon: 'account_filled',
        shortcut: `Alt+${slot}`,
        keywords: `account switch ${slot} ${name}`,
        run: async() => {
          const {default: switchAccount} = await import('@lib/accounts/switchAccount');
          void switchAccount(slot);
        }
      });
    } catch{}
  }

  if(IS_CALL_SUPPORTED) {
    const activePeerId = hotReloadGuard.appImManager?.chat?.peerId;
    if(activePeerId && activePeerId.isUser() && activePeerId !== rootScope.myId) {
      defs.push({
        id: 'cmd:call-voice-current',
        title: I18n.format('Exterayond.Palette.Cmd.VoiceCallCurrent', true),
        subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
        icon: 'phone',
        keywords: 'call voice audio phone current chat',
        run: () => {
          void hotReloadGuard.appImManager.callUser(activePeerId.toUserId(), 'voice');
        }
      });
      defs.push({
        id: 'cmd:call-video-current',
        title: I18n.format('Exterayond.Palette.Cmd.VideoCallCurrent', true),
        subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
        icon: 'videocamera',
        keywords: 'call video camera current chat',
        run: () => {
          void hotReloadGuard.appImManager.callUser(activePeerId.toUserId(), 'video');
        }
      });
    }
  }

  const out: PaletteItem[] = [];
  for(const def of defs) {
    const matchTitle = fuzzyMatch(query, def.title);
    const matchKeys = def.keywords ? fuzzyMatch(query, def.keywords) : undefined;
    const match = matchTitle || (matchKeys ? {score: matchKeys.score * 0.75, matches: []} : undefined);
    if(!match) continue;
    out.push({
      id: def.id,
      category: 'commands',
      title: def.title,
      subtitle: def.subtitle,
      icon: def.icon,
      shortcut: def.shortcut,
      badge: I18n.format('Exterayond.Palette.Badge.Command', true),
      score: match.score + mruBoost(def.id, mru) + (query ? 15 : 5),
      matches: match.matches,
      run: def.run
    });
  }

  return out;
}

export async function getChatItems(query: string, mru: string[]): Promise<PaletteItem[]> {
  const out: PaletteItem[] = [];
  const managers = rootScope.managers ? bindManagersToSession(rootScope.managers) : undefined;
  if(!managers?.dialogsStorage) return out;

  // Always offer Saved Messages
  const savedTitle = I18n.format('SavedMessages', true);
  const savedMatch = fuzzyMatch(query, savedTitle);
  if(savedMatch && rootScope.myId) {
    const id = `chat:${rootScope.myId}`;
    out.push({
      id,
      category: 'chats',
      title: savedTitle,
      subtitle: I18n.format('Exterayond.Palette.Cat.Chats', true),
      icon: 'savedmessages',
      badge: I18n.format('Exterayond.Palette.Badge.Chat', true),
      score: savedMatch.score + mruBoost(id, mru) + (query ? 5 : 8),
      matches: savedMatch.matches,
      peerId: rootScope.myId,
      run: async(options) => {
        if(options?.shiftKey && customSplitViewOpener) {
          await customSplitViewOpener(rootScope.myId);
          return;
        }
        await hotReloadGuard.appImManager.setInnerPeer({peerId: rootScope.myId});
      }
    });
  }

  try {
    const result = await managers.dialogsStorage.getDialogs({
      query: query || '',
      filterId: FOLDER_ID_ALL,
      limit: query ? 20 : 12
    });
    const seen = new Set<PeerId>([rootScope.myId]);
    for(const dialog of result.dialogs) {
      const peerId = dialog.peerId;
      if(!peerId || seen.has(peerId)) continue;
      seen.add(peerId);
      const title = (await getPeerTitle({peerId, plainText: true})) || String(peerId);
      const match = fuzzyMatch(query, title);
      if(query && !match) continue;
      const id = `chat:${peerId}`;
      out.push({
        id,
        category: 'chats',
        title,
        subtitle: peerId.isUser() ? 'User' : 'Chat',
        icon: peerId.isUser() ? 'user' : 'group_filled',
        badge: I18n.format('Exterayond.Palette.Badge.Chat', true),
        score: (match?.score ?? 0) + mruBoost(id, mru) + (query ? 10 : 6),
        matches: match?.matches ?? [],
        peerId,
        run: async(options) => {
          if(options?.shiftKey && customSplitViewOpener) {
            await customSplitViewOpener(peerId);
            return;
          }
          await hotReloadGuard.appImManager.setInnerPeer({peerId});
        }
      });
    }
  } catch{}

  return out;
}

export async function getFolderItems(query: string, mru: string[]): Promise<PaletteItem[]> {
  const out: PaletteItem[] = [];
  const managers = rootScope.managers ? bindManagersToSession(rootScope.managers) : undefined;
  if(!managers?.filtersStorage) return out;

  try {
    const filters = await managers.filtersStorage.getDialogFilters();
    for(const filter of filters) {
      const title = filter.title?.text || I18n.format('FilterAllChats', true);
      const match = fuzzyMatch(query, title);
      if(!match) continue;
      const id = `folder:${filter.id}`;
      out.push({
        id,
        category: 'folders',
        title,
        subtitle: I18n.format('Exterayond.Palette.Cat.Folders', true),
        icon: 'folder',
        badge: I18n.format('Exterayond.Palette.Badge.Folder', true),
        score: match.score + mruBoost(id, mru),
        matches: match.matches,
        run: () => {
          const {getFolderIndex, onClick} = useFolders();
          const idx = getFolderIndex(filter.id);
          if(idx >= 0) onClick()(idx);
          else toastNew({langPackKey: 'Exterayond.Palette.FolderUnavailable'});
        }
      });
    }
  } catch{}

  return out;
}

export function getSettingsItems(query: string, mru: string[]): PaletteItem[] {
  if(!query) return [];
  const results = searchSettings(query).slice(0, 12);
  return results.map((item, index) => {
    const title = getSettingsSearchTitle(item);
    const path = getSettingsSearchPath(item);
    const id = `setting:${item.id}`;
    return {
      id,
      category: 'settings',
      title,
      subtitle: path,
      icon: 'settings',
      badge: I18n.format('Exterayond.Palette.Badge.Setting', true),
      score: 60 - index * 2 + mruBoost(id, mru),
      matches: [] as number[],
      run: () => openSettingsItem(item)
    };
  });
}

export async function queryPalette(raw: string, forcedCategory?: PaletteCategory): Promise<PaletteItem[]> {
  const parsed = parsePaletteQuery(raw);
  const category = forcedCategory && forcedCategory !== 'all' ? forcedCategory : parsed.category;
  const query = parsed.query;
  const mru = readMru();

  const tasks: Promise<PaletteItem[]>[] = [];
  if(category === 'all' || category === 'commands') tasks.push(getCommandItems(query, mru));
  if(category === 'all' || category === 'chats') tasks.push(getChatItems(query, mru));
  if(category === 'all' || category === 'folders') tasks.push(getFolderItems(query, mru));
  if(category === 'all' || category === 'settings') tasks.push(Promise.resolve(getSettingsItems(query, mru)));

  const groups = await Promise.all(tasks);
  return groups
  .flat()
  .sort((a, b) => b.score - a.score)
  .slice(0, 40);
}

let paletteOpen = false;
let paletteCloseFn: (() => void) | undefined;

export function isCommandPaletteOpen(): boolean {
  return paletteOpen;
}

export function markCommandPaletteLifecycle(open: boolean, closeFn?: () => void): void {
  paletteOpen = open;
  paletteCloseFn = closeFn;
}

export async function toggleCommandPalette(initialQuery = ''): Promise<void> {
  if(paletteOpen && paletteCloseFn) {
    paletteCloseFn();
    return;
  }
  const {default: openPalette} = await import('@components/popups/exterayondCommandPalette');
  openPalette({initialQuery});
}
