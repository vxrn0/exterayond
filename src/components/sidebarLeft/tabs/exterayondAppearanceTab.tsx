import {createSignal, For, onCleanup, Show} from 'solid-js';
import Row from '@components/rowTsx';
import Section from '@components/section';
import RangeSettingSelector from '@components/rangeSettingSelector';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import ExterayondSelectRow from '@components/exterayondSelectRow';
import type {ColorPickerColor} from '@components/colorPicker';
import {IconTsx} from '@components/iconTsx';
import {getRowIconBackgroundColor, getRowIconBackgroundImage} from '@helpers/rowIconBackground';
import type {LangPackKey} from '@lib/langPack';
import I18n, {i18n} from '@lib/langPack';
import {FOLDER_ID_ALL} from '@lib/appManagers/constants';
import {getLocalFolderIcon, setLocalFolderIcon} from '@lib/exterayondFolderIcons';
import useFolders from '@stores/folders';
import {InputFieldTsx} from '@components/inputFieldTsx';
import rootScope from '@lib/rootScope';
import themeController from '@helpers/themeController';
import {subscribeOn} from '@helpers/solid/subscribeOn';
import {useSuperTab} from '@components/solidJsTabs/superTabProvider';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {accentPresetFromColor} from '@config/themePresets';
import type {AccentPreset} from '@config/themePresets';
import {
  OE_AVATAR_CORNERS_MAX,
  OE_PLAYER_COVER_RADIUS_MAX,
  OE_PLAYER_COVER_SIZE_MAX,
  OE_PLAYER_COVER_SIZE_MIN,
  exterayondSettings,
  formatPlayerBlockOrder,
  getPlayerBlockOrder,
  getPlayerCoverStyle,
  getMd3StyleCount,
  getMd3StyleTotal,
  setAllMd3Styles,
  useExterayondSettings
} from '@stores/exterayondSettings';
import {applyCurrentPalette, getCurrentMonetPreview, getEffectiveColorEngine} from '@stores/exterayondThemePalette';

/**
 * The Appearance category of the exteraless Preferences hub. Every control is
 * a ported Android setting with its behavior wired into Web K (the CSS choke
 * points named in src/stores/exterayondSettings.ts); ranges, defaults and
 * labels follow `OpenExteraAppearanceActivity`. The player-style group ports
 * the rows of Android's `PlayerStyleEditor`; the visibility of dependent rows
 * follows its `refreshVisibility`.
 */

// * how long after the last picked color the custom accent commits through
// * the full applyAccentPreset pipeline (persist + transition)
const ACCENT_COMMIT_DELAY = 250;

/**
 * V-4 ladder 2 — a per-theme accent color picker. The stock General tab's
 * picker only offers shipped presets; this one takes any color through the
 * same pipeline. While the color is being dragged a live preview writes the
 * accent variables directly (`applyTheme` — no persistence, no view
 * transition) and the debounced commit goes through `applyAccentPreset`,
 * which persists the synthetic 'preset:' theme into the app's own theme state
 * (so the pick survives a reload) without ever touching the stock theme
 * objects in `SETTINGS_INIT`. Reset sends the current theme back to its
 * factory entry, the stock picker's "Default" swatch.
 *
 * The custom accent acts as a pure seed color (accent, outgoing bubbles, and
 * palette surface tint while `Theme Palette` is on) without forcing a
 * wallpaper onto the chat.
 */

const buildCustomAccentPreset = (accentColor: number): AccentPreset => {
  const base = themeController.getBaseThemeForName(themeController.getTheme().name);
  return accentPresetFromColor(accentColor, base);
};

export const accentIntToHex = (accent: number | undefined): string =>
  accent !== undefined ? '#' + ((accent >>> 0) & 0xffffff).toString(16).padStart(6, '0') : '#8774e1';

type PendingAccentApi = {
  commit: () => void,
  getPendingHex: () => string | undefined
};

