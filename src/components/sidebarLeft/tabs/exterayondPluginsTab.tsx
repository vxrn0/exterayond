import {createMemo, createSignal, For, Show} from 'solid-js';
import RadioFieldTsx from '@components/radioFieldTsx';
import Row from '@components/rowTsx';
import Section from '@components/section';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import ExterayondSelectRow from '@components/exterayondSelectRow';
import {useExterayondSettings} from '@stores/exterayondSettings';
import {I18n, i18n, LangPackKey} from '@lib/langPack';
import findUpClassName from '@helpers/dom/findUpClassName';
import {ROW_CHECKBOX_FIELD_TOGGLE_CLASS} from '@components/rowFieldClasses';
import confirmationPopup from '@components/confirmationPopup';
import {toast, toastNew} from '@components/toast';
import rootScope from '@lib/rootScope';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import noop from '@helpers/noop';
import {
  ENGINE_JS,
  ENGINE_PYTHON,
  extractPluginArchive,
  pluginsManager,
  PluginRecord
} from '@plugins/manager';
import {
  describePermission,
  getEffectivePermissions,
  isDangerousPermission,
  permissionStorage,
  PluginTrustLevel,
  REQUESTABLE_PERMISSIONS,
  trustLevel,
  type PluginPermission
} from '@plugins/permissions';
import {NATIVE_HOOKS_UNSUPPORTED_REASON, pluginsRuntime} from '@plugins/runtime';
import styles from './exterayondPluginsTab.module.scss';

/**
 * The Plugins category of the exteraless Preferences hub: install, search,
 * enable, reload, export, trust, per-plugin permissions, interactive
 * `create_settings()` models, and opt-in AI security review.
 * Python and Android JNI/reflection hooks are honestly surfaced as
 * unsupported in the browser — never faked.
 */

const TRUST_LEVEL_NAMES: Record<number, string> = {
  [PluginTrustLevel.ISOLATED]: 'Exterayond.Plugins.Trust.Isolated',
  [PluginTrustLevel.GATED]: 'Exterayond.Plugins.Trust.Gated',
  [PluginTrustLevel.TRUSTED]: 'Exterayond.Plugins.Trust.Trusted'
};

const SETTINGS_MODEL_TYPES = new Set([
  'switch',
  'selector',
  'slider',
  'input',
  'text',
  'edit_text',
  'header',
  'divider'
]);

const reloadPlugin = (record: PluginRecord): {ok: boolean; error?: string} => {
  pluginsRuntime.unload(record.id);
  if(record.engine !== ENGINE_PYTHON) {
    return pluginsRuntime.load(record.id);
  }
  return {ok: false, error: record.unsupportedReason};
};

