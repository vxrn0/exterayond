/**
 * The Settings tab owns the settings-search layer (the generated index over
 * every section and row, the exteraless Preferences hub included), but other
 * screens need to reach it: the hub's header carries a search item like
 * Android's `OpenExteraSettingsActivity` action bar does. Those screens open
 * the Settings tab first, then call here; the component registers its
 * `openSearch` while it is mounted.
 */
let opener: (() => void) | undefined;

export const registerSettingsSearchOpener = (fn?: () => void) => {
  opener = fn;
};

export const openSettingsSearch = () => {
  opener?.();
};
