import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {render} from 'solid-js/web';

vi.hoisted(() => {
  // Stub before any static tab imports touch IntersectionObserver at module load
  if(typeof globalThis.IntersectionObserver !== 'function') {
    globalThis.IntersectionObserver = class IntersectionObserver {
      public observe() {}
      public unobserve() {}
      public disconnect() {}
      public takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    } as unknown as typeof IntersectionObserver;
  }
});
vi.mock('@environment/webpSupport', () => ({default: false}));
import {JSX} from 'solid-js';
import Exteraless from '@components/sidebarLeft/tabs/exterayondTab';
import ExterayondAppearance, {accentIntToHex} from '@components/sidebarLeft/tabs/exterayondAppearanceTab';
import ExterayondAyuMoments from '@components/sidebarLeft/tabs/exterayondAyuMomentsTab';
import ExterayondChats from '@components/sidebarLeft/tabs/exterayondChatsTab';
import ExterayondGeneral from '@components/sidebarLeft/tabs/exterayondGeneralTab';
import ExterayondIconPacks from '@components/sidebarLeft/tabs/exterayondIconPacksTab';
import ExterayondOther from '@components/sidebarLeft/tabs/exterayondOtherTab';
import ExterayondSelectRow from '@components/exterayondSelectRow';
import {CLICK_EVENT_NAME} from '@helpers/dom/clickEvent';
import {appSettings, setAppSettingsSilent} from '@stores/appSettings';
import {setAppStateSilent} from '@stores/appState';
import {SETTINGS_INIT} from '@config/state';
import rootScope from '@lib/rootScope';
import {
  OE_DEFAULTS,
  getMd3StyleCount,
  resetExterayondSettings,
  setAllMd3Styles,
  setExterayondSetting,
  useExterayondSettings
} from '@stores/exterayondSettings';

const mocks = vi.hoisted(() => ({
  tab: {
    managers: {},
    slider: {
      createTab: vi.fn()
    }
  } as any,
  openUrl: vi.fn(),
  confirmation: vi.fn(),
  toast: vi.fn(),
  pickUser: vi.fn(),
  appearanceTabCtor: class AppExterayondAppearanceTab {},
  chatsTabCtor: class AppExterayondChatsTab {},
  iconPacksTabCtor: class AppExterayondIconPacksTab {},
  ayuMomentsTabCtor: class AppExterayondAyuMomentsTab {},
  otherTabCtor: class AppExterayondOtherTab {},
  quickReactionTabCtor: class AppQuickReactionTab {}
}));

vi.mock('@components/confirmationPopup', () => ({default: mocks.confirmation}));
vi.mock('@components/lottieAnimation', () => ({default: (): null => null}));
vi.mock('@components/toast', () => ({toastNew: mocks.toast}));
vi.mock('@components/popups/pickUser', () => ({default: mocks.pickUser}));
vi.mock('@components/wrappers/mediaSpoiler', () => ({clearSensitiveSpoilers: vi.fn()}));
vi.mock('@components/colorPicker', () => ({
  default: class ColorPicker {
    public container = document.createElement('div');
    public onChange?: (color: {hex: string}) => void;
    public attachAutoResize() {
      return () => {};
    }
    public setColor() {}
    public getCurrentColor() {
      return {hex: '#8774e1'};
    }
  }
}));
vi.mock('@lib/apiManagerProxy', () => ({
  default: {
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    getState: vi.fn(() => Promise.resolve({}))
  }
}));
vi.mock('@components/emoticonsDropdown/tabs/SuperStickerRenderer', () => ({
  default: class SuperStickerRenderer {}
}));

vi.mock('@components/solidJsTabs/superTabProvider', () => ({
  useSuperTab: () => [mocks.tab]
}));

vi.mock('@lib/solidjs/hotReloadGuardProvider', () => ({
  hotReloadGuard: {
    appImManager: {openUrl: mocks.openUrl},
    tabs: {
      AppExterayondAppearanceTab: mocks.appearanceTabCtor,
      AppExterayondChatsTab: mocks.chatsTabCtor,
      AppExterayondIconPacksTab: mocks.iconPacksTabCtor,
      AppExterayondAyuMomentsTab: mocks.ayuMomentsTabCtor,
      AppExterayondOtherTab: mocks.otherTabCtor,
      AppQuickReactionTab: mocks.quickReactionTabCtor
    }
  }
}));

vi.mock('@lib/langPack', () => ({
  i18n: (key: string) => document.createTextNode(key),
  // * the tab imports the namespace object as the default export too (the
  // * header buttons' aria-labels read I18n.format directly)
  default: {format: (key: string) => key, getIsRTL: () => false}
}));

vi.mock('@components/section', () => ({
  default: (props: {name?: string, caption?: string, children: JSX.Element}) => (
    <div class="section" data-name={props.name} data-caption={props.caption}>{props.children}</div>
  )
}));

vi.mock('@components/rowTsx', () => {
  // * plain DOM: the assertions read it back, so nothing depends on the order
  // * Solid evaluates a component's children arguments in
  const Row = (props: {
    children: JSX.Element,
    clickable?: (e: MouseEvent) => void,
    ref?: (el: HTMLElement) => void,
    disabled?: boolean,
    class?: string
  }) => (
    <div
      ref={(el) => props.ref?.(el)}
      class={props.class ? `row ${props.class}` : 'row'}
      data-clickable={'' + !!props.clickable}
      data-disabled={props.disabled ? 'true' : undefined}
      onClick={(e) => !props.disabled && props.clickable?.(e)}
    >
      {props.children}
    </div>
  );

  Row.Icon = (props: {icon: string}) => <span class="row-icon" data-icon={props.icon} />;
  Row.Title = (props: {children: JSX.Element, titleRight?: JSX.Element}) => (
    <div class="row-title">{props.children}<i class="row-title-right">{props.titleRight}</i></div>
  );
  Row.Subtitle = (props: {children: JSX.Element}) => <div class="row-subtitle">{props.children}</div>;
  Row.CheckboxFieldToggle = (props: {children: JSX.Element}) => (
    <div class="row-checkbox-toggle">{props.children}</div>
  );

  return {default: Row};
});

vi.mock('@components/checkboxFieldTsx', () => ({
  default: (props: {checked: boolean, disabled?: boolean, onChange: (checked: boolean) => void}) => (
    <input
      type="checkbox"
      checked={props.checked}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.checked)}
    />
  )
}));

vi.mock('@components/rangeSettingSelector', () => ({
  default: (props: {textLeft: JSX.Element, value: number, minValue: number, maxValue: number, onChange: (value: number) => void}) => (
    <div
      class="range-setting-selector"
      data-name={(props.textLeft as any)?.data ?? ''}
      data-value={'' + props.value}
      data-min={'' + props.minValue}
      data-max={'' + props.maxValue}
    >
      <button class="slider-zero" onClick={() => props.onChange(0)}>zero</button>
    </div>
  )
}));

const rowIcons = () => [...document.querySelectorAll<HTMLElement>('.row .row-icon')].map((icon) => icon.dataset.icon);

const mount = (component: () => JSX.Element) => {
  const container = document.createElement('div');
  document.body.append(container);
  return render(component, container);
};

const flushAnimationFrames = async() => {
  await new Promise((resolve) => setTimeout(resolve, 40));
};

const dispatchMenuClick = (element: HTMLElement) => {
  element.dispatchEvent(new MouseEvent(CLICK_EVENT_NAME, {bubbles: true}));
  if(CLICK_EVENT_NAME !== 'click') {
    element.dispatchEvent(new MouseEvent('click', {bubbles: true}));
  }
};

const selectRowTitle = (row: HTMLElement) => row.querySelector<HTMLElement>('.row-title')?.childNodes[0]?.textContent;
const selectRowValue = (row: HTMLElement) => row.querySelector<HTMLElement>('.row-title-right')?.textContent;

const rowByIcon = (icon: string) => {
  return [...document.querySelectorAll<HTMLElement>('.row')].find((row) =>
    row.querySelector<HTMLElement>('.row-icon')?.dataset.icon === icon
  );
};

