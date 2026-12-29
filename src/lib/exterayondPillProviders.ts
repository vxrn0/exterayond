import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import rootScope from '@lib/rootScope';
import {exterayondSettings} from '@stores/exterayondSettings';

/**
 * External & runtime data providers for Pill Stack (`PILLS-05, 10, 11`) and
 * inline currency conversion (`CHAT-18`).
 *
 * External HTTP fetches (Open-Meteo, Frankfurter, CoinGecko) are strictly
 * gated behind the explicit opt-in `OEPillExternalDataEnabled` setting.
 */

export interface DcPingResult {
  dcId: number | null;
  rttMs: number;
  source: 'mtproto' | 'http';
  timestamp: number;
}

export interface WeatherResult {
  city: string;
  temperature: number;
  unit: 'C' | 'F';
  weatherCode: number;
  timestamp: number;
}

export interface ExchangeRatesResult {
  /** Units of currency per 1 USD (e.g. `EUR: 0.92`, `BTC: 0.000011`). */
  perUsd: Record<string, number>;
  /** USD price per 1 unit (e.g. `BTC: 95000`, `GRAM: 5.5`). */
  usdPerUnit: Record<string, number>;
  isLive: boolean;
  timestamp: number;
}

export const PILL_TARGET_CURRENCIES = ['USD', 'EUR', 'GBP', 'RUB', 'KZT', 'UAH', 'TRY', 'JPY', 'CNY', 'CHF'] as const;
export type PillTargetCurrency = typeof PILL_TARGET_CURRENCIES[number];

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  RUB: '₽',
  KZT: '₸',
  UAH: '₴',
  TRY: '₺',
  JPY: '¥',
  CNY: '¥',
  CHF: 'CHF '
};

/** Static offline/default reference prices (USD per 1 unit of currency). */
export const FALLBACK_USD_PRICES: Record<string, number> = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  RUB: 0.0108,
  JPY: 0.0066,
  CNY: 0.138,
  UAH: 0.024,
  KZT: 0.002,
  TRY: 0.029,
  CHF: 1.13,
  CAD: 0.72,
  AUD: 0.65,
  BTC: 95000,
  ETH: 3400,
  TON: 5.5,
  GRAM: 0.003,
  GOLD: 2650
};

const DC_PING_CACHE_MS = 30 * 1000;
const WEATHER_CACHE_MS = 15 * 60 * 1000;
const RATES_CACHE_MS = 15 * 60 * 1000;
const FETCH_TIMEOUT_MS = 6000;

let cachedDcPing: DcPingResult | undefined;
let cachedWeather: {key: string; data: WeatherResult} | undefined;
let cachedRates: ExchangeRatesResult | undefined;

const fetchJsonWithTimeout = async<T>(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<T> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {signal: controller.signal, cache: 'no-store'});
    if(!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json() as T;
  } finally {
    clearTimeout(timer);
  }
};

const buildRatesResult = (usdPerUnit: Record<string, number>, isLive: boolean): ExchangeRatesResult => {
  const perUsd: Record<string, number> = {};
  for(const [code, usdPrice] of Object.entries(usdPerUnit)) {
    if(Number.isFinite(usdPrice) && usdPrice > 0) {
      perUsd[code] = 1 / usdPrice;
    }
  }
  return {perUsd, usdPerUnit, isLive, timestamp: Date.now()};
};

/** Returns the latest cached exchange rates, or the static offline fallback table. */
export const getCachedExchangeRates = (): ExchangeRatesResult => {
  if(cachedRates && exterayondSettings.OEPillExternalDataEnabled) {
    return cachedRates;
  }
  return buildRatesResult({...FALLBACK_USD_PRICES}, false);
};

/**
 * Converts `amount` from `fromCode` to `toCode` using cached live rates if
 * opt-in is enabled and fresh, otherwise using the static fallback table.
 */
export const convertCurrency = (
  amount: number,
  fromCode: string,
  toCode: string
): {value: number; isLive: boolean} | null => {
  if(!Number.isFinite(amount)) return null;
  const from = fromCode.toUpperCase();
  const to = toCode.toUpperCase();
  const rates = getCachedExchangeRates();
  const fromUsd = rates.usdPerUnit[from];
  const toUsd = rates.usdPerUnit[to];
  if(!fromUsd || !toUsd) return null;
  return {
    value: (amount * fromUsd) / toUsd,
    isLive: rates.isLive
  };
};

