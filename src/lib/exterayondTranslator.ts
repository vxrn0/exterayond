import I18n, {type LangPackKey} from '@lib/langPack';
import {exterayondSettings} from '@stores/exterayondSettings';

/**
 * Custom Translator engine (`TRANS-01..18` + `TranslateBeforeSend`).
 *
 * Pure browser-only multi-provider translator:
 * - `0`: Native Telegram (`appTranslationsManager`)
 * - `1`: Google Translate (public `translate_a/single` GTX endpoint)
 * - `2`: Yandex Translate (browser CORS may vary by environment)
 * - `3`: MyMemory (CORS-friendly free public endpoint, no API key needed)
 * - `4`: DeepL API (Free/Pro endpoint with local-only key)
 * - `5`: Built-in AI Assistant (`exterayondAi.ts` `runAiTransform`)
 *
 * Security contract: the DeepL API key lives strictly in `localStorage` under
 * `exterayond_deepl_api_key` and is never stored in `OE_DEFAULTS`, exported in
 * `.extera` backups, or uploaded to Cloud Sync.
 */

export const DEEPL_API_KEY_STORAGE_KEY = 'exterayond_deepl_api_key';

export const TRANSLATION_PROVIDER_IDS = {
  TELEGRAM: 0,
  GOOGLE: 1,
  YANDEX: 2,
  MYMEMORY: 3,
  DEEPL: 4,
  AI: 5
} as const;

export type TranslationProviderId = (typeof TRANSLATION_PROVIDER_IDS)[keyof typeof TRANSLATION_PROVIDER_IDS];

export interface TranslationProviderMeta {
  id: TranslationProviderId;
  labelKey: LangPackKey;
}

export const TRANSLATION_PROVIDERS: readonly TranslationProviderMeta[] = [
  {id: 0, labelKey: 'Exterayond.Translator.Provider.Telegram'},
  {id: 1, labelKey: 'Exterayond.Translator.Provider.Google'},
  {id: 2, labelKey: 'Exterayond.Translator.Provider.Yandex'},
  {id: 3, labelKey: 'Exterayond.Translator.Provider.MyMemory'},
  {id: 4, labelKey: 'Exterayond.Translator.Provider.DeepL'},
  {id: 5, labelKey: 'Exterayond.Translator.Provider.AI'}
];

export const getDeepLApiKey = (): string => {
  try {
    return globalThis.localStorage?.getItem(DEEPL_API_KEY_STORAGE_KEY) ?? '';
  } catch{
    return '';
  }
};

export const setDeepLApiKey = (apiKey: string): void => {
  try {
    const trimmed = apiKey.trim();
    if(trimmed) globalThis.localStorage?.setItem(DEEPL_API_KEY_STORAGE_KEY, trimmed);
    else globalThis.localStorage?.removeItem(DEEPL_API_KEY_STORAGE_KEY);
  } catch{}
};

const MAX_CACHE_ENTRIES = 500;
const translationCache = new Map<string, string>();

const setCached = (key: string, value: string) => {
  if(translationCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = translationCache.keys().next().value;
    if(firstKey !== undefined) translationCache.delete(firstKey);
  }
  translationCache.set(key, value);
};

export const clearTranslatorCache = (): void => {
  translationCache.clear();
};

export const shouldUseCustomProvider = (): boolean =>
  exterayondSettings.OETransProvider !== TRANSLATION_PROVIDER_IDS.TELEGRAM;

export const getEffectiveTargetLang = (requestedLang?: string): string => {
  const configured = exterayondSettings.OETransTargetLang.trim().toLowerCase();
  if(configured) return configured;
  if(requestedLang && requestedLang.trim()) return requestedLang.trim().toLowerCase();
  return (I18n.getLastRequestedLangCode() || 'en').toLowerCase();
};

export const isLanguageExcluded = (langCode: string): boolean => {
  const normalized = (langCode || '').trim().toLowerCase();
  if(!normalized) return false;
  const base = normalized.split(/[-_]/)[0];
  const raw = exterayondSettings.OETransDoNotTranslate;
  if(!raw) return false;
  for(const part of raw.split(',')) {
    const entry = part.trim().toLowerCase();
    if(entry && (entry === normalized || entry === base)) {
      return true;
    }
  }
  return false;
};

const normalizeLangForProvider = (lang: string): string =>
  (lang || 'en').trim().toLowerCase().split(/[-_]/)[0] || 'en';

const translateGoogle = async(text: string, targetLang: string, sourceLang: string, signal?: AbortSignal): Promise<string> => {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(url, {signal});
  if(!res.ok) throw new Error(`Google Translate HTTP ${res.status}`);
  const data = await res.json();
  if(!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('Unexpected Google Translate response');
  }
  const translated = (data[0] as unknown[])
  .map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : ''))
  .join('');
  if(!translated) throw new Error('Empty Google Translate response');
  return translated;
};

