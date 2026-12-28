import {createEffect, createRoot} from 'solid-js';
import {render} from 'solid-js/web';
import {hotEffect} from '@helpers/hotModule';
import ExterayondSeasonalCanvas from '@components/exterayondSeasonalCanvas';
import type {SeasonalEffectKind, SeasonalScopeKind} from '@components/exterayondSeasonalCanvas';
import {exterayondSettings} from '@stores/exterayondSettings';

type MountedOverlay = {
  host: HTMLElement;
  dispose: () => void;
};

const effectFromSetting = (value: number): SeasonalEffectKind | undefined => {
  if(value === 1) return 'snow';
  if(value === 2) return 'fireworks';
  return undefined;
};

const scopeFromSetting = (value: number): SeasonalScopeKind => {
  if(value === 1) return 'chat';
  if(value === 2) return 'both';
  return 'header';
};

const findHostTargets = (scope: SeasonalScopeKind): Array<{target: HTMLElement; scope: SeasonalScopeKind}> => {
  const results: Array<{target: HTMLElement; scope: SeasonalScopeKind}> = [];
  if(scope === 'header' || scope === 'both') {
    const headers = document.querySelectorAll<HTMLElement>('#column-left .sidebar-header, #column-center .topbar');
    headers.forEach((el) => results.push({target: el, scope: 'header'}));
  }
  if(scope === 'chat' || scope === 'both') {
    const chats = document.querySelectorAll<HTMLElement>('#column-center .chats-container, #column-center .chat');
    if(chats.length) {
      results.push({target: chats[0], scope: 'chat'});
    }
  }
  return results;
};

const mountSeasonalOverlays = () => {
  let mounted: MountedOverlay[] = [];
  let currentSignature = '';

  const unmountAll = () => {
    for(const item of mounted) {
      item.dispose();
      item.host.remove();
    }
    mounted = [];
    currentSignature = '';
  };

  const sync = (effectValue: number, scopeValue: number) => {
    const effect = effectFromSetting(effectValue);
    if(!effect) {
      unmountAll();
      return;
    }

    const scope = scopeFromSetting(scopeValue);
    const targets = findHostTargets(scope);
    const sig = `${effect}:${scope}:${targets.length}`;
    if(sig === currentSignature && mounted.every((m) => m.host.isConnected)) {
      return;
    }

    unmountAll();
    currentSignature = sig;
    for(const entry of targets) {
      const host = document.createElement('div');
      host.className = 'oe-seasonal-overlay';
      host.setAttribute('aria-hidden', 'true');
      host.style.position = 'absolute';
      host.style.inset = '0';
      host.style.pointerEvents = 'none';
      host.style.overflow = 'hidden';
      host.style.zIndex = entry.scope === 'header' ? '4' : '1';
      if(getComputedStyle(entry.target).position === 'static') {
        entry.target.style.position = 'relative';
      }
      entry.target.append(host);
      const dispose = render(() => <ExterayondSeasonalCanvas effect={effect} scope={entry.scope} />, host);
      mounted.push({host, dispose});
    }
  };

  hotEffect(import.meta.hot, () => createRoot((disposeRoot) => {
    const observer = new MutationObserver(() => {
      if(exterayondSettings.OELookSeasonalEffect !== 0) {
        sync(exterayondSettings.OELookSeasonalEffect, exterayondSettings.OELookSeasonalScope);
      }
    });

    createEffect(() => {
      const effectValue = exterayondSettings.OELookSeasonalEffect;
      const scopeValue = exterayondSettings.OELookSeasonalScope;
      sync(effectValue, scopeValue);
      if(effectValue !== 0) {
        observer.observe(document.body, {childList: true, subtree: true});
      } else {
        observer.disconnect();
      }
    });

    return () => {
      observer.disconnect();
      unmountAll();
      disposeRoot();
    };
  }));
};

if(typeof document !== 'undefined') {
  mountSeasonalOverlays();
}

if(import.meta.hot) import.meta.hot.accept();
