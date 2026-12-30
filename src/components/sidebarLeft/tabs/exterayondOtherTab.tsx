import Row from '@components/rowTsx';
import Section from '@components/section';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import {GhostLockButton} from '@components/exterayondGhostLockButton';
import {createEffect, createSignal, onMount, type JSX} from 'solid-js';
import {i18n} from '@lib/langPack';
import {toastNew} from '@components/toast';
import confirmationPopup from '@components/confirmationPopup';
import showPeerPopup from '@components/popups/peer';
import safeWindowOpen from '@helpers/dom/safeWindowOpen';
import {useSuperTab} from '@components/solidJsTabs/superTabProvider';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import noop from '@helpers/noop';
import useContentSettings from '@stores/contentSettings';
import {resetExterayondPreferences} from '@stores/exterayondPreferences';
import {
  GHOST_FLAG_KEYS,
  GHOST_LOCKED_OF,
  isExterayondGhostModeActive,
  setExterayondGhostMode,
  useExterayondSettings
} from '@stores/exterayondSettings';
import {isFlagInGhostState} from '@lib/exterayondGhost';
import {
  EXTENSION,
  applyExteraBackup,
  backupImportReport,
  buildExteraBackup,
  etgBackup
} from '@lib/exteraBackup/etgBackup';
import rootScope from '@lib/rootScope';

/**
 * The Other category of the exteraless Preferences hub: Ghost Mode
 * (`GhostModeActivity`, reached from here on Android too — through the
 * AyuMoments screen) and the `.extera` settings backup, byte-compatible with
 * exteraGram (`EtgBackup`).
 */

/** The essentials' row titles, Android's own strings (GhostModeActivity). */
const GHOST_ROW_TITLES: Record<(typeof GHOST_FLAG_KEYS)[number], JSX.Element> = {
  sendReadMessagePackets: i18n('Exterayond.Ghost.NoReadMessages'),
  sendReadStoriesPackets: i18n('Exterayond.Ghost.NoReadStories'),
  sendOnlinePackets: i18n('Exterayond.Ghost.NoOnline'),
  sendUploadProgress: i18n('Exterayond.Ghost.NoTyping'),
  sendOfflinePacketAfterOnline: i18n('Exterayond.Ghost.OfflineAfter')
};

/**
 * One essential's row: the checkbox shows the ghost state (Android's
 * CheckBoxCell checkValue, inverted except "Go Offline Automatically"), the
 * lock button is GHOST-12's desktop analog. The title is a literal at the
 * call site because the settings-search extractor indexes rendered labels.
 */
const GhostEssentialRow = (props: {
  flagKey: typeof GHOST_FLAG_KEYS[number],
  locked: boolean,
  lockDisabled: boolean,
  onToggleLock: () => void,
  children: JSX.Element
}) => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  return (
    <Row>
      <Row.CheckboxFieldToggle>
        <CheckboxFieldTsx
          toggle
          checked={isFlagInGhostState(props.flagKey, exterayondSettings[props.flagKey] as boolean)}
          disabled={props.locked}
          onChange={(value) => setExterayondSetting(props.flagKey, isFlagInGhostState(props.flagKey, value))}
        />
      </Row.CheckboxFieldToggle>
      <Row.Title titleRight={
        <GhostLockButton
          locked={props.locked}
          disabled={props.lockDisabled}
          onToggle={props.onToggleLock}
          rowName={typeof props.children === 'object' ? (props.children as {textContent?: string}).textContent : String(props.children ?? '')}
        />
      }>{props.children}</Row.Title>
    </Row>
  );
};

