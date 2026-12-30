import {createSignal, For, onCleanup, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import I18n, {i18n} from '@lib/langPack';
import {toastNew} from '@components/toast';
import {setExterayondSetting, useExterayondSettings} from '@stores/exterayondSettings';
import {
  AI_PROVIDER_PRESETS,
  detectPresetId,
  getAiApiKey,
  normalizeBaseUrl,
  setAiApiKey,
  testAiConnection,
  type AiProviderPreset
} from '@lib/exterayondAi';
import styles from './exterayondAiSettings.module.scss';

export default function showExterayondAiSettingsPopup() {
  createPopup(() => {
    const [settings] = useExterayondSettings();
    const [baseUrl, setBaseUrl] = createSignal(settings.OEAiBaseUrl);
    const [model, setModel] = createSignal(settings.OEAiModel);
    const [systemPrompt, setSystemPrompt] = createSignal(settings.OEAiSystemPrompt);
    const [apiKey, setApiKeyState] = createSignal(getAiApiKey());
    const [testing, setTesting] = createSignal(false);
    const [testStatus, setTestStatus] = createSignal<{ok: boolean; message: string} | null>(null);
    let abortController: AbortController | undefined;

    onCleanup(() => {
      abortController?.abort();
    });

    const activePreset = () => detectPresetId(baseUrl());

    const applyPreset = (preset: AiProviderPreset) => {
      setBaseUrl(preset.baseUrl);
      setModel(preset.defaultModel);
      setTestStatus(null);
    };

    const handleTest = async() => {
      abortController?.abort();
      abortController = new AbortController();
      setTesting(true);
      setTestStatus(null);
      try {
        const result = await testAiConnection({
          baseUrl: baseUrl(),
          model: model(),
          apiKey: apiKey(),
          signal: abortController.signal
        });
        setTestStatus({ok: result.ok, message: result.message});
      } catch(err) {
        if((err as Error)?.name !== 'AbortError') {
          setTestStatus({ok: false, message: err instanceof Error ? err.message : String(err)});
        }
      } finally {
        setTesting(false);
      }
    };

    const handleSave = () => {
      setExterayondSetting('OEAiBaseUrl', normalizeBaseUrl(baseUrl()));
      setExterayondSetting('OEAiModel', model().trim() || 'gpt-4o-mini');
      setExterayondSetting('OEAiSystemPrompt', systemPrompt().trim());
      setAiApiKey(apiKey());
      toastNew({langPackKey: 'Exterayond.Ai.Settings.Saved'});
    };

    return (
      <PopupElement class={styles.popup}>
        <PopupElement.Header>
          <PopupElement.CloseButton />
          <PopupElement.Title>{i18n('Exterayond.Ai.Settings.Title')}</PopupElement.Title>
        </PopupElement.Header>
        <PopupElement.Body class={styles.body}>
          <div class={styles.toggleRow}>
            <div class={styles.toggleMeta}>
              <div class={styles.toggleTitle}>{i18n('Exterayond.Ai.Enable')}</div>
              <div class={styles.toggleSub}>{i18n('Exterayond.Ai.Enable.Info')}</div>
            </div>
            <CheckboxFieldTsx
              toggle
              checked={settings.OEAiEnabled}
              onChange={(value) => setExterayondSetting('OEAiEnabled', value)}
            />
          </div>

          <div class={styles.fieldGroup}>
            <span class={styles.label}>{i18n('Exterayond.Ai.ProviderPreset')}</span>
            <div class={styles.presetRow}>
              <For each={AI_PROVIDER_PRESETS}>{(preset) => (
                <button
                  type="button"
                  class={`${styles.presetBtn} ${activePreset() === preset.id ? styles.presetBtnActive : ''}`}
                  onClick={() => applyPreset(preset)}
                >
                  {preset.name}
                </button>
              )}</For>
            </div>
          </div>

          <div class={styles.fieldGroup}>
            <label class={styles.label} for="oe-ai-base-url">{i18n('Exterayond.Ai.BaseUrl')}</label>
            <input
              id="oe-ai-base-url"
              type="url"
              class={styles.input}
              dir="ltr"
              spellcheck={false}
              value={baseUrl()}
              placeholder="https://api.openai.com/v1"
              onInput={(e) => setBaseUrl(e.currentTarget.value)}
            />
          </div>

          <div class={styles.fieldGroup}>
            <label class={styles.label} for="oe-ai-api-key">{i18n('Exterayond.Ai.ApiKey')}</label>
            <input
              id="oe-ai-api-key"
              type="password"
              class={styles.input}
              dir="ltr"
              autocomplete="off"
              spellcheck={false}
              value={apiKey()}
              placeholder={I18n.format('Exterayond.Ai.ApiKey.Placeholder', true)}
              onInput={(e) => setApiKeyState(e.currentTarget.value)}
            />
            <span class={styles.keyHint}>{i18n('Exterayond.Ai.ApiKey.LocalOnly')}</span>
          </div>

          <div class={styles.fieldGroup}>
            <label class={styles.label} for="oe-ai-model">{i18n('Exterayond.Ai.Model')}</label>
            <input
              id="oe-ai-model"
              type="text"
              class={styles.input}
              dir="ltr"
              spellcheck={false}
              value={model()}
              placeholder="gpt-4o-mini"
              onInput={(e) => setModel(e.currentTarget.value)}
            />
          </div>

          <div class={styles.fieldGroup}>
            <label class={styles.label} for="oe-ai-system-prompt">{i18n('Exterayond.Ai.SystemPrompt')}</label>
            <textarea
              id="oe-ai-system-prompt"
              class={styles.textarea}
              value={systemPrompt()}
              placeholder={I18n.format('Exterayond.Ai.SystemPrompt.Placeholder', true)}
              onInput={(e) => setSystemPrompt(e.currentTarget.value)}
            />
          </div>

          <div class={styles.toggleRow}>
            <div class={styles.toggleMeta}>
              <div class={styles.toggleTitle}>{i18n('Exterayond.Ai.ReplaceEditor')}</div>
              <div class={styles.toggleSub}>{i18n('Exterayond.Ai.ReplaceEditor.Info')}</div>
            </div>
            <CheckboxFieldTsx
              toggle
              checked={settings.OEAiReplaceEditor}
              onChange={(value) => setExterayondSetting('OEAiReplaceEditor', value)}
            />
          </div>

          <div class={styles.toggleRow}>
            <div class={styles.toggleMeta}>
              <div class={styles.toggleTitle}>{i18n('Exterayond.Ai.ReplaceSummary')}</div>
              <div class={styles.toggleSub}>{i18n('Exterayond.Ai.ReplaceSummary.Info')}</div>
            </div>
            <CheckboxFieldTsx
              toggle
              checked={settings.OEAiReplaceSummary}
              onChange={(value) => setExterayondSetting('OEAiReplaceSummary', value)}
            />
          </div>

          <div class={styles.testRow}>
            <button
              type="button"
              class={styles.testBtn}
              disabled={testing()}
              onClick={handleTest}
            >
              {testing() ? i18n('Exterayond.Ai.Testing') : i18n('Exterayond.Ai.TestConnection')}
            </button>
            <Show when={testStatus()}>
              {(status) => (
                <span class={status().ok ? styles.statusOk : styles.statusError}>
                  {status().message}
                </span>
              )}
            </Show>
          </div>
        </PopupElement.Body>
        <PopupElement.Footer>
          <PopupElement.FooterButton langKey="Cancel" cancel />
          <PopupElement.FooterButton langKey="Save" callback={handleSave} />
        </PopupElement.Footer>
      </PopupElement>
    );
  });
}

if(import.meta.hot) import.meta.hot.accept();
