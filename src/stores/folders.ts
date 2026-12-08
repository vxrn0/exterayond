import {createEffect, createMemo, createRoot, createSignal, untrack} from 'solid-js';
import {createStore, reconcile} from 'solid-js/store';
import indexOfAndSplice from '@helpers/array/indexOfAndSplice';
import rootScope from '@lib/rootScope';
import {FOLDER_ID_ALL, FOLDER_ID_ARCHIVE, REAL_FOLDERS} from '@appManagers/constants';
import type {MyDialogFilter} from '@lib/storages/filters';
import type {ReadingManagers} from '@lib/managers';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import {clampExterayondSetting, exterayondSettings} from '@stores/exterayondSettings';

export type StoredFolder = {
  id: number,
  notifications?: {
    count: number,
    muted: boolean
  },
  chatsCount: number | null,
  filter: MyDialogFilter
};

async function getNotificationCountForFilter(filterId: number, managers: ReadingManagers) {
  const {
    unreadUnmutedCount,
    unreadCount,
    unreadMentionsCount
  } = await managers.dialogsStorage.getFolderUnreadCount(filterId);

  // * exteraless IgnoreUnreadCount (Android NaConfig): the only counter
  // * readers in the Android source turn the tab counters off at 2
  // * (`DialogsActivity.getTabCounter`) and otherwise read the filter's own
  // * count; "All chats" (0) counts muted chats too, "except muted" (1, the
  // * effective default) is the stock behavior — the All tab keeps Web K's
  // * unmuted count.
  const mode = clampExterayondSetting('IgnoreUnreadCount', exterayondSettings.IgnoreUnreadCount);
  if(mode === 2) {
    return {count: 0, muted: false};
  }

  return {
    count: mode === 0 || filterId !== FOLDER_ID_ALL ? unreadCount : unreadUnmutedCount,
    muted: !unreadUnmutedCount && !!unreadCount && !unreadMentionsCount
  };
}

const isAllTabHidden = () => clampExterayondSetting('HideAllTab', exterayondSettings.HideAllTab) === true;

/**
 * exteraless HideAllTab (Android NekoConfig.hideAllTab): the tab bar drops the
 * "All chats" tab while real folders remain, like Android's FilterTabsView not
 * adding the default tab. The filter lives on the shared folderItems list —
 * the horizontal tab bar, the folder rail and every index-based click path
 * (tab clicks, swipes, the back-stack pop) read the same array, so their
 * indexes stay aligned.
 */