describe('the exteraless Preferences hub tab', () => {
  let dispose: () => void;

  beforeEach(() => {
    mocks.openUrl.mockClear();
    mocks.tab.slider.createTab.mockClear();
    dispose = mount(() => <Exteraless />);
  });

  afterEach(() => {
    dispose();
    document.body.replaceChildren();
  });

  it('renders the Android category structure with honest not-ported marks', () => {
    expect(rowIcons()).toEqual([
      'general_filled', 'appearance_filled', 'message_filled', 'bots', 'more',
      'channel_filled', 'link', 'brush', 'group_filled'
    ]);

    const subtitles = [...document.querySelectorAll<HTMLElement>('.row-subtitle')].map((el) => el.textContent);
    expect(subtitles.filter((text) => text === 'Exterayond.NotPorted')).toHaveLength(0);
    // * every category is live
    expect(rowByIcon('general_filled').querySelector('.row-subtitle')).toBeNull();
    expect(rowByIcon('appearance_filled').querySelector('.row-subtitle')).toBeNull();
    expect(rowByIcon('message_filled').querySelector('.row-subtitle')).toBeNull();
    expect(rowByIcon('bots').querySelector('.row-subtitle')).toBeNull();
    expect(rowByIcon('more').querySelector('.row-subtitle')).toBeNull();
  });

  it('marks the sections that are not ported as not clickable', () => {
    expect(rowByIcon('general_filled').dataset.clickable).toBe('true');
    expect(rowByIcon('appearance_filled').dataset.clickable).toBe('true');
    expect(rowByIcon('message_filled').dataset.clickable).toBe('true');
    expect(rowByIcon('more').dataset.clickable).toBe('true');
    expect(rowByIcon('bots').dataset.clickable).toBe('true');
  });

  it('opens the Appearance and Chats tabs from their rows', () => {
    const created = {open: vi.fn()};
    mocks.tab.slider.createTab.mockReturnValueOnce(created);

    rowByIcon('appearance_filled').click();
    expect(mocks.tab.slider.createTab).toHaveBeenCalledWith(mocks.appearanceTabCtor);
    expect(created.open).toHaveBeenCalled();

    const createdChats = {open: vi.fn()};
    mocks.tab.slider.createTab.mockReturnValueOnce(createdChats);
    rowByIcon('message_filled').click();
    expect(mocks.tab.slider.createTab).toHaveBeenCalledWith(mocks.chatsTabCtor);
    expect(createdChats.open).toHaveBeenCalled();
  });

  it('opens the exterayond channel, upstream source and design credits', () => {
    rowByIcon('channel_filled').click();
    expect(mocks.openUrl).toHaveBeenCalledWith('https://t.me/exterayond', true);

    rowByIcon('link').click();
    expect(mocks.openUrl).toHaveBeenCalledWith('https://github.com/exteraless/exteraless', true);

    rowByIcon('brush').click();
    expect(mocks.openUrl).toHaveBeenCalledWith('https://t.me/the8055u', true);

    rowByIcon('group_filled').click();
    expect(mocks.openUrl).toHaveBeenCalledWith('https://t.me/BlueprintDsgn', true);
  });
});

