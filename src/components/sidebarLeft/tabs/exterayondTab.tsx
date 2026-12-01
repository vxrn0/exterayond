import {onCleanup, onMount} from 'solid-js';
import Row from '@components/rowTsx';
import Section from '@components/section';
import ButtonIcon from '@components/buttonIcon';
import {attachClickEvent} from '@helpers/dom/clickEvent';
import I18n, {i18n} from '@lib/langPack';
import {useSuperTab} from '@components/solidJsTabs/superTabProvider';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import App from '@config/app';
import {openSettingsSearch} from '@lib/settingsSearch/searchOpener';

const APP_ICON_PATH = 'assets/img/android-chrome-192x192.png';

/**
 * The exteraless Preferences hub root, ported from Android's
 * `OpenExteraSettingsActivity`: an about header, the category rows
 * (General / Appearance / Chats / Plugins / Other), links and design credits.
 * Categories without a ported slice yet render as rows marked "Not ported
 * yet" — they are never faked as working.
 *
 * The About header is the port of `AboutHeaderCell`: the app logo on top
 * (tapping it opens the updates sheet, like Android's `UpdaterSheet`), the
 * name and the version line — sitting on the window background, not in a
 * section card (`TAG_NOT_SECTION` on Android). Android's long-press on the
 * logo toggles the launcher icon shape — hardware-bound, unsupported here.
 *
 * The header menu is the port of the root screen's action bar items: search
 * (the settings search over every row, the hub's sub-screens included) and
 * cloud (Android's `OpenExteraCloudActivity`; the web surface for settings
 * transport is the `.extera` backup in the Other category).
 */
const Exterayond = () => {
  const [tab] = useSuperTab();

  const openLink = (url: string) => () => {
    hotReloadGuard.appImManager.openUrl(url, true);
  };

  // * Android's action bar search: jump to Settings and reveal its search
  // * layer, which indexes every settings row including the hub's own.
  const openSearch = async() => {
    const opened = tab.slider.getTab(hotReloadGuard.tabs.AppSettingsTab);
    const settingsTab = opened || tab.slider.createTab(hotReloadGuard.tabs.AppSettingsTab);
    if(!opened) await settingsTab.open();
    openSettingsSearch();
  };

  // * Android's cloud item opens the cloud screen; the web analog is the
  // * settings-in-the-cloud popup (the storage bot the phone uses).
  const openCloud = () => {
    import('@components/popups/exterayondCloud').then((m) => m.default());
  };

  onMount(() => {
    const searchBtn = ButtonIcon('search', {ariaLabel: 'Search'});
    const backupBtn = ButtonIcon('cloud', {ariaLabel: 'Exterayond.Cloud.Title'});
    attachClickEvent(searchBtn, openSearch, {listenerSetter: tab.listenerSetter});
    attachClickEvent(backupBtn, openCloud, {listenerSetter: tab.listenerSetter});
    tab.header.append(searchBtn, backupBtn);

    // the header outlives the component (it belongs to the tab), so take the
    // buttons back out — otherwise a hot reload leaves a second set behind
    onCleanup(() => {
      searchBtn.remove();
      backupBtn.remove();
    });
  });

  return (
    <>
      <div class="exteraless-about">
        <button
          class="exteraless-about-logo"
          onClick={() => import('@components/popups/exterayondUpdates').then((m) => m.default())}
          aria-label={I18n.format('Exterayond.Updates', true)}
        >
          <img src={APP_ICON_PATH} alt="" draggable={false} />
        </button>
        <div class="exteraless-about-name">exterayond</div>
        <div class="exteraless-about-version">{App.versionFull}</div>
      </div>
      <Section name="Exterayond.Categories">
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondGeneralTab).open()}>
          <Row.Icon icon="general_filled" />
          <Row.Title>{i18n('Exterayond.General')}</Row.Title>
        </Row>
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondAppearanceTab).open()}>
          <Row.Icon icon="appearance_filled" />
          <Row.Title>{i18n('Exterayond.Appearance')}</Row.Title>
        </Row>
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondChatsTab).open()}>
          <Row.Icon icon="message_filled" />
          <Row.Title>{i18n('Exterayond.Chats')}</Row.Title>
        </Row>
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondPluginsTab).open()}>
          <Row.Icon icon="bots" />
          <Row.Title>{i18n('Exterayond.Plugins')}</Row.Title>
        </Row>
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondOtherTab).open()}>
          <Row.Icon icon="more" />
          <Row.Title>{i18n('Exterayond.Other')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.Links">
        <Row clickable={openLink('https://t.me/exterayond')}>
          <Row.Icon icon="channel_filled" />
          <Row.Title titleRight="@exterayond" titleRightSecondary>{i18n('Exterayond.Channel')}</Row.Title>
        </Row>
        <Row clickable={openLink('https://github.com/exteraless/exteraless')}>
          <Row.Icon icon="link" />
          <Row.Title titleRight="GitHub" titleRightSecondary>{i18n('Exterayond.Source')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.Design">
        <Row clickable={openLink('https://t.me/the8055u')}>
          <Row.Icon icon="brush" />
          <Row.Title titleRight="@the8055u" titleRightSecondary>{i18n('Exterayond.Designer')}</Row.Title>
        </Row>
        <Row clickable={openLink('https://t.me/BlueprintDsgn')}>
          <Row.Icon icon="group_filled" />
          <Row.Title titleRight="@BlueprintDsgn" titleRightSecondary>{i18n('Exterayond.DesignStudio')}</Row.Title>
        </Row>
      </Section>
    </>
  );
};

export default Exterayond;