const AccentColorSection = (props: {registerPendingAccent?: (api: PendingAccentApi) => void}) => {
  // * the picker loads when the reveal first opens: the color picker drags
  // * the custom-emoji renderer's module graph with it, which a settings tab
  // * has no reason to carry up front
  let detailsEl: HTMLDetailsElement | undefined;
  let containerEl: HTMLDivElement | undefined;
  let autoResizeDisposer: (() => void) | undefined;
  let picker: import('@components/colorPicker').default | undefined;
  let loadingPicker = false;
  let commitTimer: ReturnType<typeof setTimeout>;
  let previewed = false;

  // * the applied accent, for the row's swatch; follows every theme change
  const [appliedHex, setAppliedHex] = createSignal(currentAccentHex());

  function currentAccentHex() {
    const settings = themeController.getThemeSettings(themeController.getTheme());
    return accentIntToHex(settings?.accent_color);
  }

  const syncPickerSilently = (hex: string) => {
    if(!picker) {
      return;
    }

    const prevOnChange = picker.onChange;
    picker.onChange = undefined;
    try {
      picker.setColor(hex);
    } finally {
      picker.onChange = prevOnChange;
    }
  };

  subscribeOn(rootScope)('theme_changed', () => {
    const hex = currentAccentHex();
    setAppliedHex(hex);
    if(!previewed) {
      syncPickerSilently(hex);
    }
  });

  const preview = (hex: string) => {
    previewed = true;
    setAppliedHex(hex);
    themeController.applyTheme(themeController.buildAccentPresetTheme(buildCustomAccentPreset(parseInt(hex.slice(1), 16))));
    // * the preview's applyTheme writes the whole surface family inline and
    // * dispatches nothing — the palette would sit out the drag until the
    // * commit's theme_changed; re-apply it on top with the dragged hex
    // * unless an explicit background color outranks it
    const wallPaper = themeController.getThemeSettings(themeController.getTheme())?.wallpaper;
    const hasExplicitBgColor = wallPaper?._ === 'wallPaperNoFile' && typeof wallPaper.settings?.background_color === 'number';
    applyCurrentPalette(hasExplicitBgColor ? undefined : hex);
  };

  const commit = () => {
    clearTimeout(commitTimer);
    if(!previewed || !picker) {
      return;
    }

    previewed = false;
    void themeController.applyAccentPreset(buildCustomAccentPreset(parseInt(picker.getCurrentColor().hex.slice(1), 16)));
  };

  props.registerPendingAccent?.({
    commit,
    getPendingHex: () => (previewed && picker ? picker.getCurrentColor().hex : undefined)
  });

  const scheduleCommit = () => {
    clearTimeout(commitTimer);
    commitTimer = setTimeout(commit, ACCENT_COMMIT_DELAY);
  };

  const onColorChange = (color: ColorPickerColor) => {
    preview(color.hex);
    scheduleCommit();
  };

  const loadPicker = async() => {
    if(picker || loadingPicker || !containerEl || !detailsEl?.open) {
      return;
    }

    loadingPicker = true;
    try {
      const ColorPicker = (await import('@components/colorPicker')).default;
      if(picker || !containerEl) {
        return;
      }

      picker = new ColorPicker();
      containerEl.append(picker.container);
      autoResizeDisposer = picker.attachAutoResize();
      picker.onChange = onColorChange;
      syncPickerSilently(currentAccentHex());
    } finally {
      loadingPicker = false;
    }
  };

  const onDetailsOpened = () => {
    if(picker) {
      if(!previewed) {
        syncPickerSilently(currentAccentHex());
      }
    } else {
      void loadPicker();
    }
  };

  onCleanup(() => {
    if(picker) picker.onChange = undefined;
    autoResizeDisposer?.();
    // * a close mid-drag still lands the last picked color
    commit();
  });

  return (
    <Section name="Exterayond.AccentColor" caption="Exterayond.AccentColor.Info">
      <Row clickable={() => {
        if(!detailsEl) return;
        detailsEl.open = !detailsEl.open;
        if(detailsEl.open) {
          onDetailsOpened();
        }
      }}>
        <Row.Title>{i18n('Exterayond.AccentColor')}</Row.Title>
        <span class="exteraless-accent-swatch" style={{'background-color': appliedHex()}} />
      </Row>
      <details
        class="exterayond-options-reveal"
        ref={(el) => {
          detailsEl = el;
          el.addEventListener('toggle', () => {
            if(el.open) {
              onDetailsOpened();
            }
          });
        }}
      >
        <summary>{i18n('Exterayond.AccentColor.Customize')}</summary>
        <div
          class="exteraless-accent-picker"
          ref={(el) => {
            containerEl = el;
          }}
        />
        <Row clickable={async() => {
          previewed = false;
          clearTimeout(commitTimer);
          await themeController.resetActiveTheme();
          const hex = currentAccentHex();
          setAppliedHex(hex);
          syncPickerSilently(hex);
        }}>
          <Row.Title>{i18n('Exterayond.AccentColor.Reset')}</Row.Title>
        </Row>
      </details>
    </Section>
  );
};

const ROW_ICON_PREVIEW_ICONS: readonly Icon[] = [
  'time_filled',
  'location_filled',
  'link_filled',
  'commentssticker_filled'
];

const ROW_ICON_STYLE_OPTIONS: readonly {
  value: 0 | 1 | 2 | 3;
  nameKey: LangPackKey;
  subtitleKey: LangPackKey;
  previewClass?: string;
}[] = [
  {
    value: 0,
    nameKey: 'Exterayond.RowIconStyle.Stock',
    subtitleKey: 'Exterayond.RowIconStyle.Stock.Info'
  },
  {
    value: 1,
    nameKey: 'Exterayond.RowIconStyle.M3Colored',
    subtitleKey: 'Exterayond.RowIconStyle.M3Colored.Info',
    previewClass: 'is-m3-colored'
  },
  {
    value: 2,
    nameKey: 'Exterayond.RowIconStyle.M3Accent',
    subtitleKey: 'Exterayond.RowIconStyle.M3Accent.Info',
    previewClass: 'is-m3-accent'
  },
  {
    value: 3,
    nameKey: 'Exterayond.RowIconStyle.Minimal',
    subtitleKey: 'Exterayond.RowIconStyle.Minimal.Info',
    previewClass: 'is-minimal'
  }
];

