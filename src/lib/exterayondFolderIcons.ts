import {createSignal} from 'solid-js';

/**
 * Local Premium Folder Icons: stores a lightweight `filterId -> emoji/icon`
 * map in localStorage so non-Premium users can assign local custom emoji
 * badges on folder tabs and the vertical folders rail.
 */

const STORAGE_KEY = 'exterayond-local-folder-icons';

type LocalFolderIconsMap = Record<string, string>;

const readStorage = (): LocalFolderIconsMap => {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if(!raw) return {};
    const parsed = JSON.parse(raw);
    if(!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: LocalFolderIconsMap = {};
    for(const [k, v] of Object.entries(parsed)) {
      if(typeof v === 'string' && v.trim()) {
        out[k] = v.trim();
      }
    }
    return out;
  } catch{
    return {};
  }
};

const writeStorage = (map: LocalFolderIconsMap) => {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch{
    // * blocked or full localStorage keeps the in-memory copy
  }
};

const [folderIconsMap, setFolderIconsMap] = createSignal<LocalFolderIconsMap>(readStorage());

export const getLocalFolderIcon = (filterId: number): string | undefined => {
  return folderIconsMap()[String(filterId)];
};

export const getAllLocalFolderIcons = (): Readonly<LocalFolderIconsMap> => folderIconsMap();

export const setLocalFolderIcon = (filterId: number, emoji: string) => {
  const trimmed = emoji.trim();
  const next = {...folderIconsMap()};
  if(trimmed) {
    next[String(filterId)] = trimmed;
  } else {
    delete next[String(filterId)];
  }
  setFolderIconsMap(next);
  writeStorage(next);
};

export const clearLocalFolderIcons = () => {
  setFolderIconsMap({});
  try {
    globalThis.localStorage?.removeItem(STORAGE_KEY);
  } catch{
    writeStorage({});
  }
};

if(import.meta.hot) import.meta.hot.accept();
