import {For, Show, createMemo, createSignal} from 'solid-js';
import confirmationPopup from '@components/confirmationPopup';
import {IconTsx} from '@components/iconTsx';
import Row from '@components/rowTsx';
import Section from '@components/section';
import {useSuperTab} from '@components/solidJsTabs/superTabProvider';
import {toastNew} from '@components/toast';
import noop from '@helpers/noop';
import {
  clearBookmarks,
  listBookmarks,
  removeBookmark,
  type BookmarkedMessage
} from '@lib/exterayondBookmarks';
import {i18n} from '@lib/langPack';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';

const formatBookmarkDate = (unixSec: number): string => {
  if(!unixSec) return '';
  return new Date(unixSec * 1000).toLocaleDateString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

/**
 * Local Bookmarks tab (`BookmarksActivity`, from `exteraGram`).
 * Lists messages bookmarked locally in `localStorage` with search filtering,
 * click-to-jump navigation, individual removal, and clear-all confirmation.
 */
const ExterayondBookmarks = () => {
  const [tab] = useSuperTab();
  const [bookmarks, setBookmarks] = createSignal<BookmarkedMessage[]>(listBookmarks());
  const [query, setQuery] = createSignal('');

  const refresh = () => setBookmarks(listBookmarks());

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase();
    const items = bookmarks();
    if(!q) return items;
    return items.filter((item) =>
      item.title.toLowerCase().includes(q) ||
      item.snippet.toLowerCase().includes(q)
    );
  });

  const handleJump = (entry: BookmarkedMessage) => {
    void hotReloadGuard.appImManager.setInnerPeer({
      peerId: entry.peerId,
      lastMsgId: entry.mid
    });
  };

  const handleRemove = (entry: BookmarkedMessage) => {
    if(removeBookmark(entry.peerId, entry.mid)) {
      refresh();
      toastNew({langPackKey: 'Exterayond.Bookmarks.Removed'});
    }
  };

  const handleClearAll = () => {
    confirmationPopup({
      managers: tab.managers,
      titleLangKey: 'Exterayond.Bookmarks.ClearTitle',
      descriptionLangKey: 'Exterayond.Bookmarks.ClearDesc',
      button: {langKey: 'Clear', isDanger: true}
    }).then(() => {
      clearBookmarks();
      refresh();
      toastNew({langPackKey: 'Exterayond.Bookmarks.Cleared'});
    }).catch(noop);
  };

  return (
    <>
      <Section name="Exterayond.Bookmarks.Title" caption="Exterayond.Bookmarks.Info">
        <div style={{padding: '0.25rem 1rem 0.625rem'}}>
          <input
            type="search"
            style={{
              width: '100%',
              padding: '0.5rem 0.75rem',
              'border-radius': '0.625rem',
              border: '1px solid var(--border-color)',
              background: 'var(--background-color)',
              color: 'var(--primary-text-color)',
              'font-size': '0.875rem',
              'box-sizing': 'border-box'
            }}
            placeholder={i18n('Exterayond.Bookmarks.Search').textContent || 'Search bookmarks…'}
            value={query()}
            onInput={(e) => setQuery(e.currentTarget.value)}
          />
        </div>

        <Show when={filtered().length > 0} fallback={
          <Row>
            <Row.Title>
              {i18n(bookmarks().length ? 'Exterayond.Bookmarks.NoMatches' : 'Exterayond.Bookmarks.Empty')}
            </Row.Title>
          </Row>
        }>
          <For each={filtered()}>{(entry) => (
            <Row clickable={() => handleJump(entry)}>
              <Row.Title
                titleRight={(
                  <span class="exteraless-menu-move-buttons">
                    <button
                      type="button"
                      class="exteraless-menu-move-button"
                      aria-label={i18n('Delete').textContent}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemove(entry);
                      }}
                    >
                      <IconTsx icon="delete" />
                    </button>
                  </span>
                )}
              >
                {entry.title || String(entry.peerId)}
              </Row.Title>
              <Row.Subtitle>
                {`${entry.snippet || '[media]'}${entry.messageDate ? ` · ${formatBookmarkDate(entry.messageDate)}` : ''}`}
              </Row.Subtitle>
            </Row>
          )}</For>
        </Show>
      </Section>

      <Show when={bookmarks().length > 0}>
        <Section>
          <Row clickable={handleClearAll}>
            <Row.Icon icon="delete" />
            <Row.Title><span class="danger">{i18n('Exterayond.Bookmarks.ClearAll')}</span></Row.Title>
          </Row>
        </Section>
      </Show>
    </>
  );
};

export default ExterayondBookmarks;