const visibleFolderItems = (items: StoredFolder[]) => {
  if(!isAllTabHidden()) return items;
  const real = items.filter((item) => item.id !== FOLDER_ID_ALL);
  return real.length ? real : items;
};
const useFoldersStore = createRoot(() => {
  const [selectedFolderId, _setSelectedFolderId] = createSignal<number>(FOLDER_ID_ALL);
  const [folderItems, setFolderItems] = createStore<StoredFolder[]>([]);
  // * a tab is picked by its place in the row, not by its folder's id
  const getFolderIndex = (folderId: number) => folderItems.findIndex((item) => item.id === folderId);
  const selectedFolderIndex = createMemo(() => getFolderIndex(selectedFolderId()));

  let setSelectedFolderId: (index: number, dontAnimate?: boolean) => any;
  const [onClick, setOnClick] = createSignal<typeof setSelectedFolderId>();

  createEffect(() => {
    setSelectedFolderId = onClick();
  });

  // * a folder joined by a link is opened once it has a tab - whichever read puts it there - unless it is gone first
  const [joinedFolderId, setJoinedFolderId] = createSignal<number>();
  createEffect(() => {
    const folderId = joinedFolderId();
    const index = folderId === undefined ? -1 : getFolderIndex(folderId);
    if(index === -1) {
      return;
    }

    setJoinedFolderId(undefined);
    untrack(() => setSelectedFolderId(index));
  });

  const forgetJoinedFolder = (folderId: number) => {
    if(untrack(joinedFolderId) === folderId) {
      setJoinedFolderId(undefined);
    }
  };

  // * the folders' events come in bursts - a reload is updates, removals and an order at once - while what a tab
  // * shows of a folder is read from the worker in between. So what comes back is written onto the tabs as they are
  // * then, never onto a copy taken before the read, and only while it is still the latest word on its folder:
  // * every event of a folder, and a hydration, marks it, and what was asked for before its last mark is dropped
  let lastMark = 0;
  const marks = new Map<number, number>();
  const markFolder = (folderId: number) => {
    const mark = ++lastMark;
    marks.set(folderId, mark);
    return mark;
  };

  const isLatestMark = (folderId: number, mark: number) => marks.get(folderId) === mark;

  // * the folders' order as the events have left it, taken as they come - with a place for a folder still being
  // * read. A new folder is the last one until an order says otherwise, as the worker places it
  let order: number[] = [];
  const sortByOrder = (items: StoredFolder[]) => {
    return items.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  };

  function updateFolderItem(folderId: number, payload: Partial<StoredFolder>) {
    const idx = getFolderIndex(folderId);
    if(idx === -1) {
      return;
    }

    const folderItem = folderItems[idx];
    setFolderItems(idx, reconcile({...folderItem, ...payload}));
  }

  async function updateFolderNotifications(folderId: number) {
    const mark = marks.get(folderId);
    const notifications = await getNotificationCountForFilter(folderId, rootScope.managers);
    if(isLatestMark(folderId, mark)) {
      updateFolderItem(folderId, {notifications});
    }
  }

  function updateAllFolderNotifications() {
    for(const folderItem of folderItems) {
      if(!folderItem.id) continue;
      updateFolderNotifications(folderItem.id);
    }
  }

  async function makeFolderItemPayload(filter: MyDialogFilter): Promise<StoredFolder> {
    const [notifications, folder] = await Promise.all([
      getNotificationCountForFilter(filter.id, rootScope.managers),
      rootScope.managers.dialogsStorage.getFolder(filter.id)
    ]);

    return {
      id: filter.id,
      notifications: notifications,
      chatsCount: folder?.dialogs?.length || 0,
      filter
    };
  }

  async function updateOrAddFolder(filter: MyDialogFilter) {
    const mark = markFolder(filter.id);
    if(!order.includes(filter.id)) {
      order.push(filter.id);
    }

    const payload = await makeFolderItemPayload(filter);
    if(!isLatestMark(filter.id, mark)) {
      return;
    }

    if(folderItems.some((item) => item.id === filter.id)) {
      updateFolderItem(filter.id, payload);
    } else {
      setFolderItems(visibleFolderItems(sortByOrder([...folderItems, payload])));
    }
  }

  function deleteFolder(filterId: number) {
    // * before anything else: the folder may be on its way in still, and is not to come
    markFolder(filterId);
    indexOfAndSplice(order, filterId);
    forgetJoinedFolder(filterId);

    const items = [...folderItems];
    const existingItemIndex = getFolderIndex(filterId);

    if(existingItemIndex === -1) return;

    items.splice(existingItemIndex, 1);
    const length = items.length;
    setFolderItems(visibleFolderItems(items));

    if(!length && isAllTabHidden()) {
      const managers = bindManagersToSession(rootScope.managers);
      void managers.filtersStorage.getDialogFilters().then((filters) => {
        hydrateFilters(filters).then(() => onClick()?.(0, false));
      });
      return;
    }

    // * only the folder open goes back to All chats: the open tab and its list follow their folder to its new place
    if(untrack(selectedFolderId) === filterId) {
      setSelectedFolderId(0);
    }
  }

  function updateItemsOrder(newOrder: number[]) {
    order = newOrder.filter((folderId) => folderId !== FOLDER_ID_ARCHIVE);
    setFolderItems(visibleFolderItems(sortByOrder([...folderItems])));
  }

  let lastHydrationId = 0;
  let listenersInited = false;
  // * the unread counts a hydration reads are as of its start: the folders whose count changed while it read them
  // * (all of them, for a flush) are read again once it has written
  let changedWhileReading = new Set<number>();
  let allChangedWhileReading = false;
  async function hydrateFilters(filters: MyDialogFilter[]) {
    const hydrationId = ++lastHydrationId;
    changedWhileReading = new Set();
    allChangedWhileReading = false;
    initNotificationListeners();

    const folderFilters = filters
    .filter((filter) => filter.id !== FOLDER_ID_ARCHIVE)
    .sort((a, b) => a.localId - b.localId);

    // * the hydration is the word on every folder known: the ones it has are written, the rest go - each unless an
    // * event of its own comes after
    const marked = folderFilters.map((filter) => markFolder(filter.id));
    const hydratedIds = folderFilters.map((filter) => filter.id);
    const leaving = new Map<number, number>();
    for(const folderId of [...order, ...folderItems.map((item) => item.id)]) {
      if(!hydratedIds.includes(folderId) && !leaving.has(folderId)) {
        leaving.set(folderId, markFolder(folderId));
      }
    }

    order = [...hydratedIds, ...leaving.keys()];

    const items = await Promise.all(folderFilters.map(makeFolderItemPayload));
    if(hydrationId !== lastHydrationId) {
      return;
    }

    const gone = new Set<number>();
    leaving.forEach((mark, folderId) => {
      if(isLatestMark(folderId, mark)) {
        gone.add(folderId);
        indexOfAndSplice(order, folderId);
        forgetJoinedFolder(folderId);
      }
    });

    const nextItems = folderItems.filter((item) => !gone.has(item.id));
    items.forEach((item, idx) => {
      if(!isLatestMark(item.id, marked[idx])) {
        return;
      }

      const existingIdx = nextItems.findIndex((nextItem) => nextItem.id === item.id);
      if(existingIdx === -1) {
        nextItems.push(item);
      } else {
        nextItems[existingIdx] = item;
      }
    });

    setFolderItems(visibleFolderItems(sortByOrder(nextItems)));
    if(!listenersInited) {
      listenersInited = true;
      initListeners();
    }

    if(allChangedWhileReading) {
      folderItems.forEach((item) => updateFolderNotifications(item.id));
    } else {
      changedWhileReading.forEach((folderId) => {
        if(getFolderIndex(folderId) !== -1) updateFolderNotifications(folderId);
      });
    }
  }

  // * the tab goes to another account: these folders are not its, and whatever is still being read for them -
  // * a hydration included - is for the previous account; the lists they open are gone already
  function resetForAccountSwitch() {
    ++lastHydrationId;
    marks.clear();
    order = [];
    setJoinedFolderId(undefined);
    setFolderItems([]);
    _setSelectedFolderId(FOLDER_ID_ALL);
  }

  // * from the first hydration on, and not later than it: the counts it reads are as of its start
  let notificationListenersInited = false;
  function initNotificationListeners() {
    if(notificationListenersInited) return;
    notificationListenersInited = true;

    rootScope.addEventListener('dialog_flush', ({dialog}) => {
      if(!dialog) return;
      allChangedWhileReading = true;
      updateAllFolderNotifications();
    });

    rootScope.addEventListener('folder_unread', (filter) => {
      if(filter.id < 0) return;
      changedWhileReading.add(filter.id);
      updateFolderNotifications(filter.id);
    });
  }

  function initListeners() {
    // * the counter mode is Android's restart-hint setting; the badges here
    // * recompute live instead. updateAllFolderNotifications skips the All
    // * folder's falsy id, so this refreshes every real folder itself
    rootScope.addEventListener('exterayond_settings_updated', ({key}) => {
      if(key === 'IgnoreUnreadCount') {
        for(const folderItem of folderItems) {
          if(folderItem.id === undefined) continue;
          updateFolderNotifications(folderItem.id);
        }

        return;
      }

      // * exteraless HideAllTab: the All tab leaves and joins the bar live.
      // * Hiding moves the selection through the same click path the tab bar
      // * uses, so the open chat list follows it; unhiding rebuilds the list
      // * from the filters like a hydration does
      if(key !== 'HideAllTab') return;

      const items = [...folderItems];
      const filtered = visibleFolderItems(items);
      if(filtered.length !== items.length) {
        setFolderItems(filtered);
        const selected = untrack(selectedFolderId);
        if(!filtered.some((item) => item.id === selected)) {
          onClick()?.(0, false);
        }

        return;
      }

      if(!isAllTabHidden() && !items.some((item) => item.id === FOLDER_ID_ALL)) {
        const managers = bindManagersToSession(rootScope.managers);
        void managers.filtersStorage.getDialogFilters().then((filters) => {
          // * the toggle may have flipped again while the filters were read
          if(!isAllTabHidden()) hydrateFilters(filters);
        });
      }
    });

    const onFilterUpsert = (filter: MyDialogFilter) => {
      if(REAL_FOLDERS.has(filter.id)) return;
      return updateOrAddFolder(filter);
    };

    rootScope.addEventListener('filter_update', onFilterUpsert);
    rootScope.addEventListener('filter_new', onFilterUpsert);

    rootScope.addEventListener('filter_delete', (filter) => {
      deleteFolder(filter.id);
    });

    rootScope.addEventListener('filter_order', (order) => {
      updateItemsOrder(order);
    });

    // * the folder joined came with an event of its own just before, and its tab may still be read then
    rootScope.addEventListener('filter_joined', (filter) => {
      if(filter) {
        setJoinedFolderId(filter.id);
      }
    });

    rootScope.addEventListener('premium_toggle', async(isPremium) => {
      if(isPremium) {
        return;
      }

      const folderId = untrack(selectedFolderId);
      const isFolderAvailable = await rootScope.managers.filtersStorage.isFilterIdAvailable(folderId);
      // * another folder picked meanwhile is the user's choice
      if(!isFolderAvailable && untrack(selectedFolderId) === folderId) {
        if(isAllTabHidden()) {
          onClick()?.(0);
          return;
        }

        setSelectedFolderId(FOLDER_ID_ALL);
      }
    });
  }

  return {
    selectedFolderId,
    setSelectedFolderId: _setSelectedFolderId,
    selectedFolderIndex,
    folderItems,
    getFolderIndex,
    hydrateFilters,
    resetForAccountSwitch,
    onClick,
    setOnClick
  };
});

export default function useFolders() {
  return useFoldersStore;
}
