import {createGhostIcon} from '@components/exterayondGhostIcon';
import Icon from '@components/icon';
import type InputSearch from '@components/inputSearch';
import getUserStatusString from '@components/wrappers/getUserStatusString';
import {attachClickEvent} from '@helpers/dom/clickEvent';
import {formatTime} from '@helpers/date';
import type {Middleware} from '@helpers/middleware';
import formatBytes from '@helpers/formatBytes';
import tsNow from '@helpers/tsNow';
import type {User} from '@layer';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import {I18n, i18n} from '@lib/langPack';
import type {LangPackKey} from '@lib/langPack';
import rootScope from '@lib/rootScope';
import {getVisiblePillIds, getRegisteredPill, nextPillIndex} from '@stores/exterayondPills';
import type {WebPillKind, WebPillRegistration} from '@stores/exterayondPills';
import {fetchCustomPillValue} from '@lib/exterayondCustomPills';
import safeWindowOpen from '@helpers/dom/safeWindowOpen';
import {
  fetchExchangeRates,
  fetchWeather,
  formatPillCurrencyValue,
  measureDcPing
} from '@lib/exterayondPillProviders';
import {
  exterayondSettings,
  isExterayondGhostModeActive,
  setExterayondGhostMode,
  setExterayondSetting
} from '@stores/exterayondSettings';

/**
 * The pill stack strip (PILLS-01..04), ported from Android
 * `pillstack/PillStackController` + `PillStackView`: a line of widgets living
 * at the inline end of the chat list's search field, one visible at a time.
 * While the field holds text the strip hides (Android's `updateVisibility`).
 *
 * The layout (which pills exist) is the `OEPillActivePills` /
 * `OEPillHiddenPills` strings; a hub change reaches this strip through the
 * settings store's live event — Android's `PillStackEvents.layoutChanged`.
 * Switching (PILLS-03) rides the PC equivalents the checklist asks for: the
 * mouse wheel and ArrowUp/ArrowDown on the pill itself (Android's vertical
 * swipe), wrapping per `OEPillInfiniteScrolling` (PILLS-04). The index the
 * strip restores is `OEPillLastActiveId` (`PillStackController.rebuildContents`).
 *
 * The web slot is shared: the stock stories strip folds into the field's
 * inline end as the list scrolls, so the pills yield while stories render in
 * the header (`HideStoriesFromHeader` off).
 */

/** Android `CachePill.getRefreshInterval` (3 minutes). */
const CACHE_REFRESH_INTERVAL = 3 * 60 * 1000;
/** Android `LastSeenPill.getRefreshInterval` (1 minute). */
const LAST_SEEN_REFRESH_INTERVAL = 60 * 1000;
const DC_PING_REFRESH_INTERVAL = 30 * 1000;
const EXTERNAL_REFRESH_INTERVAL = 15 * 60 * 1000;
/** One wheel notch = one switch; a trackpad burst is collapsed. */
const WHEEL_SWITCH_COOLDOWN = 300;

type PillRenderer = {
  dispose?: () => void,
  onClick?: () => void
};

type PillRendererFn = (
  button: HTMLButtonElement,
  valueEl: HTMLElement,
  nameKey: LangPackKey,
  registration: WebPillRegistration
) => PillRenderer;

/** Android `CachePill.onUpdateData`: the client's cached bytes, refreshed on its interval. */
const cachePillRenderer = (button: HTMLButtonElement, valueEl: HTMLElement, nameKey: LangPackKey): PillRenderer => {
  let disposed = false;
  let timer: ReturnType<typeof setInterval> | undefined = undefined;
  let inflight = false;

  const refresh = async() => {
    if(inflight) return;
    inflight = true;
    try {
      const {collectCachedFilesSizes, collectCachedVideoStreamChunksSize} = await import(
        '@components/sidebarLeft/tabs/dataAndStorage/cachedSizes'
      );
      const [files, chunks] = await Promise.all([collectCachedFilesSizes(), collectCachedVideoStreamChunksSize()]);
      if(disposed) return;
      // * formatBytes returns a realtime i18n element — it is appended whole,
      // * not snapshotted, so a late langpack resolution still lands
      valueEl.replaceChildren(formatBytes(files.totalSize + chunks, 1));
      button.setAttribute('aria-label', `${I18n.format(nameKey, true)}: ${valueEl.textContent}`);
    } catch(e) {
      // * no CacheStorage (Firefox private mode, denied storage): Android's
      // * CachePill just keeps waiting on its callback — the pill keeps its
      // * name with an empty value, nothing rejects
    } finally {
      inflight = false;
    }
  };

  void refresh();
  timer = setInterval(() => void refresh(), CACHE_REFRESH_INTERVAL);

  return {
    dispose: () => {
      disposed = true;
      clearInterval(timer);
    }
  };
};

