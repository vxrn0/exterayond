import {createMemo, createSignal, For, onCleanup, onMount, Show} from 'solid-js';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import confirmationPopup from '@components/confirmationPopup';
import ExterayondSelectRow from '@components/exterayondSelectRow';
import showPickUserPopup from '@components/popups/pickUser';
import Row from '@components/rowTsx';
import Section from '@components/section';
import {toastNew} from '@components/toast';
import noop from '@helpers/noop';
import {
  compileAyuFilterRegex,
  deleteAyuFilter,
  loadAyuFilters,
  onAyuFiltersChange,
  parseAyuExceptionPeerIds,
  serializeAyuExceptionPeerIds,
  upsertAyuFilter
} from '@lib/exterayondAyu';
import type {AyuDbStats, AyuFilterAction, AyuFilterRule} from '@lib/exterayondAyu';
import I18n, {i18n, LangPackKey} from '@lib/langPack';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import rootScope from '@lib/rootScope';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {useSuperTab} from '@components/solidJsTabs/superTabProvider';
import {
  disableAllAyuFeatures,
  useExterayondSettings
} from '@stores/exterayondSettings';
import type {ExterayondSettingsKey} from '@stores/exterayondSettings';

/**
 * AyuMoments settings tab (`AYU-01..05, 07..14, 17..21`):
 * ported from Android `OpenExteraAyuMomentsActivity`.
 */
const EXCEPTION_MODE_OPTIONS = [
  {value: 0, label: 'Exterayond.Ayu.Exceptions.Exclude'},
  {value: 1, label: 'Exterayond.Ayu.Exceptions.IncludeOnly'}
] as const;

const ToggleRow = (props: {
  settingKey: ExterayondSettingsKey;
  title: LangPackKey;
}) => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  return (
    <Row>
      <Row.CheckboxFieldToggle>
        <CheckboxFieldTsx
          toggle
          checked={exterayondSettings[props.settingKey] as boolean}
          onChange={(value) => setExterayondSetting(props.settingKey, value)}
        />
      </Row.CheckboxFieldToggle>
      <Row.Title>{i18n(props.title)}</Row.Title>
    </Row>
  );
};

const ExceptionControls = (props: {
  modeSettingKey: 'SaveDeletedExceptionsMode' | 'SaveEditedExceptionsMode';
  listSettingKey: 'SaveDeletedExceptions' | 'SaveEditedExceptions';
  modeTitle: LangPackKey;
  listTitle: LangPackKey;
}) => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const exceptionCount = createMemo(() =>
    parseAyuExceptionPeerIds(exterayondSettings[props.listSettingKey]).size
  );

  const openPicker = () => {
    showPickUserPopup({
      peerType: ['dialogs'],
      titleLangKey: props.listTitle,
      placeholder: 'Search',
      onSelect: (chosen) => {
        const peerId = chosen[0]?.peerId;
        if(peerId === undefined) return;
        const ids = parseAyuExceptionPeerIds(exterayondSettings[props.listSettingKey]);
        const had = ids.has(peerId);
        if(had) {
          ids.delete(peerId);
        } else {
          ids.add(peerId);
        }
        setExterayondSetting(props.listSettingKey, serializeAyuExceptionPeerIds(ids));
        toastNew({
          langPackKey: had ? 'Exterayond.Ayu.Exceptions.Removed' : 'Exterayond.Ayu.Exceptions.Added'
        });
      }
    });
  };

  return (
    <>
      <ExterayondSelectRow
        title={props.modeTitle}
        value={exterayondSettings[props.modeSettingKey]}
        options={EXCEPTION_MODE_OPTIONS}
        onChange={(value) => setExterayondSetting(props.modeSettingKey, value)}
      />
      <Row clickable={openPicker}>
        <Row.Title
          titleRight={
            <Show when={exceptionCount() > 0}>
              <button
                type="button"
                class="btn-primary btn-color-primary exteraless-icon-pack-btn is-secondary"
                onClick={(e) => {
                  e.stopPropagation();
                  setExterayondSetting(props.listSettingKey, '');
                  toastNew({langPackKey: 'Exterayond.Ayu.Exceptions.Cleared'});
                }}
              >
                {I18n.format('Clear', true)}
              </button>
            </Show>
          }
        >
          {i18n(props.listTitle)}
        </Row.Title>
        <Row.Subtitle>
          {exceptionCount() > 0
            ? i18n('Exterayond.Ayu.Exceptions.Count', [exceptionCount()])
            : i18n('Exterayond.Ayu.Exceptions.Empty')}
        </Row.Subtitle>
      </Row>
    </>
  );
};