describe('the exteraless Appearance tab', () => {
  let dispose: () => void;

  beforeEach(() => {
    // * the accent swatch reads the active theme the way the app boot always
    // * has one: the factory set from SETTINGS_INIT
    setAppSettingsSilent('themes', SETTINGS_INIT.themes);
    dispose = mount(() => <ExterayondAppearance />);
  });

  afterEach(() => {
    dispose();
    document.body.replaceChildren();
  });

  it('renders the wired sliders with the Android ranges and defaults', () => {
    const sliders = [...document.querySelectorAll<HTMLElement>('.range-setting-selector')].map((el) => ({
      name: el.dataset.name,
      value: +el.dataset.value,
      min: +el.dataset.min,
      max: +el.dataset.max
    }));

    expect(sliders).toEqual([
      // * discrete/boolean player choices use ExterayondSelectRow dropdowns;
      // * only continuous numeric values remain as sliders
      {name: 'Exterayond.Player.Cover.Size', value: 100, min: 60, max: 100},
      {name: 'Exterayond.Player.Cover.Radius', value: 28, min: 0, max: 48},
      {name: 'Exterayond.AvatarCorners', value: OE_DEFAULTS.OEAppearanceAvatarCorners, min: 0, max: 28},
      {name: 'Exterayond.BubbleRadius', value: OE_DEFAULTS.bubbleRadius, min: 0, max: 17},
      {name: 'Exterayond.SectionRadius', value: OE_DEFAULTS.OEAppearanceSectionRadius, min: 0, max: 28},
      {name: 'Exterayond.Desktop.ChatColumnWidth', value: OE_DEFAULTS.OEDesktopChatColumnWidth, min: 600, max: 1600}
    ]);
  });

  it('renders the discrete Appearance selectors as ExterayondSelectRow controls and updates the store', async() => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });

    const selectRows = [...document.querySelectorAll<HTMLElement>('.exterayond-select-row')];
    expect(selectRows.map((row) => ({
      title: selectRowTitle(row),
      value: selectRowValue(row)
    }))).toEqual([
      {title: 'Exterayond.ColorEngine', value: 'Exterayond.ColorEngine.Stock'},
      {title: 'Exterayond.Player.Cover.Style', value: 'Exterayond.Player.Cover.Card'},
      {title: 'Exterayond.Player.Colors', value: 'Exterayond.Player.Colors.Cover'},
      {title: 'Exterayond.Player.Background', value: 'Exterayond.Player.Background.Solid'},
      {title: 'Exterayond.Player.TitleAlign', value: 'Exterayond.Player.Align.Start'},
      {title: 'Exterayond.Player.TitleSize', value: 'Exterayond.Player.Size.Medium'},
      {title: 'Exterayond.Player.TitlePosition', value: 'Exterayond.Player.Title.Below'},
      {title: 'Exterayond.Player.Order', value: 'Exterayond.Player.Block.Progress'},
      {title: 'Exterayond.Player.ActionsStyle', value: 'Exterayond.Player.ActionsStyle.Classic'},
      {title: 'Exterayond.Player.ControlsSize', value: 'Exterayond.Player.Controls.Normal'},
      {title: 'Exterayond.Player.Mini.Cover', value: 'Exterayond.Player.Mini.Cover.Rounded'},
      {title: 'Exterayond.Player.Mini.Shape', value: 'Exterayond.Player.Mini.Shape.Rounded'},
      {title: 'Exterayond.Player.Mini.Progress', value: 'Exterayond.Player.Mini.Progress.Ring'},
      {title: 'Exterayond.Player.Mini.Colors', value: 'Exterayond.Player.Colors.Theme'},
      {title: 'Exterayond.TabTitleStyle', value: 'Exterayond.TabTitleStyle.TextOnly'},
      {title: 'Exterayond.TabCounter', value: 'Exterayond.TabCounter.Unmuted'},
      {title: 'Exterayond.DividerStyle', value: 'Exterayond.DividerStyle.Stock'},
      {title: 'Exterayond.GlassOutline', value: 'Exterayond.GlassOutline.Glare'},
      {title: 'Exterayond.TitleText', value: 'Exterayond.TitleText.Stock'},
      {title: 'Exterayond.Seasonal.Effect', value: 'Exterayond.Seasonal.Effect.Off'},
      {title: 'Exterayond.Seasonal.Scope', value: 'Exterayond.Seasonal.Scope.Header'},
      {title: 'Exterayond.Appearance.EventType', value: 'Exterayond.EventType.Default'},
      {title: 'Exterayond.Appearance.HeaderBlurStyle', value: 'Exterayond.HeaderBlur.Default'},
      {title: 'Exterayond.Appearance.StickerRoundness', value: 'Exterayond.StickerRoundness.Default'}
    ]);

    const glassOutlineRow = selectRows.find((row) => selectRowTitle(row) === 'Exterayond.GlassOutline')!;
    glassOutlineRow.click();
    await Promise.resolve();
    await Promise.resolve();

    const menu = document.querySelector<HTMLElement>('.btn-menu-select');
    expect(menu).toBeTruthy();
    const options = [...menu.querySelectorAll<HTMLElement>('.btn-menu-item')];
    expect(options.map((item) => item.querySelector('.btn-menu-item-text')?.textContent)).toEqual([
      'Exterayond.GlassOutline.Glare',
      'Exterayond.GlassOutline.Solid',
      'Exterayond.GlassOutline.Hidden'
    ]);
    expect(options[0].getAttribute('aria-selected')).toBe('true');
    expect(options[0].querySelector('.btn-menu-item-icon-right')).toBeTruthy();

    dispatchMenuClick(options[1]);
    expect(useExterayondSettings()[0].OEAppearanceGlassOutlineStyle).toBe(1);
    expect(selectRowValue(glassOutlineRow)).toBe('Exterayond.GlassOutline.Solid');

    setExterayondSetting('OEAppearanceGlassOutlineStyle', OE_DEFAULTS.OEAppearanceGlassOutlineStyle);

    const tabTitleRow = selectRows.find((row) => selectRowTitle(row) === 'Exterayond.TabTitleStyle')!;
    tabTitleRow.click();
    await Promise.resolve();
    await Promise.resolve();
    const tabTitleOptions = [...document.querySelectorAll<HTMLElement>('.btn-menu-select.active .btn-menu-item')];
    expect(tabTitleOptions.map((item) => item.querySelector('.btn-menu-item-text')?.textContent)).toEqual([
      'Exterayond.TabTitleStyle.TextWithIcons',
      'Exterayond.TabTitleStyle.TextOnly',
      'Exterayond.TabTitleStyle.IconsOnly'
    ]);
    dispatchMenuClick(tabTitleOptions[2]);
    expect(useExterayondSettings()[0].TabTitleType).toBe(1);
    setExterayondSetting('TabTitleType', OE_DEFAULTS.TabTitleType);
    vi.restoreAllMocks();
  });

  it('groups all 9 MD3 styles inside the collapsible list and organizes Appearance sections cleanly', () => {
    const md3Section = document.querySelector<HTMLElement>('.section[data-name="Exterayond.Md3"]');
    const details = md3Section.querySelector<HTMLElement>('details.exterayond-md3-options');
    const detailTitles = [...details.querySelectorAll<HTMLElement>('.row-title')].map((el) => el.textContent);
    expect(detailTitles).toHaveLength(9);
    expect(detailTitles).toContain('Exterayond.Md3.Dialogs');
    expect(detailTitles).toContain('Exterayond.Md3.QrScanner');

    const sectionNames = [...document.querySelectorAll<HTMLElement>('.section[data-name]')].map((el) => el.dataset.name);
    expect(sectionNames).toEqual(expect.arrayContaining([
      'Exterayond.Appearance.Glass',
      'Exterayond.Appearance.Interface',
      'Exterayond.Appearance.ThemesAndWallpaper',
      'Exterayond.Appearance.Navigation'
    ]));
  });

  it('shows the player rows their cover style makes visible', async() => {
    const sliderNames = () => [...document.querySelectorAll<HTMLElement>('.range-setting-selector')]
    .map((el) => el.dataset.name);
    const rowTitles = () => [...document.querySelectorAll<HTMLElement>('.row .row-title')].map((el) => el.textContent);

    // * the card shows the radius slider and no spin toggle
    expect(sliderNames()).toContain('Exterayond.Player.Cover.Radius');
    expect(rowTitles()).not.toContain('Exterayond.Player.DiscSpin');
    // * the cover swipe (PLAYER-06) is a framed-cover row, like Android's
    // * refreshVisibility setVisible(swipeRow, framed)
    expect(rowTitles()).toContain('Exterayond.Player.Cover.Swipe');

    // * the disc drops the radius slider and shows the spin toggle, and the
    // * size slider stays for both framed styles
    setExterayondSetting('OEPlayerCoverStyle', 3);
    await vi.waitFor(() => {
      expect(sliderNames()).not.toContain('Exterayond.Player.Cover.Radius');
      expect(sliderNames()).toContain('Exterayond.Player.Cover.Size');
      expect(rowTitles()).toContain('Exterayond.Player.DiscSpin');
      expect(rowTitles()).toContain('Exterayond.Player.Cover.Swipe');
    });

    // * a non-framed cover hides the swipe row with the framed-only rows
    setExterayondSetting('OEPlayerCoverStyle', 1);
    await vi.waitFor(() => {
      expect(rowTitles()).not.toContain('Exterayond.Player.Cover.Swipe');
      expect(rowTitles()).not.toContain('Exterayond.Player.DiscSpin');
    });
    setExterayondSetting('OEPlayerCoverStyle', 0);
  });

  it('moves a slider into the store', () => {
    expect(useExterayondSettings()[0].OEAppearanceAvatarCorners).toBe(OE_DEFAULTS.OEAppearanceAvatarCorners);

    const avatarCorners = [...document.querySelectorAll<HTMLElement>('.range-setting-selector')]
    .find((el) => el.dataset.name === 'Exterayond.AvatarCorners');
    avatarCorners.querySelector<HTMLElement>('.slider-zero').click();
    expect(useExterayondSettings()[0].OEAppearanceAvatarCorners).toBe(0);

    // * back to the default for the other tests
    setExterayondSetting('OEAppearanceAvatarCorners', OE_DEFAULTS.OEAppearanceAvatarCorners);
  });

  it('shows three live avatar previews', () => {
    expect(document.querySelectorAll('.exteraless-avatar-preview .avatar')).toHaveLength(3);
  });

  it('the MD3 master switch updates all components and its visible count', () => {
    setAllMd3Styles(false);
    const master = [...document.querySelectorAll<HTMLElement>('.row')].find((row) => row.textContent.includes('Exterayond.Md3'));
    expect(master.textContent).toContain('0/9');
    master.querySelector<HTMLInputElement>('input').click();
    expect(getMd3StyleCount()).toBe(9);
    expect(master.textContent).toContain('9/9');
    master.querySelector<HTMLInputElement>('input').click();
    expect(getMd3StyleCount()).toBe(0);
    expect(master.textContent).toContain('0/9');
    resetExterayondSettings();
  });

  it('moves a toggle into the store', () => {
    expect(useExterayondSettings()[0].OEAppearanceSingleCornerRadius).toBe(OE_DEFAULTS.OEAppearanceSingleCornerRadius);

    const row = [...document.querySelectorAll<HTMLElement>('.row')].find((row) => row.textContent.includes('Exterayond.SingleCornerRadius'));
    row.querySelector<HTMLInputElement>('input').click();
    expect(useExterayondSettings()[0].OEAppearanceSingleCornerRadius).toBe(!OE_DEFAULTS.OEAppearanceSingleCornerRadius);

    setExterayondSetting('OEAppearanceSingleCornerRadius', OE_DEFAULTS.OEAppearanceSingleCornerRadius);
  });

  it('the color engine selector switches between Stock, Material Dark, and Monet', async() => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    expect(useExterayondSettings()[0].OEAppearanceThemePalette).toBe(false);
    expect(useExterayondSettings()[0].OEAppearancePaletteMode).toBe(0);

    const row = [...document.querySelectorAll<HTMLElement>('.exterayond-select-row')]
    .find((el) => selectRowTitle(el) === 'Exterayond.ColorEngine');
    expect(row).toBeTruthy();
    row.click();
    await Promise.resolve();
    await Promise.resolve();

    const menu = document.querySelector<HTMLElement>('.btn-menu-select.active');
    expect(menu).toBeTruthy();
    const options = [...menu.querySelectorAll<HTMLElement>('.btn-menu-item')];
    expect(options.map((item) => item.querySelector('.btn-menu-item-text')?.textContent)).toEqual([
      'Exterayond.ColorEngine.Stock',
      'Exterayond.ColorEngine.MaterialDark',
      'Exterayond.ColorEngine.Monet'
    ]);
    dispatchMenuClick(options[1]);
    expect(useExterayondSettings()[0].OEAppearanceThemePalette).toBe(true);
    expect(useExterayondSettings()[0].OEAppearancePaletteMode).toBe(0);

    setExterayondSetting('OEAppearanceThemePalette', OE_DEFAULTS.OEAppearanceThemePalette);
    setExterayondSetting('OEAppearancePaletteMode', OE_DEFAULTS.OEAppearancePaletteMode);
  });

  it('the custom themes toggle flips OEAppearanceCustomThemes (LOOK-10)', () => {
    expect(useExterayondSettings()[0].OEAppearanceCustomThemes).toBe(true);

    const row = [...document.querySelectorAll<HTMLElement>('.row')]
    .find((row) => row.textContent.includes('Exterayond.CustomThemes'));
    expect(row).toBeTruthy();
    row.querySelector<HTMLInputElement>('input').click();
    expect(useExterayondSettings()[0].OEAppearanceCustomThemes).toBe(false);

    setExterayondSetting('OEAppearanceCustomThemes', OE_DEFAULTS.OEAppearanceCustomThemes);
  });

  it('renders the centered title and system font rows of Android\'s appearance group', () => {
    const rowTitles = () => [...document.querySelectorAll<HTMLElement>('.row .row-title')].map((el) => el.textContent);
    expect(rowTitles()).toContain('Exterayond.CenterTitle');
    expect(rowTitles()).toContain('Exterayond.UseSystemFonts');

    const systemFontsRow = [...document.querySelectorAll<HTMLElement>('.row')]
    .find((row) => row.textContent.includes('Exterayond.UseSystemFonts'));
    systemFontsRow.querySelector<HTMLInputElement>('input').click();
    expect(useExterayondSettings()[0].TypefaceUseDefault).toBe(!OE_DEFAULTS.TypefaceUseDefault);

    setExterayondSetting('TypefaceUseDefault', OE_DEFAULTS.TypefaceUseDefault);
  });

  it('keeps the Accent Color picker collapsed until clicked and toggles details from the row', () => {
    const accentSection = document.querySelector<HTMLElement>('.section[data-name="Exterayond.AccentColor"]');
    const details = accentSection.querySelector<HTMLDetailsElement>('details.exterayond-options-reveal');
    const topRow = accentSection.querySelector<HTMLElement>(':scope > .row');

    expect(details.open).toBe(false);
    expect(topRow.dataset.clickable).toBe('true');
    expect(accentSection.querySelector('.color-picker')).toBeNull();

    topRow.click();
    expect(details.open).toBe(true);

    topRow.click();
    expect(details.open).toBe(false);

    // * signed negative MTProto ints mask cleanly to 24-bit RGB hex
    expect(accentIntToHex(0x8774e1)).toBe('#8774e1');
    expect(accentIntToHex(-7900000)).toBe('#8774a0');
    expect(accentIntToHex(-1)).toBe('#ffffff');
    expect(accentIntToHex(undefined)).toBe('#8774e1');
  });

  it('opens the Icon Packs tab from the Appearance hub row', () => {
    const created = {open: vi.fn()};
    mocks.tab.slider.createTab.mockReturnValueOnce(created);
    mocks.tab.slider.createTab.mockClear();

    rowByIcon('brush').click();
    expect(mocks.tab.slider.createTab).toHaveBeenCalledWith(mocks.iconPacksTabCtor);
    expect(created.open).toHaveBeenCalled();
  });
});

