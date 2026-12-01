import {appSettings, setAppSettings} from '@stores/appSettings';
import {resetExterayondSettings} from '@stores/exterayondSettings';

const PLUGINS_SAFE_MODE_KEY = 'exterayond_plugins_safe_mode';
const PLUGINS_DEVELOPER_MODE_KEY = 'exterayond_plugins_developer_mode';

/** Android NaConfig.HideArchive (false) is the inverse of Web K's existing setting. */
export const isArchiveHidden = () => appSettings.showArchiveInChatList === false;

// No second persisted key: context-menu changes and the preferences hub share this value.
export const setArchiveHidden = (hidden: boolean) => setAppSettings('showArchiveInChatList', !hidden);

/** The hub resets its own record, the native archive toggle, plugin flags, and any preset accent theme. */
export const resetExterayondPreferences = () => {
  resetExterayondSettings();
  // Also safe before app settings have been loaded.
  if(isArchiveHidden()) void setArchiveHidden(false);
  try {
    globalThis.localStorage?.setItem(PLUGINS_SAFE_MODE_KEY, 'false');
    globalThis.localStorage?.setItem(PLUGINS_DEVELOPER_MODE_KEY, 'false');
  } catch(e) {}
  void import('@helpers/themeController').then(({default: themeController}) => {
    try {
      const theme = themeController.getTheme();
      if(String((theme as {id?: unknown})?.id ?? '').startsWith('preset:')) {
        void themeController.resetActiveTheme();
      }
    } catch(e) {
      // * no theme state yet (early import, tests)
    }
  }).catch(() => {});
};
