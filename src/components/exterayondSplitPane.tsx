import {createEffect, onCleanup, onMount, Show} from 'solid-js';
import Chat from '@components/chat/chat';
import {ChatType} from '@components/chat/chatType';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import {IconTsx} from '@components/iconTsx';
import I18n, {i18n} from '@lib/langPack';
import rootScope from '@lib/rootScope';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {
  closeSplitView,
  commitSplitRatio,
  getSplitPeerId,
  getSplitThreadId,
  openInSplitView,
  setSplitRatioLive,
  swapSplitPanes
} from '@lib/exterayondSplitView';

export default function ExterayondSplitPane() {
  let chatMountRef: HTMLDivElement | undefined;
  let splitContainerRef: HTMLDivElement | undefined;
  let chatInstance: Chat | undefined;
  let currentPeerId: PeerId | undefined;
  let currentThreadId: number | undefined;

  const ensureChat = (peerId: PeerId, threadId?: number) => {
    if(!chatMountRef) return;
    if(!chatInstance) {
      const chat = new Chat(hotReloadGuard.appImManager, bindManagersToSession(rootScope.managers), false, {sharedMedia: false});
      chat.isStandalone = true;
      chat.setType(ChatType.Chat);
      chat.container.classList.add('active', 'oe-split-chat');
      chatMountRef.replaceChildren(chat.container);
      chatInstance = chat;
    }

    if(currentPeerId !== peerId || currentThreadId !== threadId) {
      currentPeerId = peerId;
      currentThreadId = threadId;
      chatInstance.setPeer({peerId, threadId});
      chatInstance.applyContainerTheme();
    }
  };

  createEffect(() => {
    const peerId = getSplitPeerId() || rootScope.myId;
    const threadId = getSplitThreadId();
    if(peerId) ensureChat(peerId, threadId);
  });

  onMount(() => {
    const peerId = getSplitPeerId() || rootScope.myId;
    if(peerId) ensureChat(peerId, getSplitThreadId());
  });

  onCleanup(() => {
    chatInstance?.destroy();
    chatInstance = undefined;
  });

  const onSplitterPointerDown = (event: PointerEvent) => {
    event.preventDefault();
    const handle = event.currentTarget as HTMLElement;
    const mainColumns = document.getElementById('main-columns');
    if(!mainColumns) return;

    handle.setPointerCapture(event.pointerId);
    document.body.classList.add('oe-resizing-split');

    const rootStyle = getComputedStyle(document.documentElement);
    const leftOffset = (parseFloat(rootStyle.getPropertyValue('--folders-sidebar-offset')) || 0) +
      (parseFloat(rootStyle.getPropertyValue('--left-column-width')) || 0) +
      (parseFloat(rootStyle.getPropertyValue('--page-chats-padding')) || 16);
    const rightOffset = document.body.classList.contains('is-right-column-shown') &&
      !document.body.classList.contains('right-column-floats') ?
      (parseFloat(rootStyle.getPropertyValue('--right-column-width')) || 0) :
      0;
    const pad = parseFloat(rootStyle.getPropertyValue('--page-chats-padding')) || 16;
    const totalAvail = Math.max(400, window.innerWidth - leftOffset - rightOffset - pad);

    let lastRatio = 50;
    const onMove = (moveEvent: PointerEvent) => {
      const pct = ((moveEvent.clientX - leftOffset) / totalAvail) * 100;
      lastRatio = pct;
      setSplitRatioLive(pct);
    };

    const onUp = () => {
      handle.releasePointerCapture(event.pointerId);
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      document.body.classList.remove('oe-resizing-split');
      commitSplitRatio(lastRatio);
    };

    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onUp);
    handle.addEventListener('pointercancel', onUp);
  };

  const openChatPicker = () => {
    void import('@components/popups/exterayondCommandPalette').then(({default: openPalette}) => {
      openPalette({
        initialQuery: '@',
        onSelectPeer: (peerId) => openInSplitView(peerId)
      });
    });
  };

  return (
    <>
      <div
        id="oe-split-handle"
        class="oe-split-handle"
        role="separator"
        aria-orientation="vertical"
        aria-label={I18n.format('Exterayond.SplitView.Resize', true)}
        onPointerDown={onSplitterPointerDown}
      />
      <div id="column-split" class="tabs-tab main-column oe-column-split" ref={splitContainerRef}>
        <div class="oe-split-bar">
          <span class="oe-split-bar-title">{i18n('Exterayond.SplitView.Label')}</span>
          <div class="oe-split-bar-actions">
            <button
              type="button"
              class="btn-icon"
              title={I18n.format('SavedMessages', true)}
              onClick={() => rootScope.myId && openInSplitView(rootScope.myId)}
            >
              <IconTsx icon="savedmessages" />
            </button>
            <button
              type="button"
              class="btn-icon"
              title={I18n.format('Exterayond.SplitView.SwitchChat', true)}
              onClick={openChatPicker}
            >
              <IconTsx icon="search" />
            </button>
            <button
              type="button"
              class="btn-icon"
              title={I18n.format('Exterayond.SplitView.Swap', true)}
              onClick={swapSplitPanes}
            >
              <IconTsx icon="forward" />
            </button>
            <button
              type="button"
              class="btn-icon"
              title={I18n.format('Close', true)}
              onClick={closeSplitView}
            >
              <IconTsx icon="close" />
            </button>
          </div>
        </div>
        <Show when={true}>
          <div class="oe-split-chat-mount" ref={chatMountRef} />
        </Show>
      </div>
    </>
  );
}