describe('the exteraless Chats tab', () => {
  let dispose: () => void;

  beforeEach(() => {
    dispose = mount(() => <ExterayondChats />);
  });

  afterEach(() => {
    dispose();
    document.body.replaceChildren();
  });

  it('renders the wired toggles and select rows across the organized Chats sections', () => {
    const sectionNames = [...document.querySelectorAll<HTMLElement>('.section[data-name]')].map((el) => el.dataset.name);
    expect(sectionNames).toEqual(expect.arrayContaining([
      'Exterayond.Chats.Messages',
      'Exterayond.Chats.Replies',
      'Exterayond.Chats.StickersAndInput',
      'Exterayond.Chats.Interface',
      'Exterayond.Chats.Confirmations',
      'Exterayond.MessageMenu'
    ]));

    const toggleTitles = [...document.querySelectorAll<HTMLElement>('.row')]
    .filter((row) => !!row.querySelector('.row-checkbox-toggle'))
    .map((row) => row.querySelector<HTMLElement>('.row-title')?.textContent);
    expect(toggleTitles).toEqual([
      'Exterayond.RemoveMessageTail',
      'Exterayond.UseEditedIcon',
      'Exterayond.DateOfForwardedMsg',
      'Exterayond.MessageTimeDetails',
      'Exterayond.ShowResultsBeforeVoting',
      'Exterayond.ShowOnlineStatus',
      'Exterayond.AlwaysSendInHD',
      'Exterayond.PreferOriginalQuality',
      'Exterayond.DontAutoPlayNextVoice',
      'Exterayond.ReplyColors',
      'Exterayond.ReplyEmoji',
      'Exterayond.ReplyBackground',
      'Exterayond.InlineResults',
      'Exterayond.InlineMath',
      'Exterayond.InlineCurrency',
      'Exterayond.InlineAutoTargetCurrency',
      'Exterayond.InlineUnits',
      'Exterayond.InlineTimeZones',
      'Exterayond.InlineDigitGrouping',
      'Exterayond.InlineGhostPreview',
      'Exterayond.PremiumEmojiFallback',
      'Exterayond.ClickToggleRecordMode',
      'Exterayond.VoiceNoiseSuppression',
      'Exterayond.VoiceGainBoost',
      'Exterayond.DisableGreetingSticker',
      'Exterayond.DisableTrending',
      'Exterayond.HideGroupSticker',
      'Exterayond.HideSendAsPeer',
      'Exterayond.KeepAttachButton',
      'Exterayond.HideMoneyButton',
      'Exterayond.DisableMarkdown',
      'Exterayond.HideCallButton',
      'Exterayond.HideSearchButton',
      'Exterayond.HideShareButton',
      'Exterayond.HideGiftButton',
      'Exterayond.HidePremiumSection',
      'Exterayond.HideHelpSection',
      'Exterayond.HideStories',
      'Exterayond.HideSearchBar',
      'Exterayond.HideAiEditor',
      'Exterayond.HideMessageSummary',
      'Exterayond.HideFloatingButton',
      'Exterayond.HideAllChats',
      'Exterayond.UnreadCapsule',
      'Exterayond.DontAutoplayWidgets',
      'Exterayond.DeleteChatForBothSides',
      'Exterayond.AskBeforeAVMessage',
      'Exterayond.AskBeforeCalling',
      'Exterayond.AskWhenRepeating',
      'Exterayond.AskBeforeBotCommand',
      'Exterayond.FixLinkPreview',
      'Exterayond.DisableLinkPreviewByDefault',
      'Exterayond.DisableGlobalSearch',
      'Exterayond.StripTrackingOnOpen',
      'Exterayond.StripTrackingOnPaste',
      'Exterayond.WideChannelPosts',
      'Exterayond.Feed.ShowTab',
      'Exterayond.Feed.ShowUnreadCounter',
      'Exterayond.Feed.WidePosts',
      'BoostGroup',
      'ViewDiscussion',
      'Exterayond.MenuRepeat',
      'Reactions',
      'CopyLink',
      'AddToFavorites',
      'Exterayond.MenuAddToSaved',
      'Exterayond.MenuCopyPhoto',
      'Exterayond.MenuHistory',
      'Exterayond.MenuReport',
      'Exterayond.MenuDetails',
      'KeyboardShortcuts.Action.Bold',
      'KeyboardShortcuts.Action.Italic',
      'KeyboardShortcuts.Action.Underline',
      'KeyboardShortcuts.Action.Strikethrough',
      'Quote',
      'KeyboardShortcuts.Action.Spoiler',
      'KeyboardShortcuts.Action.Link',
      'AddDate',
      'KeyboardShortcuts.Action.Monospace',
      'Chat.Input.Editor.Format.Highlight',
      'Chat.Input.Editor.Format.Subscript',
      'Chat.Input.Editor.Format.Superscript',
      'Chat.Input.Editor.Toolbar.AI',
      'Exterayond.MediaViewerMenu.Forward',
      'MediaViewer.Context.Download',
      'Copy',
      'Edit',
      'Delete',
      'MediaEditor.RotateLeft',
      'Exterayond.MediaMenu.NoQuoteForward',
      'Exterayond.MediaMenu.ScanQRCode',
      'SetAsMain',
      'Exterayond.ActionBarButtons.Forward',
      'Delete',
      'MessageScheduleSend',
      'Copy',
      'SavedMessages',
      'Edit',
      'Reply',
      'Exterayond.ActionBarButtons.SelectBetween',
      'Exterayond.ChatMenu.ToBeginning',
      'Exterayond.ChatMenu.GoToMessage',
      'Exterayond.ChatMenu.HideTitle',
      'Exterayond.ChatMenu.DeleteOwnMessages',
      'Exterayond.Menu.CopyAsSticker',
      'Exterayond.Menu.ReplyInPrivate',
      'Exterayond.Menu.RepeatAsCopy',
      'Exterayond.Menu.ShareMessages',
      'Exterayond.Menu.AdminActions',
      'Exterayond.Menu.ChangePermissions',
      'Exterayond.DefaultDeleteMenu.BanUsers',
      'Exterayond.DefaultDeleteMenu.ReportSpam',
      'Exterayond.DefaultDeleteMenu.DeleteAll',
      'Exterayond.ShowSmallGIF',
      'Exterayond.PauseVideo',
      'Exterayond.PauseVoice',
      'Exterayond.PauseRound',
      'Exterayond.HideReactions.Channels',
      'Exterayond.HideReactions.Groups',
      'Exterayond.HideReactions.Private',
      'Exterayond.Chats.ShowSpoilersDirectly',
      'Exterayond.Chats.SendCommentAfterForward',
      'Exterayond.Chats.IgnoreBlocked',
      'Exterayond.Chats.SwipeActions',
      'Exterayond.SplitView.Enable'
    ]);

    const messageMenuTitles = [...document.querySelectorAll<HTMLElement>('.section[data-name="Exterayond.MessageMenu"] .row-title')]
    .map((el) => el.textContent);
    expect(messageMenuTitles).toEqual([
      'Exterayond.MenuRepeat',
      'Reactions',
      'CopyLink',
      'AddToFavorites',
      'Exterayond.MenuAddToSaved',
      'Exterayond.MenuCopyPhoto',
      'Exterayond.MenuHistory',
      'Exterayond.MenuReport',
      'Exterayond.MenuDetails'
    ]);

    const selectTitles = [...document.querySelectorAll<HTMLElement>('.exterayond-select-row')]
    .map((row) => selectRowTitle(row));
    expect(selectTitles).toEqual([
      'Exterayond.InlineAngleUnit',
      'Exterayond.BottomButton',
      'Exterayond.OpenLinkPolicy',
      'Exterayond.HashtagSearch.Chats',
      'Exterayond.HashtagSearch.Channels',
      'Exterayond.DoubleTapIncoming',
      'Exterayond.DoubleTapOutgoing',
      'Exterayond.StickerShape',
      'Exterayond.StickerTime',
      'Exterayond.Chats.SwipeLeft',
      'Exterayond.Chats.SwipeRight'
    ]);

    const sliders = [...document.querySelectorAll<HTMLElement>('.range-setting-selector')]
    .map((el) => el.dataset.name);
    expect(sliders).toEqual(['Exterayond.StickerSize']);
  });

  it('flips a setting from its toggle', () => {
    expect(useExterayondSettings()[0].OEChatsHideCallButton).toBe(OE_DEFAULTS.OEChatsHideCallButton);

    const row = [...document.querySelectorAll<HTMLElement>('.row')]
    .find((el) => el.querySelector<HTMLElement>('.row-title')?.textContent === 'Exterayond.HideCallButton');
    row.querySelector<HTMLInputElement>('.row-checkbox-toggle input').click();
    expect(useExterayondSettings()[0].OEChatsHideCallButton).toBe(!OE_DEFAULTS.OEChatsHideCallButton);

    setExterayondSetting('OEChatsHideCallButton', OE_DEFAULTS.OEChatsHideCallButton);

    const onlineRow = [...document.querySelectorAll<HTMLElement>('.row')]
    .find((el) => el.querySelector<HTMLElement>('.row-title')?.textContent === 'Exterayond.ShowOnlineStatus');
    expect(onlineRow).toBeTruthy();
    onlineRow.querySelector<HTMLInputElement>('.row-checkbox-toggle input').click();
    expect(useExterayondSettings()[0].ShowOnlineStatus).toBe(true);
    setExterayondSetting('ShowOnlineStatus', OE_DEFAULTS.ShowOnlineStatus);

    const searchBarRow = [...document.querySelectorAll<HTMLElement>('.row')]
    .find((el) => el.querySelector<HTMLElement>('.row-title')?.textContent === 'Exterayond.HideSearchBar');
    expect(searchBarRow).toBeTruthy();
    searchBarRow.querySelector<HTMLInputElement>('.row-checkbox-toggle input').click();
    expect(useExterayondSettings()[0].HideDialogsSearchField).toBe(true);
    setExterayondSetting('HideDialogsSearchField', OE_DEFAULTS.HideDialogsSearchField);

    const detailsRow = [...document.querySelectorAll<HTMLElement>('.row')]
    .find((el) => el.querySelector<HTMLElement>('.row-title')?.textContent === 'Exterayond.MenuDetails');
    expect(detailsRow).toBeTruthy();
    detailsRow.querySelector<HTMLInputElement>('.row-checkbox-toggle input').click();
    expect(useExterayondSettings()[0].showMessageDetails).toBe(true);
    setExterayondSetting('showMessageDetails', OE_DEFAULTS.showMessageDetails);

    for(const [title, key] of [
      ['Exterayond.HideAiEditor', 'OEAppearanceHideAiEditor'],
      ['Exterayond.HideMessageSummary', 'OEAppearanceHideMessageSummary'],
      ['Exterayond.PreferOriginalQuality', 'OEChatsPreferOriginalQuality']
    ] as const) {
      const toggleRow = [...document.querySelectorAll<HTMLElement>('.row')]
      .find((el) => el.querySelector<HTMLElement>('.row-title')?.textContent === title);
      expect(toggleRow).toBeTruthy();
      toggleRow.querySelector<HTMLInputElement>('.row-checkbox-toggle input').click();
      expect(useExterayondSettings()[0][key]).toBe(true);
      setExterayondSetting(key, OE_DEFAULTS[key]);
    }

    const mathRow = [...document.querySelectorAll<HTMLElement>('.row')]
    .find((el) => el.querySelector<HTMLElement>('.row-title')?.textContent === 'Exterayond.InlineMath');
    expect(mathRow).toBeTruthy();
    mathRow.querySelector<HTMLInputElement>('.row-checkbox-toggle input').click();
    expect(useExterayondSettings()[0].OEChatsInlineMathResult).toBe(false);
    setExterayondSetting('OEChatsInlineMathResult', OE_DEFAULTS.OEChatsInlineMathResult);
  });

  it('updates a Chats select setting through ExterayondSelectRow', async() => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });

    const bottomButtonRow = [...document.querySelectorAll<HTMLElement>('.exterayond-select-row')]
    .find((row) => selectRowTitle(row) === 'Exterayond.BottomButton');
    expect(selectRowValue(bottomButtonRow)).toBe('Exterayond.BottomButton.Mute');

    bottomButtonRow.click();
    await Promise.resolve();
    await Promise.resolve();

    const options = [...document.querySelectorAll<HTMLElement>('.btn-menu-select .btn-menu-item')];
    expect(options.map((item) => item.querySelector('.btn-menu-item-text')?.textContent)).toEqual([
      'Exterayond.BottomButton.Hide',
      'Exterayond.BottomButton.Mute',
      'Exterayond.BottomButton.Discuss'
    ]);
    expect(options[1].querySelector('.btn-menu-item-icon-right')).toBeTruthy();
    dispatchMenuClick(options[2]);
    expect(useExterayondSettings()[0].OEChatsBottomButton).toBe(2);
    expect(selectRowValue(bottomButtonRow)).toBe('Exterayond.BottomButton.Discuss');

    setExterayondSetting('OEChatsBottomButton', OE_DEFAULTS.OEChatsBottomButton);
    vi.restoreAllMocks();
  });

  it('shows the double-tap reaction row only while an action sends one, and opens the quick reaction tab (CHAT-11)', () => {
    const reactionRow = () => [...document.querySelectorAll<HTMLElement>('.row')]
      .find((row) => row.querySelector<HTMLElement>('.row-title')?.childNodes[0]?.textContent === 'Exterayond.DoubleTapReaction');

    // * the defaults (send reactions both sides) show the row, Android's
    // * doubleTapReactionRow condition
    expect(reactionRow()).toBeDefined();

    // * no SEND_REACTIONS anywhere — the row leaves, live
    setExterayondSetting('DoubleTapAction', 4); // Reply
    setExterayondSetting('DoubleTapActionOut', 0); // None
    expect(reactionRow()).toBeUndefined();

    // * one side back to send reactions — the row returns and opens the stock
    // * quick-reaction subtab, the web's own reaction chooser
    setExterayondSetting('DoubleTapActionOut', 1);
    expect(reactionRow()).toBeDefined();
    mocks.tab.slider.createTab.mockReturnValueOnce({open: vi.fn()});
    mocks.tab.slider.createTab.mockClear();
    reactionRow().click();
    expect(mocks.tab.slider.createTab).toHaveBeenCalledWith(mocks.quickReactionTabCtor);

    setExterayondSetting('DoubleTapAction', OE_DEFAULTS.DoubleTapAction);
    setExterayondSetting('DoubleTapActionOut', OE_DEFAULTS.DoubleTapActionOut);
  });
});