const ExterayondAppearance = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const {folderItems} = useFolders();
  const [tab] = useSuperTab();
  let pendingAccentApi: PendingAccentApi | undefined;

  const md3Styles = [
    ['OEAppearanceNewLoadingStyle', 'Exterayond.Md3.ProgressIndicators'],
    ['SliderStyle', 'Exterayond.Md3.Sliders'],
    ['SwitchStyle', 'Exterayond.Md3.Switches'],
    ['OEAppearanceNewNavigationBarStyle', 'Exterayond.Md3.Navigation'],
    ['OEAppearanceM3ListItems', 'Exterayond.Md3.ListItems'],
    ['OEAppearanceMd3Player', 'Exterayond.Md3.Player'],
    ['OEAppearanceMd3MiniPlayer', 'Exterayond.Md3.MiniPlayer'],
    ['OEAppearanceMd3Dialogs', 'Exterayond.Md3.Dialogs'],
    ['OEAppearanceMd3QrScanner', 'Exterayond.Md3.QrScanner']
  ] as const;

  // * Android PlayerStyleEditor.refreshVisibility: size for the framed covers,
  // * radius for the card only, spin and title position for the framed ones.
  // * Reads stay inside the JSX so the rows follow a style change live
  const coverStyle = () => getPlayerCoverStyle();
  const framedCover = () => {
    const style = coverStyle();
    return style === 0 || style === 3;
  };

  const avatarCornersLabel = (value: number) => {
    if(value === OE_AVATAR_CORNERS_MAX) {
      return i18n('Exterayond.AvatarCorners.Circle');
    } else if(value === 0) {
      return i18n('Exterayond.AvatarCorners.Square');
    }

    return '' + value;
  };

  const colorEngineIndex = () => {
    const mode = getEffectiveColorEngine(
      exterayondSettings.OEAppearanceThemePalette,
      exterayondSettings.OEAppearancePaletteMode
    );
    return mode === 'monet' ? 2 : mode === 'material-dark' ? 1 : 0;
  };

  const setColorEngine = (next: number) => {
    const pendingHex = pendingAccentApi?.getPendingHex();
    if(next === 0) {
      setExterayondSetting('OEAppearanceThemePalette', false);
      setExterayondSetting('OEAppearancePaletteMode', 0);
    } else if(next === 1) {
      setExterayondSetting('OEAppearancePaletteMode', 0);
      setExterayondSetting('OEAppearanceThemePalette', true);
    } else {
      setExterayondSetting('OEAppearanceThemePalette', true);
      setExterayondSetting('OEAppearancePaletteMode', 1);
    }
    if(pendingHex && next > 0) {
      applyCurrentPalette(pendingHex);
      pendingAccentApi?.commit();
    }
  };

  const [themeVersion, bumpThemeVersion] = createSignal(0);
  subscribeOn(rootScope)('theme_changed', () => bumpThemeVersion((v) => v + 1));

  const previewInfo = () => {
    themeVersion();
    exterayondSettings.OEAppearanceThemePalette;
    exterayondSettings.OEAppearancePaletteMode;
    exterayondSettings.OEAppearanceMonetStyle;
    exterayondSettings.OEAppearanceColorSeedSource;
    exterayondSettings.OEAppearanceCustomSeedHex;
    return getCurrentMonetPreview();
  };

  return (
    <>
      <Section name="Exterayond.ColorEngine" caption="Exterayond.ColorEngine.Info">
        <ExterayondSelectRow
          title="Exterayond.ColorEngine"
          value={colorEngineIndex()}
          options={[
            {value: 0, label: 'Exterayond.ColorEngine.Stock'},
            {value: 1, label: 'Exterayond.ColorEngine.MaterialDark'},
            {value: 2, label: 'Exterayond.ColorEngine.Monet'}
          ]}
          onChange={setColorEngine}
        />
        <Show when={colorEngineIndex() === 2}>
          <ExterayondSelectRow
            title="Exterayond.ColorEngine.Style"
            value={exterayondSettings.OEAppearanceMonetStyle}
            options={[
              {value: 0, label: 'Exterayond.ColorEngine.Style.Telemone'},
              {value: 1, label: 'Exterayond.ColorEngine.Style.Classic'}
            ]}
            onChange={(value) => setExterayondSetting('OEAppearanceMonetStyle', value)}
          />
          <ExterayondSelectRow
            title="Exterayond.ColorEngine.SeedSource"
            value={exterayondSettings.OEAppearanceColorSeedSource}
            options={[
              {value: 0, label: 'Exterayond.ColorEngine.Seed.Auto'},
              {value: 1, label: 'Exterayond.ColorEngine.Seed.Accent'},
              {value: 2, label: 'Exterayond.ColorEngine.Seed.Wallpaper'},
              {value: 3, label: 'Exterayond.ColorEngine.Seed.Custom'}
            ]}
            onChange={(value) => setExterayondSetting('OEAppearanceColorSeedSource', value)}
          />
          <Show when={exterayondSettings.OEAppearanceColorSeedSource === 3}>
            <div class="oe-custom-seed-row">
              <span>{i18n('Exterayond.ColorEngine.CustomSeed')}</span>
              <span class="oe-custom-seed-controls">
                <span class="oe-custom-seed-hex" dir="ltr">
                  {exterayondSettings.OEAppearanceCustomSeedHex || previewInfo().seedHex}
                </span>
                <input
                  type="color"
                  class="exteraless-ayu-color-input"
                  value={exterayondSettings.OEAppearanceCustomSeedHex || previewInfo().seedHex}
                  onInput={(e) => setExterayondSetting('OEAppearanceCustomSeedHex', e.currentTarget.value)}
                />
              </span>
            </div>
          </Show>
        </Show>
        <Show when={colorEngineIndex() > 0}>
          <div class="oe-palette-preview-strip">
            <span class="oe-palette-swatch">
              <span class="oe-palette-swatch-dot" style={{'background-color': previewInfo().palette.surfaceContainerLowest}} />
              {i18n('Exterayond.ColorEngine.Swatch.Surface')}
            </span>
            <span class="oe-palette-swatch">
              <span class="oe-palette-swatch-dot" style={{'background-color': previewInfo().palette.surfaceContainerHigh}} />
              {i18n('Exterayond.ColorEngine.Swatch.Container')}
            </span>
            <span class="oe-palette-swatch">
              <span class="oe-palette-swatch-dot" style={{'background-color': previewInfo().palette.primary}} />
              {i18n('Exterayond.ColorEngine.Swatch.Primary')}
            </span>
            <span class="oe-palette-swatch">
              <span class="oe-palette-swatch-dot" style={{'background-color': previewInfo().palette.outBubbleBg}} />
              {i18n('Exterayond.ColorEngine.Swatch.Bubble')}
            </span>
            <span class="oe-palette-swatch">
              <span class="oe-palette-swatch-dot" style={{'background-color': previewInfo().palette.link}} />
              {i18n('Exterayond.ColorEngine.Swatch.Link')}
            </span>
            <span class="oe-palette-contrast-badge" dir="ltr">
              {previewInfo().linkContrast >= 7 ? 'AAA' : 'AA'} {previewInfo().linkContrast.toFixed(1)}:1
            </span>
          </div>
          <Row clickable={() => {
            setExterayondSetting('OEAppearanceThemePalette', false);
            setExterayondSetting('OEAppearancePaletteMode', 0);
            setExterayondSetting('OEAppearanceColorSeedSource', 0);
            setExterayondSetting('OEAppearanceCustomSeedHex', '');
            applyCurrentPalette();
          }}>
            <Row.Title>{i18n('Exterayond.ColorEngine.Reset')}</Row.Title>
          </Row>
        </Show>
      </Section>
      <AccentColorSection registerPendingAccent={(api) => { pendingAccentApi = api; }} />
      <Section name="Exterayond.Md3" caption="Exterayond.Md3.Info">
        <Row>
          <Row.CheckboxFieldToggle>
            {/* * the master reads "full set vs not": a partially-on state (the
              * stock defaults already carry 3/7) shows unchecked and a click
              * COMPLETES the set — a checked-then-partial display would trap
              * the click direction; the x/7 subtitle carries the exact count */}
            <CheckboxFieldTsx
              toggle
              checked={getMd3StyleCount() === getMd3StyleTotal()}
              onChange={(value) => setAllMd3Styles(value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Md3')}</Row.Title>
          <Row.Subtitle>{getMd3StyleCount()}/{getMd3StyleTotal()}</Row.Subtitle>
        </Row>
        <details class="exterayond-md3-options">
          <summary>{i18n('Exterayond.Md3.Customize')}</summary>
          {md3Styles.map(([key, label]) => (
            <Row>
              <Row.CheckboxFieldToggle>
                <CheckboxFieldTsx
                  toggle
                  checked={key === 'SliderStyle' ? exterayondSettings[key] === 2 : key === 'SwitchStyle' ? exterayondSettings[key] >= 2 : exterayondSettings[key]}
                  onChange={(enabled) => {
                    if(key === 'SliderStyle' || key === 'SwitchStyle') setExterayondSetting(key, enabled ? key === 'SwitchStyle' ? 3 : 2 : 0);
                    else setExterayondSetting(key, enabled);
                  }}
                />
              </Row.CheckboxFieldToggle>
              <Row.Title>{i18n(label)}</Row.Title>
            </Row>
          ))}
        </details>
      </Section>
      <Section name="Exterayond.Player.Cover" caption="Exterayond.Player.StyleInfo">
        <ExterayondSelectRow
          title="Exterayond.Player.Cover.Style"
          value={exterayondSettings.OEPlayerCoverStyle}
          options={[
            {value: 0, label: 'Exterayond.Player.Cover.Card'},
            {value: 1, label: 'Exterayond.Player.Cover.Wide'},
            {value: 2, label: 'Exterayond.Player.Cover.Full'},
            {value: 3, label: 'Exterayond.Player.Cover.Disc'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerCoverStyle', value)}
        />
        {framedCover() && (
          <RangeSettingSelector
            textLeft={i18n('Exterayond.Player.Cover.Size')}
            textRight={(value) => value + '%'}
            step={5}
            value={exterayondSettings.OEPlayerCoverSize}
            minValue={OE_PLAYER_COVER_SIZE_MIN}
            maxValue={OE_PLAYER_COVER_SIZE_MAX}
            onChange={(value) => setExterayondSetting('OEPlayerCoverSize', value)}
          />
        )}
        {coverStyle() === 0 && (
          <RangeSettingSelector
            textLeft={i18n('Exterayond.Player.Cover.Radius')}
            textRight={(value) => '' + value}
            step={2}
            value={exterayondSettings.OEPlayerCoverRadius}
            minValue={0}
            maxValue={OE_PLAYER_COVER_RADIUS_MAX}
            onChange={(value) => setExterayondSetting('OEPlayerCoverRadius', value)}
          />
        )}
        {coverStyle() === 3 && (
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings.OEPlayerDiscSpin}
                onChange={(value) => setExterayondSetting('OEPlayerDiscSpin', value)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n('Exterayond.Player.DiscSpin')}</Row.Title>
          </Row>
        )}
        {framedCover() && (
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings.OEPlayerCoverSwipe}
                onChange={(value) => setExterayondSetting('OEPlayerCoverSwipe', value)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n('Exterayond.Player.Cover.Swipe')}</Row.Title>
          </Row>
        )}
        {!framedCover() && (
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings.OEPlayerCoverExtend}
                onChange={(value) => setExterayondSetting('OEPlayerCoverExtend', value)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n('Exterayond.Player.Cover.Extend')}</Row.Title>
          </Row>
        )}
        <ExterayondSelectRow
          title="Exterayond.Player.Colors"
          value={exterayondSettings.OEPlayerColors}
          options={[
            {value: 0, label: 'Exterayond.Player.Colors.Cover'},
            {value: 1, label: 'Exterayond.Player.Colors.Theme'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerColors', value)}
        />
        {coverStyle() !== 2 && (
          <ExterayondSelectRow
            title="Exterayond.Player.Background"
            value={exterayondSettings.OEPlayerBackground}
            options={[
              {value: 0, label: 'Exterayond.Player.Background.Solid'},
              {value: 1, label: 'Exterayond.Player.Background.Gradient'},
              {value: 2, label: 'Exterayond.Player.Background.Blur'}
            ]}
            onChange={(value) => setExterayondSetting('OEPlayerBackground', value)}
          />
        )}
      </Section>
      <Section name="Exterayond.Player.Title">
        <ExterayondSelectRow
          title="Exterayond.Player.TitleAlign"
          value={exterayondSettings.OEPlayerTitleAlign}
          options={[
            {value: 0, label: 'Exterayond.Player.Align.Start'},
            {value: 1, label: 'Exterayond.Player.Align.Center'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerTitleAlign', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.Player.TitleSize"
          value={exterayondSettings.OEPlayerTitleSize}
          options={[
            {value: 0, label: 'Exterayond.Player.Size.Small'},
            {value: 1, label: 'Exterayond.Player.Size.Medium'},
            {value: 2, label: 'Exterayond.Player.Size.Large'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerTitleSize', value)}
        />
        {framedCover() && (
          <ExterayondSelectRow
            title="Exterayond.Player.TitlePosition"
            value={exterayondSettings.OEPlayerTitleAbove}
            options={[
              {value: false, label: 'Exterayond.Player.Title.Below'},
              {value: true, label: 'Exterayond.Player.Title.Above'}
            ]}
            onChange={(value) => setExterayondSetting('OEPlayerTitleAbove', value)}
          />
        )}
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerShowSource}
              onChange={(value) => setExterayondSetting('OEPlayerShowSource', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.ShowSource')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.Player.Layout" caption="Exterayond.Player.LayoutInfo">
        <ExterayondSelectRow
          title="Exterayond.Player.Order"
          value={formatPlayerBlockOrder(getPlayerBlockOrder(exterayondSettings.OEPlayerOrder))}
          options={[
            {value: '', label: 'Exterayond.Player.Block.Progress'},
            {value: '1,0,2', label: 'Exterayond.Player.Block.Controls'},
            {value: '2,0,1', label: 'Exterayond.Player.Block.Actions'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerOrder', value)}
        />
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerShowActions}
              onChange={(value) => setExterayondSetting('OEPlayerShowActions', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.ShowActions')}</Row.Title>
        </Row>
        <Show when={exterayondSettings.OEPlayerShowActions}>
          <ExterayondSelectRow
            title="Exterayond.Player.ActionsStyle"
            value={exterayondSettings.OEPlayerActionsStyle}
            options={[
              {value: 0, label: 'Exterayond.Player.ActionsStyle.Classic'},
              {value: 1, label: 'Exterayond.Player.ActionsStyle.Island'}
            ]}
            onChange={(value) => setExterayondSetting('OEPlayerActionsStyle', value)}
          />
        </Show>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerShowLike}
              onChange={(value) => setExterayondSetting('OEPlayerShowLike', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.ShowLike')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerShowModes}
              onChange={(value) => setExterayondSetting('OEPlayerShowModes', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.ShowModes')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerWavy}
              onChange={(value) => setExterayondSetting('OEPlayerWavy', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.ShowWave')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerRhythmBackground}
              onChange={(value) => setExterayondSetting('OEPlayerRhythmBackground', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.RhythmBackground')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Player.RhythmBackground.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerIndependentPitch}
              onChange={(value) => setExterayondSetting('OEPlayerIndependentPitch', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.IndependentPitch')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Player.IndependentPitch.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerLrclibAllowed}
              onChange={(value) => setExterayondSetting('OEPlayerLrclibAllowed', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.Lyrics.AllowOnline')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Player.Lyrics.AllowOnlineInfo')}</Row.Subtitle>
        </Row>
        <ExterayondSelectRow
          title="Exterayond.Player.ControlsSize"
          value={exterayondSettings.OEPlayerControlsSize}
          options={[
            {value: 0, label: 'Exterayond.Player.Controls.Compact'},
            {value: 1, label: 'Exterayond.Player.Controls.Normal'},
            {value: 2, label: 'Exterayond.Player.Controls.Large'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerControlsSize', value)}
        />
      </Section>
      {/* * Android PlayerStyleEditor's mini section (PLAYER-20..30): the rows
        * whose keys have a real surface over the pinned-audio plate. The
        * cover/shape repaints ride the `oe-md3-mini-player` root class, so
        * with the MD3 mini player off they change nothing */}
      <Section name="Exterayond.Player.Mini" caption="Exterayond.Player.Mini.Info">
        <ExterayondSelectRow
          title="Exterayond.Player.Mini.Cover"
          value={exterayondSettings.OEPlayerMiniCover}
          options={[
            {value: 0, label: 'Exterayond.Player.Mini.Cover.Rounded'},
            {value: 1, label: 'Exterayond.Player.Mini.Cover.Round'},
            {value: 2, label: 'Exterayond.Player.Mini.Cover.Hidden'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerMiniCover', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.Player.Mini.Shape"
          value={exterayondSettings.OEPlayerMiniShape}
          options={[
            {value: 0, label: 'Exterayond.Player.Mini.Shape.Rounded'},
            {value: 1, label: 'Exterayond.Player.Mini.Shape.Pill'},
            {value: 2, label: 'Exterayond.Player.Mini.Shape.Square'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerMiniShape', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.Player.Mini.Progress"
          value={exterayondSettings.OEPlayerMiniProgress}
          options={[
            {value: 0, label: 'Exterayond.Player.Mini.Progress.Ring'},
            {value: 1, label: 'Exterayond.Player.Mini.Progress.Line'},
            {value: 2, label: 'Exterayond.Player.Mini.Progress.None'},
            {value: 3, label: 'Exterayond.Player.Mini.Progress.Border'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerMiniProgress', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.Player.Mini.Colors"
          value={exterayondSettings.OEPlayerMiniColors}
          options={[
            {value: 0, label: 'Exterayond.Player.Colors.Cover'},
            {value: 1, label: 'Exterayond.Player.Colors.Theme'}
          ]}
          onChange={(value) => setExterayondSetting('OEPlayerMiniColors', value)}
        />
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerMiniCompact}
              onChange={(value) => setExterayondSetting('OEPlayerMiniCompact', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.Mini.Compact')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerMiniTop}
              onChange={(value) => setExterayondSetting('OEPlayerMiniTop', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.Mini.Top')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Player.Mini.Top.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerMiniArtist}
              onChange={(value) => setExterayondSetting('OEPlayerMiniArtist', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.Mini.Artist')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerMiniPrevious}
              onChange={(value) => setExterayondSetting('OEPlayerMiniPrevious', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.Mini.Previous')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerMiniNext}
              onChange={(value) => setExterayondSetting('OEPlayerMiniNext', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.Mini.Next')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEPlayerMiniClose}
              onChange={(value) => setExterayondSetting('OEPlayerMiniClose', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Player.Mini.Close')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.TabCounter" caption="Exterayond.TabCounter.Info">
        <ExterayondSelectRow
          title="Exterayond.TabTitleStyle"
          value={exterayondSettings.TabTitleType}
          options={[
            {value: 2, label: 'Exterayond.TabTitleStyle.TextWithIcons'},
            {value: 0, label: 'Exterayond.TabTitleStyle.TextOnly'},
            {value: 1, label: 'Exterayond.TabTitleStyle.IconsOnly'}
          ]}
          onChange={(value) => setExterayondSetting('TabTitleType', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.TabCounter"
          value={exterayondSettings.IgnoreUnreadCount}
          options={[
            {value: 0, label: 'Exterayond.TabCounter.All'},
            {value: 1, label: 'Exterayond.TabCounter.Unmuted'},
            {value: 2, label: 'Exterayond.TabCounter.Off'}
          ]}
          onChange={(value) => setExterayondSetting('IgnoreUnreadCount', value)}
        />
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceLocalPremiumFolderIcons}
              onChange={(value) => setExterayondSetting('OEAppearanceLocalPremiumFolderIcons', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.LocalFolderIcons')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.LocalFolderIcons.Info')}</Row.Subtitle>
        </Row>
        <Show when={exterayondSettings.OEAppearanceLocalPremiumFolderIcons}>
          <details class="exterayond-options-reveal">
            <summary>{i18n('Exterayond.LocalFolderIcons.Edit')}</summary>
            <For each={folderItems}>
              {(item) => (
                <div class="oe-custom-seed-row">
                  <span>
                    {item.id === FOLDER_ID_ALL ? I18n.format('FilterAllChatsShort', true) : (item.filter.title?.text || `#${item.id}`)}
                  </span>
                  <input
                    type="text"
                    maxLength={8}
                    placeholder="📁"
                    value={getLocalFolderIcon(item.id) || ''}
                    onInput={(e) => setLocalFolderIcon(item.id, e.currentTarget.value)}
                    style={{
                      width: '4rem',
                      'text-align': 'center',
                      height: '2rem',
                      'border-radius': '0.5rem',
                      border: '1px solid var(--border-color)',
                      background: 'var(--background-color-true)',
                      color: 'var(--primary-text-color)'
                    }}
                  />
                </div>
              )}
            </For>
          </details>
        </Show>
      </Section>
      <Section name="Exterayond.AvatarCorners">
        <div class="exteraless-avatar-preview">
          <div class="avatar avatar-gradient" data-color="red" />
          <div class="avatar avatar-gradient" data-color="green" />
          <div class="avatar avatar-gradient" data-color="blue" />
        </div>
        <RangeSettingSelector
          textLeft={i18n('Exterayond.AvatarCorners')}
          textRight={avatarCornersLabel}
          step={1}
          value={exterayondSettings.OEAppearanceAvatarCorners}
          minValue={0}
          maxValue={OE_AVATAR_CORNERS_MAX}
          onChange={(value) => setExterayondSetting('OEAppearanceAvatarCorners', value)}
        />
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceSingleCornerRadius}
              onChange={(value) => setExterayondSetting('OEAppearanceSingleCornerRadius', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.SingleCornerRadius')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.SingleCornerRadius.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceSenderMiniAvatars}
              onChange={(value) => setExterayondSetting('OEAppearanceSenderMiniAvatars', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.SenderMiniAvatars')}</Row.Title>
        </Row>
      </Section>
      <Section caption="Exterayond.BubbleRadius.StockHint">
        <RangeSettingSelector
          textLeft={i18n('Exterayond.BubbleRadius')}
          textRight={(value) => value === 17 ? i18n('Exterayond.BubbleRadius.Stock') : '' + value}
          step={1}
          value={exterayondSettings.bubbleRadius}
          minValue={0}
          maxValue={17}
          onChange={(value) => setExterayondSetting('bubbleRadius', value)}
        />
      </Section>
      <Section caption="Exterayond.SectionRadius.StockHint">
        <RangeSettingSelector
          textLeft={i18n('Exterayond.SectionRadius')}
          textRight={(value) => value === 0 ? i18n('Exterayond.SectionRadius.Off') : value === OE_AVATAR_CORNERS_MAX ? i18n('Exterayond.SectionRadius.Max') : '' + value}
          step={1}
          value={exterayondSettings.OEAppearanceSectionRadius}
          minValue={0}
          maxValue={OE_AVATAR_CORNERS_MAX}
          onChange={(value) => setExterayondSetting('OEAppearanceSectionRadius', value)}
        />
        <Row disabled={exterayondSettings.OEAppearanceM3ListItems}>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              disabled={exterayondSettings.OEAppearanceM3ListItems}
              checked={exterayondSettings.OEAppearanceSeparateHeaders || exterayondSettings.OEAppearanceM3ListItems}
              onChange={(value) => setExterayondSetting('OEAppearanceSeparateHeaders', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.SeparateHeaders')}</Row.Title>
        </Row>
        <ExterayondSelectRow
          title="Exterayond.DividerStyle"
          value={exterayondSettings.OEAppearanceDividerStyle}
          options={[
            {value: 2, label: 'Exterayond.DividerStyle.Stock'},
            {value: 1, label: 'Exterayond.DividerStyle.Hairlines'},
            {value: 0, label: 'Exterayond.DividerStyle.Hidden'}
          ]}
          onChange={(value) => setExterayondSetting('OEAppearanceDividerStyle', value)}
        />
      </Section>
      <Section name="Exterayond.Appearance.Glass">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceGlassMessageMenu}
              onChange={(value) => setExterayondSetting('OEAppearanceGlassMessageMenu', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.GlassMessageMenu')}</Row.Title>
        </Row>
        {/* * LOOK-15 (Android's GlassOutlineStyle over the blur3 glass): the
          * outline style of the frosted surfaces. GLARE is the stock rendering
          * and needs no class; SOLID / HIDDEN restyle the shadow+outline. */}
        <ExterayondSelectRow
          title="Exterayond.GlassOutline"
          value={exterayondSettings.OEAppearanceGlassOutlineStyle}
          options={[
            {value: 0, label: 'Exterayond.GlassOutline.Glare'},
            {value: 1, label: 'Exterayond.GlassOutline.Solid'},
            {value: 2, label: 'Exterayond.GlassOutline.Hidden'}
          ]}
          onChange={(value) => setExterayondSetting('OEAppearanceGlassOutlineStyle', value)}
        />
      </Section>
      <Section name="Exterayond.Appearance.Interface">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceSquareFab}
              onChange={(value) => setExterayondSetting('OEAppearanceSquareFab', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.SquareFab')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.SquareFab.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceCenterTitle}
              onChange={(value) => setExterayondSetting('OEAppearanceCenterTitle', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.CenterTitle')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceIosChatHeader}
              onChange={(value) => setExterayondSetting('OEAppearanceIosChatHeader', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.IosChatHeader')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.IosChatHeader.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceIosNavBar}
              onChange={(value) => setExterayondSetting('OEAppearanceIosNavBar', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.IosNavBar')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.IosNavBar.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceAttachedSidebar}
              onChange={(value) => setExterayondSetting('OEAppearanceAttachedSidebar', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.AttachedSidebar')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.AttachedSidebar.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.TypefaceUseDefault}
              onChange={(value) => setExterayondSetting('TypefaceUseDefault', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.UseSystemFonts')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.UseSystemFonts.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceHideActionBarStatus}
              onChange={(value) => setExterayondSetting('OEAppearanceHideActionBarStatus', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.HideActionBarStatus')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.HideActionBarStatus.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceProfileMusicCard}
              onChange={(value) => setExterayondSetting('OEAppearanceProfileMusicCard', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.ProfileMusicCard')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.ProfileMusicCard.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceHideAccountsSection}
              onChange={(value) => setExterayondSetting('OEAppearanceHideAccountsSection', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.HideAccountsSection')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.HideAccountsSection.Info')}</Row.Subtitle>
        </Row>
        <ExterayondSelectRow
          title="Exterayond.TitleText"
          value={exterayondSettings.OEAppearanceTitleText}
          options={[
            {value: 0, label: 'Exterayond.TitleText.Stock'},
            {value: 1, label: 'Exterayond.TitleText.Name'},
            {value: 2, label: 'Exterayond.TitleText.Username'},
            {value: 3, label: 'Exterayond.TitleText.Exterayond'},
            {value: 4, label: 'Exterayond.TitleText.Custom'}
          ]}
          onChange={(value) => setExterayondSetting('OEAppearanceTitleText', value)}
        />
        <Show when={exterayondSettings.OEAppearanceTitleText === 4}>
          <div style={{padding: '0 1rem 0.75rem'}}>
            <InputFieldTsx
              label="Exterayond.TitleText.CustomLabel"
              value={exterayondSettings.OEAppearanceTitleCustomText}
              onRawInput={(value: string) => setExterayondSetting('OEAppearanceTitleCustomText', value)}
            />
          </div>
        </Show>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceHideIvSummary}
              onChange={(value) => setExterayondSetting('OEAppearanceHideIvSummary', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.HideIvSummary')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.HideIvSummary.Info')}</Row.Subtitle>
        </Row>
      </Section>
      <Section name="Exterayond.PremiumEffects" caption="Exterayond.PremiumEffects.Info">
        <details class="exterayond-options-reveal">
          <summary>{i18n('Exterayond.PremiumEffects.Customize')}</summary>
          {([
            ['OEHidePremiumEffectsAvatars', 'Exterayond.PremiumEffects.Avatars'],
            ['OEHidePremiumEffectsProfile', 'Exterayond.PremiumEffects.Profile'],
            ['OEHidePremiumEffectsReplies', 'Exterayond.PremiumEffects.Replies'],
            ['OEHidePremiumEffectsStickers', 'Exterayond.PremiumEffects.Stickers'],
            ['OEHidePremiumEffectsReactions', 'Exterayond.PremiumEffects.Reactions'],
            ['OEHidePremiumEffectsStatuses', 'Exterayond.PremiumEffects.Statuses'],
            ['OEHidePremiumEffectsEmojiAnimations', 'Exterayond.PremiumEffects.EmojiAnimations'],
            ['OEHidePremiumEffectsWallpapers', 'Exterayond.PremiumEffects.Wallpapers']
          ] as const).map(([key, label]) => (
            <Row>
              <Row.CheckboxFieldToggle>
                <CheckboxFieldTsx
                  toggle
                  checked={exterayondSettings[key]}
                  onChange={(value) => setExterayondSetting(key, value)}
                />
              </Row.CheckboxFieldToggle>
              <Row.Title>{i18n(label)}</Row.Title>
            </Row>
          ))}
        </details>
      </Section>
      <Section name="Exterayond.Appearance.ThemesAndWallpaper">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceCustomThemes}
              onChange={(value) => setExterayondSetting('OEAppearanceCustomThemes', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.CustomThemes')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.CustomThemes.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceWallpaperPattern}
              onChange={(value) => setExterayondSetting('OEAppearanceWallpaperPattern', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.WallpaperPattern')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.WallpaperPattern.Info')}</Row.Subtitle>
        </Row>
        <Row clickable={() => import('@components/popups/exterayondEmojiPacks').then((m) => m.default())}>
          <Row.Icon icon="smile" />
          <Row.Title>{i18n('Exterayond.EmojiPacks.Title')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.EmojiPacks.Enable.Info')}</Row.Subtitle>
        </Row>
      </Section>
      <Section name="Exterayond.RowIconStyle" caption="Exterayond.RowIconStyle.Info">
        <div class="oe-icon-pack-base-grid">
          <For each={ROW_ICON_STYLE_OPTIONS}>{(option) => {
            const selected = () => exterayondSettings.OEAppearanceRowIconStyle === option.value;
            return (
              <button
                type="button"
                class="oe-icon-pack-base-card"
                classList={{'is-selected': selected()}}
                aria-pressed={selected()}
                onClick={() => setExterayondSetting('OEAppearanceRowIconStyle', option.value)}
              >
                <span class="oe-icon-pack-base-card-header">
                  <span class="oe-icon-pack-base-card-title">{i18n(option.nameKey)}</span>
                  <Show when={selected()}>
                    <IconTsx icon="check" class="oe-icon-pack-base-card-check" data-oe-icon-stock="1" />
                  </Show>
                </span>
                <span class="oe-icon-pack-base-card-desc">{i18n(option.subtitleKey)}</span>
                <div class="oe-icon-pack-preview-strip">
                  <For each={ROW_ICON_PREVIEW_ICONS}>{(icon) => (
                    <span
                      class="oe-row-icon-preview-tile"
                      classList={option.previewClass ? {[option.previewClass]: true} : undefined}
                      style={{
                        'background-image': getRowIconBackgroundImage(icon),
                        '--oe-row-icon-base-color': getRowIconBackgroundColor(icon)
                      }}
                    >
                      <IconTsx icon={icon} data-oe-icon-stock="1" />
                    </span>
                  )}</For>
                </div>
              </button>
            );
          }}</For>
        </div>
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondIconPacksTab).open()}>
          <Row.Icon icon="brush" />
          <Row.Title>{i18n('Exterayond.IconPacks')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.Seasonal.Section">
        <ExterayondSelectRow
          title="Exterayond.Seasonal.Effect"
          value={exterayondSettings.OELookSeasonalEffect}
          options={[
            {value: 0, label: 'Exterayond.Seasonal.Effect.Off'},
            {value: 1, label: 'Exterayond.Seasonal.Effect.Snow'},
            {value: 2, label: 'Exterayond.Seasonal.Effect.Fireworks'}
          ]}
          onChange={(value) => setExterayondSetting('OELookSeasonalEffect', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.Seasonal.Scope"
          value={exterayondSettings.OELookSeasonalScope}
          options={[
            {value: 0, label: 'Exterayond.Seasonal.Scope.Header'},
            {value: 1, label: 'Exterayond.Seasonal.Scope.Chat'},
            {value: 2, label: 'Exterayond.Seasonal.Scope.Both'}
          ]}
          onChange={(value) => setExterayondSetting('OELookSeasonalScope', value)}
        />
      </Section>
      <Section name="Exterayond.Appearance.Navigation">
        <ExterayondSelectRow
          title="Exterayond.Appearance.EventType"
          value={exterayondSettings.OEAppearanceEventType}
          options={[
            {value: 0, label: 'Exterayond.EventType.Default'},
            {value: 1, label: 'Exterayond.EventType.Winter'},
            {value: 2, label: 'Exterayond.EventType.NewYear'},
            {value: 3, label: 'Exterayond.EventType.Spring'},
            {value: 4, label: 'Exterayond.EventType.Autumn'}
          ]}
          onChange={(value) => setExterayondSetting('OEAppearanceEventType', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.Appearance.HeaderBlurStyle"
          value={exterayondSettings.OEAppearanceHeaderBlurStyle}
          options={[
            {value: 0, label: 'Exterayond.HeaderBlur.Default'},
            {value: 1, label: 'Exterayond.HeaderBlur.Progressive'}
          ]}
          onChange={(value) => setExterayondSetting('OEAppearanceHeaderBlurStyle', value)}
        />
        <ExterayondSelectRow
          title="Exterayond.Appearance.StickerRoundness"
          value={exterayondSettings.OEAppearanceStickerCornerRoundness}
          options={[
            {value: 0, label: 'Exterayond.StickerRoundness.Default'},
            {value: 1, label: 'Exterayond.StickerRoundness.Slight'},
            {value: 2, label: 'Exterayond.StickerRoundness.Medium'},
            {value: 3, label: 'Exterayond.StickerRoundness.Round'}
          ]}
          onChange={(value) => setExterayondSetting('OEAppearanceStickerCornerRoundness', value)}
        />
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceShowForwardsCount}
              onChange={(value) => setExterayondSetting('OEAppearanceShowForwardsCount', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Appearance.ShowForwardsCount')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceNewFabStyle}
              onChange={(value) => setExterayondSetting('OEAppearanceNewFabStyle', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Appearance.NewFabStyle')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceNewProfileActionsStyle}
              onChange={(value) => setExterayondSetting('OEAppearanceNewProfileActionsStyle', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Appearance.NewProfileActionsStyle')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEAppearanceHideNavBarLabels}
              onChange={(value) => setExterayondSetting('OEAppearanceHideNavBarLabels', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Appearance.HideNavBarLabels')}</Row.Title>
        </Row>
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondPillStackTab).open()}>
          <Row.Icon icon="data_filled" />
          <Row.Title>{i18n('Exterayond.PillStack')}</Row.Title>
        </Row>
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondMainMenuTab).open()}>
          <Row.Icon icon="more" />
          <Row.Title>{i18n('Exterayond.MainMenu')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.Desktop.Layout">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopCompactDensity}
              onChange={(value) => setExterayondSetting('OEDesktopCompactDensity', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Desktop.CompactDensity')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Desktop.CompactDensity.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopChatColumnFullWidth}
              onChange={(value) => setExterayondSetting('OEDesktopChatColumnFullWidth', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Desktop.FullWidthChat')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Desktop.FullWidthChat.Info')}</Row.Subtitle>
        </Row>
        <RangeSettingSelector
          textLeft={i18n('Exterayond.Desktop.ChatColumnWidth')}
          textRight={(value) => exterayondSettings.OEDesktopChatColumnFullWidth ? i18n('Exterayond.Desktop.ChatColumnWidth.Full') : `${value}px`}
          step={20}
          value={exterayondSettings.OEDesktopChatColumnWidth}
          minValue={600}
          maxValue={1600}
          disabled={exterayondSettings.OEDesktopChatColumnFullWidth}
          onChange={(value) => setExterayondSetting('OEDesktopChatColumnWidth', value)}
        />
        <Row clickable={() => import('@components/popups/exterayondUserCss').then((m) => m.default())}>
          <Row.Icon icon="monospace" />
          <Row.Title>{i18n('Exterayond.UserCss.Title')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.UserCss.Info')}</Row.Subtitle>
        </Row>
      </Section>
    </>
  );
};

export default ExterayondAppearance;