const exportPluginSource = (record: PluginRecord) => {
  const payload = pluginsManager.getPayload(record.id);
  if(payload === null) {
    toastNew({langPackKey: 'Exterayond.Plugins.ExportFailed'});
    return;
  }
  const blob = new Blob([payload], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = record.fileName || `${record.id}.${record.engine === ENGINE_JS ? 'js' : 'plugin'}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const SliderModelControl = (props: {
  record: PluginRecord;
  model: Record<string, any>;
  initialValue: number;
  onChanged: () => void;
}) => {
  const min = () => (typeof props.model.min === 'number' ? props.model.min : 0);
  const max = () => (typeof props.model.max === 'number' ? props.model.max : 100);
  const step = () => (typeof props.model.step === 'number' && props.model.step > 0 ? props.model.step : 1);
  const [val, setVal] = createSignal(props.initialValue);

  return (
    <div class={styles.modelControl}>
      <div class={styles.modelLabelRow}>
        <span>{props.model.text}</span>
        <span class={styles.modelValue}>{String(val())}</span>
      </div>
      <input
        type="range"
        class={styles.modelSlider}
        min={min()}
        max={max()}
        step={step()}
        value={val()}
        onInput={(e) => {
          setVal(Number(e.currentTarget.value));
        }}
        onChange={(e) => {
          const next = Number(e.currentTarget.value);
          setVal(next);
          pluginsManager.setSetting(props.record.id, props.model.key, next);
          reloadPlugin(props.record);
          props.onChanged();
        }}
      />
      <Show when={props.model.subtext}>
        <div class={styles.modelSubtext}>{props.model.subtext}</div>
      </Show>
    </div>
  );
};

const InputModelControl = (props: {
  record: PluginRecord;
  model: Record<string, any>;
  initialValue: string;
  onChanged: () => void;
}) => {
  const [val, setVal] = createSignal(props.initialValue);

  const commit = () => {
    pluginsManager.setSetting(props.record.id, props.model.key, val());
    reloadPlugin(props.record);
    props.onChanged();
  };

  return (
    <div class={styles.modelControl}>
      <div class={styles.modelLabelRow}>
        <span>{props.model.text}</span>
      </div>
      <div class={styles.modelInputRow}>
        <input
          type="text"
          class={styles.modelInput}
          value={val()}
          placeholder={typeof props.model.hint === 'string' ? props.model.hint : (typeof props.model.placeholder === 'string' ? props.model.placeholder : '')}
          onInput={(e) => setVal(e.currentTarget.value)}
          onKeyDown={(e) => {
            if(e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
          }}
        />
        <button type="button" class={styles.saveBtn} onClick={commit}>
          {i18n('Save')}
        </button>
      </div>
      <Show when={props.model.subtext}>
        <div class={styles.modelSubtext}>{props.model.subtext}</div>
      </Show>
    </div>
  );
};

const PluginSettingsModels = (props: {record: PluginRecord; onChanged: () => void}) => {
  const models = () => pluginsRuntime.getSettingsModels(props.record.id) as Array<Record<string, any>>;
  const settingOf = (model: Record<string, any>) => {
    const settings = pluginsManager.getSettings(props.record.id);
    return settings[model.key] !== undefined ? settings[model.key] : model.default;
  };

  return (
    <Show when={models().length}>
      <Section name="Exterayond.Plugins.Settings">
        <For each={models().filter((model) => !!model && SETTINGS_MODEL_TYPES.has(model.type))}>{(model) => {
          if(model.type === 'header') {
            return <div class={styles.modelHeader}>{model.text}</div>;
          }
          if(model.type === 'divider') {
            return <hr class={styles.modelDivider} />;
          }
          if(model.type === 'switch') {
            return (
              <Row>
                <Row.CheckboxFieldToggle>
                  <CheckboxFieldTsx
                    toggle
                    checked={!!settingOf(model)}
                    onChange={(value) => {
                      pluginsManager.setSetting(props.record.id, model.key, value);
                      reloadPlugin(props.record);
                      props.onChanged();
                    }}
                  />
                </Row.CheckboxFieldToggle>
                <Row.Title>{model.text}</Row.Title>
                <Show when={model.subtext}>
                  <Row.Subtitle>{model.subtext}</Row.Subtitle>
                </Show>
              </Row>
            );
          }
          if(model.type === 'selector') {
            const items: string[] = Array.isArray(model.items) ? model.items : [];
            return (
              <Section>
                <Row><Row.Title>{model.text}</Row.Title></Row>
                <For each={items}>{(item) => (
                  <Row clickable={() => {
                    pluginsManager.setSetting(props.record.id, model.key, item);
                    reloadPlugin(props.record);
                    props.onChanged();
                  }}>
                    <Row.RadioField>
                      <RadioFieldTsx
                        alignRight
                        class="disable-hover"
                        checked={settingOf(model) === item}
                        name={`plugin-${props.record.id}-${model.key}`}
                        value={item}
                        onChange={(checked) => {
                          if(!checked) return;
                          pluginsManager.setSetting(props.record.id, model.key, item);
                          reloadPlugin(props.record);
                          props.onChanged();
                        }}
                      />
                    </Row.RadioField>
                    <Row.Title>{item}</Row.Title>
                  </Row>
                )}</For>
              </Section>
            );
          }
          if(model.type === 'slider') {
            const raw = Number(settingOf(model));
            const fallback = typeof model.min === 'number' ? model.min : 0;
            return (
              <SliderModelControl
                record={props.record}
                model={model}
                initialValue={Number.isFinite(raw) ? raw : fallback}
                onChanged={props.onChanged}
              />
            );
          }
          if(model.type === 'input' || model.type === 'edit_text') {
            return (
              <InputModelControl
                record={props.record}
                model={model}
                initialValue={String(settingOf(model) ?? '')}
                onChanged={props.onChanged}
              />
            );
          }

          return (
            <Row>
              <Row.Title>{model.text}</Row.Title>
              <Row.Subtitle>{model.subtext ?? String(settingOf(model) ?? '')}</Row.Subtitle>
            </Row>
          );
        }}</For>
      </Section>
    </Show>
  );
};

const PluginPermissionsSection = (props: {record: PluginRecord; onChanged: () => void}) => {
  const storedSet = () => new Set(permissionStorage.getStored(props.record.id) ?? []);
  const effectiveSet = () => new Set(getEffectivePermissions(props.record.id));
  const currentLevel = () => trustLevel.getLevel(props.record.id);

  const togglePermission = (perm: PluginPermission, granted: boolean) => {
    const next = new Set(permissionStorage.getStored(props.record.id) ?? []);
    if(granted) next.add(perm);
    else next.delete(perm);
    permissionStorage.setGranted(props.record.id, next);
    reloadPlugin(props.record);
    props.onChanged();
  };

  return (
    <Section name="Exterayond.Plugins.Permissions">
      <div class={styles.permNote}>
        <Show when={currentLevel() === PluginTrustLevel.ISOLATED}>
          {i18n('Exterayond.Plugins.Permissions.IsolatedNote')}
        </Show>
        <Show when={currentLevel() === PluginTrustLevel.GATED}>
          {i18n('Exterayond.Plugins.Permissions.GatedNote')}
        </Show>
        <Show when={currentLevel() === PluginTrustLevel.TRUSTED}>
          {i18n('Exterayond.Plugins.Permissions.TrustedNote')}
        </Show>
      </div>
      <For each={REQUESTABLE_PERMISSIONS}>{(perm) => {
        const isStored = () => storedSet().has(perm);
        const isEffective = () => effectiveSet().has(perm);
        const isNativeUnsupported = perm === 'hooks' || perm === 'native';
        return (
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={isStored()}
                onChange={(checked) => togglePermission(perm, checked)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>
              <span>{describePermission(perm)}</span>
              <Show when={isDangerousPermission(perm)}>
                <span class={styles.dangerTag}>{i18n('Exterayond.Plugins.Permissions.NativeTag')}</span>
              </Show>
            </Row.Title>
            <Row.Subtitle>
              <span class={styles.statusTag}>
                {isNativeUnsupported ?
                  NATIVE_HOOKS_UNSUPPORTED_REASON :
                  isEffective() ?
                    I18n.format('Exterayond.Plugins.Permissions.Granted', true) :
                    isStored() ?
                      I18n.format('Exterayond.Plugins.Permissions.BlockedByTrust', true) :
                      I18n.format('Exterayond.Plugins.Permissions.Denied', true)}
              </span>
            </Row.Subtitle>
          </Row>
        );
      }}</For>
    </Section>
  );
};

const PluginRow = (props: {
  record: PluginRecord,
  expanded: boolean,
  onToggleExpand: (expanded?: boolean) => void,
  onChanged: () => void
}) => {
  const record = () => props.record;
  const effective = () => getEffectivePermissions(record().id);

  const cycleTrust = () => {
    const next = (trustLevel.getLevel(record().id) + 1) % 3;
    trustLevel.setLevel(record().id, next);
    reloadPlugin(record());
    props.onToggleExpand(true);
    props.onChanged();
  };

  const handleReload = () => {
    const result = reloadPlugin(record());
    if(result.ok) {
      toastNew({langPackKey: 'Exterayond.Plugins.Reloaded', langPackArguments: [record().name]});
    } else {
      toast(result.error || I18n.format('Error.AnError', true));
    }
    props.onChanged();
  };

  const handleAnalyzeSecurity = () => {
    const payload = pluginsManager.getPayload(record().id);
    if(!payload) {
      toastNew({langPackKey: 'Exterayond.Plugins.ExportFailed'});
      return;
    }
    void import('@components/popups/exterayondAiAssistant').then(({default: showAi}) => {
      showAi({
        initialMode: 'security',
        initialText: payload,
        hideInsert: true,
        title: `${I18n.format('Exterayond.Ai.Security.Title', true)}: ${record().name}`
      });
    });
  };

  const handleDelete = () => {
    const managers = bindManagersToSession(rootScope.managers);
    confirmationPopup({
      managers,
      titleLangKey: 'Exterayond.Plugins.Delete',
      descriptionLangKey: 'Exterayond.Plugins.Delete.Confirm',
      descriptionLangArgs: [record().name],
      button: {langKey: 'Delete', isDanger: true}
    }).then(() => {
      pluginsRuntime.unload(record().id);
      pluginsManager.uninstall(record().id);
      toastNew({langPackKey: 'Exterayond.Plugins.Deleted'});
      props.onToggleExpand(false);
      props.onChanged();
    }).catch(noop);
  };

  return (
    <>
      <Row clickable={(e) => {
        if(findUpClassName(e.target as HTMLElement, ROW_CHECKBOX_FIELD_TOGGLE_CLASS)) return;
        pluginsManager.clearNewBadge(record().id);
        props.onToggleExpand();
        props.onChanged();
      }}>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={pluginsManager.isEnabled(record().id)}
            onChange={(value) => {
              pluginsManager.setEnabled(record().id, value);
              if(value) reloadPlugin(record());
              else pluginsRuntime.unload(record().id);
              props.onChanged();
            }}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title titleRight={`${record().version}${record().beta ? ' β' : ''}`} titleRightSecondary>
          {record().name}
          <Show when={record().isNew}>
            <span class={styles.newBadge}>{i18n('Exterayond.Plugins.NewBadge')}</span>
          </Show>
        </Row.Title>
        <Row.Subtitle>{
          record().engine === ENGINE_PYTHON ?
            record().unsupportedReason :
            effective().map(describePermission).join(', ')
        }</Row.Subtitle>
      </Row>
      <Show when={props.expanded}>
        <Show when={record().engine === ENGINE_PYTHON}>
          <div class={styles.unsupportedBanner}>
            {record().unsupportedReason || NATIVE_HOOKS_UNSUPPORTED_REASON}
          </div>
        </Show>
        <Section>
          <Row clickable={cycleTrust}>
            <Row.Icon icon="lock" />
            <Row.Title titleRight={I18n.format(TRUST_LEVEL_NAMES[trustLevel.getLevel(record().id)] as LangPackKey, true)} titleRightSecondary>
              {i18n('Exterayond.Plugins.TrustLevel')}
            </Row.Title>
            <Row.Subtitle>{i18n('Exterayond.Plugins.TrustLevel.Info')}</Row.Subtitle>
          </Row>
          <Show when={record().engine === ENGINE_JS}>
            <Row clickable={handleReload}>
              <Row.Icon icon="rotate" />
              <Row.Title>{i18n('Exterayond.Plugins.Reload')}</Row.Title>
            </Row>
          </Show>
          <Row clickable={() => exportPluginSource(record())}>
            <Row.Icon icon="download" />
            <Row.Title>{i18n('Exterayond.Plugins.Export')}</Row.Title>
          </Row>
          <Row clickable={handleAnalyzeSecurity}>
            <Row.Icon icon="ai_star1" />
            <Row.Title>{i18n('Exterayond.Plugins.AnalyzeSecurity')}</Row.Title>
            <Row.Subtitle>{i18n('Exterayond.Plugins.AnalyzeSecurity.Info')}</Row.Subtitle>
          </Row>
          <Row clickable={handleDelete}>
            <Row.Icon icon="delete" />
            <Row.Title class="danger">{i18n('Exterayond.Plugins.Delete')}</Row.Title>
          </Row>
        </Section>
        <PluginPermissionsSection record={record()} onChanged={props.onChanged} />
        <PluginSettingsModels record={record()} onChanged={props.onChanged} />
      </Show>
    </>
  );
};

const ExterayondPlugins = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const [recordsVersion, bumpRecordsVersion] = createSignal(0);
  const [safeMode, setSafeMode] = createSignal(pluginsManager.isSafeMode());
  const [expandedIds, setExpandedIds] = createSignal<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = createSignal('');

  const allRecords = createMemo(() => {
    recordsVersion();
    const list = pluginsManager.getRecords().slice();
    const sortMode = exterayondSettings.OEPluginsSortMode;
    if(sortMode === 1) {
      list.sort((a, b) => Number(pluginsManager.isEnabled(b.id)) - Number(pluginsManager.isEnabled(a.id)) || a.name.localeCompare(b.name));
    } else if(sortMode === 2) {
      list.sort((a, b) => (b.installedAt ?? 0) - (a.installedAt ?? 0) || a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  });

  const filteredRecords = createMemo(() => {
    const q = searchQuery().trim().toLowerCase();
    const list = allRecords();
    if(!q) return list;
    return list.filter((record) =>
      record.name.toLowerCase().includes(q) ||
      record.id.toLowerCase().includes(q) ||
      (record.author || '').toLowerCase().includes(q) ||
      (record.description || '').toLowerCase().includes(q) ||
      (record.fileName || '').toLowerCase().includes(q)
    );
  });

  const setExpanded = (id: string, next?: boolean) => {
    setExpandedIds((prev) => ({...prev, [id]: next ?? !prev[id]}));
  };

  const install = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.plugin,.py,.js,.elyx,.eaf';
    input.multiple = true;
    input.onchange = () => {
      for(const file of Array.from(input.files ?? [])) {
        const reader = new FileReader();
        reader.onload = () => {
          const buffer = reader.result as ArrayBuffer | null;
          if(!buffer) {
            toastNew({langPackKey: 'Exterayond.Plugins.InstallFailed', langPackArguments: ['empty file']});
            return;
          }
          const extracted = extractPluginArchive(file.name, new Uint8Array(buffer));
          if(!extracted.ok) {
            toastNew({langPackKey: 'Exterayond.Plugins.InstallFailed', langPackArguments: [extracted.error ?? '']});
            return;
          }
          const result = pluginsManager.install(extracted.fileName!, extracted.source!);
          if(!result.ok) {
            toastNew({langPackKey: 'Exterayond.Plugins.InstallFailed', langPackArguments: [result.error ?? '']});
            return;
          }

          const installed = result.record!;
          toastNew({langPackKey: 'Exterayond.Plugins.Installed', langPackArguments: [installed.name]});
          if(installed.requirements?.length) {
            const managers = bindManagersToSession(rootScope.managers);
            const list = installed.requirements.join(', ');
            void confirmationPopup({
              managers,
              titleLangKey: 'Exterayond.Plugins.DepsTitle',
              description: I18n.format('Exterayond.Plugins.DepsDesc', true, [installed.name, list]),
              button: {langKey: 'OK', isCancel: true}
            }).catch(noop);
          }
          reloadPlugin(installed);
          bumpRecordsVersion();
        };
        reader.readAsArrayBuffer(file);
      }
    };

    input.click();
  };

  return (
    <>
      <Section caption="Exterayond.Plugins.Info">
        <Row clickable={install}>
          <Row.Icon icon="add" />
          <Row.Title>{i18n('Exterayond.Plugins.Install')}</Row.Title>
        </Row>
      </Section>
      <Show when={allRecords().length > 0}>
        <Section>
          <ExterayondSelectRow
            title="Exterayond.Plugins.SortMode"
            value={exterayondSettings.OEPluginsSortMode}
            options={[
              {value: 0, label: 'Exterayond.Plugins.Sort.Name'},
              {value: 1, label: 'Exterayond.Plugins.Sort.Enabled'},
              {value: 2, label: 'Exterayond.Plugins.Sort.Recent'}
            ]}
            onChange={(value) => setExterayondSetting('OEPluginsSortMode', value)}
          />
        </Section>
        <div class={styles.searchWrap}>
          <input
            type="search"
            class={styles.searchInput}
            value={searchQuery()}
            placeholder={I18n.format('Exterayond.Plugins.Search', true)}
            onInput={(e) => setSearchQuery(e.currentTarget.value)}
          />
        </div>
      </Show>
      <Show
        when={filteredRecords().length}
        fallback={
          <Section>
            <Row>
              <Row.Title>
                {allRecords().length ? i18n('Exterayond.Plugins.SearchEmpty') : i18n('Exterayond.Plugins.Empty')}
              </Row.Title>
            </Row>
          </Section>
        }
      >
        <Section name="Exterayond.Plugins">
          <For each={filteredRecords()}>{(record) => (
            <PluginRow
              record={record}
              expanded={!!expandedIds()[record.id]}
              onToggleExpand={(next) => setExpanded(record.id, next)}
              onChanged={bumpRecordsVersion}
            />
          )}</For>
        </Section>
      </Show>
      <Section name="Exterayond.Plugins.SafeMode">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={safeMode()}
              onChange={(value) => {
                pluginsManager.setSafeMode(value);
                setSafeMode(value);
                for(const record of pluginsManager.getRecords()) {
                  if(record.engine !== ENGINE_JS) continue;
                  if(value) pluginsRuntime.unload(record.id);
                  else if(pluginsManager.isEnabled(record.id)) pluginsRuntime.load(record.id);
                }
              }}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Plugins.SafeMode')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Plugins.SafeMode.Info')}</Row.Subtitle>
        </Row>
      </Section>
    </>
  );
};

export default ExterayondPlugins;