/**
 * Android `GhostPill` (PILLS-08): shows the ghost pictogram + label, tints
 * active when Ghost Mode is on, and toggles Ghost Mode on click.
 */
const ghostPillRenderer: PillRendererFn = (button, valueEl, nameKey) => {
  valueEl.replaceChildren(i18n(nameKey));

  const sync = () => {
    const active = isExterayondGhostModeActive();
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
    button.setAttribute('aria-label', I18n.format(nameKey, true));
  };

  const onGhostChanged = () => sync();
  rootScope.addEventListener('exterayond_ghost_mode_changed', onGhostChanged);
  sync();

  return {
    onClick: () => {
      const next = !isExterayondGhostModeActive();
      const changed = setExterayondGhostMode(next);
      sync();
      if(changed) {
        void import('@components/toast').then(({toastNew}) => {
          toastNew({langPackKey: next ? 'Exterayond.Ghost.Enabled' : 'Exterayond.Ghost.Disabled'});
        });
      }
    },
    dispose: () => {
      rootScope.removeEventListener('exterayond_ghost_mode_changed', onGhostChanged);
    }
  };
};

/**
 * Android `LastSeenPill` (PILLS-09): fetches the current user's own status,
 * shows Online (tinted green) or the exact/local last-seen time, and refreshes
 * on click or every minute.
 */
const lastSeenPillRenderer: PillRendererFn = (button, valueEl, nameKey) => {
  let disposed = false;
  let inflight = false;
  let timer: ReturnType<typeof setInterval> | undefined = undefined;

  const setPlaceholder = () => {
    valueEl.textContent = '—';
    button.classList.remove('is-active');
    button.setAttribute('aria-label', `${I18n.format(nameKey, true)}: —`);
  };

  const isSameDay = (seconds: number) => {
    const now = new Date();
    const then = new Date(seconds * 1000);
    return now.getFullYear() === then.getFullYear() &&
      now.getMonth() === then.getMonth() &&
      now.getDate() === then.getDate();
  };

  const refresh = async() => {
    if(inflight) return;
    if(!rootScope.managers) {
      setPlaceholder();
      return;
    }
    const managers = bindManagersToSession(rootScope.managers);

    inflight = true;
    try {
      const users = await managers.appUsersManager.getApiUsers([{_: 'inputUserSelf'}]);
      if(disposed) return;
      const user = users?.find((u): u is User.user => u?._ === 'user' && !!u.pFlags?.self) ??
        users?.find((u): u is User.user => u?._ === 'user');
      if(!user?.status) {
        setPlaceholder();
        return;
      }

      const now = tsNow(true);
      const isOnline = user.status._ === 'userStatusOnline' && user.status.expires > now;
      let label: Node;
      if(isOnline) {
        label = i18n('Online');
      } else {
        const offlineTs = user.status._ === 'userStatusOffline' && user.status.was_online > 0 && user.status.was_online <= now ?
          user.status.was_online :
          0;
        const localTs = !offlineTs && exterayondSettings.SaveLocalLastSeen ?
          ((user as User.user & {exterayondLastSeen?: number}).exterayondLastSeen ?? await managers.appUsersManager.getAyuLastSeen(user.id) ?? 0) :
          0;
        const lastSeen = offlineTs || localTs;
        if(disposed) return;
        if(lastSeen > 0 && isSameDay(lastSeen)) {
          label = formatTime(new Date(lastSeen * 1000));
        } else {
          const statusUser = localTs && !(user as User.user & {exterayondLastSeen?: number}).exterayondLastSeen ?
            {...user, exterayondLastSeen: localTs} :
            user;
          label = getUserStatusString(statusUser);
        }
      }

      valueEl.replaceChildren(label);
      button.classList.toggle('is-active', isOnline);
      button.setAttribute('aria-label', `${I18n.format(nameKey, true)}: ${valueEl.textContent}`);
    } catch(e) {
      if(!disposed) setPlaceholder();
    } finally {
      inflight = false;
    }
  };

  setPlaceholder();
  void refresh();
  timer = setInterval(() => void refresh(), LAST_SEEN_REFRESH_INTERVAL);

  return {
    onClick: () => void refresh(),
    dispose: () => {
      disposed = true;
      clearInterval(timer);
    }
  };
};

