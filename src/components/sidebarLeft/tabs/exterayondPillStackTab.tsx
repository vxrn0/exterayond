import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import ExterayondSelectRow, {type ExterayondSelectOption} from '@components/exterayondSelectRow';
import {IconTsx} from '@components/iconTsx';
import {InputFieldTsx} from '@components/inputFieldTsx';
import Row from '@components/rowTsx';
import Section from '@components/section';
import {toastNew} from '@components/toast';
import {For, Show, createMemo, createSignal} from 'solid-js';
import {i18n, LangPackKey} from '@lib/langPack';
import {PILL_TARGET_CURRENCIES} from '@lib/exterayondPillProviders';
import rootScope from '@lib/rootScope';
import {
  addCustomPill,
  exportCustomPillsJson,
  fetchCustomPillValue,
  importCustomPillsJson,
  loadCustomPills,
  removeCustomPill,
  saveCustomPills,
  type CustomPillColorRule,
  type CustomPillDefinition
} from '@lib/exterayondCustomPills';
import {getHubPillGroups, getRegisteredPill, movePill, reorderActivePill, resetPillLayout, setPillActive} from '@stores/exterayondPills';
import {useExterayondSettings} from '@stores/exterayondSettings';

/**
 * The Pill Stack screen of the exteraless Preferences hub, ported from
 * Android's `PillStackSettingsActivity` (PILLS-01/02/11/12): which pills the
 * search-field strip shows, in which order (with up/down buttons and drag-and-drop),
 * target currencies for currency pills, and infinite scrolling.
 */

const TARGET_CURRENCY_OPTIONS: readonly ExterayondSelectOption<string>[] = PILL_TARGET_CURRENCIES.map((code) => ({
  value: code,
  label: `Exterayond.PillStack.Currency.${code}` as LangPackKey
}));

const PillMoveButtons = (props: {
  onMove: (direction: 'up' | 'down') => void,
  disableUp: boolean,
  disableDown: boolean
}) => (
  <span class="exteraless-menu-move-buttons">
    <button
      type="button"
      class="exteraless-menu-move-button"
      aria-label={i18n('Exterayond.MainMenu.MoveUp').textContent}
      disabled={props.disableUp}
      onClick={(e) => {
        e.stopPropagation();
        props.onMove('up');
      }}
    >
      <IconTsx icon="up" />
    </button>
    <button
      type="button"
      class="exteraless-menu-move-button"
      aria-label={i18n('Exterayond.MainMenu.MoveDown').textContent}
      disabled={props.disableDown}
      onClick={(e) => {
        e.stopPropagation();
        props.onMove('down');
      }}
    >
      <IconTsx icon="down" />
    </button>
  </span>
);

const PillListSection = (props: {nameKey: LangPackKey, activate: boolean, version: number}) => {
  const groups = createMemo(() => {
    void props.version;
    return getHubPillGroups();
  });
  const pills = () => props.activate ? groups().hidden : groups().active;
  const [draggedId, setDraggedId] = createSignal<number | null>(null);

  return (
    <Section name={props.nameKey}>
      <For each={pills()}>{(id, index) => (
        <div
          draggable={!props.activate}
          onDragStart={!props.activate ? (e) => {
            setDraggedId(id);
            e.dataTransfer?.setData('text/plain', String(id));
          } : undefined}
          onDragOver={!props.activate ? (e) => {
            if(draggedId() !== null) e.preventDefault();
          } : undefined}
          onDrop={!props.activate ? (e) => {
            e.preventDefault();
            const from = draggedId();
            setDraggedId(null);
            if(from !== null && from !== id) {
              reorderActivePill(from, id);
            }
          } : undefined}
          onDragEnd={!props.activate ? () => setDraggedId(null) : undefined}
        >
          <Row clickable={() => setPillActive(id, props.activate)}>
            <Row.Title
              titleRight={!props.activate ? (
                <PillMoveButtons
                  onMove={(dir) => movePill(id, dir)}
                  disableUp={index() === 0}
                  disableDown={index() === pills().length - 1}
                />
              ) : undefined}
            >
              {getRegisteredPill(id)?.label ?? i18n(getRegisteredPill(id)?.nameKey ?? 'Exterayond.PillStack.CacheName')}
            </Row.Title>
          </Row>
        </div>
      )}</For>
      <For each={pills().length ? [] : [1]}>{() => (
        <Row>
          <Row.Title>{i18n('Exterayond.PillStack.Empty')}</Row.Title>
        </Row>
      )}</For>
    </Section>
  );
};

