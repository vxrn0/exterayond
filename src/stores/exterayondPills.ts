import {exterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';
import type {ExterayondSettings} from '@stores/exterayondSettings';
import type {LangPackKey} from '@lib/langPack';
import {
  CUSTOM_PILL_ID_MAX,
  CUSTOM_PILL_ID_MIN,
  loadCustomPills,
  type CustomPillDefinition
} from '@lib/exterayondCustomPills';

/**
 * The pill stack (PILLS-01..12) — Android `app/exteraless/pillstack/`, the
 * exteraGram port: a strip of widgets living in the chat list's search field,
 * one visible at a time, switched by a vertical swipe. This module owns the
 * layout contract; the strip itself lives in `@components/sidebarLeft/pillStack`.
 *
 * The ids are `PillType.java` verbatim (exteraGram's numbering, so an
 * `.extera` layout string reads the same); the layout strings are the
 * `PillStackConfig` keys (`OEPillActivePills`, default `DEFAULT_ACTIVE` =
 * "5,6" — the pills that need no network — and `OEPillHiddenPills`, default
 * empty). Android's registry is open and hardware-bound pills register on
 * Android only; the web registry carries the pills this client can really
 * back, and the strip renders only registered ids — the same rule Android's
 * `sanitizePills` applies to its own registry. Unregistered ids stay in the
 * stored strings (Android's dormant pills), so enabling one later restores it.
 */

/** Android `PillType.java` verbatim. */
export const PILL_IDS = {
  WEATHER: 1,
  GRAM: 2,
  BTC: 3,
  USD: 4,
  CACHE: 5,
  PROXY: 6,
  GHOST: 7,
  RAM: 8,
  CPU: 9,
  NET_SPEED: 10,
  DC_PING: 11,
  GOLD: 12,
  ETH: 13,
  EUR: 14,
  LAST_SEEN: 15
} as const;

/** Android `PillStackConfig.DEFAULT_ACTIVE` — the pills that need no network. */
export const PILL_DEFAULT_ACTIVE = '5,6';

/** The pills a web registration can really render today. */
export type WebPillKind = 'cache' | 'ghost' | 'lastSeen' | 'dcPing' | 'weather' | 'usd' | 'eur' | 'btc' | 'eth' | 'gram' | 'gold' | 'custom';

export type WebPillRegistration = {
  id: number,
  kind: WebPillKind,
  /** The pill's display name — Android registers `LocaleController.getString(...)` per pill. */
  nameKey: LangPackKey,
  /** Plain label for user-defined custom pills (`10000..10999`). */
  label?: string,
  customPill?: CustomPillDefinition
};

/**
 * The web registry, the analog of `PillRegistry`'s default registrations.
 * Hardware-bound OS counters (RAM/CPU/NET_SPEED) and proxy stay unregistered.
 */
export const WEB_PILL_REGISTRY: readonly WebPillRegistration[] = [
  // * Android registers the cache pill under R.string.StorageUsage
  {id: PILL_IDS.CACHE, kind: 'cache', nameKey: 'Exterayond.PillStack.CacheName'},
  // * Android registers the ghost pill under R.string.GhostMode (PILLS-08)
  {id: PILL_IDS.GHOST, kind: 'ghost', nameKey: 'Exterayond.Ghost.Title'},
  // * Android registers the last-seen pill under PillType.LAST_SEEN (PILLS-09)
  {id: PILL_IDS.LAST_SEEN, kind: 'lastSeen', nameKey: 'Exterayond.PillStack.LastSeenName'},
  // * DC Ping RTT pill (PILLS-10)
  {id: PILL_IDS.DC_PING, kind: 'dcPing', nameKey: 'Exterayond.PillStack.DcPingName'},
  // * Weather pill (PILLS-05, opt-in Open-Meteo)
  {id: PILL_IDS.WEATHER, kind: 'weather', nameKey: 'Exterayond.PillStack.WeatherName'},
  // * Currency & Crypto pills (PILLS-11, opt-in Frankfurter/CoinGecko)
  {id: PILL_IDS.USD, kind: 'usd', nameKey: 'Exterayond.PillStack.UsdName'},
  {id: PILL_IDS.EUR, kind: 'eur', nameKey: 'Exterayond.PillStack.EurName'},
  {id: PILL_IDS.BTC, kind: 'btc', nameKey: 'Exterayond.PillStack.BtcName'},
  {id: PILL_IDS.ETH, kind: 'eth', nameKey: 'Exterayond.PillStack.EthName'},
  {id: PILL_IDS.GRAM, kind: 'gram', nameKey: 'Exterayond.PillStack.GramName'},
  {id: PILL_IDS.GOLD, kind: 'gold', nameKey: 'Exterayond.PillStack.GoldName'}
];

export const getRegisteredPill = (id: number): WebPillRegistration | undefined => {
  const builtin = WEB_PILL_REGISTRY.find((pill) => pill.id === id);
  if(builtin) return builtin;
  if(id >= CUSTOM_PILL_ID_MIN && id <= CUSTOM_PILL_ID_MAX) {
    const custom = loadCustomPills().find((pill) => pill.id === id);
    if(custom) {
      return {
        id: custom.id,
        kind: 'custom',
        nameKey: 'Exterayond.PillStack',
        label: custom.name,
        customPill: custom
      };
    }
  }
  return undefined;
};

/** Android `PillStackConfig.parseList`: comma ints, trimmed, distinct, blanks skipped. */
export const parsePillIds = (value: string | undefined): number[] => {
  if(!value || !value.trim()) return [];
  const out: number[] = [];
  for(const part of value.split(',')) {
    const trimmed = part.trim();
    if(!trimmed) continue;
    const id = Number(trimmed);
    if(!Number.isInteger(id) || out.includes(id)) continue;
    out.push(id);
  }

  return out;
};

/** Android `PillStackConfig.serializeList`. */
export const serializePillIds = (ids: number[]): string => ids.join(',');

export type PillLayout = {
  /** The live active list in display order (Android `getActivePills`). */
  active: number[],
  /** The hidden list (Android `getHiddenPills`; an id in both reads active). */
  hidden: number[]
};

/**
 * Android `loadConfig`'s read side: parse both strings, an id listed as both
 * hidden and active reads active.
 */
export const resolvePillLayout = (
  settings: Pick<ExterayondSettings, 'OEPillActivePills' | 'OEPillHiddenPills'> = exterayondSettings
): PillLayout => {
  const active = parsePillIds(settings.OEPillActivePills);
  const hidden = parsePillIds(settings.OEPillHiddenPills).filter((id) => !active.includes(id));
  return {active, hidden};
};

export const isRegisteredPill = (id: number): boolean => !!getRegisteredPill(id);

/**
 * The strip's ids: Android renders `getActivePills()` through
 * `PillRegistry.createPill`, which returns null for an unregistered id —
 * the same filter here.
 */
export const getVisiblePillIds = (
  settings: Pick<ExterayondSettings, 'OEPillActivePills' | 'OEPillHiddenPills'> = exterayondSettings
): number[] => resolvePillLayout(settings).active.filter(isRegisteredPill);

/**
 * The hub screen's groups (Android `PillStackSettingsActivity.updateRows`
 * reads the same layout through `sanitizePills`, which drops ids the registry
 * does not know and appends newly registered ids to hidden): registered pills
 * only, active first in display order.
 */
export const getHubPillGroups = (
  settings: Pick<ExterayondSettings, 'OEPillActivePills' | 'OEPillHiddenPills'> = exterayondSettings
): PillLayout => {
  const layout = resolvePillLayout(settings);
  const active = layout.active.filter(isRegisteredPill);
  const hidden = layout.hidden.filter(isRegisteredPill);
  for(const pill of WEB_PILL_REGISTRY) {
    if(!active.includes(pill.id) && !hidden.includes(pill.id)) {
      hidden.push(pill.id);
    }
  }
  for(const custom of loadCustomPills()) {
    if(!active.includes(custom.id) && !hidden.includes(custom.id)) {
      hidden.push(custom.id);
    }
  }
  return {active, hidden};
};

const persistPillLayout = (active: number[], hidden: number[]) => {
  setExterayondSetting('OEPillActivePills', serializePillIds(active));
  setExterayondSetting('OEPillHiddenPills', serializePillIds(hidden));
};

/** Android `PillStackConfig.setPillActive`: out of both lists, into the target. */
export const setPillActive = (id: number, active: boolean) => {
  const layout = resolvePillLayout();
  const nextActive = layout.active.filter((known) => known !== id);
  const nextHidden = layout.hidden.filter((known) => known !== id);
  (active ? nextActive : nextHidden).push(id);
  persistPillLayout(nextActive, nextHidden);
};

/** Moves a registered active pill one slot up or down while preserving dormant unregistered IDs. */
export const movePill = (id: number, direction: 'up' | 'down') => {
  const layout = resolvePillLayout();
  const active = [...layout.active];
  const displayed = active
    .map((pillId, fullIndex) => ({pillId, fullIndex}))
    .filter(({pillId}) => isRegisteredPill(pillId));
  const entryIndex = displayed.findIndex(({pillId}) => pillId === id);
  const targetIndex = direction === 'up' ? entryIndex - 1 : entryIndex + 1;
  if(entryIndex < 0 || targetIndex < 0 || targetIndex >= displayed.length) return;

  const fromFull = displayed[entryIndex].fullIndex;
  const toFull = displayed[targetIndex].fullIndex;
  active.splice(fromFull, 1);
  active.splice(toFull, 0, id);
  persistPillLayout(active, layout.hidden);
};

/** Reorders an active pill onto the slot of another active pill while preserving dormant IDs. */
export const reorderActivePill = (fromId: number, toId: number) => {
  if(fromId === toId) return;
  const layout = resolvePillLayout();
  const active = [...layout.active];
  const fromIdx = active.indexOf(fromId);
  const toIdx = active.indexOf(toId);
  if(fromIdx < 0 || toIdx < 0) return;

  active.splice(fromIdx, 1);
  active.splice(toIdx, 0, fromId);
  persistPillLayout(active, layout.hidden);
};

/** Android `PillStackConfig.resetLayout`: the default active list, nothing hidden. */
export const resetPillLayout = () => persistPillLayout(parsePillIds(PILL_DEFAULT_ACTIVE), []);

/**
 * The switch decision (PILLS-03/04, `PillStackView.animateToNextPill`):
 * direction 1 = the next pill (a swipe/wheel up), -1 = the previous one.
 * With `OEPillInfiniteScrolling` the strip wraps around; without it the index
 * clamps at the edge — the strip shows the same pill, Android's pull-and-
 * resist (a position animation, not a switch).
 */
export const nextPillIndex = (current: number, count: number, direction: 1 | -1, infinite: boolean): number => {
  if(count <= 0) return 0;
  let next = current + direction;
  if(infinite) {
    if(next >= count) next = 0;
    if(next < 0) next = count - 1;
  } else {
    next = Math.max(0, Math.min(next, count - 1));
  }

  return next;
};
