import {createSignal, onMount} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import {toastNew} from '@components/toast';
import I18n, {i18n} from '@lib/langPack';
import styles from './exterayondPushDiagnostics.module.scss';

type StatusTone = 'ok' | 'warn' | 'err';

interface DiagEntry {
  label: string;
  value: string;
  detail?: string;
  tone: StatusTone;
}

const toneClass = (tone: StatusTone) =>
  tone === 'ok' ? styles.statusOk : tone === 'warn' ? styles.statusWarn : styles.statusErr;

export default function showExterayondPushDiagnosticsPopup() {
  createPopup(() => {
    const [entries, setEntries] = createSignal<DiagEntry[]>([]);
    const [sending, setSending] = createSignal(false);

    const inspect = async() => {
      const next: DiagEntry[] = [];

      // 1. Notification permission
      if(typeof Notification === 'undefined') {
        next.push({
          label: I18n.format('Exterayond.PushDiag.Permission', true),
          value: 'Unsupported',
          tone: 'err'
        });
      } else {
        const perm = Notification.permission;
        next.push({
          label: I18n.format('Exterayond.PushDiag.Permission', true),
          value: perm,
          tone: perm === 'granted' ? 'ok' : perm === 'default' ? 'warn' : 'err'
        });
      }

      // 2. Service Worker registration & state
      let swReg: ServiceWorkerRegistration | undefined;
      if(!('serviceWorker' in navigator)) {
        next.push({
          label: I18n.format('Exterayond.PushDiag.ServiceWorker', true),
          value: 'Unsupported',
          tone: 'err'
        });
      } else {
        try {
          swReg = await navigator.serviceWorker.getRegistration();
          const worker = swReg?.active ?? swReg?.waiting ?? swReg?.installing;
          next.push({
            label: I18n.format('Exterayond.PushDiag.ServiceWorker', true),
            value: worker ? worker.state : 'Not registered',
            detail: swReg?.scope,
            tone: swReg?.active ? 'ok' : worker ? 'warn' : 'err'
          });
        } catch(err) {
          next.push({
            label: I18n.format('Exterayond.PushDiag.ServiceWorker', true),
            value: 'Error',
            detail: err instanceof Error ? err.message : String(err),
            tone: 'err'
          });
        }
      }

      // 3. PushManager subscription status
      if(!swReg || !('pushManager' in swReg)) {
        next.push({
          label: I18n.format('Exterayond.PushDiag.PushManager', true),
          value: 'Unavailable',
          tone: swReg ? 'err' : 'warn'
        });
      } else {
        try {
          const sub = await swReg.pushManager.getSubscription();
          next.push({
            label: I18n.format('Exterayond.PushDiag.PushManager', true),
            value: sub ? 'Subscribed' : 'Not subscribed',
            detail: sub ? sub.endpoint.slice(0, 64) + (sub.endpoint.length > 64 ? '…' : '') : undefined,
            tone: sub ? 'ok' : 'warn'
          });
        } catch(err) {
          next.push({
            label: I18n.format('Exterayond.PushDiag.PushManager', true),
            value: 'Error',
            detail: err instanceof Error ? err.message : String(err),
            tone: 'err'
          });
        }
      }

      setEntries(next);
    };

    const sendTestNotification = async() => {
      if(sending()) return;
      if(typeof Notification === 'undefined') {
        toastNew({langPackKey: 'Exterayond.PushDiag.Unsupported'});
        return;
      }

      setSending(true);
      try {
        let perm = Notification.permission;
        if(perm === 'default') {
          perm = await Notification.requestPermission();
        }
        if(perm !== 'granted') {
          toastNew({langPackKey: 'Exterayond.PushDiag.PermissionDenied'});
          await inspect();
          return;
        }

        const title = 'exterayond';
        const body = I18n.format('Exterayond.PushDiag.TestBody', true);
        const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
        if(reg?.active) {
          await reg.showNotification(title, {body, tag: 'exterayond-push-diag'});
        } else {
          new Notification(title, {body, tag: 'exterayond-push-diag'});
        }
        toastNew({langPackKey: 'Exterayond.PushDiag.TestSent'});
        await inspect();
      } catch{
        toastNew({langPackKey: 'Exterayond.PushDiag.TestFailed'});
      } finally {
        setSending(false);
      }
    };

    onMount(() => {
      void inspect();
    });

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.PushDiag.Title')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body>
          <div class={styles.body}>
            {entries().map((entry) => (
              <div class={styles.card}>
                <div>
                  <div class={styles.cardLabel}>{entry.label}</div>
                  {entry.detail && <div class={styles.cardDetail}>{entry.detail}</div>}
                </div>
                <span class={toneClass(entry.tone)}>{entry.value}</span>
              </div>
            ))}
            <div class={styles.actions}>
              <button type="button" class={styles.btn} onClick={() => void inspect()}>
                {i18n('Exterayond.PushDiag.Refresh')}
              </button>
              <button
                type="button"
                class={`${styles.btn} ${styles.btnPrimary}`}
                disabled={sending()}
                onClick={() => void sendTestNotification()}
              >
                {i18n('Exterayond.PushDiag.SendTest')}
              </button>
            </div>
            <div class={styles.note}>{i18n('Exterayond.PushDiag.Note')}</div>
          </div>
        </PopupElement.Body>
      </PopupElement>
    );
  });
}
