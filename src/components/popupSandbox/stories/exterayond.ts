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
  },
  {
    id: 'exterayondEditHistory',
    title: 'Edit history',
    open: async(ctx) => {
      const {default: showExterayondEditHistoryPopup} = await import('@components/popups/exterayondEditHistory');
      const peerId = ctx.peer('private');
      const mid = ctx.mid('private');
      const currentMessage = ctx.message('private');
      const now = Math.floor(Date.now() / 1000);
      showExterayondEditHistoryPopup({
        peerId,
        mid,
        currentMessage: currentMessage?._ === 'message' ? currentMessage : undefined,
        previewRevisions: [
          {
            key: 'preview:1',
            accountId: '0',
            peerId,
            mid,
            text: 'First draft of the message before editing.',
            date: now - 3600,
            editDate: now - 3600,
            savedAt: (now - 3600) * 1000
          },
          {
            key: 'preview:2',
            accountId: '0',
            peerId,
            mid,
            text: 'Second revision with a quick typo fix.',
            date: now - 3600,
            editDate: now - 1800,
            savedAt: (now - 1800) * 1000
          }
        ]
      });
    }
  },
  {
    id: 'exterayondMessageDetails',
    title: 'Message details',
    open: async(ctx) => {
      const {default: showExterayondMessageDetailsPopup} = await import('@components/popups/exterayondMessageDetails');
      const peerId = ctx.peer('private');
      const message = ctx.message('private');
      if(message) {
        showExterayondMessageDetailsPopup({peerId, message});
      }
    }
  },
  {
    id: 'exterayondAiAssistant',
    title: 'AI assistant',
    open: async() => {
      const {default: showExterayondAiAssistantPopup} = await import('@components/popups/exterayondAiAssistant');
      showExterayondAiAssistantPopup({
        initialMode: 'rewrite',
        initialText: 'Can we move tomorrow morning meeting to 11am?'
      });
    }
  },
  {
    id: 'exterayondAiSettings',
    title: 'AI settings',
    open: async() => {
      const {default: showExterayondAiSettingsPopup} = await import('@components/popups/exterayondAiSettings');
      showExterayondAiSettingsPopup();
    }
  },
  {
    id: 'exterayondCallDiagnostics',
    title: 'Call diagnostics',
    open: async() => {
      const {default: showExterayondCallDiagnosticsPopup} = await import('@components/popups/exterayondCallDiagnostics');
      showExterayondCallDiagnosticsPopup();
    }
  },
  {
    id: 'exterayondCommandPalette',
    title: 'Command palette',
    open: async() => {
      const {default: showExterayondCommandPalette} = await import('@components/popups/exterayondCommandPalette');
      showExterayondCommandPalette();
    }
  },
  {
    id: 'exterayondEmojiPacks',
    title: 'Emoji packs',
    open: async() => {
      const {default: showExterayondEmojiPacksPopup} = await import('@components/popups/exterayondEmojiPacks');
      showExterayondEmojiPacksPopup();
    }
  },
  {
    id: 'exterayondExport',
    title: 'Export chat',
    open: async(ctx) => {
      const {default: showExterayondExportPopup} = await import('@components/popups/exterayondExport');
      showExterayondExportPopup({peerId: ctx.peer('private')});
    }
  },
  {
    id: 'exterayondPushDiagnostics',
    title: 'Push diagnostics',
    open: async() => {
      const {default: showExterayondPushDiagnosticsPopup} = await import('@components/popups/exterayondPushDiagnostics');
      showExterayondPushDiagnosticsPopup();
    }
  },
  {
    id: 'exterayondMessageExport',
    title: 'Export messages as image',
    open: async() => {
      const {default: showExterayondMessageExportPopup} = await import('@components/popups/exterayondMessageExport');
      showExterayondMessageExportPopup({
        sourceTitle: 'Sample Chat',
        messages: [
          {author: 'Alice', text: 'Did you check the latest build?', time: '14:21'},
          {author: 'Bob', text: 'Yes, the PNG composer renders crisp 2x bubbles right in the browser.', time: '14:22', outgoing: true, replySnippet: 'Did you check the latest build?'}
        ]
      });
    }
  },
  {
    id: 'exterayondUserCss',
    title: 'User CSS',
    open: async() => {
      const {default: showExterayondUserCssPopup} = await import('@components/popups/exterayondUserCss');
      showExterayondUserCssPopup();
    }
  },
  {
    id: 'exterayondLocalPremium',
    title: 'Local Premium',
    open: async() => {
      const {default: showExterayondLocalPremiumPopup} = await import('@components/popups/exterayondLocalPremium');
      showExterayondLocalPremiumPopup();
    }
  },
  {
    id: 'exterayondMessageEmojiPacks',
    title: 'Message emoji packs',
    open: async() => {
      const {default: showExterayondMessageEmojiPacksPopup} = await import('@components/popups/exterayondMessageEmojiPacks');
      showExterayondMessageEmojiPacksPopup({
        docIds: [],
        previewPacks: [
          {id: '1', title: 'Minimal Symbols', shortName: 'minimalsymbols', count: 48},
          {id: '2', title: 'Status Badges', shortName: 'statusbadges', count: 32}
        ]
      });
    }
  },
  {
    id: 'exterayondCrossAccountForward',
    title: 'Forward to another account',
    open: async(ctx) => {
      const {default: showExterayondCrossAccountForwardPopup} = await import('@components/popups/exterayondCrossAccountForward');
      const peerId = ctx.peer('private');
      const msg = ctx.message('private');
      showExterayondCrossAccountForwardPopup({
        peerId,
        message: msg?._ === 'message' ? msg : undefined,
        previewAccounts: [
          {accountNumber: 2, userId: 200001, label: 'Work Account'},
          {accountNumber: 3, userId: 200002, label: 'Alt Account'}
        ],
        previewDialogs: [
          {peerId: 200001, title: 'Saved Messages', isSaved: true},
          {peerId: 200100, title: 'Design Team'},
          {peerId: 200200, title: 'Alice'}
        ]
      });
    }
  },
  {
    id: 'exterayondDeletedMessages',
    title: 'Deleted messages',
    open: async(ctx) => {
      const {default: showExterayondDeletedMessagesPopup} = await import('@components/popups/exterayondDeletedMessages');
      const peerId = ctx.peer('private');
      const now = Math.floor(Date.now() / 1000);
      showExterayondDeletedMessagesPopup({
        previewPeerTitles: {
          [peerId]: 'Alice',
          [peerId + 1]: 'Design Team'
        },
        previewRecords: [
          {
            key: `0:${peerId}:101`,
            accountId: '0',
            peerId,
            mid: 101,
            date: now - 3600,
            deletedAt: now - 300,
            message: {
              _: 'message',
              id: 101,
              mid: 101,
              peerId,
              peer_id: {_: 'peerUser', user_id: peerId},
              date: now - 3600,
              message: 'Meet me at the cafe at 5pm instead of 4pm.',
              pFlags: {}
            } as any
          },
          {
            key: `0:${peerId + 1}:204`,
            accountId: '0',
            peerId: peerId + 1,
            mid: 204,
            date: now - 7200,
            deletedAt: now - 900,
            message: {
              _: 'message',
              id: 204,
              mid: 204,
              peerId: peerId + 1,
              peer_id: {_: 'peerChat', chat_id: 204},
              date: now - 7200,
              message: 'Uploading the updated Figma specs shortly.',
              pFlags: {}
            } as any
          }
        ]
      });
    }
  }
]);

// The sandbox reloads on an edit anyway (watchForEdits). Accepting here keeps an edit of a popup this story imports
// from climbing through the story to the app's root once the sandbox has been opened on the dev server.
if(import.meta.hot) import.meta.hot.accept();
