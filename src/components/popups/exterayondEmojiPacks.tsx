import {createSignal, For, onMount, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import {i18n} from '@lib/langPack';
import {toast, toastNew} from '@components/toast';
import confirmationPopup from '@components/confirmationPopup';
import rootScope from '@lib/rootScope';
import noop from '@helpers/noop';
import {setExterayondSetting, useExterayondSettings} from '@stores/exterayondSettings';
import {
  deleteEmojiPack,
  EMOJI_PACK_CATALOG,
  formatPackSize,
  installEmojiPackFromCatalog,
  installEmojiPackFromFile,
  listEmojiPacks,
  setActiveEmojiPack,
  type EmojiCatalogEntry,
  type EmojiPackMeta
} from '@lib/exterayondEmojiPacks';
import styles from './exterayondEmojiPacks.module.scss';

const EMOJI_PREVIEW_STRIP = '😀🎉🚀🔥❤️👍🌟🎵';

export default function showExterayondEmojiPacksPopup() {
  createPopup(() => {
    const [settings] = useExterayondSettings();
    const [packs, setPacks] = createSignal<EmojiPackMeta[]>([]);
    const [loading, setLoading] = createSignal(true);
    const [busyId, setBusyId] = createSignal<string | null>(null);
    const [errorMessage, setErrorMessage] = createSignal<string>('');

    const refresh = async() => {
      setLoading(true);
      try {
        setPacks(await listEmojiPacks());
      } finally {
        setLoading(false);
      }
    };

    onMount(() => {
      void refresh();
    });

    const handleUpload = () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.ttf,.otf,.woff2';
      input.onchange = async() => {
        const file = input.files?.[0];
        if(!file) return;
        setErrorMessage('');
        setBusyId('upload');
        try {
          const meta = await installEmojiPackFromFile(file);
          await setActiveEmojiPack(meta.id);
          setExterayondSetting('OEEmojiCustomFontEnabled', true);
          toastNew({langPackKey: 'Exterayond.EmojiPacks.Installed', langPackArguments: [meta.name]});
          await refresh();
        } catch(err) {
          const message = err instanceof Error ? err.message : String(err);
          setErrorMessage(message);
          toast(message);
        } finally {
          setBusyId(null);
        }
      };
      input.click();
    };

    const handleInstallCatalog = async(entry: EmojiCatalogEntry) => {
      setErrorMessage('');
      setBusyId(entry.id);
      try {
        const meta = await installEmojiPackFromCatalog(entry);
        toastNew({langPackKey: 'Exterayond.EmojiPacks.Installed', langPackArguments: [meta.name]});
        await refresh();
      } catch(err) {
        const message = err instanceof Error ? err.message : String(err);
        setErrorMessage(message);
        toast(message);
      } finally {
        setBusyId(null);
      }
    };

    const handleActivate = async(id: string) => {
      setErrorMessage('');
      setBusyId(id);
      try {
        await setActiveEmojiPack(id);
        setExterayondSetting('OEEmojiCustomFontEnabled', true);
      } finally {
        setBusyId(null);
      }
    };

    const handleDelete = (pack: EmojiPackMeta) => {
      confirmationPopup({
        managers: rootScope.managers,
        titleLangKey: 'Exterayond.EmojiPacks.Delete',
        descriptionLangKey: 'Exterayond.EmojiPacks.Delete.Confirm',
        descriptionLangArgs: [pack.name],
        button: {langKey: 'Delete', isDanger: true}
      }).then(async() => {
        setBusyId(pack.id);
        try {
          await deleteEmojiPack(pack.id);
          toastNew({langPackKey: 'Exterayond.EmojiPacks.Deleted'});
          await refresh();
        } finally {
          setBusyId(null);
        }
      }).catch(noop);
    };

    const isCatalogInstalled = (catalogId: string) =>
      packs().some((p) => p.catalogId === catalogId);

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.EmojiPacks.Title')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <div class={styles.toggleRow}>
            <div class={styles.toggleMeta}>
              <div class={styles.toggleTitle}>{i18n('Exterayond.EmojiPacks.Enable')}</div>
              <div class={styles.toggleSub}>{i18n('Exterayond.EmojiPacks.Enable.Info')}</div>
            </div>
            <CheckboxFieldTsx
              toggle
              checked={settings.OEEmojiCustomFontEnabled}
              onChange={(value) => setExterayondSetting('OEEmojiCustomFontEnabled', value)}
            />
          </div>

          <div class={styles.previewCard}>
            <div class={styles.previewLabel}>{i18n('Exterayond.EmojiPacks.Preview')}</div>
            <div class={`${styles.previewStrip} exterayond-emoji-preview`}>
              {EMOJI_PREVIEW_STRIP}
            </div>
          </div>

          <Show when={errorMessage()}>
            <div class={styles.errorBanner}>{errorMessage()}</div>
          </Show>

          <div class={styles.sectionHeader}>
            <span>{i18n('Exterayond.EmojiPacks.Installed.Title')}</span>
            <button
              type="button"
              class={`${styles.btn} ${styles.btnPrimary}`}
              disabled={busyId() !== null}
              onClick={handleUpload}
            >
              {busyId() === 'upload' ? i18n('Exterayond.EmojiPacks.Installing') : i18n('Exterayond.EmojiPacks.Upload')}
            </button>
          </div>

          <Show
            when={!loading() && packs().length > 0}
            fallback={
              <div class={styles.empty}>
                {loading() ? i18n('Loading') : i18n('Exterayond.EmojiPacks.Empty')}
              </div>
            }
          >
            <div class={styles.list}>
              <For each={packs()}>{(pack) => {
                const isActive = () => settings.OEEmojiPackId === pack.id && settings.OEEmojiCustomFontEnabled;
                return (
                  <div class={`${styles.card} ${isActive() ? styles.cardActive : ''}`}>
                    <div class={styles.cardInfo}>
                      <div class={styles.cardTitle}>
                        <span>{pack.name}</span>
                        <Show when={isActive()}>
                          <span class={styles.activeBadge}>{i18n('Exterayond.EmojiPacks.Active')}</span>
                        </Show>
                      </div>
                      <div class={styles.cardSub}>
                        {`${pack.format.toUpperCase()} · ${formatPackSize(pack.size)}${pack.license ? ` · ${pack.license}` : ''}`}
                      </div>
                    </div>
                    <div class={styles.actions}>
                      <Show when={!isActive()}>
                        <button
                          type="button"
                          class={styles.btn}
                          disabled={busyId() !== null}
                          onClick={() => handleActivate(pack.id)}
                        >
                          {i18n('Exterayond.EmojiPacks.Use')}
                        </button>
                      </Show>
                      <button
                        type="button"
                        class={`${styles.btn} ${styles.btnDanger}`}
                        disabled={busyId() !== null}
                        onClick={() => handleDelete(pack)}
                      >
                        {i18n('Delete')}
                      </button>
                    </div>
                  </div>
                );
              }}</For>
            </div>
          </Show>

          <div class={styles.sectionHeader}>
            <span>{i18n('Exterayond.EmojiPacks.Catalog')}</span>
          </div>
          <div class={styles.list}>
            <For each={EMOJI_PACK_CATALOG}>{(entry) => (
              <div class={styles.card}>
                <div class={styles.cardInfo}>
                  <div class={styles.cardTitle}>{entry.name}</div>
                  <div class={styles.cardSub}>
                    {`${entry.description} · ${entry.license} · ${entry.approxSizeLabel}`}
                  </div>
                  <Show when={entry.corsNote}>
                    <div class={styles.corsNote}>{entry.corsNote}</div>
                  </Show>
                </div>
                <div class={styles.actions}>
                  <button
                    type="button"
                    class={styles.btn}
                    disabled={busyId() !== null}
                    onClick={() => handleInstallCatalog(entry)}
                  >
                    {busyId() === entry.id ?
                      i18n('Exterayond.EmojiPacks.Downloading') :
                      isCatalogInstalled(entry.id) ?
                        i18n('Exterayond.EmojiPacks.Reinstall') :
                        i18n('Exterayond.EmojiPacks.Download')}
                  </button>
                </div>
              </div>
            )}</For>
          </div>
        </PopupElement.Body>
        <PopupElement.Footer>
          <PopupElement.FooterButton langKey="Close" cancel />
        </PopupElement.Footer>
      </PopupElement>
    );
  });
}
