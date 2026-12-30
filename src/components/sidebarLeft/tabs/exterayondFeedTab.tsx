import {For, Show, createMemo, createSignal, onCleanup, onMount} from 'solid-js';
import {IconTsx} from '@components/iconTsx';
import Section from '@components/section';
import Row from '@components/rowTsx';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import {toastNew} from '@components/toast';
import I18n, {i18n} from '@lib/langPack';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {
  FEED_FILTER_ALL,
  FEED_FILTER_UNREAD,
  FeedCategory,
  FeedChannelInfo,
  FeedMediaKind,
  FeedPost,
  FeedUnreadSummary,
  createFeedCategory,
  deleteFeedCategory,
  loadFeedPosts,
  markFeedChannelsRead,
  parseFeedCategories,
  renameFeedCategory,
  toggleExcludeFeedPeer,
  togglePeerInCategory
} from '@lib/exterayondFeed';
import {useExterayondSettings} from '@stores/exterayondSettings';

/**
 * Channel Feed tab (`FEED-01..06`, `THEME-03`, `v13.3.1` Feed Categories).
 *
 * Chronological stream of subscribed broadcast channel posts with category
 * chips, inline category/channel management, unread filtering, explicit
 * mark-all-read action (never auto-reads), and `OEChatsWideFeedPosts` support.
 */

const MEDIA_LABEL: Record<FeedMediaKind, string> = {
  photo: 'Photo',
  video: 'Video',
  document: 'File',
  poll: 'Poll',
  audio: 'Audio',
  voice: 'Voice',
  sticker: 'Sticker'
};

const formatFeedTime = (unixSec: number): string => {
  if(!unixSec) return '';
  const date = new Date(unixSec * 1000);
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if(sameDay) {
    return date.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  }
  return date.toLocaleDateString([], {month: 'short', day: 'numeric'});
};