const translateYandex = async(text: string, targetLang: string, sourceLang: string, signal?: AbortSignal): Promise<string> => {
  const langPair = sourceLang === 'auto' ? targetLang : `${sourceLang}-${targetLang}`;
  const url = `https://translate.yandex.net/api/v1/tr.json/translate?srv=android&lang=${encodeURIComponent(langPair)}&text=${encodeURIComponent(text)}`;
  const res = await fetch(url, {method: 'POST', signal});
  if(!res.ok) throw new Error(`Yandex Translate HTTP ${res.status}`);
  const data = await res.json() as {text?: string[]};
  const translated = data?.text?.join('\n');
  if(!translated) throw new Error('Empty Yandex Translate response');
  return translated;
};

const translateMyMemory = async(text: string, targetLang: string, sourceLang: string, signal?: AbortSignal): Promise<string> => {
  const sl = sourceLang === 'auto' ? 'autodetect' : normalizeLangForProvider(sourceLang);
  const tl = normalizeLangForProvider(targetLang);
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(`${sl}|${tl}`)}`;
  const res = await fetch(url, {signal});
  if(!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = await res.json() as {responseData?: {translatedText?: string}};
  const translated = data?.responseData?.translatedText;
  if(!translated) throw new Error('Empty MyMemory response');
  return translated;
};

const translateDeepL = async(text: string, targetLang: string, sourceLang: string, signal?: AbortSignal): Promise<string> => {
  const apiKey = getDeepLApiKey();
  if(!apiKey) {
    throw new Error('DeepL API key is not configured');
  }
  const host = exterayondSettings.OETransDeepLUseFreeApi ?
    'https://api-free.deepl.com' :
    'https://api.deepl.com';
  const body = new URLSearchParams();
  body.set('text', text);
  body.set('target_lang', normalizeLangForProvider(targetLang).toUpperCase());
  if(sourceLang !== 'auto') {
    body.set('source_lang', normalizeLangForProvider(sourceLang).toUpperCase());
  }
  const res = await fetch(`${host}/v2/translate`, {
    method: 'POST',
    headers: {
      'Authorization': `DeepL-Auth-Key ${apiKey}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString(),
    signal
  });
  if(!res.ok) throw new Error(`DeepL HTTP ${res.status}`);
  const data = await res.json() as {translations?: {text?: string}[]};
  const translated = data?.translations?.[0]?.text;
  if(!translated) throw new Error('Empty DeepL response');
  return translated;
};

const translateAi = async(text: string, targetLang: string, signal?: AbortSignal): Promise<string> => {
  const {runAiTransform} = await import('@lib/exterayondAi');
  return runAiTransform('translate', text, targetLang, undefined, undefined, signal);
};

export interface CustomTranslateOptions {
  sourceLang?: string;
  provider?: number;
  signal?: AbortSignal;
}

export const translateWithCustomProvider = async(
  text: string,
  requestedTargetLang?: string,
  options: CustomTranslateOptions = {}
): Promise<string> => {
  const input = text.trim();
  if(!input) return text;

  const provider = options.provider ?? exterayondSettings.OETransProvider;
  const targetLang = getEffectiveTargetLang(requestedTargetLang);
  const sourceLang = options.sourceLang || 'auto';
  const cacheKey = `${provider}:${sourceLang}:${targetLang}:${input}`;
  const cached = translationCache.get(cacheKey);
  if(cached !== undefined) return cached;

  let result: string;
  switch(provider) {
    case TRANSLATION_PROVIDER_IDS.GOOGLE:
      result = await translateGoogle(input, targetLang, sourceLang, options.signal);
      break;
    case TRANSLATION_PROVIDER_IDS.YANDEX:
      result = await translateYandex(input, targetLang, sourceLang, options.signal);
      break;
    case TRANSLATION_PROVIDER_IDS.MYMEMORY:
      result = await translateMyMemory(input, targetLang, sourceLang, options.signal);
      break;
    case TRANSLATION_PROVIDER_IDS.DEEPL:
      result = await translateDeepL(input, targetLang, sourceLang, options.signal);
      break;
    case TRANSLATION_PROVIDER_IDS.AI:
      result = await translateAi(input, targetLang, options.signal);
      break;
    default:
      throw new Error('Native Telegram translation requested');
  }

  setCached(cacheKey, result);
  return result;
};

const hasTranslatableLetters = (text: string): boolean => /\p{L}/u.test(text);

const isCommandOrUrlOnly = (text: string): boolean => {
  const trimmed = text.trim();
  if(!trimmed) return true;
  if(trimmed.startsWith('/') && !trimmed.includes(' ')) return true;
  if(/^https?:\/\/\S+$/i.test(trimmed)) return true;
  return !hasTranslatableLetters(trimmed);
};

export const translateBeforeSend = async(text: string, signal?: AbortSignal): Promise<string> => {
  if(!exterayondSettings.OETransBeforeSendEnabled) return text;
  if(isCommandOrUrlOnly(text)) return text;
  const targetLang = (exterayondSettings.OETransBeforeSendLang || 'en').trim().toLowerCase();
  if(!targetLang) return text;
  const provider = exterayondSettings.OETransProvider === TRANSLATION_PROVIDER_IDS.TELEGRAM ?
    TRANSLATION_PROVIDER_IDS.GOOGLE :
    exterayondSettings.OETransProvider;
  return translateWithCustomProvider(text, targetLang, {provider, signal});
};
