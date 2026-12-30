import {FOLDER_ID_ALL} from '@appManagers/constants';
import type {Chat, Dialog, Message, MessageMedia} from '@layer';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import rootScope from '@lib/rootScope';
import {exterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';

/**
 * Channel Feed aggregator & category manager (`FEED-01..06`, `THEME-03`).
 *
 * Pure browser-side stream across subscribed broadcast channels — zero extra
 * backend. Never marks channels as read automatically while browsing so Ghost
 * Mode remains strictly respected.
 */

export interface FeedCategory {
  id: string;
  name: string;
  peerIds: string[];
}

export interface FeedChannelInfo {
  peerId: PeerId;
  title: string;
  username?: string;
  unreadCount: number;
  readInboxMaxId: number;
  topMessageDate: number;
  excluded: boolean;
}

export type FeedMediaKind = 'photo' | 'video' | 'document' | 'poll' | 'audio' | 'voice' | 'sticker';

export interface FeedPost {
  peerId: PeerId;
  mid: number;
  date: number;
  channelTitle: string;
  channelUsername?: string;
  text: string;
  mediaKind?: FeedMediaKind;
  views?: number;
  unread: boolean;
  pinned?: boolean;
}

export interface FeedUnreadSummary {
  channels: number;
  messages: number;
}

export const FEED_FILTER_ALL = 'all';
export const FEED_FILTER_UNREAD = 'unread';

const MAX_CATEGORIES = 24;
const DEFAULT_MAX_CHANNELS = 30;
const DEFAULT_LIMIT_PER_CHANNEL = 8;
const FETCH_CONCURRENCY = 4;

export const parseFeedCategories = (raw = exterayondSettings.OEFeedCategories): FeedCategory[] => {
  if(!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if(!Array.isArray(parsed)) return [];
    const out: FeedCategory[] = [];
    for(const item of parsed) {
      if(!item || typeof item !== 'object') continue;
      const id = typeof item.id === 'string' ? item.id.trim() : '';
      const name = typeof item.name === 'string' ? item.name.trim().slice(0, 32) : '';
      if(!id || !name) continue;
      const peerIds: string[] = Array.isArray(item.peerIds) ?
        item.peerIds.filter((p: unknown): p is string => typeof p === 'string' && /^-?\d+$/.test(p)) :
        [];
      out.push({id, name, peerIds: [...new Set<string>(peerIds)]});
      if(out.length >= MAX_CATEGORIES) break;
    }
    return out;
  } catch{
    return [];
  }
};

export const saveFeedCategories = (categories: FeedCategory[]): void => {
  const clean = categories.slice(0, MAX_CATEGORIES).map((cat) => ({
    id: cat.id,
    name: cat.name.trim().slice(0, 32),
    peerIds: [...new Set(cat.peerIds)]
  }));
  setExterayondSetting('OEFeedCategories', clean.length ? JSON.stringify(clean) : '');
};

export const createFeedCategory = (name: string): FeedCategory | null => {
  const trimmed = name.trim().slice(0, 32);
  if(!trimmed) return null;
  const existing = parseFeedCategories();
  if(existing.length >= MAX_CATEGORIES) return null;
  const id = `cat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const next: FeedCategory = {id, name: trimmed, peerIds: []};
  saveFeedCategories([...existing, next]);
  return next;
};

export const renameFeedCategory = (id: string, name: string): boolean => {
  const trimmed = name.trim().slice(0, 32);
  if(!trimmed) return false;
  const existing = parseFeedCategories();
  const target = existing.find((cat) => cat.id === id);
  if(!target) return false;
  target.name = trimmed;
  saveFeedCategories(existing);
  return true;
};

export const deleteFeedCategory = (id: string): boolean => {
  const existing = parseFeedCategories();
  const next = existing.filter((cat) => cat.id !== id);
  if(next.length === existing.length) return false;
  saveFeedCategories(next);
  return true;
};

export const togglePeerInCategory = (categoryId: string, peerId: PeerId): boolean => {
  const key = String(peerId);
  const existing = parseFeedCategories();
  const target = existing.find((cat) => cat.id === categoryId);
  if(!target) return false;
  const idx = target.peerIds.indexOf(key);
  let added = false;
  if(idx >= 0) {
    target.peerIds.splice(idx, 1);
  } else {
    target.peerIds.push(key);
    added = true;
  }
  saveFeedCategories(existing);
  return added;
};

export const getExcludedFeedPeers = (raw = exterayondSettings.OEFeedExcludedPeers): Set<string> => {
  const out = new Set<string>();
  if(!raw) return out;
  for(const part of raw.split(',')) {
    const trimmed = part.trim();
    if(trimmed && /^-?\d+$/.test(trimmed)) {
      out.add(trimmed);
    }
  }
  return out;
};

export const toggleExcludeFeedPeer = (peerId: PeerId): boolean => {
  const key = String(peerId);
  const excluded = getExcludedFeedPeers();
  let nowExcluded: boolean;
  if(excluded.has(key)) {
    excluded.delete(key);
    nowExcluded = false;
  } else {
    excluded.add(key);
    nowExcluded = true;
  }
  setExterayondSetting('OEFeedExcludedPeers', [...excluded].join(','));
  return nowExcluded;
};

const detectMediaKind = (media?: MessageMedia): FeedMediaKind | undefined => {
  if(!media) return undefined;
  if(media._ === 'messageMediaPhoto') return 'photo';
  if(media._ === 'messageMediaPoll') return 'poll';
  if(media._ === 'messageMediaDocument' && media.document && media.document._ === 'document') {
    const attrs = media.document.attributes || [];
    for(const attr of attrs) {
      if(attr._ === 'documentAttributeSticker') return 'sticker';
      if(attr._ === 'documentAttributeVideo') return 'video';
      if(attr._ === 'documentAttributeAudio') return attr.pFlags?.voice ? 'voice' : 'audio';
    }
    return 'document';
  }
  return undefined;
};

const isBroadcastChannel = (peer: Chat | undefined): peer is Chat.channel => {
  if(!peer || peer._ !== 'channel') return false;
  if(!peer.pFlags?.broadcast) return false;
  if(peer.pFlags?.left) return false;
  return true;
};

const getDialogDate = (dialog: Dialog.dialog, fallbackMsg?: Message.message | Message.messageService): number => {
  if(fallbackMsg && 'date' in fallbackMsg && typeof fallbackMsg.date === 'number') {
    return fallbackMsg.date;
  }
  return (dialog as {index_0?: number}).index_0 || 0;
};

export const loadFeedChannels = async(limit = 200): Promise<FeedChannelInfo[]> => {
  const managers = bindManagersToSession(rootScope.managers);
  const excluded = getExcludedFeedPeers();
  const result = await managers.dialogsStorage.getDialogs({
    filterId: FOLDER_ID_ALL,
    limit
  });

  const channels: FeedChannelInfo[] = [];
  for(const dialog of result.dialogs) {
    if(dialog._ !== 'dialog') continue;
    const peerId = dialog.peerId;
    if(!peerId || !peerId.isAnyChat()) continue;
    const peer = await managers.appPeersManager.getPeer(peerId) as Chat | undefined;
    if(!isBroadcastChannel(peer)) continue;
    const topMsg = dialog.top_message ?
      await managers.appMessagesManager.getMessageByPeer(peerId, dialog.top_message) as Message.message | Message.messageService | undefined :
      undefined;
    channels.push({
      peerId,
      title: peer.title || String(peerId),
      username: peer.username || peer.usernames?.[0]?.username,
      unreadCount: dialog.unread_count || 0,
      readInboxMaxId: dialog.read_inbox_max_id || 0,
      topMessageDate: getDialogDate(dialog, topMsg),
      excluded: excluded.has(String(peerId))
    });
  }

  channels.sort((a, b) => b.topMessageDate - a.topMessageDate);
  return channels;
};

export const getFeedUnreadSummary = async(): Promise<FeedUnreadSummary> => {
  try {
    const channels = await loadFeedChannels(150);
    let unreadChannels = 0;
    let unreadMessages = 0;
    for(const ch of channels) {
      if(ch.excluded || ch.unreadCount <= 0) continue;
      unreadChannels++;
      unreadMessages += ch.unreadCount;
    }
    return {channels: unreadChannels, messages: unreadMessages};
  } catch{
    return {channels: 0, messages: 0};
  }
};

export interface LoadFeedPostsOptions {
  filter?: string;
  maxChannels?: number;
  limitPerChannel?: number;
  signal?: AbortSignal;
}

export interface LoadFeedPostsResult {
  posts: FeedPost[];
  channels: FeedChannelInfo[];
  unreadSummary: FeedUnreadSummary;
}

export const loadFeedPosts = async(options: LoadFeedPostsOptions = {}): Promise<LoadFeedPostsResult> => {
  const managers = bindManagersToSession(rootScope.managers);
  const filter = options.filter || FEED_FILTER_ALL;
  const maxChannels = options.maxChannels ?? DEFAULT_MAX_CHANNELS;
  const limitPerChannel = options.limitPerChannel ?? DEFAULT_LIMIT_PER_CHANNEL;

  const allChannels = await loadFeedChannels(200);
  const unreadSummary: FeedUnreadSummary = {channels: 0, messages: 0};
  for(const ch of allChannels) {
    if(!ch.excluded && ch.unreadCount > 0) {
      unreadSummary.channels++;
      unreadSummary.messages += ch.unreadCount;
    }
  }

  let selectedChannels = allChannels.filter((ch) => !ch.excluded);
  if(filter === FEED_FILTER_UNREAD) {
    selectedChannels = selectedChannels.filter((ch) => ch.unreadCount > 0);
  } else if(filter !== FEED_FILTER_ALL) {
    const category = parseFeedCategories().find((cat) => cat.id === filter);
    const allowed = new Set(category?.peerIds ?? []);
    selectedChannels = selectedChannels.filter((ch) => allowed.has(String(ch.peerId)));
  }

  const targetChannels = selectedChannels.slice(0, maxChannels);
  const collected: FeedPost[] = [];

  for(let i = 0; i < targetChannels.length; i += FETCH_CONCURRENCY) {
    if(options.signal?.aborted) break;
    const chunk = targetChannels.slice(i, i + FETCH_CONCURRENCY);
    await Promise.all(chunk.map(async(ch) => {
      try {
        const res = await managers.appMessagesManager.getHistory({
          peerId: ch.peerId,
          offsetId: 0,
          limit: limitPerChannel,
          backLimit: 0
        });
        const ids = res.history || [];
        for(const mid of ids) {
          const msg = await managers.appMessagesManager.getMessageByPeer(ch.peerId, mid) as Message.message | Message.messageService | undefined;
          if(!msg || msg._ !== 'message') continue;
          const unread = mid > ch.readInboxMaxId;
          if(filter === FEED_FILTER_UNREAD && !unread) continue;
          const text = (msg.message || '').trim();
          const mediaKind = detectMediaKind(msg.media);
          if(!text && !mediaKind) continue;
          collected.push({
            peerId: ch.peerId,
            mid,
            date: msg.date || 0,
            channelTitle: ch.title,
            channelUsername: ch.username,
            text,
            mediaKind,
            views: msg.views,
            unread,
            pinned: !!msg.pFlags?.pinned
          });
        }
      } catch{
        // Ignore individual channel fetch errors so the rest of the feed still renders.
      }
    }));
  }

  collected.sort((a, b) => b.date - a.date || b.mid - a.mid);
  return {
    posts: collected,
    channels: allChannels,
    unreadSummary
  };
};

export const markFeedChannelsRead = async(peerIds: PeerId[]): Promise<void> => {
  const managers = bindManagersToSession(rootScope.managers);
  const unique = [...new Set(peerIds)];
  for(let i = 0; i < unique.length; i += FETCH_CONCURRENCY) {
    const chunk = unique.slice(i, i + FETCH_CONCURRENCY);
    await Promise.all(chunk.map(async(peerId) => {
      try {
        const history = await managers.appMessagesManager.getHistory({
          peerId,
          offsetId: 0,
          limit: 1,
          backLimit: 0
        });
        const maxId = history.history?.[0];
        if(maxId) {
          await managers.appMessagesManager.readHistory({peerId, maxId});
        }
      } catch{
        // Skip channels that fail to mark read.
      }
    }));
  }
};