/**
 * Measures real DC round-trip latency via `help.getNearestDc` when managers
 * are available, with a same-origin HEAD fallback. Cached for 30s.
 * Never throws when offline.
 */
export const measureDcPing = async(force = false): Promise<DcPingResult | null> => {
  if(!force && cachedDcPing && Date.now() - cachedDcPing.timestamp < DC_PING_CACHE_MS) {
    return cachedDcPing;
  }

  try {
    if(rootScope.managers) {
      const managers = bindManagersToSession(rootScope.managers);
      const start = performance.now();
      const nearest = await managers.apiManager.invokeApi('help.getNearestDc') as {nearest_dc?: number; this_dc?: number};
      const rttMs = Math.max(1, Math.round(performance.now() - start));
      cachedDcPing = {
        dcId: nearest?.this_dc ?? nearest?.nearest_dc ?? null,
        rttMs,
        source: 'mtproto',
        timestamp: Date.now()
      };
      return cachedDcPing;
    }
  } catch{
    // Fall through to lightweight HTTP RTT probe.
  }

  try {
    const start = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      await fetch(`${location.origin}/?oe_ping=${Date.now()}`, {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal
      });
    } finally {
      clearTimeout(timer);
    }
    const rttMs = Math.max(1, Math.round(performance.now() - start));
    cachedDcPing = {
      dcId: null,
      rttMs,
      source: 'http',
      timestamp: Date.now()
    };
    return cachedDcPing;
  } catch{
    return null;
  }
};

/**
 * Fetches current weather from Open-Meteo (geocoding + forecast) when
 * `OEPillExternalDataEnabled` is true and a city name is configured.
 * Cached for 15 minutes per city/unit.
 */