const ExterayondOther = () => {
  const [tab] = useSuperTab();
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const contentSettings = useContentSettings();
  const [sensitiveChecked, setSensitiveChecked] = createSignal(contentSettings.sensitiveEnabled());
  const [pendingSensitive, setPendingSensitive] = createSignal(false);

  createEffect(() => {
    setSensitiveChecked(contentSettings.sensitiveEnabled());
  });

  onMount(() => {
    tab.managers?.appPrivacyManager?.getContentSettings?.(true)?.catch?.(noop);
  });

  const onSensitiveChange = (newEnabled: boolean) => {
    if(pendingSensitive() || !contentSettings.sensitiveCanChange()) {
      setSensitiveChecked(!newEnabled);
      return;
    }

    if(newEnabled && contentSettings.needAgeVerification()) {
      setSensitiveChecked(false);
      import('@components/popups/ageVerification').then(({default: createAgeVerification}) => {
        createAgeVerification().then((verified) => {
          if(verified) {
            setSensitiveChecked(true);
            import('@components/wrappers/mediaSpoiler').then(({clearSensitiveSpoilers}) => clearSensitiveSpoilers(), noop);
          }
        }, noop);
      }, noop);
      return;
    }

    const setContentSettings = tab.managers?.appPrivacyManager?.setContentSettings;
    if(!setContentSettings) {
      setSensitiveChecked(!newEnabled);
      return;
    }

    setSensitiveChecked(newEnabled);
    setPendingSensitive(true);
    Promise.resolve(setContentSettings.call(tab.managers.appPrivacyManager, {
      sensitive_enabled: newEnabled
    })).then(() => {
      if(newEnabled) {
        import('@components/wrappers/mediaSpoiler').then(({clearSensitiveSpoilers}) => clearSensitiveSpoilers(), noop);
      }
    }, () => {
      toastNew({langPackKey: 'Error.AnError'});
      setSensitiveChecked(!newEnabled);
    }).finally(() => {
      setPendingSensitive(false);
    });
  };

  // * Android's "%d/5": how many essentials currently sit in their ghost state
  const ghostCount = () => GHOST_FLAG_KEYS.filter(
    (key) => isFlagInGhostState(key, exterayondSettings[key] as boolean)
  ).length;
  const ghostLockedCount = () => GHOST_FLAG_KEYS.filter(
    (key) => exterayondSettings[GHOST_LOCKED_OF[key]] as boolean
  ).length;

  const toggleGhostMode = (value: boolean) => {
    // * a fully-locked toggle moves nothing — Android shakes instead of
    // * acknowledging, so no success toast for a no-op
    const changed = setExterayondGhostMode(value);
    if(changed) {
      toastNew({langPackKey: value ? 'Exterayond.Ghost.Enabled' : 'Exterayond.Ghost.Disabled'});
    }
  };
  const resetSettings = () => confirmationPopup({
    managers: tab.managers,
    titleLangKey: 'Exterayond.Reset.Title',
    descriptionLangKey: 'Exterayond.Reset.Description',
    button: {langKey: 'Reset', isDanger: true}
  }).then(() => {
    resetExterayondPreferences();
    toastNew({langPackKey: 'Exterayond.Reset.Done'});
  }).catch(noop);

  const openDeleteAccountFlow = () => {
    showPeerPopup('popup-confirmation', {
      titleLangKey: 'Exterayond.DeleteAccount.PopupTitle',
      descriptionLangKey: 'Exterayond.DeleteAccount.PopupDesc',
      buttons: [{
        langKey: 'Exterayond.DeleteAccount.OpenPortal',
        isDanger: true,
        callback: () => {
          safeWindowOpen('https://my.telegram.org/auth?to=deactivate');
        }
      }, {
        langKey: 'Exterayond.DeleteAccount.OpenPrivacy',
        callback: () => {
          const PrivacyTab = hotReloadGuard.tabs.AppPrivacyAndSecurityTab;
          const getInitArgs = (PrivacyTab as unknown as {getInitArgs?: (t: typeof tab) => unknown}).getInitArgs;
          void tab.slider.createTab(PrivacyTab).open(getInitArgs ? getInitArgs(tab) as never : undefined as never);
        }
      }, {
        langKey: 'Cancel',
        isCancel: true
      }]
    });
  };

  const importBackup = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = EXTENSION + ',application/json';
    input.onchange = () => {
      const file = input.files?.[0];
      if(!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        try {
          const content = String(reader.result ?? '');
          const read = etgBackup.readBackup(content);
          if(!read || read.knownCount <= 0) {
            toastNew({langPackKey: 'Exterayond.Backup.NotABackup'});
            return;
          }

          const result = applyExteraBackup(read.root);
          rootScope.dispatchEvent('exterayond_custom_pills_updated');
          // * the report carries the applied count plus the unsupported key
          // * names when the file had Android-only settings (packet 080)
          toastNew(backupImportReport(result));
        } catch(e) {
          // * a malformed body must not fail silently like the two handled
          // * paths above
          toastNew({langPackKey: 'Exterayond.Backup.NotABackup'});
        }
      };
      reader.onerror = () => {
        toastNew({langPackKey: 'Exterayond.Backup.NotABackup'});
      };
      reader.readAsText(file);
    };

    input.click();
  };

  const exportBackup = () => {
    const content = buildExteraBackup(true);
    const blob = new Blob([content], {type: 'application/octet-stream'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = etgBackup.generateBackupName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <Section caption="Exterayond.Ayu.Info">
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondAyuMomentsTab).open()}>
          <Row.Icon icon="history_clear" />
          <Row.Title>{i18n('Exterayond.Ayu')}</Row.Title>
        </Row>
        <Row clickable={() => tab.slider.createTab(hotReloadGuard.tabs.AppExterayondBookmarksTab).open()}>
          <Row.Icon icon="favourites" />
          <Row.Title>{i18n('Exterayond.Bookmarks.Title')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.Ai" caption="Exterayond.Ai.Info">
        <Row clickable={() => import('@components/popups/exterayondAiAssistant').then((m) => m.default())}>
          <Row.Icon icon="ai_star1" />
          <Row.Title>{i18n('Exterayond.Ai.Assistant.Title')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Ai.Enable.Info')}</Row.Subtitle>
        </Row>
        <Row clickable={() => import('@components/popups/exterayondAiSettings').then((m) => m.default())}>
          <Row.Icon icon="settings" />
          <Row.Title>{i18n('Exterayond.Ai.Settings.Title')}</Row.Title>
        </Row>
      </Section>
      <Section name="Exterayond.Ghost" caption="Exterayond.Ghost.Notice">
        {/* GHOST-01 — the master toggle (GhostModeActivity's TypeCheck2 row);
            the counter is Android's "%d/5" essentials-in-ghost-state */}
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={isExterayondGhostModeActive()}
              onChange={toggleGhostMode}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Ghost.Title')}</Row.Title>
          <Row.Subtitle>{`${ghostCount()}/5`}</Row.Subtitle>
        </Row>
        {GHOST_FLAG_KEYS.map((key) => {
          const locked = () => !!exterayondSettings[GHOST_LOCKED_OF[key]];
          return (
            <GhostEssentialRow
              flagKey={key}
              locked={locked()}
              lockDisabled={!locked() && ghostLockedCount() >= 4}
              onToggleLock={() => setExterayondSetting(GHOST_LOCKED_OF[key], !locked())}
            >
              {GHOST_ROW_TITLES[key]}
            </GhostEssentialRow>
          );
        })}
        {/* GHOST-07 — Android's row after the essentials group
            (GhostModeActivity): the checkbox shows the plain value, no
            inversion and no lock — it is not a master-toggle essential */}
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.markReadAfterSend as boolean}
              onChange={(value) => setExterayondSetting('markReadAfterSend', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Ghost.ReadOnInteract')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Ghost.ReadOnInteract.Notice')}</Row.Subtitle>
        </Row>
        {/* GHOST-08..11 — GhostModeActivity's rows after "Read on Interact":
            the two NaConfig send-parameter keys with their notices, then the
            two UI wirings (the burger-menu item and the topbar indicator).
            Plain values, no locks — none of them is a master-toggle essential
            or participates in the "%d/5" count */}
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.silentMessageByDefault as boolean}
              onChange={(value) => setExterayondSetting('silentMessageByDefault', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Ghost.Silent')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Ghost.Silent.Notice')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.ghostScheduledSend as boolean}
              onChange={(value) => setExterayondSetting('ghostScheduledSend', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Ghost.Scheduled')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.Ghost.Scheduled.Notice')}</Row.Subtitle>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.showGhostInDrawer as boolean}
              onChange={(value) => setExterayondSetting('showGhostInDrawer', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Ghost.InDrawer')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.showGhostModeStatus as boolean}
              onChange={(value) => setExterayondSetting('showGhostModeStatus', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.Ghost.Indicator')}</Row.Title>
        </Row>
      </Section>
      {/* OTHER-05 — Android OpenExteraOtherActivity.sensitiveContentRow:
          account-level sensitive content filtering toggle */}
      <Section name="Exterayond.Experimental" caption="PrivacyAndSecurity.SensitiveDesc">
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={sensitiveChecked()}
              disabled={!contentSettings.sensitiveCanChange() || pendingSensitive()}
              onChange={onSensitiveChange}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('PrivacyAndSecurity.SensitiveText')}</Row.Title>
        </Row>
        <Row>
          <Row.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OEOtherLocalPremium}
              onChange={(value) => setExterayondSetting('OEOtherLocalPremium', value)}
            />
          </Row.CheckboxFieldToggle>
          <Row.Title>{i18n('Exterayond.LocalPremium')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.LocalPremium.Info')}</Row.Subtitle>
        </Row>
        <Row clickable={() => import('@components/popups/exterayondLocalPremium').then((m) => m.default())}>
          <Row.Icon icon="premium_badge" />
          <Row.Title>{i18n('Exterayond.LocalPremium.CustomizeTitle')}</Row.Title>
          <Row.Subtitle>{i18n('Exterayond.LocalPremium.CustomizeSubtitle')}</Row.Subtitle>
        </Row>
      </Section>
      <Section caption="Exterayond.Backup.Info">
        <Row clickable={importBackup}>
          <Row.Icon icon="upload" />
          <Row.Title>{i18n('Exterayond.Backup.Import')}</Row.Title>
        </Row>
        <Row clickable={exportBackup}>
          <Row.Icon icon="download" />
          <Row.Title>{i18n('Exterayond.Backup.Export')}</Row.Title>
        </Row>
      </Section>
      <Section caption="Exterayond.Reset.Info">
        <Row clickable={resetSettings}>
          <Row.Icon icon="delete" />
          <Row.Title>{i18n('Exterayond.Reset')}</Row.Title>
        </Row>
      </Section>
      <Section caption="Exterayond.DeleteAccount.Info">
        <Row clickable={openDeleteAccountFlow}>
          <Row.Icon icon="deleteuser" />
          <Row.Title><span class="danger">{i18n('Exterayond.DeleteAccount')}</span></Row.Title>
        </Row>
      </Section>
    </>
  );
};

export default ExterayondOther;