/** DC Ping RTT pill (PILLS-10): real round-trip latency cached for 30s. */
const dcPingPillRenderer: PillRendererFn = (button, valueEl, nameKey) => {
  let disposed = false;
  let inflight = false;
  let timer: ReturnType<typeof setInterval> | undefined = undefined;

  const setText = (text: string) => {
    valueEl.textContent = text;
    button.setAttribute('aria-label', `${I18n.format(nameKey, true)}: ${text}`);
  };

  const refresh = async(force = false) => {
    if(inflight) return;
    inflight = true;
    try {
      const result = await measureDcPing(force);
      if(disposed) return;
      if(!result) {
        setText('—');
        button.classList.remove('is-active');
        return;
      }
      setText(result.dcId ? `DC${result.dcId} ${result.rttMs}ms` : `${result.rttMs}ms`);
      button.classList.toggle('is-active', result.rttMs < 250);
    } finally {
      inflight = false;
    }
  };

  setText('...');
  void refresh();
  timer = setInterval(() => void refresh(), DC_PING_REFRESH_INTERVAL);

  return {
    onClick: () => void refresh(true),
    dispose: () => {
      disposed = true;
      clearInterval(timer);
    }
  };
};

/** Weather pill (PILLS-05): opt-in Open-Meteo temperature for configured city. */
const weatherPillRenderer: PillRendererFn = (button, valueEl, nameKey) => {
  let disposed = false;
  let inflight = false;
  let timer: ReturnType<typeof setInterval> | undefined = undefined;

  const setText = (text: string) => {
    valueEl.textContent = text;
    button.setAttribute('aria-label', `${I18n.format(nameKey, true)}: ${text}`);
  };

  const refresh = async(force = false) => {
    if(inflight) return;
    if(!exterayondSettings.OEPillExternalDataEnabled || !exterayondSettings.OEPillWeatherCity.trim()) {
      setText('—');
      return;
    }
    inflight = true;
    try {
      const result = await fetchWeather(force);
      if(disposed) return;
      setText(result ? `${result.temperature}°${result.unit}` : '—');
    } finally {
      inflight = false;
    }
  };

  setText('—');
  void refresh();
  timer = setInterval(() => void refresh(), EXTERNAL_REFRESH_INTERVAL);

  return {
    onClick: () => void refresh(true),
    dispose: () => {
      disposed = true;
      clearInterval(timer);
    }
  };
};

/** Currency / Crypto rate pill factory (PILLS-11): opt-in live or static fallback. */
const makeCurrencyPillRenderer = (currency: 'usd' | 'eur' | 'btc' | 'eth' | 'gram' | 'gold'): PillRendererFn => (button, valueEl, nameKey) => {
  let disposed = false;
  let inflight = false;
  let timer: ReturnType<typeof setInterval> | undefined = undefined;

  const setText = (text: string, isLive: boolean) => {
    valueEl.textContent = text;
    button.classList.toggle('is-active', isLive);
    button.setAttribute('aria-label', `${I18n.format(nameKey, true)}: ${text}`);
  };

  const refresh = async(force = false) => {
    if(inflight) return;
    inflight = true;
    try {
      const rates = await fetchExchangeRates(force);
      if(disposed) return;
      setText(formatPillCurrencyValue(currency, rates), rates.isLive);
    } finally {
      inflight = false;
    }
  };

  void refresh();
  timer = setInterval(() => void refresh(), EXTERNAL_REFRESH_INTERVAL);

  return {
    onClick: () => void refresh(true),
    dispose: () => {
      disposed = true;
      clearInterval(timer);
    }
  };
};

/** User-defined HTTPS JSON custom pill renderer (`10000..10999`). */
const customPillRenderer: PillRendererFn = (button, valueEl, _nameKey, registration) => {
  const pill = registration.customPill;
  if(!pill) {
    valueEl.textContent = '—';
    return {};
  }

  let disposed = false;
  let inflight = false;
  let controller: AbortController | null = null;
  const intervalMs = Math.max(15, Math.min(86400, pill.refreshSeconds ?? 180)) * 1000;

  const setText = (text: string, color?: string) => {
    valueEl.textContent = text;
    valueEl.style.color = color ?? '';
    button.setAttribute('aria-label', `${pill.name}: ${text}`);
  };

  const refresh = async() => {
    if(inflight || disposed) return;
    inflight = true;
    controller?.abort();
    controller = new AbortController();
    try {
      const result = await fetchCustomPillValue(pill, controller.signal);
      if(disposed) return;
      setText(result.text, result.color);
    } catch{
      if(!disposed) setText('—');
    } finally {
      inflight = false;
    }
  };

  setText('...');
  void refresh();
  const timer = setInterval(() => void refresh(), intervalMs);

  return {
    onClick: () => {
      if(pill.tapUrl) {
        safeWindowOpen(pill.tapUrl);
      } else {
        void refresh();
      }
    },
    dispose: () => {
      disposed = true;
      controller?.abort();
      clearInterval(timer);
    }
  };
};

