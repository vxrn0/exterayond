import {createMemo, createSignal, onCleanup, onMount, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import {Spinner} from '@components/spinner';
import {IconTsx} from '@components/iconTsx';
import App from '@config/app';
import {i18n, LangPackKey} from '@lib/langPack';
import {checkForUpdates, UpdatesCheck} from '@lib/exterayondUpdates';
import noop from '@helpers/noop';
import parseMarkdown from '@lib/richTextProcessor/parseMarkdown';
import wrapRichText from '@lib/richTextProcessor/wrapRichText';
import styles from './exterayondUpdates.module.scss';

const APP_ICON_PATH = 'assets/img/android-chrome-192x192.png';

const STATUS_LANG_KEY: Record<UpdatesCheck['state'], LangPackKey> = {
  checking: 'Exterayond.Updates.Checking',
  latest: 'Exterayond.Updates.Latest',
  available: 'Exterayond.Updates.Available',
  failed: 'Exterayond.Updates.Failed'
};

/**
 * The web port of Android's `UpdaterSheet`, opened by the hub's About logo
 * (`AboutHeaderCell.setOnLogoClickListener`): check the deployed version
 * against the running one, show the result and the deployed version's
 * changelog. Android's "download & install" becomes a page reload — the web
 * client fetches its bundle anew.
 */
export default function showExterayondUpdatesPopup() {
  createPopup(() => {
    const [check, setCheck] = createSignal<UpdatesCheck>({
      state: 'checking',
      currentVersion: App.versionFull
    });

    let cancelled = false;
    let requestId = 0;

    const runCheck = () => {
      const id = ++requestId;
      setCheck({state: 'checking', currentVersion: App.versionFull});
      checkForUpdates().then((result) => {
        if(!cancelled && id === requestId) setCheck(result);
      });
    };

    onMount(runCheck);
    onCleanup(() => {
      cancelled = true;
    });

    const changelog = createMemo(() => {
      const text = check().changelog;
      if(!text) return undefined;
      const [message, entities] = parseMarkdown(text, []);
      return wrapRichText(message, {entities});
    });

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.Updates')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <div class={styles.hero}>
            <img class={styles.logo} src={APP_ICON_PATH} alt="" draggable={false} />
            <div class={styles.version} dir="ltr">{check().currentVersion}</div>
          </div>
          <div class={styles.status} data-state={check().state}>
            <Show
              when={check().state !== 'checking'}
              fallback={
                <div class={styles.spinner}>
                  <Spinner thickness={1 / 12} stroke="currentColor" />
                </div>
              }
            >
              <IconTsx
                class={styles.icon}
                icon={check().state === 'latest' ? 'check' : check().state === 'available' ? 'download' : 'warning_filled'}
              />
            </Show>
            <div>{i18n(STATUS_LANG_KEY[check().state])}</div>
          </div>
          <Show when={check().newVersion}>
            <div class={styles.status}>
              <div dir="ltr">{check().newVersion}</div>
            </div>
          </Show>
          <Show when={changelog()}>
            <div class={styles.changelog}>{changelog()}</div>
          </Show>
        </PopupElement.Body>
        <Show when={check().state === 'available' || check().state === 'failed'}>
          <PopupElement.Footer>
            <Show when={check().state === 'available'}>
              <PopupElement.FooterButton
                iconLeft="download"
                langKey="Exterayond.Updates.Reload"
                callback={() => {
                  Promise.resolve(navigator.serviceWorker?.getRegistration?.().then((reg) => reg?.update()))
                  .catch(noop)
                  .finally(() => location.reload());
                }}
              />
            </Show>
            <Show when={check().state === 'failed'}>
              <PopupElement.FooterButton
                langKey="Exterayond.Updates.Retry"
                callback={runCheck}
              />
            </Show>
          </PopupElement.Footer>
        </Show>
      </PopupElement>
    );
  });
}
