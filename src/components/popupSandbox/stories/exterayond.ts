/*
 * The exterayond Preferences hub's own popups.
 *
 * Popup modules are imported inside `open()` — see the note in `confirmations.ts`.
 */

import {defineStories} from '../registry';

defineStories('exterayond', [
  {
    // * The web port of Android's UpdaterSheet: checks the deployed `version`
    // * file against the running build and shows the changelog. In the sandbox
    // * the fetches go to the dev server's static files, so the states it can
    // * land on are 'latest' (same version file) or 'failed' (no server).
    id: 'exterayondUpdates',
    title: 'Updates',
    open: async() => {
      const {default: showExterayondUpdatesPopup} = await import('@components/popups/exterayondUpdates');
      showExterayondUpdatesPopup();
    }
  },
  {
    // * The web port of OpenExteraCloudActivity: the settings copy through the
    // * storage bot the phone uses. In the sandbox the bot calls cannot run
    // * (no session), so the cloud date reads as failed — "never", the
    // * restore/clear rows grayed, the upload and the auto-sync option live.
    id: 'exterayondCloud',
    title: 'Cloud sync',
    open: async() => {
      const {default: showExterayondCloudPopup} = await import('@components/popups/exterayondCloud');
      showExterayondCloudPopup();
    }
  }
]);

// The sandbox reloads on an edit anyway (watchForEdits). Accepting here keeps an edit of a popup this story imports
// from climbing through the story to the app's root once the sandbox has been opened on the dev server.
if(import.meta.hot) import.meta.hot.accept();
