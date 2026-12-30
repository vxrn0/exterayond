/**
 * Local message bookmarks store (`BookmarksActivity` / `ShowAddToBookmark`).
 *
 * Persisted strictly in `localStorage` under `exterayond_bookmarks` (capped at
 * 500 entries). Never uploads or mutates Telegram server state.
 */

export interface BookmarkedMessage {
  peerId: PeerId;
  mid: number;
  savedAt: number;
  messageDate: number;
  title: string;
  snippet: string;
}

const STORAGE_KEY = 'exterayond_bookmarks';
const MAX_BOOKMARKS = 500;

const readAll = (): BookmarkedMessage[] => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if(!raw) return [];
    const parsed = JSON.parse(raw);
    if(!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is BookmarkedMessage =>
      !!item &&
      typeof item === 'object' &&
      typeof item.mid === 'number' &&
      (typeof item.peerId === 'number' || typeof item.peerId === 'string')
    );
  } catch{
    return [];
  }
};

const writeAll = (items: BookmarkedMessage[]): void => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_BOOKMARKS)));
  } catch{}
};

export const listBookmarks = (): BookmarkedMessage[] =>
  readAll().sort((a, b) => b.savedAt - a.savedAt);

export const isBookmarked = (peerId: PeerId, mid: number): boolean =>
  readAll().some((item) => String(item.peerId) === String(peerId) && item.mid === mid);

export const removeBookmark = (peerId: PeerId, mid: number): boolean => {
  const existing = readAll();
  const next = existing.filter((item) => !(String(item.peerId) === String(peerId) && item.mid === mid));
  if(next.length === existing.length) return false;
  writeAll(next);
  return true;
};

export const toggleBookmark = (entry: Omit<BookmarkedMessage, 'savedAt'>): boolean => {
  if(isBookmarked(entry.peerId, entry.mid)) {
    removeBookmark(entry.peerId, entry.mid);
    return false;
  }
  const existing = readAll().filter((item) =>
    !(String(item.peerId) === String(entry.peerId) && item.mid === entry.mid)
  );
  const next: BookmarkedMessage = {
    ...entry,
    snippet: entry.snippet.slice(0, 280),
    savedAt: Date.now()
  };
  writeAll([next, ...existing]);
  return true;
};

export const clearBookmarks = (): void => {
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch{}
};