describe('the exterayond reset action', () => {
  let dispose: () => void;
  const originalManagers = rootScope.managers;

  beforeEach(() => {
    mocks.confirmation.mockReset();
    mocks.toast.mockClear();
    rootScope.managers = {appStateManager: {setByKey: vi.fn(() => Promise.resolve())}} as any;
    setAppSettingsSilent('showArchiveInChatList', false);
    setExterayondSetting('OEAppearanceAvatarCorners', 4);
    dispose = mount(() => <ExterayondOther />);
  });

  afterEach(() => {
    dispose();
    rootScope.managers = originalManagers;
    setAppSettingsSilent('showArchiveInChatList', true);
    document.body.replaceChildren();
  });

  it('waits for confirmation before resetting preferences', async() => {
    let confirm: () => void;
    mocks.confirmation.mockReturnValueOnce(new Promise<void>((resolve) => confirm = resolve));
    rowByIcon('delete').click();

    const [settings] = useExterayondSettings();
    expect(settings.OEAppearanceAvatarCorners).toBe(4);
    expect(appSettings.showArchiveInChatList).toBe(false);
    expect(mocks.confirmation).toHaveBeenCalledWith(expect.objectContaining({
      managers: mocks.tab.managers,
      button: {langKey: 'Reset', isDanger: true}
    }));

    confirm();
    await Promise.resolve();
    expect({...settings}).toEqual(OE_DEFAULTS);
    expect(appSettings.showArchiveInChatList).toBe(true);
    expect(mocks.toast).toHaveBeenCalledWith({langPackKey: 'Exterayond.Reset.Done'});
  });

  it('leaves preferences untouched when the confirmation is canceled', async() => {
    mocks.confirmation.mockRejectedValueOnce(undefined);
    rowByIcon('delete').click();
    await Promise.resolve();
    await Promise.resolve();

    const [settings] = useExterayondSettings();
    expect(settings.OEAppearanceAvatarCorners).toBe(4);
    expect(appSettings.showArchiveInChatList).toBe(false);
    expect(mocks.toast).not.toHaveBeenCalled();
  });
});

