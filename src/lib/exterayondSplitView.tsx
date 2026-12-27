import {createEffect, createRoot, createSignal} from 'solid-js';
import {render} from 'solid-js/web';
import {hotEffect} from '@helpers/hotModule';
import clamp from '@helpers/number/clamp';
import {getAppWindow} from '@helpers/appWindow';
import {exterayondSettings, setExterayondSetting} from '@stores/exterayondSettings';
import {isClientPipOpen} from '@components/clientPip';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import rootScope from '@lib/rootScope';
import {toastNew} from '@components/toast';
import {registerPaletteCommand, registerPaletteSplitViewOpener} from '@lib/exterayondCommandPalette';
import I18n from '@lib/langPack';

export const SPLIT_VIEW_MIN_WIDTH = 1440;

const [viewportWide, setViewportWide] = createSignal(
  typeof window !== 'undefined' ? getAppWindow().innerWidth >= SPLIT_VIEW_MIN_WIDTH : false
);
const [splitPeerId, setSplitPeerIdSignal] = createSignal<PeerId | undefined>(
  parseStoredPeerId(exterayondSettings.OEDesktopSplitViewPeerId)
);
const [splitThreadId, setSplitThreadIdSignal] = createSignal<number | undefined>(undefined);
const [liveRatio, setLiveRatio] = createSignal<number>(
  clamp(exterayondSettings.OEDesktopSplitViewRatio || 50, 30, 70)
);

function parseStoredPeerId(raw: string): PeerId | undefined {
  if(!raw) return undefined;
  const num = Number(raw);
  return Number.isFinite(num) && num !== 0 ? (num as PeerId) : undefined;
}

export function isSplitViewViewportWide(): boolean {
  return viewportWide();
}

export function isSplitViewActive(): boolean {
  return exterayondSettings.OEDesktopSplitView && viewportWide() && !isClientPipOpen();
}

export function getSplitPeerId(): PeerId | undefined {
  return splitPeerId();
}

export function getSplitThreadId(): number | undefined {
  return splitThreadId();
}

export function getSplitRatio(): number {
  return liveRatio();
}

export function setSplitRatioLive(ratio: number): void {
  const clamped = clamp(Math.round(ratio), 30, 70);
  setLiveRatio(clamped);
  document.documentElement.style.setProperty('--oe-split-ratio', String(clamped));
}

export function commitSplitRatio(ratio: number): void {
  const clamped = clamp(Math.round(ratio), 30, 70);
  setLiveRatio(clamped);
  setExterayondSetting('OEDesktopSplitViewRatio', clamped);
}

export function openInSplitView(peerId: PeerId, threadId?: number): void {
  if(!viewportWide()) {
    toastNew({langPackKey: 'Exterayond.SplitView.TooNarrow'});
    return;
  }
  setSplitPeerIdSignal(peerId);
  setSplitThreadIdSignal(threadId);
  setExterayondSetting('OEDesktopSplitViewPeerId', String(peerId));
  setExterayondSetting('OEDesktopSplitView', true);
}

export function closeSplitView(): void {
  setExterayondSetting('OEDesktopSplitView', false);
}

export function toggleSplitView(): void {
  if(exterayondSettings.OEDesktopSplitView) {
    closeSplitView();
    return;
  }
  if(!viewportWide()) {
    toastNew({langPackKey: 'Exterayond.SplitView.TooNarrow'});
    return;
  }
  const fallback = splitPeerId() || rootScope.myId;
  if(fallback) {
    openInSplitView(fallback);
  }
}

export function swapSplitPanes(): void {
  const primaryPeerId = hotReloadGuard.appImManager?.chat?.peerId;
  const secondaryPeerId = splitPeerId();
  if(!secondaryPeerId) return;
  if(primaryPeerId) {
    setSplitPeerIdSignal(primaryPeerId);
    setSplitThreadIdSignal(hotReloadGuard.appImManager?.chat?.threadId);
    setExterayondSetting('OEDesktopSplitViewPeerId', String(primaryPeerId));
  }
  void hotReloadGuard.appImManager?.setInnerPeer({peerId: secondaryPeerId});
}

let mountedRoot: HTMLElement | undefined;
let mountedDispose: (() => void) | undefined;

async function ensureSplitPaneMounted(): Promise<void> {
  if(mountedRoot || typeof document === 'undefined') return;
  const mainColumns = document.getElementById('main-columns');
  if(!mainColumns) return;

  const {default: ExterayondSplitPane} = await import('@components/exterayondSplitPane');
  if(!isSplitViewActive() || mountedRoot) return;

  const host = document.createElement('div');
  host.id = 'oe-split-host';
  mainColumns.append(host);
  mountedRoot = host;
  mountedDispose = render(() => <ExterayondSplitPane />, host);
}

function unmountSplitPane(): void {
  mountedDispose?.();
  mountedDispose = undefined;
  mountedRoot?.remove();
  mountedRoot = undefined;
}

if(typeof document !== 'undefined') {
  registerPaletteSplitViewOpener((peerId) => {
    openInSplitView(peerId);
  });

  registerPaletteCommand({
    id: 'cmd:toggle-split-view',
    title: I18n.format('Exterayond.SplitView.Toggle', true),
    subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
    icon: 'newtab',
    keywords: 'split view dual chat pane side by side',
    run: () => toggleSplitView()
  });

  registerPaletteCommand({
    id: 'cmd:split-saved-messages',
    title: I18n.format('Exterayond.SplitView.OpenSaved', true),
    subtitle: I18n.format('Exterayond.Palette.Cat.Commands', true),
    icon: 'savedmessages',
    keywords: 'split saved messages second pane dual',
    run: () => {
      if(rootScope.myId) openInSplitView(rootScope.myId);
    }
  });

  hotEffect(import.meta.hot, () => createRoot((dispose) => {
    const onResize = () => {
      setViewportWide(getAppWindow().innerWidth >= SPLIT_VIEW_MIN_WIDTH);
    };
    window.addEventListener('resize', onResize);

    createEffect(() => {
      const active = isSplitViewActive();
      const ratio = clamp(exterayondSettings.OEDesktopSplitViewRatio || 50, 30, 70);
      setLiveRatio(ratio);
      document.documentElement.style.setProperty('--oe-split-ratio', String(ratio));
      document.body.classList.toggle('oe-split-view-active', active);

      if(active) {
        void ensureSplitPaneMounted();
      } else {
        unmountSplitPane();
      }
    });

    return () => {
      window.removeEventListener('resize', onResize);
      unmountSplitPane();
      document.body.classList.remove('oe-split-view-active');
      dispose();
    };
  }));
}

if(import.meta.hot) import.meta.hot.accept();
