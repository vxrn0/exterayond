import Row from '@components/rowTsx';
import Section from '@components/section';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import ExterayondSelectRow from '@components/exterayondSelectRow';
import rootScope from '@lib/rootScope';
import {i18n} from '@lib/langPack';
import {
  isPushMutedForAccount,
  setPushMutedForAccount,
  useExterayondSettings
} from '@stores/exterayondSettings';
import useFolders from '@stores/folders';
import {FOLDER_ID_ALL} from '@lib/appManagers/constants';
import {isArchiveHidden, setArchiveHidden} from '@stores/exterayondPreferences';
import {InputFieldTsx} from '@components/inputFieldTsx';
import {createSignal, For, onMount, Show} from 'solid-js';
import {getSignedInAccountEntries, type SignedInAccountEntry} from '@lib/exterayondBotRouter';
import {
  clearBossLockPin,
  hasBossLockPin,
  lockBossScreen,
  setBossLockPin
} from '@lib/exterayondBossLock';
import {toastNew} from '@components/toast';
import {createPopup} from '@components/popups/indexTsx';
import PopupElement from '@components/popups/indexTsx';
import I18n from '@lib/langPack';

/**
 * The General category of the exteraless Preferences hub, ported from
 * `OpenExteraGeneralActivity`. Labels follow strings_oe_general.xml and the
 * stock strings the Android screen reuses.
 */