const AyuFiltersSection = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const [filters, setFilters] = createSignal<AyuFilterRule[]>(loadAyuFilters());
  const [editingId, setEditingId] = createSignal<string | null>(null);
  const [pattern, setPattern] = createSignal('');
  const [caseInsensitive, setCaseInsensitive] = createSignal(true);
  const [action, setAction] = createSignal<AyuFilterAction>('hide');
  const [scopeRaw, setScopeRaw] = createSignal('');
  const [error, setError] = createSignal('');

  const unsub = onAyuFiltersChange(() => setFilters(loadAyuFilters()));
  onCleanup(unsub);

  const resetForm = () => {
    setEditingId(null);
    setPattern('');
    setCaseInsensitive(true);
    setAction('hide');
    setScopeRaw('');
    setError('');
  };

  const startEdit = (rule: AyuFilterRule) => {
    setEditingId(rule.id);
    setPattern(rule.pattern);
    setCaseInsensitive(rule.caseInsensitive);
    setAction(rule.action);
    setScopeRaw(rule.scopePeerId !== undefined ? String(rule.scopePeerId) : '');
    setError('');
  };

  const handleSave = () => {
    const check = compileAyuFilterRegex(pattern(), caseInsensitive());
    if(!check.regex) {
      setError(check.error || 'Invalid regular expression');
      return;
    }
    let scopePeerId: number | undefined;
    const trimmedScope = scopeRaw().trim();
    if(trimmedScope) {
      const parsed = Number(trimmedScope);
      if(!Number.isSafeInteger(parsed) || parsed === 0) {
        setError(I18n.format('Exterayond.Ayu.Filter.InvalidPeerId', true) as string);
        return;
      }
      scopePeerId = parsed;
    }
    const res = upsertAyuFilter({
      id: editingId() ?? `flt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      pattern: pattern(),
      caseInsensitive: caseInsensitive(),
      action: action(),
      scopePeerId
    });
    if(!res.ok) {
      setError(res.error || 'Invalid regular expression');
      return;
    }
    setFilters(res.rules);
    resetForm();
    toastNew({langPackKey: 'Exterayond.Ayu.Filter.Saved'});
  };

  const handleDelete = (id: string) => {
    const next = deleteAyuFilter(id);
    setFilters(next);
    if(editingId() === id) resetForm();
  };

  return (
    <Section name="Exterayond.Ayu.Filters">
      <ToggleRow settingKey="OEAyuFiltersEnabled" title="Exterayond.Ayu.Filters.Enable" />
      <Show when={exterayondSettings.OEAyuFiltersEnabled}>
        <div class="exteraless-ayu-filter-form">
          <input
            type="text"
            class="input-field-input exteraless-ayu-mark-input"
            dir="ltr"
            spellcheck={false}
            placeholder={I18n.format('Exterayond.Ayu.Filter.PatternPlaceholder', true) as string}
            value={pattern()}
            onInput={(e) => {
              setPattern(e.currentTarget.value);
              setError('');
            }}
          />
          <div class="exteraless-ayu-filter-row">
            <label class="exteraless-ayu-filter-check">
              <input
                type="checkbox"
                checked={caseInsensitive()}
                onChange={(e) => setCaseInsensitive(e.currentTarget.checked)}
              />
              <span>{i18n('Exterayond.Ayu.Filter.CaseInsensitive')}</span>
            </label>
            <select
              class="exteraless-ayu-filter-select"
              value={action()}
              onChange={(e) => setAction(e.currentTarget.value === 'flag' ? 'flag' : 'hide')}
            >
              <option value="hide">{I18n.format('Exterayond.Ayu.Filter.ActionHide', true)}</option>
              <option value="flag">{I18n.format('Exterayond.Ayu.Filter.ActionFlag', true)}</option>
            </select>
            <input
              type="text"
              class="input-field-input exteraless-ayu-filter-scope"
              dir="ltr"
              placeholder={I18n.format('Exterayond.Ayu.Filter.ScopePlaceholder', true) as string}
              value={scopeRaw()}
              onInput={(e) => setScopeRaw(e.currentTarget.value)}
            />
          </div>
          <Show when={error()}>
            <div class="exteraless-ayu-filter-error">{error()}</div>
          </Show>
          <div class="exteraless-ayu-filter-actions">
            <button
              type="button"
              class="btn-primary btn-color-primary exteraless-icon-pack-btn"
              onClick={handleSave}
            >
              {editingId() ? i18n('Save') : i18n('Exterayond.Ayu.Filter.Add')}
            </button>
            <Show when={editingId()}>
              <button
                type="button"
                class="btn-primary btn-color-primary exteraless-icon-pack-btn is-secondary"
                onClick={resetForm}
              >
                {i18n('Cancel')}
              </button>
            </Show>
          </div>
        </div>
        <Show
          when={filters().length > 0}
          fallback={
            <div class="exteraless-ayu-filter-empty">{i18n('Exterayond.Ayu.Filter.Empty')}</div>
          }
        >
          <div class="exteraless-ayu-filter-list">
            <For each={filters()}>{(rule) => (
              <div class="exteraless-ayu-filter-item">
                <div class="exteraless-ayu-filter-meta">
                  <code class="exteraless-ayu-filter-pattern">
                    /{rule.pattern}/{rule.caseInsensitive ? 'i' : ''}
                  </code>
                  <span class="exteraless-ayu-filter-badge">
                    {rule.action === 'hide' ?
                      i18n('Exterayond.Ayu.Filter.ActionHide') :
                      i18n('Exterayond.Ayu.Filter.ActionFlag')}
                    {rule.scopePeerId !== undefined ? ` · ${rule.scopePeerId}` : ''}
                  </span>
                </div>
                <div class="exteraless-ayu-filter-item-actions">
                  <button
                    type="button"
                    class="btn-primary btn-color-primary exteraless-icon-pack-btn is-secondary"
                    onClick={() => startEdit(rule)}
                  >
                    {i18n('Edit')}
                  </button>
                  <button
                    type="button"
                    class="btn-primary btn-color-primary exteraless-icon-pack-btn is-secondary"
                    onClick={() => handleDelete(rule.id)}
                  >
                    {i18n('Delete')}
                  </button>
                </div>
              </div>
            )}</For>
          </div>
        </Show>
      </Show>
    </Section>
  );
};

const formatColorHex = (color: number): string =>
  '#' + ((color >>> 0) & 0xffffff).toString(16).padStart(6, '0');

const ExterayondAyuMoments = () => {
  const [tab] = useSuperTab();
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const [stats, setStats] = createSignal<AyuDbStats>({deletedCount: 0, editedCount: 0});

  let colorInputEl: HTMLInputElement | undefined;
  let cancelled = false;

  onCleanup(() => {
    cancelled = true;
  });

  const refreshStats = async() => {
    try {
      const next = await rootScope.managers?.appMessagesManager?.getAyuDbStats?.();
      if(!cancelled && next) {
        setStats(next);
      }
    } catch{
      // keep existing stats when manager is unavailable
    }
  };

  onMount(() => {
    void refreshStats();
  });

  const deletedMarkColorHex = () =>
    exterayondSettings.DeletedMarkColor !== 0
      ? formatColorHex(exterayondSettings.DeletedMarkColor)
      : '#888888';

  const exportDb = async() => {
    try {
      const data = await rootScope.managers?.appMessagesManager?.exportAyuDatabase?.();
      if(!data) {
        toastNew({langPackKey: 'Exterayond.Ayu.ExportFailed'});
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'exterayond-ayu-db.json';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toastNew({langPackKey: 'Exterayond.Ayu.Exported'});
    } catch{
      toastNew({langPackKey: 'Exterayond.Ayu.ExportFailed'});
    }
  };

  const importDb = () => {
    const managers = bindManagersToSession(rootScope.managers);
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => {
      const file = input.files?.[0];
      if(!file) return;
      const reader = new FileReader();
      reader.onload = async() => {
        try {
          const parsed = JSON.parse(String(reader.result ?? ''));
          const result = await managers?.appMessagesManager?.importAyuDatabase?.(parsed);
          if(!result) {
            toastNew({langPackKey: 'Exterayond.Ayu.ImportFailed'});
            return;
          }
          await refreshStats();
          toastNew({
            langPackKey: 'Exterayond.Ayu.Imported',
            langPackArguments: [result.deletedImported, result.editedImported]
          });
        } catch{
          toastNew({langPackKey: 'Exterayond.Ayu.ImportFailed'});
        }
      };
      reader.onerror = () => {
        toastNew({langPackKey: 'Exterayond.Ayu.ImportFailed'});
      };
      reader.readAsText(file);
    };
    input.click();
  };

  const disableAll = () => confirmationPopup({
    managers: tab.managers,
    titleLangKey: 'Exterayond.Ayu.DisableAll.Title',
    descriptionLangKey: 'Exterayond.Ayu.DisableAll.Confirm',
    button: {langKey: 'Exterayond.Ayu.DisableAll.Action', isDanger: true}
  }).then(() => {
    disableAllAyuFeatures();
    toastNew({langPackKey: 'Exterayond.Ayu.DisableAll.Done'});
  }).catch(noop);

  const clearDb = () => {
    const managers = bindManagersToSession(rootScope.managers);
    return confirmationPopup({
      managers: tab.managers,
      titleLangKey: 'Exterayond.Ayu.ClearDb.Title',
      descriptionLangKey: 'Exterayond.Ayu.ClearDb.Confirm',
      button: {langKey: 'Clear', isDanger: true}
    }).then(async() => {
      await managers?.appMessagesManager?.clearAyuDatabase?.();
      await refreshStats();
      toastNew({langPackKey: 'Exterayond.Ayu.DbCleared'});
    }).catch(noop);
  };

  return (
    <>
      <Section name="Exterayond.Ayu.Privacy">
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondOtherTab).open()}>
          <Row.Icon icon="eye2_filled" />
          <Row.Title>{i18n('Exterayond.Ghost.Title')}</Row.Title>
        </Row>
        <ToggleRow settingKey="AskBeforeOpeningStory" title="Exterayond.Ayu.AskBeforeOpeningStory" />
        <ToggleRow settingKey="SaveLocalLastSeen" title="Exterayond.Ayu.SaveLocalLastSeen" />
        <ToggleRow settingKey="OEAyuSaveReadDate" title="Exterayond.Ayu.SaveReadDate" />
        <ToggleRow settingKey="OEAyuForwardProtectedAsCopy" title="Exterayond.Ayu.ForwardProtectedAsCopy" />
      </Section>

      <Section name="Exterayond.Ayu.MessageSaving">
        <ToggleRow settingKey="EnableSaveDeletedMessages" title="Exterayond.Ayu.SaveDeletedMessages" />
        <ToggleRow settingKey="EnableSaveEditsHistory" title="Exterayond.Ayu.SaveEditsHistory" />
        <ToggleRow settingKey="OEAyuSaveMedia" title="Exterayond.Ayu.SaveMedia" />
        <Show when={exterayondSettings.OEAyuSaveMedia}>
          <ToggleRow settingKey="OEAyuSaveMediaPrivate" title="Exterayond.Ayu.SaveDeletedInPrivateChats" />
          <ToggleRow settingKey="OEAyuSaveMediaGroups" title="Exterayond.Ayu.SaveDeletedInGroups" />
          <ToggleRow settingKey="OEAyuSaveMediaChannels" title="Exterayond.Ayu.SaveDeletedInChannels" />
          <ToggleRow settingKey="OEAyuSaveMediaBots" title="Exterayond.Ayu.SaveDeletedForBot" />
          <ToggleRow settingKey="OEAyuSaveMediaSaved" title="Exterayond.Ayu.SaveMediaSaved" />
        </Show>
        <Show when={exterayondSettings.EnableSaveDeletedMessages || exterayondSettings.EnableSaveEditsHistory}>
          <ToggleRow settingKey="SaveInArchivedChats" title="Exterayond.Ayu.SaveInArchivedChats" />
        </Show>
        <Show when={exterayondSettings.EnableSaveDeletedMessages}>
          <ToggleRow settingKey="SaveDeletedInPrivateChats" title="Exterayond.Ayu.SaveDeletedInPrivateChats" />
          <ToggleRow settingKey="SaveDeletedInGroups" title="Exterayond.Ayu.SaveDeletedInGroups" />
          <ToggleRow settingKey="SaveDeletedInChannels" title="Exterayond.Ayu.SaveDeletedInChannels" />
          <ToggleRow settingKey="SaveDeletedMessageForBotUser" title="Exterayond.Ayu.SaveDeletedForBotUser" />
          <ToggleRow settingKey="SaveDeletedMessageForBot" title="Exterayond.Ayu.SaveDeletedForBot" />
          <ExceptionControls
            modeSettingKey="SaveDeletedExceptionsMode"
            listSettingKey="SaveDeletedExceptions"
            modeTitle="Exterayond.Ayu.DeletedExceptionsMode"
            listTitle="Exterayond.Ayu.DeletedExceptions"
          />
        </Show>
        <Show when={exterayondSettings.EnableSaveEditsHistory}>
          <ExceptionControls
            modeSettingKey="SaveEditedExceptionsMode"
            listSettingKey="SaveEditedExceptions"
            modeTitle="Exterayond.Ayu.EditedExceptionsMode"
            listTitle="Exterayond.Ayu.EditedExceptions"
          />
        </Show>
      </Section>

      <Section name="Exterayond.Ayu.DeletedLook">
        <ToggleRow settingKey="TranslucentDeletedMessages" title="Exterayond.Ayu.TranslucentDeleted" />
        <ToggleRow settingKey="UseDeletedIcon" title="Exterayond.Ayu.UseDeletedIcon" />
        <ToggleRow settingKey="ReplyToDeletedAsQuote" title="Exterayond.Ayu.ReplyToDeletedAsQuote" />
        <Show when={!exterayondSettings.UseDeletedIcon}>
          <div class="exteraless-ayu-mark-input-wrap">
            <label class="exteraless-ayu-mark-label" for="oe-ayu-custom-deleted-mark">
              {i18n('Exterayond.Ayu.CustomDeletedMark')}
            </label>
            <input
              id="oe-ayu-custom-deleted-mark"
              type="text"
              class="input-field-input exteraless-ayu-mark-input"
              placeholder={I18n.format('Exterayond.Ayu.DeletedMarkDefault', true) as string}
              value={exterayondSettings.CustomDeletedMark}
              onInput={(e) => setExterayondSetting('CustomDeletedMark', e.currentTarget.value)}
            />
          </div>
        </Show>
        <Row clickable={() => colorInputEl?.click()}>
          <Row.Title
            titleRight={
              <span class="exteraless-ayu-color-controls">
                <Show when={exterayondSettings.DeletedMarkColor !== 0}>
                  <button
                    type="button"
                    class="btn-primary btn-color-primary exteraless-icon-pack-btn is-secondary"
                    onClick={(e) => {
                      e.stopPropagation();
                      setExterayondSetting('DeletedMarkColor', 0);
                    }}
                  >
                    {I18n.format('Reset', true)}
                  </button>
                </Show>
                <input
                  ref={(el) => colorInputEl = el}
                  type="color"
                  class="exteraless-ayu-color-input"
                  aria-label={I18n.format('Exterayond.Ayu.DeletedMarkColor', true) as string}
                  value={deletedMarkColorHex()}
                  onClick={(e) => e.stopPropagation()}
                  onInput={(e) => setExterayondSetting('DeletedMarkColor', parseInt(e.currentTarget.value.slice(1), 16))}
                />
              </span>
            }
          >
            {i18n('Exterayond.Ayu.DeletedMarkColor')}
          </Row.Title>
          <Row.Subtitle>
            {exterayondSettings.DeletedMarkColor !== 0
              ? deletedMarkColorHex()
              : i18n('Exterayond.Ayu.DeletedMarkColor.Default')}
          </Row.Subtitle>
        </Row>
      </Section>

      <AyuFiltersSection />

      <Section name="Exterayond.Ayu.Database">
        <Row clickable={() => void import('@components/popups/exterayondDeletedMessages').then(({default: showDeleted}) => showDeleted())}>
          <Row.Icon icon="delete" />
          <Row.Title>{i18n('Exterayond.Ayu.ViewDeleted.Title')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Ayu.DbStats', [stats().deletedCount, stats().editedCount])}</Row.Subtitle>
        </Row>
        <Row clickable={() => void import('@components/popups/exterayondExport').then(({default: showExport}) => showExport({initialScope: 'ayu'}))}>
          <Row.Icon icon="folder_download" />
          <Row.Title>{i18n('Exterayond.Export.AyuRow')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Export.AyuRow.Info')}</Row.Subtitle>
        </Row>
        <Row clickable={exportDb}>
          <Row.Icon icon="download" />
          <Row.Title>{i18n('Exterayond.Ayu.ExportDb')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Ayu.DbStats', [stats().deletedCount, stats().editedCount])}</Row.Subtitle>
        </Row>
        <Row clickable={importDb}>
          <Row.Icon icon="upload" />
          <Row.Title>{i18n('Exterayond.Ayu.ImportDb')}</Row.Title>
        </Row>
        <Row clickable={disableAll}>
          <Row.Icon icon="stop" />
          <Row.Title>{i18n('Exterayond.Ayu.DisableAll')}</Row.Title>
        </Row>
        <Row clickable={clearDb} color="danger">
          <Row.Icon icon="delete" />
          <Row.Title>{i18n('Exterayond.Ayu.ClearDb')}</Row.Title>
        </Row>
      </Section>
    </>
  );
};

export default ExterayondAyuMoments;