const COLOR_RULE_OPERATORS: readonly CustomPillColorRule['operator'][] = ['>', '<', '=', 'contains'];

const CustomPillsSection = (props: {onChanged: () => void}) => {
  const [pills, setPills] = createSignal<CustomPillDefinition[]>(loadCustomPills());
  const [editingId, setEditingId] = createSignal<number | null>(null);
  const [formOpen, setFormOpen] = createSignal(false);
  const [name, setName] = createSignal('');
  const [url, setUrl] = createSignal('');
  const [jsonPath, setJsonPath] = createSignal('');
  const [template, setTemplate] = createSignal('{value}');
  const [tapUrl, setTapUrl] = createSignal('');
  const [refreshSeconds, setRefreshSeconds] = createSignal('180');
  const [colorRules, setColorRules] = createSignal<CustomPillColorRule[]>([]);
  const [testStatus, setTestStatus] = createSignal<{text: string, color?: string, isError?: boolean} | null>(null);
  const [testing, setTesting] = createSignal(false);

  const notifyChanged = () => {
    setPills(loadCustomPills());
    rootScope.dispatchEvent('exterayond_custom_pills_updated');
    props.onChanged();
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setUrl('');
    setJsonPath('');
    setTemplate('{value}');
    setTapUrl('');
    setRefreshSeconds('180');
    setColorRules([]);
    setTestStatus(null);
  };

  const startCreate = () => {
    resetForm();
    setFormOpen(true);
  };

  const startEdit = (pill: CustomPillDefinition) => {
    setEditingId(pill.id);
    setName(pill.name);
    setUrl(pill.url);
    setJsonPath(pill.jsonPath);
    setTemplate(pill.template);
    setTapUrl(pill.tapUrl ?? '');
    setRefreshSeconds(String(pill.refreshSeconds ?? 180));
    setColorRules(pill.colorRules ? pill.colorRules.map((rule) => ({...rule})) : []);
    setTestStatus(null);
    setFormOpen(true);
  };

  const buildDraft = (): Omit<CustomPillDefinition, 'id'> => {
    const parsedRefresh = Number.parseInt(refreshSeconds(), 10);
    const cleanedRules = colorRules()
    .map((rule) => ({operator: rule.operator, target: rule.target.trim(), color: rule.color.trim()}))
    .filter((rule) => rule.target.length > 0 && rule.color.length > 0);
    return {
      name: name().trim(),
      url: url().trim(),
      jsonPath: jsonPath().trim(),
      template: template().trim() || '{value}',
      tapUrl: tapUrl().trim() || undefined,
      refreshSeconds: Number.isFinite(parsedRefresh) ? Math.max(15, Math.min(86400, parsedRefresh)) : 180,
      colorRules: cleanedRules.length ? cleanedRules : undefined
    };
  };

  const handleSave = () => {
    const draft = buildDraft();
    if(!draft.name || !draft.url || !draft.jsonPath) {
      toastNew({langPackKey: 'Exterayond.CustomPills.InvalidFields'});
      return;
    }
    try {
      const id = editingId();
      if(id !== null) {
        const next = loadCustomPills().map((p) => p.id === id ? {...draft, id} : p);
        saveCustomPills(next);
      } else {
        const created = addCustomPill(draft);
        setPillActive(created.id, true);
      }
      notifyChanged();
      setFormOpen(false);
      resetForm();
      toastNew({langPackKey: 'Exterayond.CustomPills.Saved'});
    } catch(err: unknown) {
      setTestStatus({text: err instanceof Error ? err.message : 'Save failed', isError: true});
    }
  };

  const handleDelete = (id: number) => {
    if(removeCustomPill(id)) {
      if(editingId() === id) {
        setFormOpen(false);
        resetForm();
      }
      notifyChanged();
      toastNew({langPackKey: 'Exterayond.CustomPills.Deleted'});
    }
  };

  const handleTest = async(pillToTest: CustomPillDefinition) => {
    if(testing()) return;
    setTesting(true);
    setTestStatus(null);
    try {
      const result = await fetchCustomPillValue(pillToTest);
      setTestStatus({text: result.text, color: result.color});
    } catch(err: unknown) {
      setTestStatus({text: err instanceof Error ? err.message : 'Request failed', isError: true});
    } finally {
      setTesting(false);
    }
  };

  const handleExport = () => {
    const blob = new Blob([exportCustomPillsJson()], {type: 'application/json'});
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = 'exterayond-custom-pills.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async() => {
      const file = input.files?.[0];
      if(!file) return;
      try {
        const raw = await file.text();
        importCustomPillsJson(raw);
        notifyChanged();
        toastNew({langPackKey: 'Exterayond.CustomPills.Imported'});
      } catch{
        toastNew({langPackKey: 'Exterayond.CustomPills.ImportFailed'});
      }
    };
    input.click();
  };

  const updateRule = (index: number, patch: Partial<CustomPillColorRule>) => {
    setColorRules((prev) => prev.map((rule, i) => i === index ? {...rule, ...patch} : rule));
  };

  const inputStyle = {
    width: '100%',
    padding: '0.5rem 0.75rem',
    'border-radius': '0.5rem',
    border: '1px solid var(--border-color)',
    background: 'var(--background-color)',
    color: 'var(--primary-text-color)',
    'font-size': '0.875rem',
    'box-sizing': 'border-box' as const
  };

  return (
    <Section name="Exterayond.CustomPills" caption="Exterayond.CustomPills.Info">
      <For each={pills()}>{(pill) => (
        <Row>
          <Row.Title
            titleRight={(
              <span class="exteraless-menu-move-buttons">
                <button
                  type="button"
                  class="exteraless-menu-move-button"
                  aria-label={i18n('Exterayond.CustomPills.Test').textContent}
                  onClick={(e) => {
                    e.stopPropagation();
                    void handleTest(pill);
                  }}
                >
                  <IconTsx icon="reload_star" />
                </button>
                <button
                  type="button"
                  class="exteraless-menu-move-button"
                  aria-label={i18n('Edit').textContent}
                  onClick={(e) => {
                    e.stopPropagation();
                    startEdit(pill);
                  }}
                >
                  <IconTsx icon="edit" />
                </button>
                <button
                  type="button"
                  class="exteraless-menu-move-button"
                  aria-label={i18n('Delete').textContent}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(pill.id);
                  }}
                >
                  <IconTsx icon="delete" />
                </button>
              </span>
            )}
          >
            {pill.name}
          </Row.Title>
          <Row.Subtitle>{`${pill.url} · ${pill.jsonPath}`}</Row.Subtitle>
        </Row>
      )}</For>

      <Show when={!formOpen()}>
        <Row clickable={startCreate}>
          <Row.Icon icon="add" />
          <Row.Title>{i18n('Exterayond.CustomPills.Add')}</Row.Title>
        </Row>
      </Show>

      <Show when={formOpen()}>
        <div style={{padding: '0.5rem 1rem 0.75rem', display: 'flex', 'flex-direction': 'column', gap: '0.5rem'}}>
          <input
            type="text"
            style={inputStyle}
            placeholder={i18n('Exterayond.CustomPills.Name').textContent || 'Name'}
            value={name()}
            onInput={(e) => setName(e.currentTarget.value)}
          />
          <input
            type="url"
            style={inputStyle}
            placeholder="https://api.example.com/status.json"
            value={url()}
            onInput={(e) => setUrl(e.currentTarget.value)}
          />
          <input
            type="text"
            style={inputStyle}
            placeholder="data.price"
            value={jsonPath()}
            onInput={(e) => setJsonPath(e.currentTarget.value)}
          />
          <input
            type="text"
            style={inputStyle}
            placeholder="{value}"
            value={template()}
            onInput={(e) => setTemplate(e.currentTarget.value)}
          />
          <input
            type="url"
            style={inputStyle}
            placeholder={i18n('Exterayond.CustomPills.TapUrl').textContent || 'Optional HTTPS tap URL'}
            value={tapUrl()}
            onInput={(e) => setTapUrl(e.currentTarget.value)}
          />
          <input
            type="number"
            min="15"
            max="86400"
            style={inputStyle}
            placeholder={i18n('Exterayond.CustomPills.RefreshSeconds').textContent || 'Refresh seconds'}
            value={refreshSeconds()}
            onInput={(e) => setRefreshSeconds(e.currentTarget.value)}
          />

          <div style={{display: 'flex', 'flex-direction': 'column', gap: '0.375rem'}}>
            <div style={{display: 'flex', 'align-items': 'center', 'justify-content': 'space-between', 'font-size': '0.8125rem', color: 'var(--secondary-text-color)'}}>
              <span>{i18n('Exterayond.CustomPills.ColorRules')}</span>
              <button
                type="button"
                class="exteraless-icon-pack-btn is-secondary"
                onClick={() => setColorRules((prev) => [...prev, {operator: '>', target: '0', color: '#4caf50'}])}
              >
                {i18n('Exterayond.CustomPills.AddRule')}
              </button>
            </div>
            <For each={colorRules()}>{(rule, idx) => (
              <div style={{display: 'flex', gap: '0.375rem', 'align-items': 'center'}}>
                <select
                  style={{...inputStyle, width: '5.5rem'}}
                  value={rule.operator}
                  onChange={(e) => updateRule(idx(), {operator: e.currentTarget.value as CustomPillColorRule['operator']})}
                >
                  <For each={COLOR_RULE_OPERATORS}>{(op) => (
                    <option value={op}>{op}</option>
                  )}</For>
                </select>
                <input
                  type="text"
                  style={{...inputStyle, flex: '1'}}
                  placeholder="target"
                  value={rule.target}
                  onInput={(e) => updateRule(idx(), {target: e.currentTarget.value})}
                />
                <input
                  type="text"
                  style={{...inputStyle, width: '6rem'}}
                  placeholder="#4caf50"
                  value={rule.color}
                  onInput={(e) => updateRule(idx(), {color: e.currentTarget.value})}
                />
                <button
                  type="button"
                  class="exteraless-menu-move-button"
                  aria-label={i18n('Delete').textContent}
                  onClick={() => setColorRules((prev) => prev.filter((_, i) => i !== idx()))}
                >
                  <IconTsx icon="close" />
                </button>
              </div>
            )}</For>
          </div>

          <div style={{display: 'flex', gap: '0.5rem', 'justify-content': 'flex-end', 'flex-wrap': 'wrap'}}>
            <button
              type="button"
              class="exteraless-icon-pack-btn is-secondary"
              disabled={testing()}
              onClick={() => void handleTest({...buildDraft(), id: editingId() ?? 10000})}
            >
              {i18n('Exterayond.CustomPills.Test')}
            </button>
            <button
              type="button"
              class="exteraless-icon-pack-btn is-secondary"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
            >
              {i18n('Cancel')}
            </button>
            <button
              type="button"
              class="exteraless-icon-pack-btn"
              onClick={handleSave}
            >
              {i18n('Save')}
            </button>
          </div>
        </div>
      </Show>

      <Show when={testStatus()}>{(status) => (
        <Row>
          <Row.Title>
            <span style={{color: status().isError ? 'var(--danger-color)' : (status().color || 'var(--primary-text-color)')}}>
              {status().text}
            </span>
          </Row.Title>
        </Row>
      )}</Show>

      <Row clickable={handleImport}>
        <Row.Icon icon="upload" />
        <Row.Title>{i18n('Exterayond.CustomPills.Import')}</Row.Title>
      </Row>
      <Row clickable={handleExport} disabled={!pills().length}>
        <Row.Icon icon="download" />
        <Row.Title>{i18n('Exterayond.CustomPills.Export')}</Row.Title>
      </Row>
    </Section>
  );
};