export const fetchWeather = async(force = false): Promise<WeatherResult | null> => {
  if(!exterayondSettings.OEPillExternalDataEnabled) return null;
  const city = exterayondSettings.OEPillWeatherCity.trim();
  if(!city) return null;
  const unit: 'C' | 'F' = exterayondSettings.OEPillWeatherUnit === 1 ? 'F' : 'C';
  const cacheKey = `${city.toLowerCase()}:${unit}`;
  if(!force && cachedWeather && cachedWeather.key === cacheKey && Date.now() - cachedWeather.data.timestamp < WEATHER_CACHE_MS) {
    return cachedWeather.data;
  }

  try {
    const geo = await fetchJsonWithTimeout<{results?: Array<{latitude: number; longitude: number; name: string}>}>(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
    );
    const place = geo.results?.[0];
    if(!place) return null;

    const tempUnitParam = unit === 'F' ? 'fahrenheit' : 'celsius';
    const forecast = await fetchJsonWithTimeout<{current?: {temperature_2m?: number; weather_code?: number}}>(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,weather_code&temperature_unit=${tempUnitParam}`
    );
    const temp = forecast.current?.temperature_2m;
    if(typeof temp !== 'number' || !Number.isFinite(temp)) return null;

    const result: WeatherResult = {
      city: place.name || city,
      temperature: Math.round(temp),
      unit,
      weatherCode: forecast.current?.weather_code ?? 0,
      timestamp: Date.now()
    };
    cachedWeather = {key: cacheKey, data: result};
    return result;
  } catch{
    return null;
  }
};

/**
 * Fetches live fiat (Frankfurter) and crypto (CoinGecko) rates when
 * `OEPillExternalDataEnabled` is true. Cached for 15 minutes.
 */
export const fetchExchangeRates = async(force = false): Promise<ExchangeRatesResult> => {
  if(!exterayondSettings.OEPillExternalDataEnabled) {
    return buildRatesResult({...FALLBACK_USD_PRICES}, false);
  }
  if(!force && cachedRates && Date.now() - cachedRates.timestamp < RATES_CACHE_MS) {
    return cachedRates;
  }

  const usdPerUnit: Record<string, number> = {...FALLBACK_USD_PRICES};
  let anyLive = false;

  const [fiatRes, cryptoRes] = await Promise.allSettled([
    fetchJsonWithTimeout<{rates?: Record<string, number>}>(
      'https://api.frankfurter.app/latest?from=USD&to=EUR,GBP,JPY,CNY,CHF,CAD,AUD,TRY'
    ),
    fetchJsonWithTimeout<Record<string, {usd?: number}>>(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,the-open-network,gram-2,pax-gold&vs_currencies=usd'
    )
  ]);

  if(fiatRes.status === 'fulfilled' && fiatRes.value?.rates) {
    for(const [code, perUsd] of Object.entries(fiatRes.value.rates)) {
      if(typeof perUsd === 'number' && Number.isFinite(perUsd) && perUsd > 0) {
        usdPerUnit[code.toUpperCase()] = 1 / perUsd;
        anyLive = true;
      }
    }
  }

  if(cryptoRes.status === 'fulfilled' && cryptoRes.value) {
    const btc = cryptoRes.value.bitcoin?.usd;
    const eth = cryptoRes.value.ethereum?.usd;
    const ton = cryptoRes.value['the-open-network']?.usd;
    const gram = cryptoRes.value['gram-2']?.usd;
    const gold = cryptoRes.value['pax-gold']?.usd;
    if(typeof btc === 'number' && Number.isFinite(btc) && btc > 0) {
      usdPerUnit.BTC = btc;
      anyLive = true;
    }
    if(typeof eth === 'number' && Number.isFinite(eth) && eth > 0) {
      usdPerUnit.ETH = eth;
      anyLive = true;
    }
    if(typeof ton === 'number' && Number.isFinite(ton) && ton > 0) {
      usdPerUnit.TON = ton;
      anyLive = true;
    }
    if(typeof gram === 'number' && Number.isFinite(gram) && gram > 0) {
      usdPerUnit.GRAM = gram;
      anyLive = true;
    }
    if(typeof gold === 'number' && Number.isFinite(gold) && gold > 0) {
      usdPerUnit.GOLD = gold;
      anyLive = true;
    }
  }

  if(anyLive) {
    cachedRates = buildRatesResult(usdPerUnit, true);
    return cachedRates;
  }

  return cachedRates ?? buildRatesResult({...FALLBACK_USD_PRICES}, false);
};

const TARGET_KEY_MAP = {
  usd: 'OEPillUsdTargetCurrency',
  eur: 'OEPillEurTargetCurrency',
  btc: 'OEPillBtcTargetCurrency',
  eth: 'OEPillEthTargetCurrency',
  gram: 'OEPillGramTargetCurrency',
  gold: 'OEPillGoldTargetCurrency'
} as const;

const DEFAULT_TARGETS = {
  usd: 'EUR',
  eur: 'USD',
  btc: 'USD',
  eth: 'USD',
  gram: 'USD',
  gold: 'USD'
} as const;

/** Formats a currency pill label concisely for the compact pill strip. */
export const formatPillCurrencyValue = (
  kind: 'usd' | 'eur' | 'btc' | 'eth' | 'gram' | 'gold',
  rates: ExchangeRatesResult,
  targetCurrency?: string
): string => {
  const baseCode = kind.toUpperCase();
  const rawTarget = (targetCurrency || exterayondSettings[TARGET_KEY_MAP[kind]] || DEFAULT_TARGETS[kind]).toUpperCase();
  const target = rates.usdPerUnit[rawTarget] ? rawTarget : DEFAULT_TARGETS[kind];
  const baseUsd = rates.usdPerUnit[baseCode];
  const targetUsd = rates.usdPerUnit[target];
  if(!baseUsd || !targetUsd) return '—';

  const value = baseUsd / targetUsd;
  const symbol = CURRENCY_SYMBOLS[target] ?? `${target} `;
  if(value >= 10000) {
    return `${symbol}${(value / 1000).toFixed(1)}k`;
  }
  if(value >= 100) {
    return `${symbol}${Math.round(value)}`;
  }
  if(value >= 1) {
    return `${symbol}${value.toFixed(2)}`;
  }
  return `${symbol}${value.toFixed(4)}`;
};
