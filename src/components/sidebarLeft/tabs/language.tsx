import {createMemo, createSignal, For, onMount, Show} from 'solid-js';
import anchorCallback from '@helpers/dom/anchorCallback';
import {randomLong} from '@helpers/random';
import {LangPackLanguage} from '@layer';
import I18n, {i18n, join} from '@lib/langPack';
import rootScope from '@lib/rootScope';
import usePremium from '@stores/premium';
import {pickLanguage} from '@components/chat/translation';
import CheckboxFieldTsx from '@components/checkboxFieldTsx';
import ExterayondSelectRow from '@components/exterayondSelectRow';
import RadioFieldTsx from '@components/radioFieldTsx';
import RowTsx from '@components/rowTsx';
import Section from '@components/section';
import {toastNew} from '@components/toast';
import {useAppSettings} from '@stores/appSettings';
import {useExterayondSettings} from '@stores/exterayondSettings';
import {useSuperTab} from '@components/solidJsTabs/superTabProvider';
import {usePromiseCollector} from '@components/solidJsTabs/promiseCollector';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import getDoNotTranslateLanguages from '@helpers/getDoNotTranslateLanguages';
import {
  TRANSLATION_PROVIDER_IDS,
  TRANSLATION_PROVIDERS,
  clearTranslatorCache,
  getDeepLApiKey,
  setDeepLApiKey
} from '@lib/exterayondTranslator';

// ─────────────────────────────────────────────────────────────────────────────
// Section 1 — translation toggles + "Do not translate" picker
// ─────────────────────────────────────────────────────────────────────────────