const General = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const {folderItems} = useFolders();
  const [botAccounts, setBotAccounts] = createSignal<SignedInAccountEntry[]>([]);

  onMount(() => {
    void getSignedInAccountEntries().then(setBotAccounts);
  });

  const openBossPinDialog = () => {
    createPopup(() => {
      let pinValue = '';
      let confirmValue = '';
      const savePin = async() => {
        if(!pinValue.trim()) {
          clearBossLockPin();
          toastNew({langPackKey: 'Exterayond.BossLock.PinRemoved'});
          return;
        }
        if(pinValue !== confirmValue) {
          toastNew({langPackKey: 'Exterayond.BossLock.PinMismatch'});
          return;
        }
        await setBossLockPin(pinValue);
        toastNew({langPackKey: 'Exterayond.BossLock.PinSaved'});
      };
      return (
        <PopupElement>
          <PopupElement.Header>
            <PopupElement.CloseButton />
            <PopupElement.Title>{i18n('Exterayond.BossLock.SetPin')}</PopupElement.Title>
          </PopupElement.Header>
          <PopupElement.Body>
            <div style={{display: 'flex', 'flex-direction': 'column', gap: '0.75rem', padding: '0 1rem 1rem'}}>
              <div style={{'font-size': '0.8125rem', color: 'var(--secondary-text-color)'}}>
                {i18n('Exterayond.BossLock.SecurityNotice')}
              </div>
              <input
                type="password"
                placeholder={I18n.format('Exterayond.BossLock.PinPlaceholder', true)}
                onInput={(e) => { pinValue = e.currentTarget.value; }}
                style={{height: '2.5rem', padding: '0 0.75rem', 'border-radius': '0.625rem', border: '1px solid var(--border-color)', background: 'var(--background-color-true)', color: 'var(--primary-text-color)'}}
              />
              <input
                type="password"
                placeholder={I18n.format('Exterayond.BossLock.ConfirmPinPlaceholder', true)}
                onInput={(e) => { confirmValue = e.currentTarget.value; }}
                style={{height: '2.5rem', padding: '0 0.75rem', 'border-radius': '0.625rem', border: '1px solid var(--border-color)', background: 'var(--background-color-true)', color: 'var(--primary-text-color)'}}
              />
            </div>
          </PopupElement.Body>
          <PopupElement.Footer>
            <Show when={hasBossLockPin()}>
              <PopupElement.FooterButton
                langKey="Exterayond.BossLock.RemovePin"
                callback={() => {
                  clearBossLockPin();
                  toastNew({langPackKey: 'Exterayond.BossLock.PinRemoved'});
                }}
              />
            </Show>
            <PopupElement.FooterButton langKey="Cancel" cancel />
            <PopupElement.FooterButton langKey="Apply" callback={() => { void savePin(); }} />
          </PopupElement.Footer>
        </PopupElement>
      );
    });
  };

  return (
    <>
      <Section name="Exterayond.General">
      <ExterayondSelectRow
        title="Exterayond.IdDcType"
        value={exterayondSettings.IdDcType}
        options={[
          {value: 0, label: 'Exterayond.IdDcType.Hidden'},
          {value: 1, label: 'Exterayond.IdDcType.TelegramApi'},
          {value: 2, label: 'Exterayond.IdDcType.BotApi'}
        ]}
        onChange={(value) => setExterayondSetting('IdDcType', value)}
      />
      <ExterayondSelectRow
        title="Exterayond.MapProvider"
        value={exterayondSettings.useOSMDroidMap ? 1 : 0}
        options={[
          {value: 0, label: 'Exterayond.MapProvider.Google'},
          {value: 1, label: 'Exterayond.MapProvider.OSM'}
        ]}
        onChange={(value) => setExterayondSetting('useOSMDroidMap', value === 1)}
      />
      <ExterayondSelectRow
        title="Exterayond.MapPreviewProvider"
        value={exterayondSettings.OEMapPreviewProvider}
        options={[
          {value: 0, label: 'Exterayond.MapPreviewProvider.Telegram'},
          {value: 1, label: 'Exterayond.MapPreviewProvider.Yandex'},
          {value: 2, label: 'Exterayond.MapPreviewProvider.Off'}
        ]}
        onChange={(value) => setExterayondSetting('OEMapPreviewProvider', value)}
      />
      <Row>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.OEMapFixCoordinateDrift}
            onChange={(value) => setExterayondSetting('OEMapFixCoordinateDrift', value)}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title>{i18n('Exterayond.MapFixCoordinateDrift')}</Row.Title>
        <Row.Subtitle>{i18n('Exterayond.MapFixCoordinateDrift.Info')}</Row.Subtitle>
      </Row>
      <Row>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.ZalgoFilter}
            onChange={(value) => setExterayondSetting('ZalgoFilter', value)}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title>{i18n('Exterayond.ZalgoFilter')}</Row.Title>
        <Row.Subtitle>{i18n('Exterayond.ZalgoFilter.Info')}</Row.Subtitle>
      </Row>
      <Row>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.SortByUnread}
            onChange={(value) => setExterayondSetting('SortByUnread', value)}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title>{i18n('Exterayond.SortByUnread')}</Row.Title>
        <Row.Subtitle>{i18n('Exterayond.SortByUnread.Info')}</Row.Subtitle>
      </Row>
      <ExterayondSelectRow
        title="Exterayond.StartupFolder"
        value={exterayondSettings.OEGeneralStartupFolderMode}
        options={[
          {value: 0, label: 'Exterayond.StartupFolder.First'},
          {value: 1, label: 'Exterayond.StartupFolder.Last'},
          {value: 2, label: 'Exterayond.StartupFolder.Specific'}
        ]}
        onChange={(value) => setExterayondSetting('OEGeneralStartupFolderMode', value)}
      />
      <Show when={exterayondSettings.OEGeneralStartupFolderMode === 2}>
        <Row>
          <Row.Title>{i18n('Exterayond.StartupFolder.Folder')}</Row.Title>
          <select
            class="exterayond-select"
            value={String(exterayondSettings.OEGeneralStartupFolderId)}
            onChange={(e) => setExterayondSetting('OEGeneralStartupFolderId', Number(e.currentTarget.value))}
          >
            <For each={folderItems}>
              {(item) => (
                <option value={String(item.id)}>
                  {item.id === FOLDER_ID_ALL ? I18n.format('FilterAllChatsShort', true) : (item.filter.title?.text || `#${item.id}`)}
                </option>
              )}
            </For>
          </select>
        </Row>
      </Show>
      <Row>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={isArchiveHidden()}
            onChange={setArchiveHidden}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title>{i18n('Exterayond.HideArchive')}</Row.Title>
        <Row.Subtitle>{i18n('Exterayond.HideArchive.Info')}</Row.Subtitle>
      </Row>
      <Row>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.HidePhone}
            onChange={(value) => setExterayondSetting('HidePhone', value)}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title>{i18n('Exterayond.HidePhone')}</Row.Title>
        <Row.Subtitle>{i18n('Exterayond.HidePhone.Info')}</Row.Subtitle>
      </Row>
      <Row>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.DisableNumberRounding}
            onChange={(value) => setExterayondSetting('DisableNumberRounding', value)}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title>{i18n('Exterayond.DisableNumberRounding')}</Row.Title>
        <Row.Subtitle>{i18n('Exterayond.DisableNumberRounding.Info')}</Row.Subtitle>
      </Row>
      <Row>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.showSeconds}
            onChange={(value) => setExterayondSetting('showSeconds', value)}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title>{i18n('Exterayond.FormatTimeWithSeconds')}</Row.Title>
        <Row.Subtitle>{i18n('Exterayond.FormatTimeWithSeconds.Info')}</Row.Subtitle>
      </Row>
      <Row>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.OERelativeLastSeen}
            onChange={(value) => setExterayondSetting('OERelativeLastSeen', value)}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title>{i18n('Exterayond.RelativeLastSeen')}</Row.Title>
        <Row.Subtitle>{i18n('Exterayond.RelativeLastSeen.Info')}</Row.Subtitle>
      </Row>
      <Row>
        <Row.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.OEAddCommaAfterMention}
            onChange={(value) => setExterayondSetting('OEAddCommaAfterMention', value)}
          />
        </Row.CheckboxFieldToggle>
        <Row.Title>{i18n('Exterayond.AddCommaAfterMention')}</Row.Title>
        <Row.Subtitle>{i18n('Exterayond.AddCommaAfterMention.Info')}</Row.Subtitle>
      </Row>
    </Section>
      <Section name="Exterayond.Desktop.Presence">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopCommandPalette}
              onChange={(value) => setExterayondSetting('OEDesktopCommandPalette', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Palette.Enable')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Palette.Enable.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopAccountShortcuts}
              onChange={(value) => setExterayondSetting('OEDesktopAccountShortcuts', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Desktop.AccountShortcuts')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Desktop.AccountShortcuts.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEGeneralBotPrivacyEnabled}
              onChange={(value) => setExterayondSetting('OEGeneralBotPrivacyEnabled', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.BotRouter.Enable')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.BotRouter.Enable.Info')}</Row.Subtitle>
        </Row>
        <Show when={exterayondSettings.OEGeneralBotPrivacyEnabled}>
          <Row>
            <Row.CheckboxFieldToggle>
              <CheckboxFieldTsx
                toggle
                checked={exterayondSettings.OEGeneralBotPrivacyAlwaysAsk}
                onChange={(value) => setExterayondSetting('OEGeneralBotPrivacyAlwaysAsk', value)}
              />
            </Row.CheckboxFieldToggle>
            <Row.Title>{i18n('Exterayond.BotRouter.AlwaysAsk')}</Row.Title>
            <Row.Subtitle>{i18n('Exterayond.BotRouter.AlwaysAsk.Info')}</Row.Subtitle>
          </Row>
          <Row>
            <Row.Title>{i18n('Exterayond.BotRouter.PreferredAccount')}</Row.Title>
            <select
              class="exterayond-select"
              value={exterayondSettings.OEGeneralBotPrivacyUserId}
              onChange={(e) => setExterayondSetting('OEGeneralBotPrivacyUserId', e.currentTarget.value)}
            >
              <option value="">{i18n('Exterayond.BotRouter.AccountNone')}</option>
              <For each={botAccounts()}>
                {(entry) => <option value={String(entry.userId)}>{entry.label}</option>}
              </For>
            </select>
          </Row>
        </Show>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopPrivacyTabTitle}
              onChange={(value) => setExterayondSetting('OEDesktopPrivacyTabTitle', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Desktop.PrivacyTabTitle')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Desktop.PrivacyTabTitle.Info')}</Row.Subtitle>
        </Row>
        <Show when={exterayondSettings.OEDesktopPrivacyTabTitle}>
          <div style={{padding: '0 1rem 0.75rem'}}>
            <InputFieldTsx
              label="Exterayond.Desktop.PrivacyTabTitle.Label"
              value={exterayondSettings.OEDesktopPrivacyTabTitleText}
              onRawInput={(value: string) => setExterayondSetting('OEDesktopPrivacyTabTitleText', value)}
            />
          </div>
        </Show>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopDynamicFavicon}
              onChange={(value) => setExterayondSetting('OEDesktopDynamicFavicon', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Desktop.DynamicFavicon')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Desktop.DynamicFavicon.Info')}</Row.Subtitle>
        </Row>
      </Section>
      <Section name="Exterayond.BossLock.Section">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopBossKeyEnabled}
              onChange={(value) => setExterayondSetting('OEDesktopBossKeyEnabled', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.BossLock.Enable')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.BossLock.Enable.Info')}</Row.Subtitle>
        </Row>
        <ExterayondSelectRow
          title="Exterayond.BossLock.IdleTimeout"
          value={exterayondSettings.OEDesktopBossKeyIdleMinutes}
          options={[
            {value: 0, label: 'Exterayond.BossLock.Idle.Off'},
            {value: 1, label: 'Exterayond.BossLock.Idle.1m'},
            {value: 5, label: 'Exterayond.BossLock.Idle.5m'},
            {value: 15, label: 'Exterayond.BossLock.Idle.15m'},
            {value: 30, label: 'Exterayond.BossLock.Idle.30m'}
          ]}
          onChange={(value) => setExterayondSetting('OEDesktopBossKeyIdleMinutes', value)}
        />
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopBossKeyBlurBackdrop}
              onChange={(value) => setExterayondSetting('OEDesktopBossKeyBlurBackdrop', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.BossLock.BlurBackdrop')}</Row.Title>
        </Row>
        <Row clickable={openBossPinDialog}>
          <Row.Icon icon="lock" />
          <Row.Title>{i18n(hasBossLockPin() ? 'Exterayond.BossLock.ChangePin' : 'Exterayond.BossLock.SetPin')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.BossLock.SecurityNotice')}</Row.Subtitle>
        </Row>
        <Row clickable={lockBossScreen}>
          <Row.Icon icon="eyecross" />
          <Row.Title>{i18n('Exterayond.BossLock.LockNow')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.Pip.Section">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEDesktopPipAutoReturn}
              onChange={(value) => setExterayondSetting('OEDesktopPipAutoReturn', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Pip.AutoReturn')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Pip.AutoReturn.Info')}</Row.Subtitle>
        </Row>
        <Row clickable={() => void import('@components/exterayondMusicPip').then(({default: openMusicPip}) => openMusicPip())}>
          <Row.Icon icon="pip" />
          <Row.Title>{i18n('Exterayond.MusicPip.Open')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.MusicPip.Info')}</Row.Subtitle>
        </Row>
      </Section>
      <Section name="Exterayond.Calls.Section">
        <ExterayondSelectRow
          title="Exterayond.General.NameOrder"
          value={exterayondSettings.OEGeneralNameOrder}
          options={[
            {value: 0, label: 'Exterayond.General.NameOrder.Default'},
            {value: 1, label: 'Exterayond.General.NameOrder.FirstLast'},
            {value: 2, label: 'Exterayond.General.NameOrder.LastFirst'}
          ]}
          onChange={(value) => setExterayondSetting('OEGeneralNameOrder', value)}
        />
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEGeneralRememberAllBackMessages}
              onChange={(value) => setExterayondSetting('OEGeneralRememberAllBackMessages', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.General.RememberAllBackMessages')}</Row.Title>
        </Row>
        <Row clickable={() => void import('@components/popups/exterayondCallDiagnostics').then(({default: showDiagnostics}) => showDiagnostics())}>
          <Row.Icon icon="phone" />
          <Row.Title>{i18n('Exterayond.Calls.Diagnostics')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Calls.Diagnostics.Info')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={isPushMutedForAccount(rootScope.myId)}
              onChange={(value) => setPushMutedForAccount(rootScope.myId, value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.General.MuteAccountPush')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.General.MuteAccountPush.Info')}</Row.Subtitle>
        </Row>
        <Row clickable={() => void import('@components/popups/exterayondPushDiagnostics').then(({default: showPushDiagnostics}) => showPushDiagnostics())}>
          <Row.Icon icon="bell_filled" />
          <Row.Title>{i18n('Exterayond.PushDiag.Title')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.PushDiag.Info')}</Row.Subtitle>
        </Row>
      </Section>
    </>
  );
};

export default General;