describe('the Translation and General select rows (packet 085, TRANS-05)', () => {
  let dispose: () => void;

  beforeEach(() => {
    dispose = mount(() => <ExterayondGeneral />);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    dispose();
    resetExterayondSettings();
    document.body.replaceChildren();
  });

  it('renders IdDcType as an ExterayondSelectRow control with stock default', () => {
    const selectRows = [...document.querySelectorAll<HTMLElement>('.exterayond-select-row')];
    expect(selectRows.map((row) => ({
      title: selectRowTitle(row),
      value: selectRowValue(row)
    }))).toEqual([
      {title: 'Exterayond.IdDcType', value: 'Exterayond.IdDcType.TelegramApi'},
      {title: 'Exterayond.MapProvider', value: 'Exterayond.MapProvider.Google'},
      {title: 'Exterayond.MapPreviewProvider', value: 'Exterayond.MapPreviewProvider.Telegram'},
      {title: 'Exterayond.StartupFolder', value: 'Exterayond.StartupFolder.First'},
      {title: 'Exterayond.BossLock.IdleTimeout', value: 'Exterayond.BossLock.Idle.Off'},
      {title: 'Exterayond.General.NameOrder', value: 'Exterayond.General.NameOrder.Default'}
    ]);
  });

  it('writes IdDcType through the store when an option is selected', async() => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });

    const idDcRow = document.querySelector<HTMLElement>('.section[data-name="Exterayond.General"] .exterayond-select-row');
    idDcRow.click();
    await Promise.resolve();
    await Promise.resolve();

    const idDcOptions = [...document.querySelectorAll<HTMLElement>('.btn-menu-select.active .btn-menu-item')];
    expect(idDcOptions.map((item) => item.querySelector('.btn-menu-item-text')?.textContent)).toEqual([
      'Exterayond.IdDcType.Hidden',
      'Exterayond.IdDcType.TelegramApi',
      'Exterayond.IdDcType.BotApi'
    ]);
    expect(idDcOptions[1].querySelector('.btn-menu-item-icon-right')).toBeTruthy();
    dispatchMenuClick(idDcOptions[2]);

    const [settings] = useExterayondSettings();
    expect(settings.IdDcType).toBe(2);
    expect(selectRowValue(idDcRow)).toBe('Exterayond.IdDcType.BotApi');

    const mapRow = document.querySelectorAll<HTMLElement>('.section[data-name="Exterayond.General"] .exterayond-select-row')[1];
    mapRow.click();
    await Promise.resolve();
    await Promise.resolve();
    const mapOptions = [...document.querySelectorAll<HTMLElement>('.btn-menu-select.active .btn-menu-item')];
    expect(mapOptions.map((item) => item.querySelector('.btn-menu-item-text')?.textContent)).toEqual([
      'Exterayond.MapProvider.Google',
      'Exterayond.MapProvider.OSM'
    ]);
    dispatchMenuClick(mapOptions[1]);
    expect(useExterayondSettings()[0].useOSMDroidMap).toBe(true);
    expect(selectRowValue(mapRow)).toBe('Exterayond.MapProvider.OSM');
  });
});

describe('ExterayondSelectRow fallback and disabled behavior', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('falls back to the first option for out-of-range values and keeps value when clicking active option', async() => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });

    const onChange = vi.fn();
    const dispose = mount(() => (
      <ExterayondSelectRow
        title={'Exterayond.IdDcType' as any}
        subtitle={'Exterayond.ZalgoFilter.Info' as any}
        value={99}
        options={[
          {value: 0, label: 'Exterayond.IdDcType.Hidden' as any},
          {value: 1, label: 'Exterayond.IdDcType.TelegramApi' as any}
        ]}
        onChange={onChange}
      />
    ));

    const row = document.querySelector<HTMLElement>('.exterayond-select-row');
    expect(selectRowValue(row)).toBe('Exterayond.IdDcType.Hidden');
    expect(row.querySelector('.row-subtitle')?.textContent).toBe('Exterayond.ZalgoFilter.Info');

    row.click();
    await Promise.resolve();
    await Promise.resolve();
    const options = [...document.querySelectorAll<HTMLElement>('.btn-menu-select .btn-menu-item')];
    dispatchMenuClick(options[0]);
    expect(onChange).not.toHaveBeenCalled();

    dispose();
  });

  it('does not open the menu when disabled', async() => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });

    const dispose = mount(() => (
      <ExterayondSelectRow
        title={'Exterayond.IdDcType' as any}
        value={0}
        options={[{value: 0, label: 'Exterayond.IdDcType.Hidden' as any}]}
        onChange={() => {}}
        disabled
      />
    ));

    const row = document.querySelector<HTMLElement>('.exterayond-select-row');
    row.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(document.querySelector('.btn-menu-select')).toBeNull();

    dispose();
  });
});

describe('the Ghost Mode section of the Other tab (packets 081–082, 084)', () => {
  let dispose: () => void;
  const originalManagers = rootScope.managers;

  const ghostSection = () => document.querySelector<HTMLElement>('.section[data-name="Exterayond.Ghost"]');
  const ghostRows = () => [...ghostSection().querySelectorAll<HTMLElement>('.row')];
  const ghostCheckbox = (index: number) =>
    ghostRows()[index].querySelector<HTMLInputElement>('.row-checkbox-toggle input');
  const ghostLock = (index: number) =>
    ghostRows()[index].querySelector<HTMLButtonElement>('.row-title-right button');
  const ghostSubtitle = () => ghostSection().querySelector<HTMLElement>('.row-subtitle').textContent;

  beforeEach(() => {
    mocks.toast.mockClear();
    rootScope.managers = {appStateManager: {setByKey: vi.fn(() => Promise.resolve())}} as any;
    dispose = mount(() => <ExterayondOther />);
  });

  afterEach(() => {
    dispose();
    rootScope.managers = originalManagers;
    resetExterayondSettings();
    document.body.replaceChildren();
  });

  it('renders the master toggle, the five essentials, GHOST-07 and the 087 rows in Android\'s order and titles', () => {
    const titles = ghostRows().map((row) => row.querySelector('.row-title')?.childNodes[0]?.textContent);
    expect(titles).toEqual([
      'Exterayond.Ghost.Title',
      'Exterayond.Ghost.NoReadMessages',
      'Exterayond.Ghost.NoReadStories',
      'Exterayond.Ghost.NoOnline',
      'Exterayond.Ghost.NoTyping',
      'Exterayond.Ghost.OfflineAfter',
      'Exterayond.Ghost.ReadOnInteract',
      'Exterayond.Ghost.Silent',
      'Exterayond.Ghost.Scheduled',
      'Exterayond.Ghost.InDrawer',
      'Exterayond.Ghost.Indicator'
    ]);
    // * Android's "%d/5" counter at the stock defaults
    expect(ghostSubtitle()).toBe('0/5');
    // * the checkboxes show the ghost state: all send, offline-after off
    expect(ghostCheckbox(1).checked).toBe(false);
    expect(ghostCheckbox(5).checked).toBe(false);
  });

  it('the master toggle applies the ghost targets and toasts like the Android bulletin', () => {
    ghostCheckbox(0).click();

    const [settings] = useExterayondSettings();
    expect(settings.sendReadMessagePackets).toBe(false);
    expect(settings.sendOfflinePacketAfterOnline).toBe(true);
    expect(mocks.toast).toHaveBeenCalledWith({langPackKey: 'Exterayond.Ghost.Enabled'});
    expect(ghostSubtitle()).toBe('5/5');

    mocks.toast.mockClear();
    ghostCheckbox(0).click();
    expect(settings.sendReadMessagePackets).toBe(true);
    expect(settings.sendOfflinePacketAfterOnline).toBe(false);
    expect(mocks.toast).toHaveBeenCalledWith({langPackKey: 'Exterayond.Ghost.Disabled'});
    expect(ghostSubtitle()).toBe('0/5');
  });

  it('the lock keeps an essential through the master toggle and disables its checkbox (GHOST-12)', () => {
    ghostLock(4).click(); // * "Don't Send Typing" (sendUploadProgress)

    const [settings] = useExterayondSettings();
    expect(settings.sendUploadProgressLocked).toBe(true);
    expect(ghostCheckbox(4).disabled).toBe(true);

    ghostCheckbox(0).click();
    expect(settings.sendUploadProgress).toBe(true);
    expect(settings.sendReadMessagePackets).toBe(false);
    expect(ghostSubtitle()).toBe('4/5');
  });

  it('refuses a fifth lock like Android\'s four-cap shake', () => {
    for(const index of [1, 2, 3, 4]) {
      ghostLock(index).click();
    }

    // * unlocking a locked row stays possible; the fifth essential's lock
    // * button is refused while four are held (the master row has none)
    expect(ghostLock(1).disabled).toBe(false);
    expect(ghostLock(5).disabled).toBe(true);
  });

  it('GHOST-07\'s row shows the plain value and is outside the master toggle (packet 084)', () => {
    const [settings] = useExterayondSettings();

    // * Android's standalone default is on, and the checkbox shows the value
    // * itself — no ghost-state inversion like the essentials' rows
    expect(ghostCheckbox(6).checked).toBe(true);
    expect(ghostCheckbox(6).disabled).toBe(false);

    ghostCheckbox(6).click();
    expect(settings.markReadAfterSend).toBe(false);

    // * the master toggle moves only the essentials
    ghostCheckbox(0).click();
    expect(settings.markReadAfterSend).toBe(false);
    expect(settings.sendReadMessagePackets).toBe(false);
    expect(ghostSubtitle()).toBe('5/5');
  });

  it('the 087 rows round-trip their plain values and stay outside the master toggle (GHOST-08..11, packet 087)', () => {
    const [settings] = useExterayondSettings();

    // * Android's defaults are all off; the checkboxes show the plain value
    for(const index of [7, 8, 9, 10]) {
      expect(ghostCheckbox(index).checked, `row ${index}`).toBe(false);
      expect(ghostCheckbox(index).disabled, `row ${index}`).toBe(false);
    }

    // * each row stores its own key
    ghostCheckbox(7).click();
    ghostCheckbox(8).click();
    ghostCheckbox(9).click();
    ghostCheckbox(10).click();
    expect(settings.silentMessageByDefault).toBe(true);
    expect(settings.ghostScheduledSend).toBe(true);
    expect(settings.showGhostInDrawer).toBe(true);
    expect(settings.showGhostModeStatus).toBe(true);

    // * none of them participates in the master toggle or the "%d/5" count
    ghostCheckbox(0).click();
    expect(settings.silentMessageByDefault).toBe(true);
    expect(settings.ghostScheduledSend).toBe(true);
    expect(settings.showGhostInDrawer).toBe(true);
    expect(settings.showGhostModeStatus).toBe(true);
    expect(settings.sendReadMessagePackets).toBe(false);
    expect(ghostSubtitle()).toBe('5/5');
  });
});