const ExterayondPillStack = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const [customPillsVersion, setCustomPillsVersion] = createSignal(0);

  return (
    <>
      <Section name="Exterayond.PillStack" caption="Exterayond.PillStack.Info">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPillInfiniteScrolling}
              onChange={(value) => setExterayondSetting('OEPillInfiniteScrolling', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.PillStack.InfiniteScrolling')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.PillStack.ExternalData" caption="Exterayond.PillStack.ExternalData.Info">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPillExternalDataEnabled}
              onChange={(value) => setExterayondSetting('OEPillExternalDataEnabled', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.PillStack.ExternalDataEnable')}</Row.Title>
        </Row>
        <div style={{padding: '0 1rem 0.5rem'}}>
          <InputFieldTsx
            label="Exterayond.PillStack.WeatherCity"
            value={exterayondSettings.OEPillWeatherCity}
            onRawInput={(value: string) => setExterayondSetting('OEPillWeatherCity', value)}
          />
        </div>
        <ExterayondSelectRow
          title="Exterayond.PillStack.WeatherUnit"
          value={exterayondSettings.OEPillWeatherUnit}
          options={[
            {value: 0, label: 'Exterayond.PillStack.WeatherUnit.Celsius'},
            {value: 1, label: 'Exterayond.PillStack.WeatherUnit.Fahrenheit'}
          ]}
          onChange={(value) => setExterayondSetting('OEPillWeatherUnit', value)}
        />
      </Section>
      <Section name="Exterayond.PillStack.TargetCurrencies">
        <ExterayondSelectRow
          title="Exterayond.PillStack.Target.Usd"
          value={exterayondSettings.OEPillUsdTargetCurrency}
          options={TARGET_CURRENCY_OPTIONS}
          onChange={(value) => setExterayondSetting('OEPillUsdTargetCurrency', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.PillStack.Target.Eur"
          value={exterayondSettings.OEPillEurTargetCurrency}
          options={TARGET_CURRENCY_OPTIONS}
          onChange={(value) => setExterayondSetting('OEPillEurTargetCurrency', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.PillStack.Target.Btc"
          value={exterayondSettings.OEPillBtcTargetCurrency}
          options={TARGET_CURRENCY_OPTIONS}
          onChange={(value) => setExterayondSetting('OEPillBtcTargetCurrency', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.PillStack.Target.Eth"
          value={exterayondSettings.OEPillEthTargetCurrency}
          options={TARGET_CURRENCY_OPTIONS}
          onChange={(value) => setExterayondSetting('OEPillEthTargetCurrency', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.PillStack.Target.Gram"
          value={exterayondSettings.OEPillGramTargetCurrency}
          options={TARGET_CURRENCY_OPTIONS}
          onChange={(value) => setExterayondSetting('OEPillGramTargetCurrency', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.PillStack.Target.Gold"
          value={exterayondSettings.OEPillGoldTargetCurrency}
          options={TARGET_CURRENCY_OPTIONS}
          onChange={(value) => setExterayondSetting('OEPillGoldTargetCurrency', value)}
        />
      </Section>
      <PillListSection nameKey="Exterayond.PillStack.ActivePills" activate={false} version={customPillsVersion()} />
      <PillListSection nameKey="Exterayond.PillStack.HiddenPills" activate={true} version={customPillsVersion()} />
      <CustomPillsSection onChanged={() => setCustomPillsVersion((v) => v + 1)} />
      <Section>
        <Row clickable={() => {
          resetPillLayout();
          toastNew({langPackKey: 'Exterayond.PillStack.ResetDone'});
        }}>
          <Row.Title>{i18n('Exterayond.PillStack.ResetToDefault')}</Row.Title>
        </Row>
      </Section>
    </>
  );
};

export default ExterayondPillStack;
