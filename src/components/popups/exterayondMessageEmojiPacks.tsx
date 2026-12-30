import {For, Show, createSignal, onMount, useContext} from 'solid-js';
import PopupElement, {PopupContext, createPopup} from '@components/popups/indexTsx';
import showStickersPopup from '@components/popups/stickers';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import {i18n} from '@lib/langPack';
import rootScope from '@lib/rootScope';
import type {InputStickerSet, Message} from '@layer';
import styles from './exterayondMessageEmojiPacks.module.scss';

type NonEmptyStickerSetInput = Exclude<InputStickerSet, InputStickerSet.inputStickerSetEmpty>;

export interface MessageEmojiPackItem {
  id: string;
  title: string;
  shortName: string;
  count: number;
  stickerSetInput?: NonEmptyStickerSetInput;
}

export interface ExterayondMessageEmojiPacksProps {
  docIds: string[];
  previewPacks?: MessageEmojiPackItem[];
}

/** Extracts unique custom emoji document IDs from a message's entities. */
export function extractCustomEmojiIds(message?: Message): string[] {
  if(!message || message._ !== 'message' || !message.entities?.length) {
    return [];
  }
  const seen = new Set<string>();
  const ids: string[] = [];
  for(const entity of message.entities) {
    if(entity._ === 'messageEntityCustomEmoji' && entity.document_id) {
      const id = String(entity.document_id);
      if(!seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }
  }
  return ids;
}

const stickerSetKey = (input: InputStickerSet): string => {
  if(input._ === 'inputStickerSetID') return `id:${input.id}`;
  if(input._ === 'inputStickerSetShortName') return `short:${input.short_name}`;
  return input._;
};

/**
 * Lists every custom emoji pack referenced inside a message and opens the
 * native sticker/emoji set viewer when selected (`MessageEmojiPacks`).
 */
export default function showExterayondMessageEmojiPacksPopup(props: ExterayondMessageEmojiPacksProps) {
  createPopup(() => {
    const context = useContext(PopupContext);
    const [loading, setLoading] = createSignal(!props.previewPacks);
    const [packs, setPacks] = createSignal<MessageEmojiPackItem[]>(props.previewPacks ?? []);
    const [error, setError] = createSignal(false);

    onMount(() => {
      if(props.previewPacks) return;
      const managers = bindManagersToSession(rootScope.managers);
      if(!props.docIds.length) {
        setLoading(false);
        return;
      }

      void (async() => {
        try {
          const docs = await managers.appEmojiManager.getCustomEmojiDocuments(props.docIds);
          const uniqueSets = new Map<string, NonEmptyStickerSetInput>();
          for(const doc of docs) {
            const input = doc?.stickerSetInput;
            if(!input) continue;
            const key = stickerSetKey(input);
            if(!uniqueSets.has(key)) {
              uniqueSets.set(key, input);
            }
          }

          const resolved: MessageEmojiPackItem[] = [];
          for(const [key, input] of uniqueSets) {
            try {
              const full = await managers.appStickersManager.getStickerSet(input, {useCache: true});
              if(full?.set) {
                resolved.push({
                  id: String(full.set.id ?? key),
                  title: full.set.title || full.set.short_name || key,
                  shortName: full.set.short_name || '',
                  count: full.set.count || full.documents?.length || 0,
                  stickerSetInput: input
                });
              }
            } catch{
              // Skip deleted or inaccessible emoji packs
            }
          }
          setPacks(resolved);
        } catch{
          setError(true);
        } finally {
          setLoading(false);
        }
      })();
    });

    const openPack = (pack: MessageEmojiPackItem) => {
      if(!pack.stickerSetInput) return;
      context.hide();
      showStickersPopup(pack.stickerSetInput, true);
    };

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.MessageEmojiPacks.Title')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <Show when={!loading()} fallback={<div class={styles.status}>{i18n('Loading')}</div>}>
            <Show when={!error()} fallback={<div class={styles.status}>{i18n('Error.AnError')}</div>}>
              <Show
                when={packs().length}
                fallback={<div class={styles.status}>{i18n('Exterayond.MessageEmojiPacks.Empty')}</div>}
              >
                <div class={styles.list}>
                  <For each={packs()}>{(pack) => (
                    <button
                      type="button"
                      class={styles.row}
                      onClick={() => openPack(pack)}
                    >
                      <div class={styles.meta}>
                        <span class={styles.title}>{pack.title}</span>
                        <span class={styles.subtitle}>
                          {pack.shortName ? `@${pack.shortName} · ` : ''}{pack.count}
                        </span>
                      </div>
                      <span class={styles.openBadge}>{i18n('ViewPackPreview')}</span>
                    </button>
                  )}</For>
                </div>
              </Show>
            </Show>
          </Show>
        </PopupElement.Body>
      </PopupElement>
    );
  });
}

if(import.meta.hot) import.meta.hot.accept();
