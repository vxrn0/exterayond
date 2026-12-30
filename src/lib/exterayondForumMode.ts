import {createSignal} from 'solid-js';

/**
 * Per-forum view modes:
 * 0 = Topics (stock Web K forum tab)
 * 1 = Messages (stock `view_forum_as_messages`)
 * 3 = Sidebar (compact left topic sidebar inside the forum chat)
 */
export const FORUM_MODE_TOPICS = 0;
export const FORUM_MODE_MESSAGES = 1;
export const FORUM_MODE_SIDEBAR = 3;

export type ForumViewMode =
  | typeof FORUM_MODE_TOPICS
  | typeof FORUM_MODE_MESSAGES
  | typeof FORUM_MODE_SIDEBAR;

const STORAGE_KEY = 'exterayond-forum-modes';

type ForumModeMap = Record<string, ForumViewMode>;

const readStorage = (): ForumModeMap => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if(!raw) return {};
    const parsed = JSON.parse(raw);
    if(!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: ForumModeMap = {};
    for(const [k, v] of Object.entries(parsed)) {
      if(v === FORUM_MODE_SIDEBAR || v === FORUM_MODE_TOPICS || v === FORUM_MODE_MESSAGES) {
        out[k] = v;
      }
    }
    return out;
  } catch{
    return {};
  }
};

const writeStorage = (map: ForumModeMap) => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch{
    // * blocked or full localStorage keeps the in-memory copy
  }
};

const [forumModes, setForumModes] = createSignal<ForumModeMap>(readStorage());

export const getForumViewMode = (peerId: PeerId | undefined): ForumViewMode => {
  if(!peerId) return FORUM_MODE_TOPICS;
  return forumModes()[String(peerId)] ?? FORUM_MODE_TOPICS;
};

export const isForumSidebarMode = (peerId: PeerId | undefined): boolean => {
  return getForumViewMode(peerId) === FORUM_MODE_SIDEBAR;
};

export const setForumViewMode = (peerId: PeerId, mode: ForumViewMode) => {
  const next = {...forumModes()};
  if(mode === FORUM_MODE_TOPICS) {
    delete next[String(peerId)];
  } else {
    next[String(peerId)] = mode;
  }
  setForumModes(next);
  writeStorage(next);
};

if(import.meta.hot) import.meta.hot.accept();
