import {createMemo, createSignal, For, onCleanup, onMount, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import confirmationPopup from '@components/confirmationPopup';
import {IconTsx} from '@components/iconTsx';
import {Spinner} from '@components/spinner';
import {toastNew} from '@components/toast';
import getPeerTitle from '@components/wrappers/getPeerTitle';
import {copyTextToClipboard} from '@helpers/clipboard';
import {formatFullSentTime} from '@helpers/date';
import noop from '@helpers/noop';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import I18n, {i18n} from '@lib/langPack';
import rootScope from '@lib/rootScope';
import type {Message} from '@layer';
import type {AyuDeletedMessageRecord} from '@lib/exterayondAyu';
import styles from './exterayondDeletedMessages.module.scss';

export interface ExterayondDeletedMessagesProps {
  peerId?: PeerId;
  peerTitle?: string;
  previewRecords?: AyuDeletedMessageRecord[];
  previewPeerTitles?: Record<number, string>;
}

const getMediaLabel = (message: Message.message): string | null => {
  const media = message.media;
  if(!media) return null;
  if(media._ === 'messageMediaPhoto') return 'Photo';
  if(media._ === 'messageMediaDocument') {
    const doc = media.document;
    if(doc?._ === 'document') {
      for(const attr of doc.attributes ?? []) {
        if(attr._ === 'documentAttributeSticker') return 'Sticker';
        if(attr._ === 'documentAttributeVideo') return 'Video';
        if(attr._ === 'documentAttributeAudio') return attr.pFlags?.voice ? 'Voice' : 'Audio';
        if(attr._ === 'documentAttributeFilename' && attr.file_name) return attr.file_name;
      }
      return doc.mime_type || 'Document';
    }
    return 'Document';
  }
  if(media._ === 'messageMediaGeo' || media._ === 'messageMediaGeoLive') return 'Location';
  if(media._ === 'messageMediaContact') return 'Contact';
  if(media._ === 'messageMediaPoll') return 'Poll';
  return 'Media';
};

/**
 * Dedicated AyuMoments deleted-messages viewer (`AyuViewDeleted`).
 * Supports global view or filtering to a single `peerId`, live search, copy,
 * per-message delete, and clear actions.
 */
export default function showExterayondDeletedMessagesPopup(props: ExterayondDeletedMessagesProps = {}) {
  createPopup(() => {
    const [loading, setLoading] = createSignal(!props.previewRecords);
    const [records, setRecords] = createSignal<AyuDeletedMessageRecord[]>(props.previewRecords ?? []);
    const [peerTitles, setPeerTitles] = createSignal<Record<number, string>>(props.previewPeerTitles ?? {});
    const [query, setQuery] = createSignal('');

    let cancelled = false;
    onCleanup(() => {
      cancelled = true;
    });

    const resolvePeerTitles = async(items: AyuDeletedMessageRecord[]) => {
      const next: Record<number, string> = {...peerTitles()};
      if(props.peerId !== undefined && props.peerTitle) {
        next[props.peerId] = props.peerTitle;
      }
      const uniqueIds = Array.from(new Set(items.map((r) => r.peerId)));
      for(const id of uniqueIds) {
        if(next[id]) continue;
        try {
          const title = await getPeerTitle({peerId: id as PeerId, plainText: true});
          next[id] = title || String(id);
        } catch{
          next[id] = String(id);
        }
      }
      if(!cancelled) {
        setPeerTitles(next);
      }
    };

    const loadRecords = async() => {
      if(props.previewRecords) {
        void resolvePeerTitles(props.previewRecords);
        return;
      }
      setLoading(true);
      try {
        const managers = bindManagersToSession(rootScope.managers);
        const list = await managers?.appMessagesManager?.getAyuDeletedMessages?.(props.peerId);
        if(!cancelled) {
          const next = list ?? [];
          setRecords(next);
          void resolvePeerTitles(next);
        }
      } catch{
        if(!cancelled) {
          setRecords([]);
        }
      } finally {
        if(!cancelled) {
          setLoading(false);
        }
      }
    };

    onMount(() => {
      void loadRecords();
    });

    const filteredRecords = createMemo(() => {
      const q = query().trim().toLowerCase();
      const titles = peerTitles();
      if(!q) return records();
      return records().filter((rec) => {
        const text = (rec.message?.message || '').toLowerCase();
        const title = (titles[rec.peerId] || String(rec.peerId)).toLowerCase();
        const media = (getMediaLabel(rec.message) || '').toLowerCase();
        const mid = String(rec.mid);
        return text.includes(q) || title.includes(q) || media.includes(q) || mid.includes(q);
      });
    });

    const handleCopy = (rec: AyuDeletedMessageRecord) => {
      const text = rec.message?.message || getMediaLabel(rec.message) || '';
      if(!text) return;
      void copyTextToClipboard(text);
      toastNew({langPackKey: 'TextCopied'});
    };

    const handleDeleteOne = async(rec: AyuDeletedMessageRecord) => {
      if(!props.previewRecords) {
        try {
          const managers = bindManagersToSession(rootScope.managers);
          await managers?.appMessagesManager?.deleteAyuDeletedMessage?.(rec.peerId as PeerId, rec.mid);
        } catch{}
      }
      setRecords((prev) => prev.filter((item) => item.key !== rec.key));
      toastNew({langPackKey: 'Exterayond.Ayu.ViewDeleted.Removed'});
    };

    const handleClearAll = () => {
      const managers = bindManagersToSession(rootScope.managers);
      confirmationPopup({
        titleLangKey: 'Exterayond.Ayu.ViewDeleted.ClearTitle',
        descriptionLangKey: props.peerId !== undefined ?
          'Exterayond.Ayu.ViewDeleted.ClearPeerConfirm' :
          'Exterayond.Ayu.ViewDeleted.ClearAllConfirm',
        button: {langKey: 'Clear', isDanger: true}
      }).then(async() => {
        if(!props.previewRecords) {
          try {
            await managers?.appMessagesManager?.clearAyuDeletedMessages?.(props.peerId);
          } catch{}
        }
        setRecords([]);
        toastNew({langPackKey: 'Exterayond.Ayu.ViewDeleted.Cleared'});
      }).catch(noop);
    };

    const titleText = () => {
      if(props.peerTitle) {
        return I18n.format('Exterayond.Ayu.ViewDeleted.PeerTitle', true, [props.peerTitle]);
      }
      return i18n('Exterayond.Ayu.ViewDeleted.Title');
    };

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{titleText()}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <div class={styles.toolbar}>
            <input
              type="search"
              class={styles.searchInput}
              placeholder={I18n.format('Exterayond.Ayu.ViewDeleted.Search', true)}
              value={query()}
              onInput={(e) => setQuery(e.currentTarget.value)}
            />
            <button
              type="button"
              class={styles.clearBtn}
              disabled={records().length === 0}
              onClick={handleClearAll}
            >
              {i18n('Clear')}
            </button>
          </div>

          <Show when={!loading() && records().length > 0}>
            <div class={styles.countMeta}>
              {i18n('Exterayond.Ayu.ViewDeleted.Count', [filteredRecords().length, records().length])}
            </div>
          </Show>

          <Show
            when={!loading()}
            fallback={
              <div class={styles.loading}>
                <div class={styles.spinner}>
                  <Spinner thickness={1 / 12} stroke="currentColor" />
                </div>
              </div>
            }
          >
            <Show
              when={filteredRecords().length > 0}
              fallback={<div class={styles.empty}>{i18n('Exterayond.Ayu.ViewDeleted.Empty')}</div>}
            >
              <div class={styles.list}>
                <For each={filteredRecords()}>{(rec) => {
                  const mediaLabel = () => getMediaLabel(rec.message);
                  const sentTs = () => rec.date || rec.message?.date || rec.deletedAt;
                  const peerLabel = () => peerTitles()[rec.peerId] || String(rec.peerId);
                  return (
                    <div class={styles.card}>
                      <div class={styles.meta}>
                        <div class={styles.metaLeft}>
                          <span class={styles.peerTitle}>{peerLabel()}</span>
                          <div class={styles.timestamps}>
                            <span>{i18n('Exterayond.Ayu.ViewDeleted.Sent', [formatFullSentTime(sentTs())])}</span>
                            <span>{i18n('Exterayond.Ayu.ViewDeleted.DeletedAt', [formatFullSentTime(rec.deletedAt)])}</span>
                          </div>
                        </div>
                        <div class={styles.actions}>
                          <Show when={rec.message?.message || mediaLabel()}>
                            <button
                              type="button"
                              class={styles.actionBtn}
                              title={I18n.format('Copy', true)}
                              onClick={() => handleCopy(rec)}
                            >
                              <IconTsx icon="copy" />
                            </button>
                          </Show>
                          <button
                            type="button"
                            class={`${styles.actionBtn} ${styles.deleteBtn}`}
                            title={I18n.format('Delete', true)}
                            onClick={() => void handleDeleteOne(rec)}
                          >
                            <IconTsx icon="delete" />
                          </button>
                        </div>
                      </div>
                      <Show when={mediaLabel()}>{(label) => (
                        <span class={styles.mediaBadge}>{label()}</span>
                      )}</Show>
                      <Show when={rec.message?.message}>
                        <div class={styles.text} dir="auto">{rec.message.message}</div>
                      </Show>
                    </div>
                  );
                }}</For>
              </div>
            </Show>
          </Show>
        </PopupElement.Body>
        <PopupElement.Footer>
          <PopupElement.FooterButton langKey="Close" cancel />
        </PopupElement.Footer>
      </PopupElement>
    );
  });
}

if(import.meta.hot) import.meta.hot.accept();
