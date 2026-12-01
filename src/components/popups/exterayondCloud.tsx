import {createSignal, onMount, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import Row from '@components/rowTsx';
import Section from '@components/section';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import {toast, toastNew} from '@components/toast';
import confirmationPopup from '@components/confirmationPopup';
import {i18n, I18n, LangPackKey} from '@lib/langPack';
import rootScope from '@lib/rootScope';
import noop from '@helpers/noop';
import {
  deleteCloudBackup,
  fetchCloudSyncedDate,
  formatSyncDate,
  getLocalSyncedDate,
  isAutoSync,
  restoreFromCloud,
  setAutoSync,
  syncToCloud
} from '@lib/exteraCloud';
import styles from './exterayondCloud.module.scss';

type BusyState = 'idle' | 'uploading' | 'restoring' | 'clearing';

/**
 * The web port of `OpenExteraCloudActivity` (opened by the hub header's cloud
 * item, like Android's root action bar): the settings copy travels through
 * the storage bot the phone uses, so the cloud copy is the same one. The
 * hero, the status rows, the three actions and the auto-sync option are the
 * screen's sections; Android's "include API keys" option is not ported (the
 * AI-config section it toggles has no web counterpart). Android restarts the
 * app after a restore — the web settings apply live, so the confirmation
 * says so instead.
 */
export default function showExterayondCloudPopup() {
  createPopup(() => {
    const [busy, setBusy] = createSignal<BusyState>('idle');
    const [cloudDate, setCloudDate] = createSignal<number>(undefined);
    const [localTick, setLocalTick] = createSignal(0);
    const [autoSync, setAutoSyncState] = createSignal(isAutoSync());

    const refreshCloudDate = async() => {
      setCloudDate(undefined);
      try {
        setCloudDate(await fetchCloudSyncedDate());
      } catch(err) {
        setCloudDate(-1);
        console.error('extera cloud: cannot read the cloud date', err);
      }
    };

    onMount(() => {
      void refreshCloudDate();
    });

    const hasCloudCopy = () => (cloudDate() ?? -1) > 0;
    const isBusy = () => busy() !== 'idle';

    const showFailed = (langKey: LangPackKey, err?: string) => {
      toast(I18n.format(langKey, true) + (err ? ': ' + err : ''));
    };

    // * Android guards every action with `state != IDLE` — one action at a
    // * time, the other rows grayed while one runs
    const runAction = async(action: Exclude<BusyState, 'idle'>, run: () => Promise<void>, doneKey: LangPackKey, failedKey: LangPackKey) => {
      if(isBusy()) return;
      setBusy(action);
      try {
        await run();
        toastNew({langPackKey: doneKey});
        setLocalTick(Date.now());
        void refreshCloudDate();
      } catch(err) {
        showFailed(failedKey, err instanceof Error ? err.message : String(err));
      } finally {
        setBusy('idle');
      }
    };

    const upload = () => runAction('uploading', syncToCloud, 'Exterayond.Cloud.Uploaded', 'Exterayond.Cloud.SyncFailed');

    const restore = () => confirmationPopup({
      managers: rootScope.managers,
      titleLangKey: 'Exterayond.Cloud.Restore',
      descriptionLangKey: 'Exterayond.Cloud.Restore.Confirm',
      button: {langKey: 'Exterayond.Cloud.Restore.Action'}
    }).then(() => runAction('restoring', restoreFromCloud, 'Exterayond.Cloud.Restored', 'Exterayond.Cloud.RestoreFailed')).catch(noop);

    const clear = () => confirmationPopup({
      managers: rootScope.managers,
      titleLangKey: 'Exterayond.Cloud.Clear',
      descriptionLangKey: 'Exterayond.Cloud.Clear.Confirm',
      button: {langKey: 'Exterayond.Cloud.Clear.Action', isDanger: true}
    }).then(() => runAction('clearing', deleteCloudBackup, 'Exterayond.Cloud.Cleared', 'Exterayond.Cloud.ClearFailed')).catch(noop);

    const toggleAutoSync = (value: boolean) => {
      setAutoSync(value);
      setAutoSyncState(value);
    };

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.Cloud.Title')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body>
          {/* Android's TYPE_HERO row — the title and the subtitle on the card */}
          <div class={styles.hero}>
            <div class={styles['hero-title']}>{i18n('Exterayond.Cloud.Hero.Title')}</div>
            <div class={styles['hero-subtitle']}>{i18n('Exterayond.Cloud.Hero.Text')}</div>
          </div>
          <Section name="Exterayond.Cloud.Status">
            <Row>
              <Row.Title titleRight={(localTick(), formatSyncDate(getLocalSyncedDate()))} titleRightSecondary>
                {i18n('Exterayond.Cloud.Local')}
              </Row.Title>
            </Row>
            <Row>
              <Row.Title
                titleRight={cloudDate() === undefined ? i18n('Exterayond.Cloud.Checking') : formatSyncDate(cloudDate())}
                titleRightSecondary
              >
                {i18n('Exterayond.Cloud.Remote')}
              </Row.Title>
            </Row>
          </Section>
          <Section name="Exterayond.Cloud.Actions">
            <Row clickable={upload} disabled={busy() === 'restoring' || busy() === 'clearing'}>
              <Row.Icon icon="cloud" />
              <Row.Title>{i18n(busy() === 'uploading' ? 'Exterayond.Cloud.Uploading' : 'Exterayond.Cloud.Upload')}</Row.Title>
            </Row>
            <Row
              clickable={restore}
              disabled={busy() === 'idle' ? !hasCloudCopy() : busy() !== 'restoring'}
            >
              <Row.Icon icon="download" />
              <Row.Title>{i18n(busy() === 'restoring' ? 'Exterayond.Cloud.Restoring' : 'Exterayond.Cloud.Restore')}</Row.Title>
            </Row>
            <Row
              clickable={clear}
              disabled={busy() === 'idle' ? !hasCloudCopy() : busy() !== 'clearing'}
              color="danger"
            >
              <Row.Icon icon="bin_filled" />
              <Row.Title>{i18n(busy() === 'clearing' ? 'Exterayond.Cloud.Clearing' : 'Exterayond.Cloud.Clear')}</Row.Title>
            </Row>
          </Section>
          <Section name="Exterayond.Cloud.Options" caption="Exterayond.Cloud.AutoSync.Info">
            <Row>
              <Row.CheckboxFieldToggle>
                <CheckboxFieldTsx
                  toggle
                  checked={autoSync()}
                  disabled={isBusy()}
                  onChange={toggleAutoSync}
                />
              </Row.CheckboxFieldToggle>
              <Row.Title>{i18n('Exterayond.Cloud.AutoSync')}</Row.Title>
            </Row>
          </Section>
        </PopupElement.Body>
      </PopupElement>
    );
  });
}
