import {createEffect, createSignal, onCleanup, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import {IconTsx} from '@components/iconTsx';
import {toastNew} from '@components/toast';
import {i18n} from '@lib/langPack';
import {
  downloadPngBlob,
  renderMessagesToPngBlob,
  type ExportableMessage
} from '@lib/exterayondMessageExport';
import styles from './exterayondMessageExport.module.scss';

export interface ExterayondMessageExportProps {
  messages: readonly ExportableMessage[];
  sourceTitle?: string;
}

/**
 * PNG screenshot composer popup (`MessageExport`, from `exteraGram`).
 * Renders up to 100 messages to an offscreen HTML5 Canvas with live preview,
 * light/dark presets, privacy toggles, clipboard copy, and PNG download.
 */
export default function showExterayondMessageExportPopup(props: ExterayondMessageExportProps) {
  createPopup(() => {
    const [theme, setTheme] = createSignal<'dark' | 'light'>('dark');
    const [showAuthors, setShowAuthors] = createSignal(true);
    const [showTime, setShowTime] = createSignal(true);
    const [showSource, setShowSource] = createSignal(true);
    const [blurText, setBlurText] = createSignal(false);
    const [watermark, setWatermark] = createSignal(true);

    const [previewUrl, setPreviewUrl] = createSignal<string>('');
    const [currentBlob, setCurrentBlob] = createSignal<Blob | null>(null);
    const [rendering, setRendering] = createSignal(false);
    const [errorText, setErrorText] = createSignal<string>('');

    let generation = 0;
    let activeUrl = '';

    const revokeActiveUrl = () => {
      if(activeUrl) {
        URL.revokeObjectURL(activeUrl);
        activeUrl = '';
      }
    };

    onCleanup(revokeActiveUrl);

    createEffect(() => {
      const currentTheme = theme();
      const authors = showAuthors();
      const time = showTime();
      const source = showSource();
      const blur = blurText();
      const mark = watermark();
      const gen = ++generation;

      setRendering(true);
      setErrorText('');

      void renderMessagesToPngBlob(props.messages, {
        sourceTitle: props.sourceTitle,
        theme: currentTheme,
        showAuthors: authors,
        showTime: time,
        showSource: source,
        blurText: blur,
        watermark: mark
      }).then((blob) => {
        if(gen !== generation) return;
        const nextUrl = URL.createObjectURL(blob);
        revokeActiveUrl();
        activeUrl = nextUrl;
        setCurrentBlob(blob);
        setPreviewUrl(nextUrl);
      }).catch((err: unknown) => {
        if(gen !== generation) return;
        revokeActiveUrl();
        setCurrentBlob(null);
        setPreviewUrl('');
        setErrorText(err instanceof Error ? err.message : 'Failed to render PNG');
      }).finally(() => {
        if(gen === generation) setRendering(false);
      });
    });

    const handleCopy = async() => {
      const blob = currentBlob();
      if(!blob) return;
      try {
        if(typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) {
          throw new Error('Clipboard image write not supported');
        }
        await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
        toastNew({langPackKey: 'Exterayond.MessageExport.Copied'});
      } catch{
        toastNew({langPackKey: 'Exterayond.MessageExport.CopyFailed'});
      }
    };

    const handleDownload = () => {
      const blob = currentBlob();
      if(!blob) return;
      const slug = (props.sourceTitle || 'messages')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'messages';
      downloadPngBlob(blob, `exterayond-${slug}.png`);
      toastNew({langPackKey: 'Exterayond.MessageExport.Downloaded'});
    };

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.MessageExport.Title')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <div class={styles.previewWrap}>
            <Show when={previewUrl()} fallback={
              <div class={styles.previewStatus}>
                {errorText() || i18n('Exterayond.MessageExport.Rendering')}
              </div>
            }>
              <img
                class={styles.previewImg}
                src={previewUrl()}
                alt={i18n('Exterayond.MessageExport.Title').textContent || 'Message export preview'}
              />
            </Show>
          </div>

          <div class={styles.themeRow}>
            <span class={styles.themeLabel}>{i18n('Exterayond.MessageExport.Theme')}</span>
            <div class={styles.themeButtons}>
              <button
                type="button"
                class={styles.themeBtn}
                classList={{[styles.isActive]: theme() === 'dark'}}
                onClick={() => setTheme('dark')}
              >
                {i18n('Exterayond.MessageExport.Theme.Dark')}
              </button>
              <button
                type="button"
                class={styles.themeBtn}
                classList={{[styles.isActive]: theme() === 'light'}}
                onClick={() => setTheme('light')}
              >
                {i18n('Exterayond.MessageExport.Theme.Light')}
              </button>
            </div>
          </div>

          <div class={styles.toggles}>
            <label class={styles.toggleRow}>
              <span>{i18n('Exterayond.MessageExport.ShowAuthors')}</span>
              <CheckboxFieldTsx toggle checked={showAuthors()} onChange={setShowAuthors} />
            </label>
            <label class={styles.toggleRow}>
              <span>{i18n('Exterayond.MessageExport.ShowTime')}</span>
              <CheckboxFieldTsx toggle checked={showTime()} onChange={setShowTime} />
            </label>
            <label class={styles.toggleRow}>
              <span>{i18n('Exterayond.MessageExport.ShowSource')}</span>
              <CheckboxFieldTsx toggle checked={showSource()} onChange={setShowSource} />
            </label>
            <label class={styles.toggleRow}>
              <span>{i18n('Exterayond.MessageExport.BlurText')}</span>
              <CheckboxFieldTsx toggle checked={blurText()} onChange={setBlurText} />
            </label>
            <label class={styles.toggleRow}>
              <span>{i18n('Exterayond.MessageExport.Watermark')}</span>
              <CheckboxFieldTsx toggle checked={watermark()} onChange={setWatermark} />
            </label>
          </div>

          <div class={styles.actions}>
            <button
              type="button"
              class={styles.secondaryBtn}
              disabled={!currentBlob() || rendering()}
              onClick={() => void handleCopy()}
            >
              <IconTsx icon="copy" />
              <span>{i18n('Exterayond.MessageExport.Copy')}</span>
            </button>
            <button
              type="button"
              class={styles.primaryBtn}
              disabled={!currentBlob() || rendering()}
              onClick={handleDownload}
            >
              <IconTsx icon="download" />
              <span>{i18n('Exterayond.MessageExport.Download')}</span>
            </button>
          </div>
        </PopupElement.Body>
      </PopupElement>
    );
  });
}

if(import.meta.hot) import.meta.hot.accept();
