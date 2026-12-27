import {createEffect, createSignal, For, onCleanup, onMount, Show, useContext} from 'solid-js';
import PopupElement, {createPopup, PopupContext} from '@components/popups/indexTsx';
import {IconTsx} from '@components/iconTsx';
import I18n, {i18n, LangPackKey} from '@lib/langPack';
import {
  markCommandPaletteLifecycle,
  type PaletteCategory,
  type PaletteItem,
  queryPalette,
  recordPaletteMru
} from '@lib/exterayondCommandPalette';
import styles from './exterayondCommandPalette.module.scss';

const CATEGORIES: {id: PaletteCategory; labelKey: LangPackKey; prefix: string}[] = [
  {id: 'all', labelKey: 'Exterayond.Palette.Cat.All', prefix: ''},
  {id: 'chats', labelKey: 'Exterayond.Palette.Cat.Chats', prefix: '@'},
  {id: 'folders', labelKey: 'Exterayond.Palette.Cat.Folders', prefix: '#'},
  {id: 'settings', labelKey: 'Exterayond.Palette.Cat.Settings', prefix: ','},
  {id: 'commands', labelKey: 'Exterayond.Palette.Cat.Commands', prefix: '>'}
];

export interface CommandPaletteOptions {
  initialQuery?: string;
  onSelectPeer?: (peerId: PeerId) => void | Promise<void>;
}

export default function showExterayondCommandPalette(options: CommandPaletteOptions = {}) {
  createPopup(() => {
    const context = useContext(PopupContext);
    const [query, setQuery] = createSignal(options.initialQuery || '');
    const [category, setCategory] = createSignal<PaletteCategory>('all');
    const [items, setItems] = createSignal<PaletteItem[]>([]);
    const [activeIndex, setActiveIndex] = createSignal(0);
    const [loading, setLoading] = createSignal(true);

    let inputRef: HTMLInputElement | undefined;
    let listRef: HTMLDivElement | undefined;
    let requestToken = 0;

    const close = () => {
      context.hide();
    };

    onMount(() => {
      markCommandPaletteLifecycle(true, close);
      setTimeout(() => inputRef?.focus(), 20);
    });

    onCleanup(() => {
      markCommandPaletteLifecycle(false);
    });

    createEffect(() => {
      const q = query();
      const cat = category();
      const token = ++requestToken;
      setLoading(true);
      void queryPalette(q, cat).then((results) => {
        if(token !== requestToken) return;
        setItems(results);
        setActiveIndex(0);
        setLoading(false);
      });
    });

    const scrollActiveIntoView = (index: number) => {
      const el = listRef?.children[index] as HTMLElement | undefined;
      el?.scrollIntoView({block: 'nearest'});
    };

    const executeItem = async(item: PaletteItem, shiftKey = false) => {
      recordPaletteMru(item.id);
      close();
      if(options.onSelectPeer && item.peerId) {
        await options.onSelectPeer(item.peerId);
        return;
      }
      await item.run({shiftKey});
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const list = items();
      if(event.key === 'ArrowDown') {
        event.preventDefault();
        const next = list.length ? (activeIndex() + 1) % list.length : 0;
        setActiveIndex(next);
        scrollActiveIntoView(next);
      } else if(event.key === 'ArrowUp') {
        event.preventDefault();
        const next = list.length ? (activeIndex() - 1 + list.length) % list.length : 0;
        setActiveIndex(next);
        scrollActiveIntoView(next);
      } else if(event.key === 'Tab') {
        event.preventDefault();
        const idx = CATEGORIES.findIndex((c) => c.id === category());
        const nextIdx = (idx + (event.shiftKey ? -1 : 1) + CATEGORIES.length) % CATEGORIES.length;
        setCategory(CATEGORIES[nextIdx].id);
      } else if(event.key === 'Enter') {
        event.preventDefault();
        const selected = list[activeIndex()];
        if(selected) void executeItem(selected, event.shiftKey);
      } else if(event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };

    return (
      <PopupElement class={styles.popup}>
        <div class={styles.dialog} onKeyDown={handleKeyDown}>
          <div class={styles.searchWrap}>
            <IconTsx class={styles.searchIcon} icon="search" />
            <input
              ref={inputRef}
              type="text"
              class={styles.input}
              value={query()}
              onInput={(e) => setQuery(e.currentTarget.value)}
              placeholder={I18n.format('Exterayond.Palette.Placeholder', true)}
              spellcheck={false}
              autocomplete="off"
            />
            <span class={styles.escHint}>ESC</span>
          </div>
          <div class={styles.tabs}>
            <For each={CATEGORIES}>
              {(cat) => (
                <button
                  type="button"
                  class={`${styles.tab} ${category() === cat.id ? styles.tabActive : ''}`}
                  onClick={() => {
                    setCategory(cat.id);
                    inputRef?.focus();
                  }}
                >
                  {i18n(cat.labelKey)}
                  <Show when={cat.prefix}>
                    {` (${cat.prefix})`}
                  </Show>
                </button>
              )}
            </For>
          </div>
          <div class={styles.list} ref={listRef} role="listbox">
            <Show
              when={items().length > 0}
              fallback={
                <div class={styles.empty}>
                  {loading() ? i18n('Loading') : i18n('Exterayond.Palette.Empty')}
                </div>
              }
            >
              <For each={items()}>
                {(item, idx) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx() === activeIndex()}
                    class={`${styles.item} ${idx() === activeIndex() ? styles.itemActive : ''}`}
                    onMouseEnter={() => setActiveIndex(idx())}
                    onClick={(e) => { void executeItem(item, e.shiftKey); }}
                  >
                    <div class={styles.itemIcon}>
                      <IconTsx icon={item.icon} />
                    </div>
                    <div class={styles.itemText}>
                      <div class={styles.itemTitle}>{item.title}</div>
                      <Show when={item.subtitle}>
                        <div class={styles.itemSubtitle}>{item.subtitle}</div>
                      </Show>
                    </div>
                    <div class={styles.itemMeta}>
                      <Show when={item.shortcut}>
                        <span class={styles.shortcut}>{item.shortcut}</span>
                      </Show>
                      <Show when={item.badge}>
                        <span class={styles.badge}>{item.badge}</span>
                      </Show>
                    </div>
                  </button>
                )}
              </For>
            </Show>
          </div>
          <div class={styles.footer}>
            <span>{i18n('Exterayond.Palette.FooterHint')}</span>
            <span>{i18n('Exterayond.Palette.PrefixHint')}</span>
          </div>
        </div>
      </PopupElement>
    );
  });
}
