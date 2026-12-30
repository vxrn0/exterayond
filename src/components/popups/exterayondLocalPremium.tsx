import {For, createMemo, createSignal} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import {toastNew} from '@components/toast';
import useIsNightTheme from '@hooks/useIsNightTheme';
import {I18n, i18n} from '@lib/langPack';
import rootScope from '@lib/rootScope';
import {useExterayondSettings} from '@stores/exterayondSettings';
import {
  OKLCH_PROFILE_SWATCHES,
  getLocalProfileBgColors,
  localPremiumState,
  resetLocalPremiumState,
  updateLocalPremiumState
} from '@lib/exterayondLocalPremium';
import styles from './exterayondLocalPremium.module.scss';

const intToHex = (color: number): string =>
  '#' + (color & 0xffffff).toString(16).padStart(6, '0');

const notifyOwnPeerUpdated = () => {
  if(rootScope.myId) {
    rootScope.dispatchEvent('peer_title_edit', {peerId: rootScope.myId});
  }
};

/**
 * Local Premium preview customizer (`OEOtherLocalPremium`):
 * OKLCH profile accent palette picker, local custom emoji status document ID,
 * optional pattern emoji ID, and `tg://emoji?id=` local fallback toggle.
 */
export default function showExterayondLocalPremiumPopup() {
  createPopup(() => {
    const [settings, setSetting] = useExterayondSettings();
    const isNight = useIsNightTheme();
    const state = localPremiumState;

    const [emojiStatusDraft, setEmojiStatusDraft] = createSignal(state().emojiStatusDocId);
    const [patternDraft, setPatternDraft] = createSignal(state().profilePatternDocId);
    const [customHexDraft, setCustomHexDraft] = createSignal(state().profileAccentHex || '#6750a4');

    const previewStyle = createMemo(() => {
      const colors = getLocalProfileBgColors(isNight(), state().profileAccentHex);
      if(!colors || colors.length < 2) return undefined;
      return {
        background: `linear-gradient(135deg, ${intToHex(colors[0])}, ${intToHex(colors[1])})`
      };
    });

    const selectSwatch = (hex: string) => {
      setCustomHexDraft(hex);
      updateLocalPremiumState({profileAccentHex: hex});
      notifyOwnPeerUpdated();
    };

    const clearAccent = () => {
      updateLocalPremiumState({profileAccentHex: ''});
      notifyOwnPeerUpdated();
    };

    const saveDocIds = () => {
      updateLocalPremiumState({
        emojiStatusDocId: emojiStatusDraft(),
        profilePatternDocId: patternDraft()
      });
      notifyOwnPeerUpdated();
      toastNew({langPackKey: 'Exterayond.LocalPremium.Saved'});
    };

    const handleReset = () => {
      resetLocalPremiumState();
      setEmojiStatusDraft('');
      setPatternDraft('');
      setCustomHexDraft('#6750a4');
      notifyOwnPeerUpdated();
    };

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.LocalPremium.CustomizeTitle')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <div class={styles.preview} style={previewStyle()}>
            <div class={styles.previewIdentity}>
              <span>{i18n('Exterayond.LocalPremium.PreviewName')}</span>
            </div>
            <span class={styles.previewMeta}>
              {state().profileAccentHex || i18n('Exterayond.LocalPremium.DefaultColor')}
            </span>
          </div>

          <div class={styles.toggleRow}>
            <div class={styles.toggleText}>
              <span class={styles.toggleTitle}>{i18n('Exterayond.LocalPremium')}</span>
              <span class={styles.toggleSubtitle}>{i18n('Exterayond.LocalPremium.Info')}</span>
            </div>
            <CheckboxFieldTsx
              toggle
              checked={settings.OEOtherLocalPremium}
              onChange={(value) => {
                setSetting('OEOtherLocalPremium', value);
                notifyOwnPeerUpdated();
              }}
            />
          </div>

          <span class={styles.sectionLabel}>{i18n('Exterayond.LocalPremium.ProfileColor')}</span>
          <div class={styles.swatchGrid}>
            <For each={OKLCH_PROFILE_SWATCHES}>{(swatch) => (
              <button
                type="button"
                class={`${styles.swatch} ${state().profileAccentHex === swatch.hex ? styles.swatchActive : ''}`}
                style={{background: swatch.hex}}
                title={`${swatch.label} (OKLCH ${Math.round(swatch.h)}°)`}
                aria-label={swatch.label}
                onClick={() => selectSwatch(swatch.hex)}
              />
            )}</For>
          </div>
          <div class={styles.inputRow}>
            <input
              type="color"
              class={styles.colorInput}
              value={customHexDraft()}
              onInput={(e) => selectSwatch(e.currentTarget.value)}
            />
            <input
              type="text"
              class={styles.textInput}
              value={state().profileAccentHex}
              placeholder="#6750a4"
              onChange={(e) => selectSwatch(e.currentTarget.value)}
            />
            <button type="button" class={styles.btn} onClick={clearAccent}>
              {i18n('Clear')}
            </button>
          </div>

          <span class={styles.sectionLabel}>{i18n('Exterayond.LocalPremium.EmojiStatus')}</span>
          <input
            type="text"
            class={styles.textInput}
            inputMode="numeric"
            value={emojiStatusDraft()}
            placeholder={I18n.format('Exterayond.LocalPremium.DocIdPlaceholder', true)}
            onInput={(e) => setEmojiStatusDraft(e.currentTarget.value)}
          />

          <span class={styles.sectionLabel}>{i18n('Exterayond.LocalPremium.ProfilePattern')}</span>
          <input
            type="text"
            class={styles.textInput}
            inputMode="numeric"
            value={patternDraft()}
            placeholder={I18n.format('Exterayond.LocalPremium.DocIdPlaceholder', true)}
            onInput={(e) => setPatternDraft(e.currentTarget.value)}
          />

          <div class={styles.toggleRow}>
            <div class={styles.toggleText}>
              <span class={styles.toggleTitle}>{i18n('Exterayond.LocalPremium.EmojiLinks')}</span>
              <span class={styles.toggleSubtitle}>{i18n('Exterayond.LocalPremium.EmojiLinks.Info')}</span>
            </div>
            <CheckboxFieldTsx
              toggle
              checked={state().emojiLinkFallback}
              onChange={(value) => updateLocalPremiumState({emojiLinkFallback: value})}
            />
          </div>

          <div class={styles.hint}>{i18n('Exterayond.LocalPremium.Disclaimer')}</div>

          <div class={styles.actions}>
            <button type="button" class={styles.btn} onClick={handleReset}>
              {i18n('Reset')}
            </button>
            <button type="button" class={`${styles.btn} ${styles.btnPrimary}`} onClick={saveDocIds}>
              {i18n('Save')}
            </button>
          </div>
        </PopupElement.Body>
      </PopupElement>
    );
  });
}

if(import.meta.hot) import.meta.hot.accept();
