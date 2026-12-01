import {createSignal, For, onCleanup, onMount, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import {Spinner} from '@components/spinner';
import {IconTsx} from '@components/iconTsx';
import {toastNew} from '@components/toast';
import {copyTextToClipboard} from '@helpers/clipboard';
import {formatFullSentTime} from '@helpers/date';
import {i18n} from '@lib/langPack';
import rootScope from '@lib/rootScope';
import wrapRichText from '@lib/richTextProcessor/wrapRichText';
import type {Message, MessageEntity} from '@layer';
import type {AyuEditedMessageRecord} from '@lib/exterayondAyu';
import styles from './exterayondEditHistory.module.scss';

export interface ExterayondEditHistoryProps {
  peerId: PeerId;
  mid: number;
  currentMessage?: Message.message;
  previewRevisions?: AyuEditedMessageRecord[];
}

const renderRevisionText = (text: string, entities?: MessageEntity[]) =>
  entities?.length ? wrapRichText(text, {entities}) : text;

/**
 * Displays locally saved edit revisions for a message (`AYU-02`), in
 * chronological order followed by the current message text.
 */
export default function showExterayondEditHistoryPopup(props: ExterayondEditHistoryProps) {
  createPopup(() => {
    const [loading, setLoading] = createSignal(!props.previewRevisions);
    const [revisions, setRevisions] = createSignal<AyuEditedMessageRecord[]>(props.previewRevisions ?? []);

    let cancelled = false;
    onCleanup(() => {
      cancelled = true;
    });

    onMount(async() => {
      if(props.previewRevisions) return;
      try {
        const result = await rootScope.managers?.appMessagesManager?.getAyuEditHistory?.(props.peerId, props.mid);
        if(!cancelled) {
          setRevisions(result ?? []);
        }
      } catch{
        if(!cancelled) {
          setRevisions([]);
        }
      } finally {
        if(!cancelled) {
          setLoading(false);
        }
      }
    });

    const copyText = (text: string) => {
      void copyTextToClipboard(text);
      toastNew({langPackKey: 'TextCopied'});
    };

    const currentText = () => props.currentMessage?.message ?? '';
    const currentTimestamp = () => props.currentMessage?.edit_date || props.currentMessage?.date;

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.Ayu.EditHistory')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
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
              when={revisions().length > 0}
              fallback={<div class={styles.empty}>{i18n('Exterayond.Ayu.EditHistory.Empty')}</div>}
            >
              <div class={styles.list}>
                <For each={revisions()}>{(rev) => (
                  <div class={styles.card}>
                    <div class={styles.meta}>
                      <span class={styles.metaLeft}>
                        {formatFullSentTime(rev.editDate || rev.date || Math.floor(rev.savedAt / 1000))}
                      </span>
                      <button
                        type="button"
                        class={styles.copyBtn}
                        onClick={() => copyText(rev.text)}
                      >
                        <IconTsx icon="copy" />
                        <span>{i18n('Copy')}</span>
                      </button>
                    </div>
                    <div class={styles.text} dir="auto">
                      {renderRevisionText(rev.text, rev.entities)}
                    </div>
                  </div>
                )}</For>
                <Show when={props.currentMessage !== undefined}>
                  <div class={`${styles.card} ${styles.currentCard}`}>
                    <div class={styles.meta}>
                      <span class={styles.metaLeft}>
                        <span class={styles.label}>{i18n('Exterayond.Ayu.EditHistory.Current')}</span>
                        <Show when={currentTimestamp()}>{(ts) => (
                          <span>{formatFullSentTime(ts())}</span>
                        )}</Show>
                      </span>
                      <button
                        type="button"
                        class={styles.copyBtn}
                        onClick={() => copyText(currentText())}
                      >
                        <IconTsx icon="copy" />
                        <span>{i18n('Copy')}</span>
                      </button>
                    </div>
                    <div class={styles.text} dir="auto">
                      {renderRevisionText(currentText(), props.currentMessage?.entities)}
                    </div>
                  </div>
                </Show>
              </div>
            </Show>
          </Show>
        </PopupElement.Body>
      </PopupElement>
    );
  });
}