const PILL_RENDERERS: Record<WebPillKind, PillRendererFn> = {
  cache: cachePillRenderer,
  ghost: ghostPillRenderer,
  lastSeen: lastSeenPillRenderer,
  dcPing: dcPingPillRenderer,
  weather: weatherPillRenderer,
  usd: makeCurrencyPillRenderer('usd'),
  eur: makeCurrencyPillRenderer('eur'),
  btc: makeCurrencyPillRenderer('btc'),
  eth: makeCurrencyPillRenderer('eth'),
  gram: makeCurrencyPillRenderer('gram'),
  gold: makeCurrencyPillRenderer('gold'),
  custom: customPillRenderer
};

const createPillIcon = (kind: WebPillKind): HTMLElement => {
  if(kind === 'ghost') {
    return createGhostIcon('oe-pill-icon');
  }

  switch(kind) {
    case 'lastSeen':
      return Icon('recent', 'oe-pill-icon');
    case 'dcPing':
      return Icon('clouddownload', 'oe-pill-icon');
    case 'weather':
      return Icon('cloud', 'oe-pill-icon');
    case 'usd':
      return Icon('dollar_circle', 'oe-pill-icon');
    case 'eur':
    case 'btc':
      return Icon('cash_circle', 'oe-pill-icon');
    case 'eth':
      return Icon('ton', 'oe-pill-icon');
    case 'gram':
      return Icon('gram', 'oe-pill-icon');
    case 'gold':
      return Icon('star_filled', 'oe-pill-icon');
    case 'custom':
      return Icon('link', 'oe-pill-icon');
    default:
      return Icon('data_filled', 'oe-pill-icon');
  }
};

export type PillStackStrip = {
  container: HTMLElement,
  rebuild: () => void
};

/**
 * Attaches the strip to the chat list's search field. `onOpenPillSettings`
 * serves the pill's click action — Android's `CachePill.openCacheSettings`
 * presents `CacheControlActivity`, the web's owner of the same data is the
 * Data & Storage tab.
 */