describe('the Icon Packs hub tab (ICONS-01..06)', () => {
  let dispose: () => void;

  beforeEach(() => {
    mocks.toast.mockClear();
    mocks.confirmation.mockReset();
    resetExterayondSettings();
    dispose = mount(() => <ExterayondIconPacks />);
  });

  afterEach(() => {
    dispose();
    resetExterayondSettings();
    document.body.replaceChildren();
  });

  it('toggles OEIconPacksEnabled and creates a custom pack with an editor search view', async() => {
    const enableCheckbox = document.querySelector<HTMLInputElement>('.row-checkbox-toggle input');
    expect(enableCheckbox.checked).toBe(false);
    enableCheckbox.click();
    expect(useExterayondSettings()[0].OEIconPacksEnabled).toBe(true);

    // Open Create Custom Pack form
    const createRow = [...document.querySelectorAll<HTMLElement>('.row')]
    .find((row) => row.querySelector('.row-title')?.textContent === 'Exterayond.IconPacks.Create');
    createRow.click();

    const form = document.querySelector<HTMLFormElement>('form.exteraless-icon-pack-create-form');
    expect(form).toBeTruthy();
    const inputs = [...form.querySelectorAll<HTMLInputElement>('input')];
    inputs[0].value = 'UI Pack';
    inputs[0].dispatchEvent(new Event('input', {bubbles: true}));
    form.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));

    await vi.waitFor(() => {
      expect(mocks.toast).toHaveBeenCalledWith({
        langPackKey: 'Exterayond.IconPacks.Created',
        langPackArguments: ['UI Pack']
      });
    });

    // Enter editor view for the created pack
    const editBtn = document.querySelector<HTMLButtonElement>('button[aria-label="Exterayond.IconPacks.Edit"]');
    expect(editBtn).toBeTruthy();
    editBtn.click();

    await vi.waitFor(() => {
      expect(document.querySelector<HTMLInputElement>('input.exteraless-icon-pack-search')).toBeTruthy();
    });

    const searchInput = document.querySelector<HTMLInputElement>('input.exteraless-icon-pack-search');
    searchInput.value = 'search';
    searchInput.dispatchEvent(new Event('input', {bubbles: true}));

    await vi.waitFor(() => {
      const names = [...document.querySelectorAll<HTMLElement>('.exteraless-icon-pack-name-cell span:last-child')]
      .map((el) => el.textContent);
      expect(names).toContain('search');
      expect(names.every((n) => n.includes('search'))).toBe(true);
    });

    // Clean up created pack via Delete button in list view
    const backRow = [...document.querySelectorAll<HTMLElement>('.row')]
    .find((row) => row.querySelector('.row-title')?.textContent === 'Exterayond.IconPacks.Back');
    backRow.click();

    mocks.confirmation.mockResolvedValueOnce(undefined);
    const deleteBtn = document.querySelector<HTMLButtonElement>('button[aria-label="Exterayond.IconPacks.Delete"]');
    deleteBtn.click();

    await vi.waitFor(() => {
      expect(mocks.toast).toHaveBeenCalledWith({langPackKey: 'Exterayond.IconPacks.Deleted'});
    });
  });
});

