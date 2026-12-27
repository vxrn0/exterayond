import {createSignal, onCleanup, onMount, Show} from 'solid-js';
import {IconTsx} from '@components/iconTsx';
import I18n, {i18n} from '@lib/langPack';
import {exterayondSettings} from '@stores/exterayondSettings';
import {hasBossLockPin, unlockBossScreen} from '@lib/exterayondBossLock';
import styles from './exterayondBossLockOverlay.module.scss';

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
}

export default function ExterayondBossLockOverlay() {
  const [clock, setClock] = createSignal(formatClock(new Date()));
  const [pin, setPin] = createSignal('');
  const [error, setError] = createSignal(false);
  const [shake, setShake] = createSignal(false);
  let inputRef: HTMLInputElement | undefined;
  let buttonRef: HTMLButtonElement | undefined;

  const timer = setInterval(() => setClock(formatClock(new Date())), 15_000);
  onCleanup(() => clearInterval(timer));

  onMount(() => {
    setTimeout(() => {
      if(hasBossLockPin()) {
        inputRef?.focus();
      } else {
        buttonRef?.focus();
      }
    }, 30);
  });

  const handleUnlock = async(event?: Event) => {
    event?.preventDefault();
    const ok = await unlockBossScreen(pin());
    if(!ok) {
      setError(true);
      setShake(false);
      queueMicrotask(() => setShake(true));
      setPin('');
      inputRef?.focus();
    }
  };

  return (
    <div
      class={`${styles.overlay} ${exterayondSettings.OEDesktopBossKeyBlurBackdrop ? styles.blurred : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={I18n.format('Exterayond.BossLock.Title', true)}
    >
      <div class={`${styles.card} ${shake() ? styles.shake : ''}`}>
        <div class={styles.iconWrap}>
          <IconTsx icon="lock_filled" />
        </div>
        <div class={styles.time}>{clock()}</div>
        <div class={styles.title}>{i18n('Exterayond.BossLock.Title')}</div>
        <div class={styles.subtitle}>
          {hasBossLockPin() ? i18n('Exterayond.BossLock.EnterPin') : i18n('Exterayond.BossLock.ClickToUnlock')}
        </div>
        <form class={styles.form} onSubmit={handleUnlock}>
          <Show when={hasBossLockPin()}>
            <input
              ref={inputRef}
              type="password"
              class={styles.pinInput}
              value={pin()}
              onInput={(e) => {
                setPin(e.currentTarget.value);
                setError(false);
              }}
              placeholder={I18n.format('Exterayond.BossLock.PinPlaceholder', true)}
              autocomplete="off"
            />
          </Show>
          <Show when={error()}>
            <div class={styles.error}>{i18n('Exterayond.BossLock.WrongPin')}</div>
          </Show>
          <button ref={buttonRef} type="submit" class={styles.unlockBtn}>
            {i18n('Exterayond.BossLock.Unlock')}
          </button>
        </form>
      </div>
    </div>
  );
}