export const attachPillStackStrip = (
  inputSearch: InputSearch,
  middleware: Middleware,
  onOpenPillSettings: () => void
): PillStackStrip => {
  const container = document.createElement('div');
  container.className = 'oe-pill-stack';
  const input = inputSearch.input;
  let pills: HTMLButtonElement[] = [];
  let pillIds: number[] = [];
  let pillRenderers: PillRenderer[] = [];
  let currentIndex = 0;

  const updateVisibility = () => {
    // * Android hides the strip while the search holds text. The web adds one
    // * more tenant of the same slot: the stock stories strip folds into the
    // * field's inline end as the list scrolls, and the two cannot share it —
    // * so the pills yield while stories render in the header
    // * (`HideStoriesFromHeader` off; the store is the same source the
    // * `oe-hide-stories` root class derives from)
    const storiesInHeader = !exterayondSettings.HideStoriesFromHeader;
    container.classList.toggle('is-hidden', input.value.length > 0 || storiesInHeader);
  };

  /** Shows the pill at the index; the others leave the tab order and the tree. */
  const showPill = (index: number, direction: 1 | -1 | 0 = 0) => {
    currentIndex = Math.max(0, Math.min(index, pills.length - 1));
    pills.forEach((pill, i) => {
      const current = i === currentIndex;
      pill.classList.remove('oe-pill-enter-up', 'oe-pill-enter-down');
      pill.classList.toggle('is-hidden-pill', !current);
      pill.tabIndex = current ? 0 : -1;
      pill.setAttribute('aria-hidden', current ? 'false' : 'true');
      if(current && direction) {
        // * a one-off restart of the enter animation (a repeated switch in the
        // * same direction must animate again)
        void pill.offsetLeft;
        pill.classList.add(direction === 1 ? 'oe-pill-enter-up' : 'oe-pill-enter-down');
      }
    });
  };

  /** Android `PillStackView.animateToNextPill`, the index decision + persistence. */
  const switchPill = (direction: 1 | -1) => {
    if(pills.length < 2) return;
    const next = nextPillIndex(currentIndex, pills.length, direction, exterayondSettings.OEPillInfiniteScrolling);
    if(next === currentIndex) return;
    showPill(next, direction);
    setExterayondSetting('OEPillLastActiveId', pillIds[next] ?? -1);
  };

  let lastWheelSwitch = 0;
  const onWheel = (e: WheelEvent) => {
    if(!e.deltaY) return;
    e.preventDefault();
    const now = Date.now();
    if(now - lastWheelSwitch < WHEEL_SWITCH_COOLDOWN) return;
    lastWheelSwitch = now;
    switchPill(e.deltaY < 0 ? 1 : -1);
  };

  container.addEventListener('wheel', onWheel, {passive: false});

  const rebuild = () => {
    // * the old pills' renderers own intervals — disposed on every rebuild;
    // * the middleware disposal below is only for the page teardown
    for(const renderer of pillRenderers) {
      renderer.dispose?.();
    }

    pillRenderers = [];
    for(const pill of [...container.children] as HTMLElement[]) {
      pill.remove();
    }

    // * one list drives both rendering and persistence — the strip can only
    // * render the kinds it owns, and indexing two differently filtered
    // * arrays would persist the wrong id on switch
    pillIds = getVisiblePillIds().filter((id) => {
      const registration = getRegisteredPill(id);
      return !!registration && registration.kind in PILL_RENDERERS;
    });
    pills = [];
    container.classList.toggle('has-pills', pillIds.length > 0);
    for(const id of pillIds) {
      const registration = getRegisteredPill(id);
      const nameKey = registration.nameKey;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `oe-pill oe-pill-${registration.kind}`;
      button.setAttribute('aria-label', registration.label ?? I18n.format(nameKey, true));

      const icon = createPillIcon(registration.kind);
      const valueEl = document.createElement('span');
      valueEl.className = 'oe-pill-value';
      button.append(icon, valueEl);

      const renderer = PILL_RENDERERS[registration.kind](button, valueEl, nameKey, registration);
      pillRenderers.push(renderer);

      attachClickEvent(button, renderer.onClick ?? onOpenPillSettings);

      // * the keyboard equivalent of the vertical swipe (PILLS-03)
      button.addEventListener('keydown', (e: KeyboardEvent) => {
        if(e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          switchPill(1);
        } else if(e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          switchPill(-1);
        }
      });

      container.append(button);
      pills.push(button);
    }

    // * Android restores the last active pill on rebuild (rebuildContents)
    const lastId = exterayondSettings.OEPillLastActiveId;
    const restored = pillIds.indexOf(lastId);
    showPill(restored >= 0 ? restored : 0);

    updateVisibility();
  };

  // * the layout change writes both halves (active + hidden), each
  // * announcing its key — the two events coalesce into one rebuild so the
  // * pill renderers' intervals and imports restart once
  let rebuildQueued = false;
  const scheduleRebuild = () => {
    if(rebuildQueued) return;
    rebuildQueued = true;
    queueMicrotask(() => {
      rebuildQueued = false;
      rebuild();
    });
  };
  const onSettingsUpdated = ({key}: {key: string}) => {
    if(
      key === 'OEPillActivePills' ||
      key === 'OEPillHiddenPills' ||
      key === 'OEPillWeatherCity' ||
      key === 'OEPillWeatherUnit' ||
      key === 'OEPillExternalDataEnabled' ||
      key === 'OEPillUsdTargetCurrency' ||
      key === 'OEPillEurTargetCurrency' ||
      key === 'OEPillBtcTargetCurrency' ||
      key === 'OEPillEthTargetCurrency' ||
      key === 'OEPillGramTargetCurrency' ||
      key === 'OEPillGoldTargetCurrency'
    ) {
      scheduleRebuild();
    } else if(key === 'HideStoriesFromHeader') {
      updateVisibility();
    }
  };

  input.addEventListener('input', updateVisibility);
  rootScope.addEventListener('exterayond_settings_updated', onSettingsUpdated);
  rootScope.addEventListener('exterayond_custom_pills_updated', scheduleRebuild);
  middleware.onClean(() => {
    input.removeEventListener('input', updateVisibility);
    rootScope.removeEventListener('exterayond_settings_updated', onSettingsUpdated);
    rootScope.removeEventListener('exterayond_custom_pills_updated', scheduleRebuild);
    container.removeEventListener('wheel', onWheel);
    for(const renderer of pillRenderers) {
      renderer.dispose?.();
    }
  });
  rebuild();

  inputSearch.container.append(container);
  return {container, rebuild};
};
