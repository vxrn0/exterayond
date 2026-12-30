import {createEffect, createSignal, For, onCleanup, Show} from 'solid-js';
import {render} from 'solid-js/web';
import type {ForumTopic} from '@layer';
import type {AppManagers} from '@lib/managers';
import type {AppImManager} from '@lib/appImManager';
import {isForumSidebarMode, FORUM_MODE_TOPICS, setForumViewMode} from '@lib/exterayondForumMode';
import apiManagerProxy from '@lib/apiManagerProxy';
import {i18n} from '@lib/langPack';
import {IconTsx} from '@components/iconTsx';
import classNames from '@helpers/string/classNames';
import rootScope from '@lib/rootScope';

export type ForumSidebarController = {
  element: HTMLDivElement,
  update: (peerId: PeerId | undefined, threadId: number | undefined) => void,
  destroy: () => void
};

export function createForumSidebar(options: {
  managers: AppManagers,
  appImManager: AppImManager,
  chatContainer: HTMLElement
}): ForumSidebarController {
  const host = document.createElement('div');
  host.className = 'oe-forum-sidebar-host';

  const [peerId, setPeerId] = createSignal<PeerId | undefined>(undefined);
  const [threadId, setThreadId] = createSignal<number | undefined>(undefined);
  const [topics, setTopics] = createSignal<ForumTopic.forumTopic[]>([]);
  const [loading, setLoading] = createSignal(false);
  let lastLoadedPeerId: PeerId | undefined;
  let fetchGeneration = 0;

  const isActive = () => {
    const id = peerId();
    return !!id && apiManagerProxy.isForum(id) && isForumSidebarMode(id);
  };

  const loadTopics = async(targetPeerId: PeerId) => {
    const generation = ++fetchGeneration;
    setLoading(true);
    try {
      const result = await options.managers.appMessagesManager.getTopMessages({
        folderId: targetPeerId,
        limit: 50
      });
      if(generation !== fetchGeneration) return;
      const list = (result?.dialogs || []).filter((item): item is ForumTopic.forumTopic =>
        item?._ === 'forumTopic'
      );
      setTopics(list);
      lastLoadedPeerId = targetPeerId;
    } catch{
      if(generation === fetchGeneration) {
        setTopics([]);
      }
    } finally {
      if(generation === fetchGeneration) {
        setLoading(false);
      }
    }
  };

  const dispose = render(() => {
    createEffect(() => {
      const active = isActive();
      const id = peerId();
      options.chatContainer.classList.toggle('oe-has-forum-sidebar', active);
      host.classList.toggle('is-visible', active);
      if(active && id && id !== lastLoadedPeerId) {
        void loadTopics(id);
      } else if(!active) {
        lastLoadedPeerId = undefined;
      }
    });

    const onDialogUnread = () => {
      const id = peerId();
      if(isActive() && id) {
        void loadTopics(id);
      }
    };
    rootScope.addEventListener('dialog_unread', onDialogUnread);
    onCleanup(() => rootScope.removeEventListener('dialog_unread', onDialogUnread));

    const openTopic = (topicId: number) => {
      const id = peerId();
      if(!id) return;
      void options.appImManager.setInnerPeer({
        peerId: id,
        threadId: topicId
      });
    };

    const closeSidebarMode = () => {
      const id = peerId();
      if(!id) return;
      setForumViewMode(id, FORUM_MODE_TOPICS);
    };

    return (
      <Show when={isActive()}>
        <aside class="oe-forum-sidebar" aria-label="Forum topics">
          <div class="oe-forum-sidebar-header">
            <span class="oe-forum-sidebar-title">{i18n('Exterayond.Forum.Topics')}</span>
            <button
              type="button"
              class="btn-icon oe-forum-sidebar-close"
              title="Exit sidebar view"
              onClick={closeSidebarMode}
            >
              <IconTsx icon="close" />
            </button>
          </div>
          <div class="oe-forum-sidebar-list scrollable scrollable-y">
            <Show when={loading() && !topics().length}>
              <div class="oe-forum-sidebar-empty">{i18n('Loading')}</div>
            </Show>
            <Show when={!loading() && !topics().length}>
              <div class="oe-forum-sidebar-empty">{i18n('Exterayond.Forum.NoTopics')}</div>
            </Show>
            <For each={topics()}>
              {(topic) => {
                const active = () => (threadId() || 1) === topic.id;
                const unread = () => topic.unread_count || 0;
                return (
                  <button
                    type="button"
                    class={classNames('oe-forum-sidebar-item', active() && 'is-active')}
                    onClick={() => openTopic(topic.id)}
                  >
                    <IconTsx icon="comments" class="oe-forum-sidebar-item-icon" />
                    <span class="oe-forum-sidebar-item-title" dir="auto">{topic.title || `#${topic.id}`}</span>
                    <Show when={unread() > 0}>
                      <span class="badge badge-20 badge-primary oe-forum-sidebar-item-badge">{unread()}</span>
                    </Show>
                  </button>
                );
              }}
            </For>
          </div>
        </aside>
      </Show>
    );
  }, host);

  return {
    element: host,
    update: (nextPeerId, nextThreadId) => {
      setPeerId(nextPeerId);
      setThreadId(nextThreadId);
    },
    destroy: () => {
      fetchGeneration++;
      dispose();
      options.chatContainer.classList.remove('oe-has-forum-sidebar');
      host.remove();
    }
  };
}