const formatViews = (views?: number): string => {
  if(views === undefined || views <= 0) return '';
  if(views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M`;
  if(views >= 1_000) return `${(views / 1_000).toFixed(1)}K`;
  return String(views);
};

const ExterayondFeed = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const [activeFilter, setActiveFilter] = createSignal<string>(FEED_FILTER_ALL);
  const [posts, setPosts] = createSignal<FeedPost[]>([]);
  const [channels, setChannels] = createSignal<FeedChannelInfo[]>([]);
  const [unreadSummary, setUnreadSummary] = createSignal<FeedUnreadSummary>({channels: 0, messages: 0});
  const [loading, setLoading] = createSignal(false);
  const [managing, setManaging] = createSignal(false);
  const [newCategoryName, setNewCategoryName] = createSignal('');
  const [selectedManageCatId, setSelectedManageCatId] = createSignal<string>('');
  const [renameDraft, setRenameDraft] = createSignal('');

  let activeAbort: AbortController | null = null;

  const categories = createMemo<FeedCategory[]>(() => {
    void exterayondSettings.OEFeedCategories;
    return parseFeedCategories();
  });

  const activeCategory = createMemo(() =>
    categories().find((cat) => cat.id === activeFilter())
  );

  const loadFeed = async(filter = activeFilter()) => {
    activeAbort?.abort();
    const controller = new AbortController();
    activeAbort = controller;
    setLoading(true);
    try {
      const result = await loadFeedPosts({
        filter,
        signal: controller.signal
      });
      if(controller.signal.aborted) return;
      setPosts(result.posts);
      setChannels(result.channels);
      setUnreadSummary(result.unreadSummary);
    } catch{
      if(!controller.signal.aborted) {
        toastNew({langPackKey: 'Exterayond.Feed.LoadFailed'});
      }
    } finally {
      if(!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  onMount(() => {
    void loadFeed(FEED_FILTER_ALL);
  });

  onCleanup(() => {
    activeAbort?.abort();
  });

  const selectFilter = (filter: string) => {
    setActiveFilter(filter);
    void loadFeed(filter);
  };

  const openPost = (peerId: PeerId, mid?: number) => {
    hotReloadGuard.appImManager.setInnerPeer({
      peerId,
      lastMsgId: mid
    });
  };

  const handleExcludeChannel = (peerId: PeerId, title: string) => {
    const excluded = toggleExcludeFeedPeer(peerId);
    toastNew({
      langPackKey: excluded ? 'Exterayond.Feed.ChannelHidden' : 'Exterayond.Feed.ChannelShown',
      langPackArguments: [title]
    });
    void loadFeed();
  };

  const handleMarkVisibleRead = async() => {
    const unreadPeers = [...new Set(posts().filter((p) => p.unread).map((p) => p.peerId))];
    if(!unreadPeers.length) return;
    await markFeedChannelsRead(unreadPeers);
    toastNew({langPackKey: 'Exterayond.Feed.MarkedRead'});
    void loadFeed();
  };

  const handleCreateCategory = (e: Event) => {
    e.preventDefault();
    const created = createFeedCategory(newCategoryName());
    if(!created) return;
    setNewCategoryName('');
    setSelectedManageCatId(created.id);
    setRenameDraft(created.name);
  };

  const handleRenameCategory = () => {
    const id = selectedManageCatId();
    if(!id) return;
    if(renameFeedCategory(id, renameDraft())) {
      toastNew({langPackKey: 'Exterayond.Feed.CategoryRenamed'});
    }
  };

  const handleDeleteCategory = (id: string) => {
    if(deleteFeedCategory(id)) {
      if(activeFilter() === id) setActiveFilter(FEED_FILTER_ALL);
      if(selectedManageCatId() === id) {
        setSelectedManageCatId('');
        setRenameDraft('');
      }
      void loadFeed(activeFilter() === id ? FEED_FILTER_ALL : activeFilter());
    }
  };

  return (
    <div class="oe-feed-root" classList={{'oe-feed-wide': exterayondSettings.OEChatsWideFeedPosts}}>
      <div class="oe-feed-toolbar">
        <div class="oe-feed-chips">
          <button
            type="button"
            class="oe-feed-chip"
            classList={{'is-active': activeFilter() === FEED_FILTER_ALL}}
            onClick={() => selectFilter(FEED_FILTER_ALL)}
          >
            {i18n('Exterayond.Feed.All')}
          </button>
          <button
            type="button"
            class="oe-feed-chip"
            classList={{'is-active': activeFilter() === FEED_FILTER_UNREAD}}
            onClick={() => selectFilter(FEED_FILTER_UNREAD)}
          >
            <span>{i18n('Exterayond.Feed.Unread')}</span>
            <Show when={exterayondSettings.OEShowFeedUnreadCounter && unreadSummary().messages > 0}>
              <span class="oe-feed-badge">{unreadSummary().messages}</span>
            </Show>
          </button>
          <For each={categories()}>{(cat) => (
            <button
              type="button"
              class="oe-feed-chip"
              classList={{'is-active': activeFilter() === cat.id}}
              onClick={() => selectFilter(cat.id)}
            >
              {cat.name}
            </button>
          )}</For>
        </div>
        <div class="oe-feed-actions">
          <button
            type="button"
            class="btn-icon"
            title={I18n.format('Exterayond.Feed.Refresh', true) as string}
            onClick={() => void loadFeed()}
          >
            <IconTsx icon="reload_star" />
          </button>
          <button
            type="button"
            class="btn-icon"
            title={I18n.format('Exterayond.Feed.MarkRead', true) as string}
            disabled={!posts().some((p) => p.unread)}
            onClick={() => void handleMarkVisibleRead()}
          >
            <IconTsx icon="readchats" />
          </button>
          <button
            type="button"
            class="btn-icon"
            classList={{'is-active': managing()}}
            title={I18n.format('Exterayond.Feed.Manage', true) as string}
            onClick={() => setManaging((v) => !v)}
          >
            <IconTsx icon="settings" />
          </button>
        </div>
      </div>

      <Show when={managing()}>
        <Section name="Exterayond.Feed.Categories">
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings.OEShowFeedUnreadCounter}
                onChange={(v) => setExterayondSetting('OEShowFeedUnreadCounter', v)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n('Exterayond.Feed.ShowUnreadCounter')}</Row.Title>
          </Row>
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings.OEChatsWideFeedPosts}
                onChange={(v) => setExterayondSetting('OEChatsWideFeedPosts', v)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n('Exterayond.Feed.WidePosts')}</Row.Title>
          </Row>
          <form class="oe-feed-cat-form" onSubmit={handleCreateCategory}>
            <input
              type="text"
              class="input-field-input"
              placeholder={I18n.format('Exterayond.Feed.NewCategoryPlaceholder', true) as string}
              value={newCategoryName()}
              onInput={(e) => setNewCategoryName(e.currentTarget.value)}
            />
            <button type="submit" class="btn-primary btn-color-primary oe-feed-cat-btn">
              {i18n('Exterayond.Feed.AddCategory')}
            </button>
          </form>
          <Show when={categories().length}>
            <div class="oe-feed-manage-cats">
              <For each={categories()}>{(cat) => (
                <div class="oe-feed-manage-cat-row">
                  <button
                    type="button"
                    class="oe-feed-chip"
                    classList={{'is-active': selectedManageCatId() === cat.id}}
                    onClick={() => {
                      setSelectedManageCatId(cat.id);
                      setRenameDraft(cat.name);
                    }}
                  >
                    {cat.name} ({cat.peerIds.length})
                  </button>
                  <button
                    type="button"
                    class="btn-icon danger"
                    title={I18n.format('Delete', true) as string}
                    onClick={() => handleDeleteCategory(cat.id)}
                  >
                    <IconTsx icon="delete" />
                  </button>
                </div>
              )}</For>
            </div>
          </Show>
          <Show when={selectedManageCatId()}>
            <div class="oe-feed-cat-form">
              <input
                type="text"
                class="input-field-input"
                value={renameDraft()}
                onInput={(e) => setRenameDraft(e.currentTarget.value)}
              />
              <button type="button" class="btn-primary btn-color-primary oe-feed-cat-btn" onClick={handleRenameCategory}>
                {i18n('Exterayond.Feed.RenameCategory')}
              </button>
            </div>
          </Show>
        </Section>

        <Section name="Exterayond.Feed.Channels">
          <For each={channels()}>{(ch) => {
            const selectedCat = () => categories().find((c) => c.id === selectedManageCatId());
            const inCat = () => selectedCat()?.peerIds.includes(String(ch.peerId)) ?? false;
            return (
              <Row>
                <Row.CheckboxFieldToggle>
                  <CheckboxFieldTsx
                    toggle
                    checked={selectedCat() ? inCat() : !ch.excluded}
                    onChange={() => {
                      if(selectedCat()) {
                        togglePeerInCategory(selectedCat()!.id, ch.peerId);
                      } else {
                        handleExcludeChannel(ch.peerId, ch.title);
                      }
                    }}
                  />
                </Row.CheckboxFieldToggle>
                <Row.Title>{ch.title}</Row.Title>
                <Row.Subtitle>
                  {selectedCat() ?
                    (inCat() ? i18n('Exterayond.Feed.InCategory') : i18n('Exterayond.Feed.NotInCategory')) :
                    (ch.excluded ? i18n('Exterayond.Feed.Excluded') : i18n('Exterayond.Feed.Included'))}
                </Row.Subtitle>
              </Row>
            );
          }}</For>
        </Section>
      </Show>

      <Show when={!loading()} fallback={
        <div class="oe-feed-status">{i18n('Exterayond.Feed.Loading')}</div>
      }>
        <Show when={posts().length} fallback={
          <div class="oe-feed-status">
            {activeCategory() ? i18n('Exterayond.Feed.EmptyCategory') : i18n('Exterayond.Feed.Empty')}
          </div>
        }>
          <div class="oe-feed-list">
            <For each={posts()}>{(post) => (
              <article
                class="oe-feed-card"
                classList={{'is-unread': post.unread}}
                onClick={() => openPost(post.peerId, post.mid)}
              >
                <header class="oe-feed-card-header">
                  <span class="oe-feed-card-channel">
                    <Show when={post.unread}>
                      <span class="oe-feed-unread-dot" aria-hidden="true" />
                    </Show>
                    <span class="oe-feed-card-title">{post.channelTitle}</span>
                  </span>
                  <span class="oe-feed-card-meta">
                    <Show when={post.mediaKind}>{(kind) => (
                      <span class="oe-feed-media-pill">{MEDIA_LABEL[kind()]}</span>
                    )}</Show>
                    <Show when={post.views}>
                      <span>{formatViews(post.views)}</span>
                    </Show>
                    <span>{formatFeedTime(post.date)}</span>
                  </span>
                </header>
                <Show when={post.text}>
                  <p class="oe-feed-card-text">{post.text}</p>
                </Show>
                <footer class="oe-feed-card-footer">
                  <button
                    type="button"
                    class="oe-feed-card-action"
                    onClick={(e) => {
                      e.stopPropagation();
                      openPost(post.peerId, post.mid);
                    }}
                  >
                    {i18n('Exterayond.Feed.OpenPost')}
                  </button>
                  <button
                    type="button"
                    class="oe-feed-card-action"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleExcludeChannel(post.peerId, post.channelTitle);
                    }}
                  >
                    {i18n('Exterayond.Feed.HideChannel')}
                  </button>
                </footer>
              </article>
            )}</For>
          </div>
        </Show>
      </Show>
    </div>
  );
};

export default ExterayondFeed;