const TranslateSection = () => {
  const [appSettings, setAppSettings] = useAppSettings();
  const isPremium = usePremium();

  const doNotTranslate = createMemo(() => getDoNotTranslateLanguages(appSettings.translations.doNotTranslate));

  return (
    <Section
      name="TranslateMessages"
      caption={isPremium() ? 'Translation.DoNotShow' : 'Language.TranslateMessages.Channel.Premium'}
      captionArgs={[anchorCallback(() => {
        hotReloadGuard.showPremiumPopup({feature: 'translations'});
      })]}
    >
      <RowTsx>
        <RowTsx.CheckboxFieldToggle>
          <CheckboxFieldTsx
            checked={appSettings.translations.showInMenu}
            toggle
            onChange={(checked) => {
              setAppSettings('translations', 'showInMenu', checked);
            }}
          />
        </RowTsx.CheckboxFieldToggle>
        <RowTsx.Title>{i18n('ShowTranslateButton')}</RowTsx.Title>
      </RowTsx>
      <RowTsx
        fakeDisabled={!isPremium()}
        clickable={!isPremium() ? (e) => {
          e.preventDefault();
          hotReloadGuard.showPremiumPopup({feature: 'translations'});
        } : undefined}
      >
        <RowTsx.CheckboxFieldToggle>
          <CheckboxFieldTsx
            checked={appSettings.translations.enabled}
            toggle
            onChange={(checked) => {
              setAppSettings('translations', 'enabled', checked);
            }}
          />
        </RowTsx.CheckboxFieldToggle>
        <RowTsx.Title>{i18n('ShowTranslateChatButton')}</RowTsx.Title>
      </RowTsx>
      {/* the list the Translate button reads too (tdesktop shows it while either is on) */}
      {(appSettings.translations.showInMenu || appSettings.translations.enabled) && (<RowTsx
        clickable={async() => {
          const languages = await pickLanguage(true, doNotTranslate());
          setAppSettings('translations', 'doNotTranslate', languages);
        }}
      >
        <RowTsx.Title
          titleRight={doNotTranslate().length < 3 ?
            join(doNotTranslate().map((lang) => i18n(`Language.${lang}`)), false) :
            i18n('Languages', [doNotTranslate().length])
          }
          titleRightSecondary
        >{i18n('DoNotTranslate')}</RowTsx.Title>
      </RowTsx>)}
    </Section>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Section 2 — language radio list. The fetch is collected into the tab's
// promise collector so opening waits for the list (avoids showing an empty
// section that suddenly fills with 50+ rows). On repeat opens
// `appLangPackManager.getLanguages` answers from its cache, so no real wait.
// ─────────────────────────────────────────────────────────────────────────────

const LanguageListSection = () => {
  const promiseCollector = usePromiseCollector();
  const [languages, setLanguages] = createSignal<LangPackLanguage[]>([]);
  const [selectedLanguage, setSelectedLanguage] = createSignal<string>();
  const radioName = randomLong();
  let webLangCodes: string[] = [];

  promiseCollector.collect((async() => {
    const langs1 = await rootScope.managers.appLangPackManager.getLanguages('web');
    // macos langpack disabled in legacy tab — kept the structure for parity
    const langs2: LangPackLanguage[] = [];

    const rendered = new Set<string>();
    webLangCodes = langs1.map((language) => language.lang_code);
    setLanguages(langs1.concat(langs2).filter((language) => {
      if(rendered.has(language.lang_code)) return false;
      rendered.add(language.lang_code);
      return true;
    }));

    // * the language asked for last, its pack maybe still on its way: the list shows it, and leaves it the one asked
    // * for - reading the kept pack (getCacheLangPackAndApply) would ask for the kept language again, and the pick
    // * would be dropped as its pack came
    const langCode = I18n.getLastRequestedLangCode();
    if(!rendered.has(langCode)) {
      console.error('no language row', langCode);
      return;
    }

    setSelectedLanguage(langCode);
  })());

  return (
    <Section>
      <form>
        <For each={languages()}>{(language) => (
          <RowTsx>
            <RowTsx.RadioField>
              <RadioFieldTsx
                class="disable-hover"
                checked={selectedLanguage() === language.lang_code}
                name={radioName}
                value={language.lang_code}
                onChange={(checked) => {
                  if(!checked) return;
                  setSelectedLanguage(language.lang_code);
                  I18n.getLangPackAndApply(language.lang_code, webLangCodes.includes(language.lang_code));
                }}
              />
            </RowTsx.RadioField>
            <RowTsx.Title>{language.name}</RowTsx.Title>
            <RowTsx.Subtitle>{language.native_name}</RowTsx.Subtitle>
          </RowTsx>
        )}</For>
      </form>
    </Section>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Section 1b — exterayond Custom Translator (`TRANS-01..18` + TranslateBeforeSend)
// ─────────────────────────────────────────────────────────────────────────────

const CustomTranslatorSection = () => {
  const [exterayondSettings, setExterayondSetting] = useExterayondSettings();
  const [deepLKey, setDeepLKeySignal] = createSignal(getDeepLApiKey());

  return (
    <Section name="Exterayond.Translator.Title" caption="Exterayond.Translator.Info">
      <ExterayondSelectRow
        title="Exterayond.Translator.Provider"
        value={exterayondSettings.OETransProvider}
        options={TRANSLATION_PROVIDERS.map((p) => ({value: p.id, label: p.labelKey}))}
        onChange={(value) => {
          setExterayondSetting('OETransProvider', Number(value));
          clearTranslatorCache();
        }}
      />
      <Show when={exterayondSettings.OETransProvider === TRANSLATION_PROVIDER_IDS.DEEPL}>
        <RowTsx>
          <RowTsx.Title>{i18n('Exterayond.Translator.DeepLKey')}</RowTsx.Title>
          <RowTsx.Subtitle>
            <input
              type="password"
              class="input-field-input"
              value={deepLKey()}
              onInput={(e) => {
                const next = e.currentTarget.value;
                setDeepLKeySignal(next);
                setDeepLApiKey(next);
                clearTranslatorCache();
              }}
            />
          </RowTsx.Subtitle>
        </RowTsx>
        <RowTsx>
          <RowTsx.CheckboxFieldToggle>
            <CheckboxFieldTsx
              toggle
              checked={exterayondSettings.OETransDeepLUseFreeApi}
              onChange={(checked) => setExterayondSetting('OETransDeepLUseFreeApi', checked)}
            />
          </RowTsx.CheckboxFieldToggle>
          <RowTsx.Title>{i18n('Exterayond.Translator.DeepLFree')}</RowTsx.Title>
        </RowTsx>
      </Show>
      <RowTsx>
        <RowTsx.Title>{i18n('Exterayond.Translator.TargetLang')}</RowTsx.Title>
        <RowTsx.Subtitle>
          <input
            type="text"
            class="input-field-input"
            placeholder={I18n.format('Exterayond.Translator.TargetLang.Placeholder', true) as string}
            value={exterayondSettings.OETransTargetLang}
            onInput={(e) => {
              setExterayondSetting('OETransTargetLang', e.currentTarget.value.trim().toLowerCase());
              clearTranslatorCache();
            }}
          />
        </RowTsx.Subtitle>
      </RowTsx>
      <RowTsx>
        <RowTsx.Title>{i18n('Exterayond.Translator.DoNotTranslate')}</RowTsx.Title>
        <RowTsx.Subtitle>
          <input
            type="text"
            class="input-field-input"
            placeholder={I18n.format('Exterayond.Translator.DoNotTranslate.Placeholder', true) as string}
            value={exterayondSettings.OETransDoNotTranslate}
            onInput={(e) => setExterayondSetting('OETransDoNotTranslate', e.currentTarget.value)}
          />
        </RowTsx.Subtitle>
      </RowTsx>
      <RowTsx>
        <RowTsx.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.OETransKeepOriginal}
            onChange={(checked) => setExterayondSetting('OETransKeepOriginal', checked)}
          />
        </RowTsx.CheckboxFieldToggle>
        <RowTsx.Title>{i18n('Exterayond.Translator.KeepOriginal')}</RowTsx.Title>
      </RowTsx>
      <RowTsx>
        <RowTsx.CheckboxFieldToggle>
          <CheckboxFieldTsx
            toggle
            checked={exterayondSettings.OETransBeforeSendEnabled}
            onChange={(checked) => setExterayondSetting('OETransBeforeSendEnabled', checked)}
          />
        </RowTsx.CheckboxFieldToggle>
        <RowTsx.Title>{i18n('Exterayond.Translator.BeforeSend')}</RowTsx.Title>
        <RowTsx.Subtitle>{i18n('Exterayond.Translator.BeforeSend.Info')}</RowTsx.Subtitle>
      </RowTsx>
      <Show when={exterayondSettings.OETransBeforeSendEnabled}>
        <RowTsx>
          <RowTsx.Title>{i18n('Exterayond.Translator.BeforeSendLang')}</RowTsx.Title>
          <RowTsx.Subtitle>
            <input
              type="text"
              class="input-field-input"
              placeholder="en"
              value={exterayondSettings.OETransBeforeSendLang}
              onInput={(e) => setExterayondSetting('OETransBeforeSendLang', e.currentTarget.value.trim().toLowerCase())}
            />
          </RowTsx.Subtitle>
        </RowTsx>
      </Show>
      <RowTsx clickable={() => {
        clearTranslatorCache();
        toastNew({langPackKey: 'Exterayond.Translator.CacheCleared'});
      }}>
        <RowTsx.Icon icon="delete" />
        <RowTsx.Title>{i18n('Exterayond.Translator.ClearCache')}</RowTsx.Title>
      </RowTsx>
    </Section>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Tab root
// ─────────────────────────────────────────────────────────────────────────────

const Language = () => {
  const [tab] = useSuperTab();

  onMount(() => {
    tab.header.classList.add('with-border');
    tab.container.classList.add('language-container');
  });

  return (
    <>
      <TranslateSection />
      <CustomTranslatorSection />
      <LanguageListSection />
    </>
  );
};

export default Language;
