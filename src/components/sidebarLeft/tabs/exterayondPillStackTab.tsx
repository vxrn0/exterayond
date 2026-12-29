import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import ExterayondSelectRow, {type ExterayondSelectOption} from '@components/exterayondSelectRow';
import {IconTsx} from '@components/iconTsx';
import {InputFieldTsx} from '@components/inputFieldTsx';
import Row from '@components/rowTsx';
import Section from '@components/section';
import {toastNew} from '@components/toast';
import {For, createMemo, createSignal} from 'solid-js';
import {i18n, LangPackKey} from '@lib/langPack';
import {PILL_TARGET_CURRENCIES} from '@lib/exterayondPillProviders';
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

const PillListSection = (props: {nameKey: LangPackKey, activate: boolean}) => {
  const groups = createMemo(() => getHubPillGroups());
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
              {i18n(getRegisteredPill(id)?.nameKey ?? 'Exterayond.PillStack.CacheName')}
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

const ExterayondPillStack = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();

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
      <PillListSection nameKey="Exterayond.PillStack.ActivePills" activate={false} />
      <PillListSection nameKey="Exterayond.PillStack.HiddenPills" activate={true} />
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
