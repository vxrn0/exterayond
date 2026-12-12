import {For, createMemo} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import {IconTsx} from '@components/iconTsx';
import {toastNew} from '@components/toast';
import {copyTextToClipboard} from '@helpers/clipboard';
import {i18n} from '@lib/langPack';
import {
  buildMessageDetailsRows,
  serializeMessageDetailsJson
} from '@lib/exterayondMessageDetails';
import type {Message} from '@layer';
import styles from './exterayondMessageDetails.module.scss';

export interface ExterayondMessageDetailsProps {
  peerId: PeerId;
  message: Message.message | Message.messageService;
}

/**
 * Displays structured metadata for a message (`W-4` / `NekoConfig.showMessageDetails`),
 * allowing one-click copy of any field or the full JSON payload.
 */
export default function showExterayondMessageDetailsPopup(props: ExterayondMessageDetailsProps) {
  createPopup(() => {
    const rows = createMemo(() => buildMessageDetailsRows(props.message, props.peerId));

    const copyText = (value: string) => {
      void copyTextToClipboard(value);
      toastNew({langPackKey: 'TextCopied'});
    };

    const copyJson = () => {
      copyText(serializeMessageDetailsJson(props.message));
    };

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.MessageDetails.Title')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <div class={styles.list}>
            <For each={rows()}>{(row) => (
              <button
                type="button"
                class={styles.row}
                onClick={() => copyText(row.value)}
              >
                <span class={styles.label}>{row.label}</span>
                <span class={styles.value} dir="auto">{row.value}</span>
              </button>
            )}</For>
          </div>
          <div class={styles.actions}>
            <button
              type="button"
              class={styles.copyJsonBtn}
              onClick={copyJson}
            >
              <IconTsx icon="copy" />
              <span>{i18n('Exterayond.MessageDetails.CopyJson')}</span>
            </button>
          </div>
        </PopupElement.Body>
      </PopupElement>
    );
  });
}