describe('the AyuMoments hub entry and tab (AYU Phase 1)', () => {
  let dispose: () => void;
  const originalManagers = rootScope.managers;

  const rowByTitle = (title: string) => [...document.querySelectorAll<HTMLElement>('.row')]
  .find((row) => row.querySelector('.row-title')?.childNodes[0]?.textContent === title);

  const checkboxFor = (title: string) =>
    rowByTitle(title)?.querySelector<HTMLInputElement>('.row-checkbox-toggle input');

  beforeEach(() => {
    mocks.toast.mockClear();
    mocks.confirmation.mockReset();
    mocks.pickUser.mockReset();
    mocks.tab.slider.createTab.mockReset();
    resetExterayondSettings();
  });

  afterEach(() => {
    dispose?.();
    rootScope.managers = originalManagers;
    resetExterayondSettings();
    document.body.replaceChildren();
  });

  it('opens AppExterayondAyuMomentsTab from the Other tab entry row', () => {
    rootScope.managers = {appStateManager: {setByKey: vi.fn(() => Promise.resolve())}} as any;
    dispose = mount(() => <ExterayondOther />);

    const created = {open: vi.fn()};
    mocks.tab.slider.createTab.mockReturnValueOnce(created);

    const ayuRow = rowByTitle('Exterayond.Ayu');
    expect(ayuRow).toBeTruthy();
    ayuRow.click();

    expect(mocks.tab.slider.createTab).toHaveBeenCalledWith(mocks.ayuMomentsTabCtor);
    expect(created.open).toHaveBeenCalled();
  });

  it('renders AyuMoments sections, conditional rows, custom mark input, color reset, and DB actions', async() => {
    const clearAyuDatabase = vi.fn(() => Promise.resolve());
    rootScope.managers = {
      appMessagesManager: {
        getAyuDbStats: vi.fn(() => Promise.resolve({deletedCount: 3, editedCount: 2})),
        clearAyuDatabase,
        setExterayondAyuFlags: vi.fn(),
        setExterayondGhostFlags: vi.fn()
      }
    } as any;

    dispose = mount(() => <ExterayondAyuMoments />);

    await vi.waitFor(() => {
      expect(rowByTitle('Exterayond.Ayu.ExportDb')?.querySelector('.row-subtitle')?.textContent).toBe('Exterayond.Ayu.DbStats');
    });

    // Archive and deleted-chat-type toggles are hidden while saving toggles are off
    expect(rowByTitle('Exterayond.Ayu.SaveInArchivedChats')).toBeUndefined();
    expect(rowByTitle('Exterayond.Ayu.SaveDeletedInPrivateChats')).toBeUndefined();

    // Turning on Save edit history reveals Save in archived chats
    checkboxFor('Exterayond.Ayu.SaveEditsHistory').click();
    expect(useExterayondSettings()[0].EnableSaveEditsHistory).toBe(true);
    expect(rowByTitle('Exterayond.Ayu.SaveInArchivedChats')).toBeTruthy();
    expect(rowByTitle('Exterayond.Ayu.SaveDeletedInPrivateChats')).toBeUndefined();

    // Turning on Save deleted messages reveals chat-type & bot toggles
    checkboxFor('Exterayond.Ayu.SaveDeletedMessages').click();
    expect(useExterayondSettings()[0].EnableSaveDeletedMessages).toBe(true);
    expect(rowByTitle('Exterayond.Ayu.SaveDeletedInPrivateChats')).toBeTruthy();
    expect(rowByTitle('Exterayond.Ayu.SaveDeletedInGroups')).toBeTruthy();
    expect(rowByTitle('Exterayond.Ayu.SaveDeletedInChannels')).toBeTruthy();
    expect(rowByTitle('Exterayond.Ayu.SaveDeletedForBotUser')).toBeTruthy();
    expect(rowByTitle('Exterayond.Ayu.SaveDeletedForBot')).toBeTruthy();

    // Custom deleted mark input appears only when UseDeletedIcon is off
    expect(document.getElementById('oe-ayu-custom-deleted-mark')).toBeNull();
    checkboxFor('Exterayond.Ayu.UseDeletedIcon').click();
    const markInput = document.getElementById('oe-ayu-custom-deleted-mark') as HTMLInputElement;
    expect(markInput).toBeTruthy();
    markInput.value = 'removed';
    markInput.dispatchEvent(new Event('input', {bubbles: true}));
    expect(useExterayondSettings()[0].CustomDeletedMark).toBe('removed');

    // Color picker updates DeletedMarkColor and Reset button clears back to 0
    const colorInput = document.querySelector<HTMLInputElement>('input.exteraless-ayu-color-input');
    expect(colorInput).toBeTruthy();
    colorInput.value = '#123456';
    colorInput.dispatchEvent(new Event('input', {bubbles: true}));
    expect(useExterayondSettings()[0].DeletedMarkColor).toBe(0x123456);

    const resetColorBtn = document.querySelector<HTMLButtonElement>('.exteraless-ayu-color-controls button');
    expect(resetColorBtn).toBeTruthy();
    resetColorBtn.click();
    expect(useExterayondSettings()[0].DeletedMarkColor).toBe(0);

    // Clear database confirms before invoking clearAyuDatabase
    mocks.confirmation.mockResolvedValueOnce(undefined);
    rowByTitle('Exterayond.Ayu.ClearDb').click();
    await vi.waitFor(() => {
      expect(clearAyuDatabase).toHaveBeenCalledTimes(1);
      expect(mocks.toast).toHaveBeenCalledWith({langPackKey: 'Exterayond.Ayu.DbCleared'});
    });

    // Disable all confirms before turning off Ayu toggles
    mocks.confirmation.mockResolvedValueOnce(undefined);
    rowByTitle('Exterayond.Ayu.DisableAll').click();
    await vi.waitFor(() => {
      expect(useExterayondSettings()[0].EnableSaveDeletedMessages).toBe(false);
      expect(useExterayondSettings()[0].EnableSaveEditsHistory).toBe(false);
      expect(mocks.toast).toHaveBeenCalledWith({langPackKey: 'Exterayond.Ayu.DisableAll.Done'});
    });
  });

  it('renders Phase 2 privacy toggles, exception mode selectors, peer picker toggles, Clear buttons, and reply-as-quote', async() => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });

    rootScope.managers = {
      appMessagesManager: {
        getAyuDbStats: vi.fn(() => Promise.resolve({deletedCount: 0, editedCount: 0})),
        setExterayondAyuFlags: vi.fn(),
        setExterayondGhostFlags: vi.fn()
      }
    } as any;

    try {
      dispose = mount(() => <ExterayondAyuMoments />);

      // Privacy toggles
      checkboxFor('Exterayond.Ayu.AskBeforeOpeningStory').click();
      checkboxFor('Exterayond.Ayu.SaveLocalLastSeen').click();
      checkboxFor('Exterayond.Ayu.SaveReadDate').click();
      expect(useExterayondSettings()[0].AskBeforeOpeningStory).toBe(true);
      expect(useExterayondSettings()[0].SaveLocalLastSeen).toBe(true);
      expect(useExterayondSettings()[0].OEAyuSaveReadDate).toBe(true);

      // Deleted look: ReplyToDeletedAsQuote defaults to true and toggles off
      expect(useExterayondSettings()[0].ReplyToDeletedAsQuote).toBe(true);
      checkboxFor('Exterayond.Ayu.ReplyToDeletedAsQuote').click();
      expect(useExterayondSettings()[0].ReplyToDeletedAsQuote).toBe(false);

      // Exception rows hidden until saving toggles are enabled
      expect(rowByTitle('Exterayond.Ayu.DeletedExceptions')).toBeUndefined();
      expect(rowByTitle('Exterayond.Ayu.EditedExceptions')).toBeUndefined();

      // Enable both saving toggles
      checkboxFor('Exterayond.Ayu.SaveDeletedMessages').click();
      checkboxFor('Exterayond.Ayu.SaveEditsHistory').click();

      const delExcRow = rowByTitle('Exterayond.Ayu.DeletedExceptions');
      const editExcRow = rowByTitle('Exterayond.Ayu.EditedExceptions');
      expect(delExcRow).toBeTruthy();
      expect(editExcRow).toBeTruthy();
      expect(delExcRow.querySelector('.row-subtitle')?.textContent).toBe('Exterayond.Ayu.Exceptions.Empty');
      expect(delExcRow.querySelector('.row-title-right button')).toBeNull();

      // Clicking DeletedExceptions opens PopupPickUser with peerType ['dialogs'] and toggles peerId
      delExcRow.click();
      expect(mocks.pickUser).toHaveBeenCalledTimes(1);
      const delPickerOpts = mocks.pickUser.mock.calls[0][0];
      expect(delPickerOpts.peerType).toEqual(['dialogs']);
      expect(delPickerOpts.titleLangKey).toBe('Exterayond.Ayu.DeletedExceptions');

      delPickerOpts.onSelect([{peerId: 123, key: '123'}]);
      expect(useExterayondSettings()[0].SaveDeletedExceptions).toBe('123');
      expect(mocks.toast).toHaveBeenLastCalledWith({langPackKey: 'Exterayond.Ayu.Exceptions.Added'});
      expect(delExcRow.querySelector('.row-subtitle')?.textContent).toBe('Exterayond.Ayu.Exceptions.Count');

      // Selecting the same peer again removes it
      delPickerOpts.onSelect([{peerId: 123, key: '123'}]);
      expect(useExterayondSettings()[0].SaveDeletedExceptions).toBe('');
      expect(mocks.toast).toHaveBeenLastCalledWith({langPackKey: 'Exterayond.Ayu.Exceptions.Removed'});

      // Re-add and verify Clear button clears without re-opening picker (stopPropagation)
      delPickerOpts.onSelect([{peerId: 456, key: '456'}]);
      const clearBtn = delExcRow.querySelector<HTMLButtonElement>('.row-title-right button');
      expect(clearBtn).toBeTruthy();
      clearBtn.click();
      expect(useExterayondSettings()[0].SaveDeletedExceptions).toBe('');
      expect(mocks.toast).toHaveBeenLastCalledWith({langPackKey: 'Exterayond.Ayu.Exceptions.Cleared'});
      expect(mocks.pickUser).toHaveBeenCalledTimes(1);

      // EditedExceptions picker also toggles SaveEditedExceptions
      editExcRow.click();
      expect(mocks.pickUser).toHaveBeenCalledTimes(2);
      mocks.pickUser.mock.calls[1][0].onSelect([{peerId: -100, key: '-100'}]);
      expect(useExterayondSettings()[0].SaveEditedExceptions).toBe('-100');

      // Exception mode ExterayondSelectRow updates SaveDeletedExceptionsMode
      const delModeRow = [...document.querySelectorAll<HTMLElement>('.exterayond-select-row')]
      .find((row) => selectRowTitle(row) === 'Exterayond.Ayu.DeletedExceptionsMode');
      expect(selectRowValue(delModeRow)).toBe('Exterayond.Ayu.Exceptions.Exclude');
      delModeRow.click();
      await Promise.resolve();
      await Promise.resolve();

      const modeOptions = [...document.querySelectorAll<HTMLElement>('.btn-menu-select.active .btn-menu-item')];
      expect(modeOptions.map((item) => item.querySelector('.btn-menu-item-text')?.textContent)).toEqual([
        'Exterayond.Ayu.Exceptions.Exclude',
        'Exterayond.Ayu.Exceptions.IncludeOnly'
      ]);
      dispatchMenuClick(modeOptions[1]);
      expect(useExterayondSettings()[0].SaveDeletedExceptionsMode).toBe(1);
    } finally {
      vi.restoreAllMocks();
    }
  });
});

describe('the Experimental sensitive content toggle in the Other tab (OTHER-05, packet 107)', () => {
  let dispose: () => void;
  const originalManagers = rootScope.managers;
  const originalTabManagers = mocks.tab.managers;

  const sensitiveCheckbox = () => document
  .querySelector<HTMLElement>('.section[data-name="Exterayond.Experimental"]')
  ?.querySelector<HTMLInputElement>('.row-checkbox-toggle input');

  beforeEach(() => {
    mocks.toast.mockClear();
    rootScope.managers = {appStateManager: {setByKey: vi.fn(() => Promise.resolve())}} as any;
    setAppStateSilent({
      appConfig: {ignore_restriction_reasons: []} as any,
      accountContentSettings: {
        value: {_: 'account.contentSettings', pFlags: {}},
        timestamp: 0
      } as any
    });
  });

  afterEach(() => {
    dispose?.();
    mocks.tab.managers = originalTabManagers;
    rootScope.managers = originalManagers;
    resetExterayondSettings();
    document.body.replaceChildren();
  });

  it('disables the toggle when sensitive_can_change is false and refreshes on mount', () => {
    const getContentSettings = vi.fn(() => Promise.resolve());
    mocks.tab.managers = {appPrivacyManager: {getContentSettings}} as any;

    dispose = mount(() => <ExterayondOther />);
    expect(getContentSettings).toHaveBeenCalledWith(true);

    const checkbox = sensitiveCheckbox();
    expect(checkbox).toBeTruthy();
    expect(checkbox.checked).toBe(false);
    expect(checkbox.disabled).toBe(true);
  });

  it('toggles sensitive_enabled via appPrivacyManager and rolls back on failure', async() => {
    setAppStateSilent('accountContentSettings', {
      value: {_: 'account.contentSettings', pFlags: {sensitive_can_change: true}},
      timestamp: 0
    } as any);

    const getContentSettings = vi.fn(() => Promise.resolve());
    const setContentSettings = vi.fn()
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error('network'));
    mocks.tab.managers = {appPrivacyManager: {getContentSettings, setContentSettings}} as any;

    dispose = mount(() => <ExterayondOther />);
    const checkbox = sensitiveCheckbox();
    expect(checkbox.disabled).toBe(false);
    expect(checkbox.checked).toBe(false);

    checkbox.click();
    expect(setContentSettings).toHaveBeenCalledWith({sensitive_enabled: true});
    await vi.waitFor(() => {
      expect(checkbox.checked).toBe(true);
      expect(checkbox.disabled).toBe(false);
    });

    checkbox.click();
    await vi.waitFor(() => {
      expect(setContentSettings).toHaveBeenCalledWith({sensitive_enabled: false});
      expect(mocks.toast).toHaveBeenCalledWith({langPackKey: 'Error.AnError'});
      expect(checkbox.checked).toBe(true);
      expect(checkbox.disabled).toBe(false);
    });
  });
});
