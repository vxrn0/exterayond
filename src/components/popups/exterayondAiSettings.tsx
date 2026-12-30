import {createSignal, For, onCleanup, Show} from 'solid-js';
import PopupElement, {createPopup} from '@components/popups/indexTsx';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import I18n, {i18n} from '@lib/langPack';
import {toastNew} from '@components/toast';
import {setExterayondSetting, useExterayondSettings} from '@stores/exterayondSettings';
import {
  AI_PROVIDER_PRESETS,
  clampAiTemperature,
  deleteAiProvider,
  deleteAiRole,
  detectPresetId,
  getAiApiKey,
  getAiProviderApiKey,
  loadAiProviders,
  loadAiRoles,
  normalizeBaseUrl,
  setAiApiKey,
  testAiConnection,
  upsertAiProvider,
  upsertAiRole,
  type AiProviderConfig,
  type AiProviderPreset,
  type AiRoleConfig
} from '@lib/exterayondAi';
import styles from './exterayondAiSettings.module.scss';

export default function showExterayondAiSettingsPopup() {
  createPopup(() => {
    const [settings] = useExterayondSettings();
    const [baseUrl, setBaseUrl] = createSignal(settings.OEAiBaseUrl);
    const [model, setModel] = createSignal(settings.OEAiModel);
    const [systemPrompt, setSystemPrompt] = createSignal(settings.OEAiSystemPrompt);
    const [apiKey, setApiKeyState] = createSignal(getAiApiKey());
    const [temperature, setTemperature] = createSignal(clampAiTemperature(settings.OEAiTemperature));
    const [testing, setTesting] = createSignal(false);
    const [testStatus, setTestStatus] = createSignal<{ok: boolean; message: string} | null>(null);

    // Multi-provider CRUD state
    const [providers, setProviders] = createSignal<AiProviderConfig[]>(loadAiProviders());
    const [editingProviderId, setEditingProviderId] = createSignal<string | null>(null);
    const [showProviderForm, setShowProviderForm] = createSignal(false);
    const [providerName, setProviderName] = createSignal('');
    const [providerBaseUrl, setProviderBaseUrl] = createSignal('https://api.openai.com/v1');
    const [providerModel, setProviderModel] = createSignal('gpt-4o-mini');
    const [providerApiKey, setProviderApiKey] = createSignal('');

    // Custom roles CRUD state
    const [roles, setRoles] = createSignal<AiRoleConfig[]>(loadAiRoles());
    const [editingRoleId, setEditingRoleId] = createSignal<string | null>(null);
    const [showRoleForm, setShowRoleForm] = createSignal(false);
    const [roleEmoji, setRoleEmoji] = createSignal('');
    const [roleName, setRoleName] = createSignal('');
    const [rolePrompt, setRolePrompt] = createSignal('');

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

    const resetProviderForm = () => {
      setEditingProviderId(null);
      setShowProviderForm(false);
      setProviderName('');
      setProviderBaseUrl('https://api.openai.com/v1');
      setProviderModel('gpt-4o-mini');
      setProviderApiKey('');
    };

    const startAddProvider = () => {
      resetProviderForm();
      setShowProviderForm(true);
    };

    const startEditProvider = (provider: AiProviderConfig) => {
      setEditingProviderId(provider.id);
      setProviderName(provider.name);
      setProviderBaseUrl(provider.baseUrl);
      setProviderModel(provider.model);
      setProviderApiKey(getAiProviderApiKey(provider.id));
      setShowProviderForm(true);
    };

    const saveProviderForm = () => {
      const name = providerName().trim();
      const url = normalizeBaseUrl(providerBaseUrl());
      if(!name) return;
      const id = editingProviderId() ?? `prv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const next = upsertAiProvider(
        {
          id,
          name,
          baseUrl: url,
          model: providerModel().trim() || 'gpt-4o-mini'
        },
        providerApiKey()
      );
      setProviders(next);
      if(!settings.OEAiActiveProviderId) {
        setExterayondSetting('OEAiActiveProviderId', id);
      }
      resetProviderForm();
      toastNew({langPackKey: 'Exterayond.Ai.Provider.Saved'});
    };

    const removeProvider = (id: string) => {
      const next = deleteAiProvider(id);
      setProviders(next);
      if(settings.OEAiActiveProviderId === id) {
        setExterayondSetting('OEAiActiveProviderId', next[0]?.id ?? '');
      }
      if(editingProviderId() === id) resetProviderForm();
    };

    const resetRoleForm = () => {
      setEditingRoleId(null);
      setShowRoleForm(false);
      setRoleEmoji('');
      setRoleName('');
      setRolePrompt('');
    };

    const startAddRole = () => {
      resetRoleForm();
      setShowRoleForm(true);
    };

    const startEditRole = (role: AiRoleConfig) => {
      setEditingRoleId(role.id);
      setRoleEmoji(role.emoji ?? '');
      setRoleName(role.name);
      setRolePrompt(role.prompt);
      setShowRoleForm(true);
    };

    const saveRoleForm = () => {
      const name = roleName().trim();
      const prompt = rolePrompt().trim();
      if(!name || !prompt) return;
      const id = editingRoleId() ?? `role_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const next = upsertAiRole({
        id,
        name,
        prompt,
        emoji: roleEmoji().trim() || undefined
      });
      setRoles(next);
      resetRoleForm();
      toastNew({langPackKey: 'Exterayond.Ai.Role.Saved'});
    };

    const removeRole = (id: string) => {
      const next = deleteAiRole(id);
      setRoles(next);
      if(settings.OEAiActiveRoleId === id) {
        setExterayondSetting('OEAiActiveRoleId', '');
      }
      if(editingRoleId() === id) resetRoleForm();
    };

    const handleTest = async() => {
      abortController?.abort();
      abortController = new AbortController();
      setTesting(true);
      setTestStatus(null);
      try {
        const activeProvider = providers().find((p) => p.id === settings.OEAiActiveProviderId);
        const result = await testAiConnection({
          baseUrl: activeProvider ? activeProvider.baseUrl : baseUrl(),
          model: activeProvider ? activeProvider.model : model(),
          apiKey: activeProvider ? getAiProviderApiKey(activeProvider.id) : apiKey(),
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
      setExterayondSetting('OEAiTemperature', clampAiTemperature(temperature()));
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

          <div class={styles.sectionHeader}>
            <span class={styles.sectionTitle}>{i18n('Exterayond.Ai.Providers')}</span>
            <button type="button" class={styles.smallBtn} onClick={startAddProvider}>
              {i18n('Exterayond.Ai.Provider.Add')}
            </button>
          </div>

          <Show when={providers().length > 0}>
            <div class={styles.cardList}>
              <For each={providers()}>{(provider) => {
                const isActive = () => settings.OEAiActiveProviderId === provider.id;
                return (
                  <div class={`${styles.itemCard} ${isActive() ? styles.itemCardActive : ''}`}>
                    <div class={styles.itemMeta}>
                      <div class={styles.itemName}>{provider.name}</div>
                      <div class={styles.itemSub}>{provider.model} · {provider.baseUrl}</div>
                    </div>
                    <div class={styles.itemActions}>
                      <button
                        type="button"
                        class={`${styles.smallBtn} ${isActive() ? styles.smallBtnPrimary : ''}`}
                        onClick={() => setExterayondSetting('OEAiActiveProviderId', isActive() ? '' : provider.id)}
                      >
                        {isActive() ? i18n('Exterayond.Ai.Active') : i18n('Exterayond.Ai.Use')}
                      </button>
                      <button type="button" class={styles.smallBtn} onClick={() => startEditProvider(provider)}>
                        {i18n('Edit')}
                      </button>
                      <button
                        type="button"
                        class={`${styles.smallBtn} ${styles.smallBtnDanger}`}
                        onClick={() => removeProvider(provider.id)}
                      >
                        {i18n('Delete')}
                      </button>
                    </div>
                  </div>
                );
              }}</For>
            </div>
          </Show>

          <Show when={showProviderForm()}>
            <div class={styles.editorCard}>
              <div class={styles.presetRow}>
                <For each={AI_PROVIDER_PRESETS}>{(preset) => (
                  <button
                    type="button"
                    class={styles.presetBtn}
                    onClick={() => {
                      if(!providerName().trim()) setProviderName(preset.name);
                      setProviderBaseUrl(preset.baseUrl);
                      setProviderModel(preset.defaultModel);
                    }}
                  >
                    {preset.name}
                  </button>
                )}</For>
              </div>
              <input
                type="text"
                class={styles.input}
                placeholder={I18n.format('Exterayond.Ai.Provider.Name', true)}
                value={providerName()}
                onInput={(e) => setProviderName(e.currentTarget.value)}
              />
              <input
                type="url"
                class={styles.input}
                dir="ltr"
                spellcheck={false}
                placeholder="https://api.openai.com/v1"
                value={providerBaseUrl()}
                onInput={(e) => setProviderBaseUrl(e.currentTarget.value)}
              />
              <input
                type="text"
                class={styles.input}
                dir="ltr"
                spellcheck={false}
                placeholder="gpt-4o-mini"
                value={providerModel()}
                onInput={(e) => setProviderModel(e.currentTarget.value)}
              />
              <input
                type="password"
                class={styles.input}
                dir="ltr"
                autocomplete="off"
                spellcheck={false}
                placeholder={I18n.format('Exterayond.Ai.ApiKey.Placeholder', true)}
                value={providerApiKey()}
                onInput={(e) => setProviderApiKey(e.currentTarget.value)}
              />
              <span class={styles.keyHint}>{i18n('Exterayond.Ai.ApiKey.LocalOnly')}</span>
              <div class={styles.itemActions}>
                <button type="button" class={`${styles.smallBtn} ${styles.smallBtnPrimary}`} onClick={saveProviderForm}>
                  {i18n('Save')}
                </button>
                <button type="button" class={styles.smallBtn} onClick={resetProviderForm}>
                  {i18n('Cancel')}
                </button>
              </div>
            </div>
          </Show>

          <Show when={!settings.OEAiActiveProviderId}>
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
          </Show>

          <div class={styles.fieldGroup}>
            <label class={styles.label} for="oe-ai-temperature">{i18n('Exterayond.Ai.Temperature')}</label>
            <div class={styles.sliderRow}>
              <input
                id="oe-ai-temperature"
                type="range"
                min="0"
                max="2"
                step="0.1"
                class={styles.slider}
                value={temperature()}
                onInput={(e) => setTemperature(Number(e.currentTarget.value))}
              />
              <span class={styles.sliderValue}>{temperature().toFixed(1)}</span>
            </div>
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

          <div class={styles.sectionHeader}>
            <span class={styles.sectionTitle}>{i18n('Exterayond.Ai.Roles')}</span>
            <button type="button" class={styles.smallBtn} onClick={startAddRole}>
              {i18n('Exterayond.Ai.Role.Add')}
            </button>
          </div>

          <Show
            when={roles().length > 0}
            fallback={<div class={styles.emptyHint}>{i18n('Exterayond.Ai.Roles.Empty')}</div>}
          >
            <div class={styles.cardList}>
              <For each={roles()}>{(role) => {
                const isActive = () => settings.OEAiActiveRoleId === role.id;
                return (
                  <div class={`${styles.itemCard} ${isActive() ? styles.itemCardActive : ''}`}>
                    <div class={styles.itemMeta}>
                      <div class={styles.itemName}>{role.emoji ? `${role.emoji} ${role.name}` : role.name}</div>
                      <div class={styles.itemSub}>{role.prompt}</div>
                    </div>
                    <div class={styles.itemActions}>
                      <button
                        type="button"
                        class={`${styles.smallBtn} ${isActive() ? styles.smallBtnPrimary : ''}`}
                        onClick={() => setExterayondSetting('OEAiActiveRoleId', isActive() ? '' : role.id)}
                      >
                        {isActive() ? i18n('Exterayond.Ai.Active') : i18n('Exterayond.Ai.Use')}
                      </button>
                      <button type="button" class={styles.smallBtn} onClick={() => startEditRole(role)}>
                        {i18n('Edit')}
                      </button>
                      <button
                        type="button"
                        class={`${styles.smallBtn} ${styles.smallBtnDanger}`}
                        onClick={() => removeRole(role.id)}
                      >
                        {i18n('Delete')}
                      </button>
                    </div>
                  </div>
                );
              }}</For>
            </div>
          </Show>

          <Show when={showRoleForm()}>
            <div class={styles.editorCard}>
              <div class={styles.emojiRow}>
                <input
                  type="text"
                  class={`${styles.input} ${styles.emojiInput}`}
                  placeholder="🤖"
                  value={roleEmoji()}
                  onInput={(e) => setRoleEmoji(e.currentTarget.value)}
                />
                <input
                  type="text"
                  class={styles.input}
                  placeholder={I18n.format('Exterayond.Ai.Role.Name', true)}
                  value={roleName()}
                  onInput={(e) => setRoleName(e.currentTarget.value)}
                />
              </div>
              <textarea
                class={styles.textarea}
                placeholder={I18n.format('Exterayond.Ai.Role.Prompt', true)}
                value={rolePrompt()}
                onInput={(e) => setRolePrompt(e.currentTarget.value)}
              />
              <div class={styles.itemActions}>
                <button type="button" class={`${styles.smallBtn} ${styles.smallBtnPrimary}`} onClick={saveRoleForm}>
                  {i18n('Save')}
                </button>
                <button type="button" class={styles.smallBtn} onClick={resetRoleForm}>
                  {i18n('Cancel')}
                </button>
              </div>
            </div>
          </Show>

          <div class={styles.toggleRow}>
            <div class={styles.toggleMeta}>
              <div class={styles.toggleTitle}>{i18n('Exterayond.Ai.InsertAsQuote')}</div>
              <div class={styles.toggleSub}>{i18n('Exterayond.Ai.InsertAsQuote.Info')}</div>
            </div>
            <CheckboxFieldTsx
              toggle
              checked={settings.OEAiInsertAsQuote}
              onChange={(value) => setExterayondSetting('OEAiInsertAsQuote', value)}
            />
          </div>

          <div class={styles.toggleRow}>
            <div class={styles.toggleMeta}>
              <div class={styles.toggleTitle}>{i18n('Exterayond.Ai.ShowResponseOnly')}</div>
              <div class={styles.toggleSub}>{i18n('Exterayond.Ai.ShowResponseOnly.Info')}</div>
            </div>
            <CheckboxFieldTsx
              toggle
              checked={settings.OEAiShowResponseOnly}
              onChange={(value) => setExterayondSetting('OEAiShowResponseOnly', value)}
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
