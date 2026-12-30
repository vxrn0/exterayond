import {createEffect, createSignal, For, onCleanup, onMount, Show, useContext} from 'solid-js';
import PopupElement, {createPopup, PopupContext} from '@components/popups/indexTsx';
import type {AppMediaPlaybackController} from '@components/appMediaPlaybackController';
import {IconTsx} from '@components/iconTsx';
import WavyProgressLine from '@components/wavyProgressLine';
import wrapPhoto from '@components/wrappers/photo';
import {PeerTitleTsx} from '@components/peerTitleTsx';
import {toastNew} from '@components/toast';
import getAudioTitles from '@appManagers/utils/docs/getAudioTitles';
import ListenerSetter from '@helpers/listenerSetter';
import liteMode from '@helpers/liteMode';
import setCurrentTime from '@helpers/dom/setCurrentTime';
import toHHMMSS from '@helpers/string/toHHMMSS';
import themeController from '@helpers/themeController';
import I18n, {i18n} from '@lib/langPack';
import {getAccountSession, isSessionLeaving} from '@lib/accounts/getCurrentAccount';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import appDownloadManager from '@lib/appDownloadManager';
import appImManager from '@lib/appImManager';
import rootScope from '@lib/rootScope';
import {
  exterayondSettings,
  getPlayerBlockOrder,
  getPlayerCoverStyle,
  playerControlsScale,
  playerCoverSizeFraction,
  playerTitleSizes,
  setExterayondSetting
} from '@stores/exterayondSettings';
import styles from '@components/popups/md3Player.module.scss';
import {
  attachCoverSwipe,
  coverSwipeDragVisual,
  coverSwipeRelease,
  COVER_DRAG_ROTATE
} from '@components/popups/md3PlayerCoverSwipe';
import {extractPaletteFromImage, paletteToCssVars, type Md3PlayerPalette} from '@components/popups/md3PlayerColors';
import {
  buildLyricsQuery,
  fetchItunesArtwork,
  fetchOnlineLyrics,
  getCachedLyrics,
  isLyricsKnownMissing,
  type LyricsData
} from '@components/popups/md3PlayerLyrics';
import {Md3LyricsPanel, Md3QueuePanel, type Md3LyricsState, type Md3QueueEntry} from '@components/popups/md3PlayerPanels';
import DOCUMENT_PICTURE_IN_PICTURE_SUPPORTED from '@environment/documentPictureInPictureSupport';

/** Android `PlayerStyle.COVER_DISC` spin: one turn per 16 seconds while playing. */
const DISC_SPIN_DURATION = '16s';
/** Android `WavySeekBar` maxAmplitude, dp(4). */
const WAVE_AMPLITUDE = 4;
/** Android `PlayerSheet.SPEEDS`. */
const SPEEDS = [1, 1.2, 1.5, 1.7, 2, 0.5] as const;

/** Android's out (EASE_IN) and spring-back / entry (EMPHASIZED) timings. */
const COVER_OUT_MS = 180;
const COVER_IN_MS = 450;
const COVER_EASE_IN = 'cubic-bezier(.42, 0, 1, 1)';
const COVER_EMPHASIZED = 'cubic-bezier(.2, 0, 0, 1)';

/** Non-default cover styles; index is `coverStyle - 1` (0 card needs no class). */
const COVER_STYLE_CLASSES = ['is-wide', 'is-full', 'is-disc'] as const;

type AudioAnalyserEntry = {
  ctx: AudioContext;
  analyser: AnalyserNode;
  data: Uint8Array<ArrayBuffer>;
};

const mediaAnalysers = new WeakMap<HTMLMediaElement, AudioAnalyserEntry | null>();

function getOrCreateAnalyser(media: HTMLMediaElement): AudioAnalyserEntry | undefined {
  if(mediaAnalysers.has(media)) {
    const existing = mediaAnalysers.get(media);
    if(existing && existing.ctx.state === 'suspended') {
      void existing.ctx.resume().catch(() => {});
    }
    return existing || undefined;
  }
  const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if(!AudioCtx) {
    mediaAnalysers.set(media, null);
    return undefined;
  }
  try {
    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(media);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;
    source.connect(analyser);
    analyser.connect(ctx.destination);
    const entry: AudioAnalyserEntry = {
      ctx,
      analyser,
      data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount))
    };
    mediaAnalysers.set(media, entry);
    if(ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return entry;
  } catch{
    // CORS-tainted or already-routed media elements cannot be analysed; never break playback.
    mediaAnalysers.set(media, null);
    return undefined;
  }
}

type PanelMode = 'none' | 'lyrics' | 'queue';

function HeartIcon(props: {filled: boolean}) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20.5s-7.2-4.6-9.4-8.8C.9 8.4 2.8 4.5 6.8 4.5c2.2 0 3.9 1.2 5.2 2.9 1.3-1.7 3-2.9 5.2-2.9 4 0 5.9 3.9 4.2 7.2-2.2 4.2-9.4 8.8-9.4 8.8z"
        fill={props.filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linejoin="round"
      />
    </svg>
  );
}

function PrevGlyph() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M6.5 6a1 1 0 0 1 1 1v10a1 1 0 1 1-2 0V7a1 1 0 0 1 1-1zm11.2.8a1 1 0 0 1 .5.87v8.66a1 1 0 0 1-1.55.83l-6.6-4.33a1 1 0 0 1 0-1.66l6.6-4.33a1 1 0 0 1 1.05-.04z" />
    </svg>
  );
}

function NextGlyph() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M17.5 6a1 1 0 0 0-1 1v10a1 1 0 1 0 2 0V7a1 1 0 0 0-1-1zM6.3 6.8a1 1 0 0 0-.5.87v8.66a1 1 0 0 0 1.55.83l6.6-4.33a1 1 0 0 0 0-1.66l-6.6-4.33a1 1 0 0 0-1.05-.04z" />
    </svg>
  );
}

function PlayGlyph(props: {playing: boolean}) {
  return (
    <span class={styles.playGlyph}>
      <Show
        when={props.playing}
        fallback={
          <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M8 5.6v12.8a1.2 1.2 0 0 0 1.84 1.01l10.2-6.4a1.2 1.2 0 0 0 0-2.02L9.84 4.59A1.2 1.2 0 0 0 8 5.6z" />
          </svg>
        }
      >
        <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
          <rect x="6.5" y="5" width="4" height="14" rx="1.6" />
          <rect x="13.5" y="5" width="4" height="14" rx="1.6" />
        </svg>
      </Show>
    </span>
  );
}

function ChevronDownGlyph() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function formatSpeed(rate: number): string {
  const rounded = Math.round(rate * 100) / 100;
  return `${rounded}×`;
}

export default function showMd3Player(controller: AppMediaPlaybackController) {
  const initial = controller.getPlayingDetails();
  if(!exterayondSettings.OEAppearanceMd3Player || !initial || initial.doc.type !== 'audio') return;
  const session = getAccountSession();
  if(isSessionLeaving(session)) return;
  const managers = bindManagersToSession(rootScope.managers);

  function Content() {
    const context = useContext(PopupContext);
    const managers = context.managers;
    const middleware = context.middlewareHelper.get();
    const [details, setDetails] = createSignal(initial);
    const [playing, setPlaying] = createSignal(!initial.media.paused);
    const [params, setParams] = createSignal(initial.playbackParams);
    const [time, setTime] = createSignal(initial.media.currentTime || 0);
    const [coverSrc, setCoverSrc] = createSignal<string>();
    const [coverPalette, setCoverPalette] = createSignal<Md3PlayerPalette>();
    const [panel, setPanel] = createSignal<PanelMode>('none');
    const [savedInProfile, setSavedInProfile] = createSignal(false);
    const [savePending, setSavePending] = createSignal(false);
    const [lyricsState, setLyricsState] = createSignal<Md3LyricsState>('idle');
    const [lyricsData, setLyricsData] = createSignal<LyricsData>();
    const [queueItems, setQueueItems] = createSignal<Md3QueueEntry[]>([]);
    const [menuOpen, setMenuOpen] = createSignal(false);
    const [rhythmLevel, setRhythmLevel] = createSignal(0);
    const [rhythmBass, setRhythmBass] = createSignal(0);
    const readIsDark = () => {
      try { return themeController.isNight(); } catch{ return true; }
    };
    const [isDark, setIsDark] = createSignal(readIsDark());

    const listeners = new ListenerSetter();
    const mediaListeners = new ListenerSetter();
    const progress = new WavyProgressLine({onTimeUpdate: setTime}, WAVE_AMPLITUDE);
    const titles = () => getAudioTitles(details().doc);
    let cover: HTMLDivElement;
    let coverBox: HTMLDivElement;
    let contentEl: HTMLDivElement;
    let coverCleanup: () => void;
    let coverAbort: AbortController | undefined;
    let lyricsAbort: AbortController | undefined;
    let lyricsDocKey: string | undefined;
    let karaokeRafId: number | undefined;

    const run = (action: () => void) => {
      if(!isSessionLeaving(session)) action();
    };

    const refreshQueue = () => {
      const q = (controller as Partial<Pick<AppMediaPlaybackController, 'getQueue'>>).getQueue?.();
      setQueueItems(q ? q.items : []);
    };

    const refreshSavedState = (docId: DocId) => {
      const savedManager = managers?.appSavedMusicManager;
      if(!savedManager || typeof savedManager.isInProfile !== 'function') {
        setSavedInProfile(false);
        return;
      }
      void savedManager.isInProfile(docId).then((inProfile) => {
        if(details().doc.id === docId) setSavedInProfile(inProfile);
      }).catch(() => {});
    };

    const readCoverImage = () => {
      // * wrapPhoto pins explicit inline width/height (280px) on its container —
      // * clear them so wide/full/card/disc cover styles fill their actual frame.
      if(cover) {
        cover.style.width = '';
        cover.style.height = '';
      }
      const img = cover?.querySelector<HTMLImageElement>('img');
      if(!img) {
        setCoverSrc(undefined);
        setCoverPalette(undefined);
        return;
      }
      const handleLoad = () => {
        setCoverSrc(img.currentSrc || img.src || undefined);
        setCoverPalette(extractPaletteFromImage(img, isDark()));
      };
      if(img.complete && img.naturalWidth > 0) {
        handleLoad();
      } else {
        img.addEventListener('load', handleLoad, {once: true});
      }
    };

    const loadLyrics = (forceFetch = false) => {
      const current = details();
      const meta = getAudioTitles(current.doc);
      const query = buildLyricsQuery(meta?.performer, meta?.title, current.doc.duration);
      if(!query) {
        setLyricsData(undefined);
        setLyricsState('not_found');
        return;
      }
      if(!forceFetch && lyricsDocKey === query.key && lyricsState() !== 'idle') {
        return;
      }
      lyricsDocKey = query.key;
      lyricsAbort?.abort();
      lyricsAbort = undefined;

      const cached = getCachedLyrics(query);
      if(cached) {
        setLyricsData(cached);
        setLyricsState(cached.instrumental ? 'instrumental' : 'ready');
        return;
      }
      if(!forceFetch && isLyricsKnownMissing(query)) {
        setLyricsData(undefined);
        setLyricsState('not_found');
        return;
      }
      if(!forceFetch && !exterayondSettings.OEPlayerLrclibAllowed) {
        setLyricsData(undefined);
        setLyricsState('offer');
        return;
      }

      setLyricsData(undefined);
      setLyricsState('loading');
      const abort = new AbortController();
      lyricsAbort = abort;
      void fetchOnlineLyrics(query, abort.signal).then((result) => {
        if(abort.signal.aborted || lyricsDocKey !== query.key) return;
        if(result.status === 'ok' && result.lyrics) {
          setLyricsData(result.lyrics);
          setLyricsState(result.lyrics.instrumental ? 'instrumental' : 'ready');
        } else {
          setLyricsState(result.status === 'error' ? 'error' : 'not_found');
        }
      });
    };

    let coverDocId: DocId;
    const follow = (next = controller.getPlayingDetails()) => {
      if(!next || next.doc.type !== 'audio' || isSessionLeaving(session)) {
        context.hide();
        return;
      }
      setDetails(next);
      setParams(next.playbackParams);
      setPlaying(!next.media.paused);
      mediaListeners.removeAll();
      mediaListeners.add(next.media)('play', () => setPlaying(true));
      mediaListeners.add(next.media)('pause', () => setPlaying(false));
      progress.setMedia({media: next.media, duration: next.doc.duration});
      setTime(next.media.currentTime || 0);
      refreshQueue();
      if(next.doc.id === coverDocId) {
        return;
      }
      coverDocId = next.doc.id;
      lyricsDocKey = undefined;
      refreshSavedState(next.doc.id);
      if(panel() === 'lyrics') {
        loadLyrics();
      }
      coverCleanup?.();
      coverAbort?.abort();
      coverAbort = undefined;
      cover.replaceChildren();
      cover.style.width = '';
      cover.style.height = '';
      setCoverSrc(undefined);
      setCoverPalette(undefined);
      if(next.doc.thumbs?.length) {
        const child = middleware.create();
        coverCleanup = () => child.destroy();
        void wrapPhoto({
          photo: next.doc, message: null, container: cover,
          boxWidth: 400, boxHeight: 400, withoutPreloader: true,
          middleware: child.get(), managers
        }).then(() => {
          readCoverImage();
        }).catch(() => {});
      } else {
        const meta = getAudioTitles(next.doc);
        const abort = new AbortController();
        coverAbort = abort;
        const targetDocId = next.doc.id;
        void fetchItunesArtwork(meta?.performer, meta?.title, abort.signal).then((url) => {
          if(abort.signal.aborted || coverDocId !== targetDocId || !url || !cover) return;
          const img = document.createElement('img');
          img.crossOrigin = 'anonymous';
          img.alt = '';
          img.decoding = 'async';
          img.src = url;
          img.addEventListener('load', () => {
            if(coverDocId !== targetDocId) return;
            setCoverSrc(url);
            try {
              setCoverPalette(extractPaletteFromImage(img, isDark()));
            } catch{}
          }, {once: true});
          img.addEventListener('error', () => {
            if(coverDocId !== targetDocId) return;
            img.remove();
          }, {once: true});
          cover.replaceChildren(img);
        }).catch(() => {});
      }
    };

    onCleanup(() => {
      listeners.removeAll();
      mediaListeners.removeAll();
      progress.removeListeners();
      coverCleanup?.();
      coverAbort?.abort();
      lyricsAbort?.abort();
      if(karaokeRafId !== undefined) cancelAnimationFrame(karaokeRafId);
    });

    createEffect(() => {
      const shouldTick = panel() === 'lyrics' && playing();
      if(!shouldTick) return;
      let cancelled = false;
      const tick = () => {
        if(cancelled) return;
        const media = details().media;
        if(media && !media.paused) {
          setTime(media.currentTime || 0);
        }
        karaokeRafId = requestAnimationFrame(tick);
      };
      karaokeRafId = requestAnimationFrame(tick);
      onCleanup(() => {
        cancelled = true;
        if(karaokeRafId !== undefined) {
          cancelAnimationFrame(karaokeRafId);
          karaokeRafId = undefined;
        }
      });
    });

    createEffect(() => {
      const enabled = exterayondSettings.OEPlayerRhythmBackground && playing();
      const media = details().media;
      if(!enabled || !media || !liteMode.isAvailable('animations')) {
        setRhythmLevel(0);
        setRhythmBass(0);
        return;
      }
      const entry = getOrCreateAnalyser(media);
      if(!entry) {
        setRhythmLevel(0);
        setRhythmBass(0);
        return;
      }
      let rafId = 0;
      let cancelled = false;
      const tick = () => {
        if(cancelled) return;
        try {
          entry.analyser.getByteFrequencyData(entry.data);
          const bins = entry.data;
          let sum = 0;
          let bassSum = 0;
          const bassBins = Math.min(8, bins.length);
          for(let i = 0; i < bins.length; i++) {
            sum += bins[i];
            if(i < bassBins) bassSum += bins[i];
          }
          const avg = bins.length ? sum / (bins.length * 255) : 0;
          const bass = bassBins ? bassSum / (bassBins * 255) : 0;
          setRhythmLevel(Math.min(1, avg * 1.6));
          setRhythmBass(Math.min(1, bass * 1.4));
        } catch{
          setRhythmLevel(0);
          setRhythmBass(0);
          return;
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      onCleanup(() => {
        cancelled = true;
        if(rafId) cancelAnimationFrame(rafId);
        setRhythmLevel(0);
        setRhythmBass(0);
      });
    });

    createEffect(() => {
      if(!exterayondSettings.OEAppearanceMd3Player) context.hide();
    });
    createEffect(() => progress.setMaxAmplitude(exterayondSettings.OEPlayerWavy ? WAVE_AMPLITUDE : 0));
    createEffect(() => {
      const currentPanel = panel();
      const allowed = exterayondSettings.OEPlayerLrclibAllowed;
      const docId = details().doc.id;
      if(currentPanel === 'lyrics') {
        if(allowed && lyricsState() === 'offer') {
          loadLyrics(true);
        } else if(docId) {
          loadLyrics();
        }
      } else if(currentPanel === 'queue') {
        refreshQueue();
      }
    });

    const coverStyle = () => getPlayerCoverStyle();
    const framed = () => coverStyle() === 0 || coverStyle() === 3;
    const titleAbove = () => framed() && exterayondSettings.OEPlayerTitleAbove;
    const canLike = () => exterayondSettings.OEPlayerShowLike && !details().isLocal && !details().isSlotted;
    const useCoverColors = () => exterayondSettings.OEPlayerColors === 0;
    const bgMode = () => exterayondSettings.OEPlayerBackground;

    const paletteVars = () => {
      const palette = useCoverColors() ? coverPalette() : undefined;
      return palette ? paletteToCssVars(palette) : {};
    };

    // Apply palette CSS vars directly to the popup container so backdrop and content share them.
    createEffect(() => {
      const container = contentEl?.closest<HTMLElement>('.popup-container');
      if(!container) return;
      const vars = paletteVars();
      const keys = [
        '--oe-p-surface', '--oe-p-surface-low', '--oe-p-surface-container', '--oe-p-surface-high',
        '--oe-p-on-surface', '--oe-p-on-surface-variant', '--oe-p-primary', '--oe-p-on-primary',
        '--oe-p-primary-container', '--oe-p-on-primary-container', '--oe-p-secondary-container', '--oe-p-on-secondary-container'
      ];
      for(const key of keys) {
        const value = vars[key];
        if(value) container.style.setProperty(key, value);
        else container.style.removeProperty(key);
      }
    });

    let coverAnimating = false;
    const clearCoverDrag = () => {
      coverBox.style.transform = '';
      coverBox.style.opacity = '';
    };
    const switchTrack = (next: boolean) => run(() => next ? controller.next() : controller.previous());

    const finishCoverDrag = (dx: number) => {
      const current = {transform: coverBox.style.transform, opacity: coverBox.style.opacity};
      clearCoverDrag();
      const motion = liteMode.isAvailable('motion');
      const release = coverSwipeRelease(dx);
      if(!release.switch) {
        if(motion) {
          coverBox.animate([{...current}, {transform: 'none', opacity: '1'}], {duration: COVER_IN_MS, easing: COVER_EMPHASIZED});
        }
        return;
      }
      if(!liteMode.isAvailable('animations')) {
        switchTrack(release.next);
        return;
      }
      const out = (release.next ? -1 : 1) * (coverBox.parentElement?.clientWidth || coverBox.clientWidth);
      coverAnimating = true;
      if(motion) {
        const outTransform = `translateX(${out}px)` + (coverStyle() === 3 ? '' : ` rotate(${out / COVER_DRAG_ROTATE / 4}deg)`);
        coverBox.animate([current, {transform: outTransform, opacity: '0'}], {duration: COVER_OUT_MS, easing: COVER_EASE_IN}).finished.then(() => {
          switchTrack(release.next);
          coverBox.animate(
            [{transform: `translateX(${-out * 0.35}px)`, opacity: '0'}, {transform: 'none', opacity: '1'}],
            {duration: COVER_IN_MS, easing: COVER_EMPHASIZED}
          ).finished.then(() => {
            coverAnimating = false;
          }).catch(() => {
            coverAnimating = false;
          });
        }).catch(() => {
          coverAnimating = false;
        });
      } else {
        coverBox.animate([{...current}, {opacity: '0'}], {duration: COVER_OUT_MS, easing: COVER_EASE_IN}).finished.then(() => {
          switchTrack(release.next);
          coverBox.animate([{opacity: '0'}, {opacity: '1'}], {duration: COVER_IN_MS, easing: COVER_EMPHASIZED}).finished.then(() => {
            coverAnimating = false;
          }).catch(() => {
            coverAnimating = false;
          });
        }).catch(() => {
          coverAnimating = false;
        });
      }
    };

    onMount(() => {
      follow(initial);
      listeners.add(controller)('play', follow);
      listeners.add(controller)('stop', () => context.hide());
      listeners.add(controller)('playbackParams', setParams);
      listeners.add(rootScope)('theme_changed', () => {
        setIsDark(readIsDark());
        readCoverImage();
      });
      attachCoverSwipe(coverBox, {
        allowed: () => !coverAnimating && panel() === 'none' && framed() && !details().isSlotted && !!exterayondSettings.OEPlayerCoverSwipe,
        onDrag: (dx) => {
          const visual = coverSwipeDragVisual(dx, coverStyle() === 3);
          coverBox.style.transform = visual.transform;
          coverBox.style.opacity = visual.opacity;
        },
        onFinish: finishCoverDrag
      });
    });

    const toggleSaveToProfile = () => {
      const savedManager = managers?.appSavedMusicManager;
      const docId = details().doc.id;
      if(!savedManager || savePending() || details().isLocal) return;
      const next = !savedInProfile();
      setSavePending(true);
      setSavedInProfile(next);
      const promise = next ? savedManager.saveMusic(docId) : savedManager.removeMusic(docId);
      void promise.then(() => {
        toastNew({langPackKey: next ? 'Exterayond.Player.SavedToProfile' : 'Exterayond.Player.RemovedFromProfile'});
      }).catch(() => {
        setSavedInProfile(!next);
      }).finally(() => {
        setSavePending(false);
      });
    };

    const cycleSpeed = () => run(() => {
      const currentRate = params().playbackRate || 1;
      const idx = SPEEDS.findIndex((s) => Math.abs(s - currentRate) < 0.01);
      const nextRate = idx < 0 ? 1 : SPEEDS[(idx + 1) % SPEEDS.length];
      controller.playbackRate = nextRate;
    });

    const toggleShuffle = () => run(() => {
      (controller as Partial<Pick<AppMediaPlaybackController, 'toggleShuffle'>>).toggleShuffle?.();
    });

    const seekToMs = (ms: number) => run(() => {
      const media = details().media;
      if(media) {
        setCurrentTime(media, Math.max(0, ms / 1000));
        setTime(ms / 1000);
      }
    });

    const contentClass = () => [
      styles.content,
      coverStyle() && styles[COVER_STYLE_CLASSES[coverStyle() - 1]],
      exterayondSettings.OEPlayerTitleAlign === 1 && styles['is-title-center'],
      playing() && coverStyle() === 3 && exterayondSettings.OEPlayerDiscSpin && styles['is-spinning']
    ].filter(Boolean).join(' ');

    const styleVars = () => ({
      '--oe-player-cover-size': '' + playerCoverSizeFraction(),
      '--oe-player-cover-radius': exterayondSettings.OEPlayerCoverRadius + 'px',
      '--oe-player-title-size': playerTitleSizes()[0] + 'px',
      '--oe-player-artist-size': playerTitleSizes()[1] + 'px',
      '--oe-player-controls-scale': '' + playerControlsScale(),
      '--oe-player-spin-duration': DISC_SPIN_DURATION,
      '--oe-rhythm-level': rhythmLevel().toFixed(3),
      '--oe-rhythm-bass': rhythmBass().toFixed(3),
      ...paletteVars()
    });

    const metadata = () => (
      <div class={styles.titleRow}>
        <Show when={canLike() && exterayondSettings.OEPlayerTitleAlign === 1}>
          <div class={styles.titleSpacer} aria-hidden="true" />
        </Show>
        <div class={styles.metadata}>
          <h2 dir="auto">{titles()?.title || i18n('AudioUnknownTitle')}</h2>
          <p dir="auto">{titles()?.performer || i18n('AudioUnknownArtist')}</p>
        </div>
        <Show when={canLike()}>
          <button
            type="button"
            class={styles.likeBtn}
            classList={{[styles.likeActive]: savedInProfile()}}
            disabled={savePending()}
            aria-label={I18n.format(savedInProfile() ? 'Exterayond.Player.RemoveFromProfile' : 'Exterayond.Player.SaveToProfile', true)}
            aria-pressed={savedInProfile()}
            onClick={toggleSaveToProfile}
          >
            <HeartIcon filled={savedInProfile()} />
          </button>
        </Show>
      </div>
    );

    const progressBlock = () => (
      <div class={styles.timeline} dir="ltr">
        {progress.container}
        <div class={styles.times}>
          <span>{toHHMMSS(time(), true)}</span>
          <span>{toHHMMSS(details().doc.duration, true)}</span>
        </div>
      </div>
    );

    const showModes = () => !details().isSlotted && exterayondSettings.OEPlayerShowModes;

    const controlsBlock = () => (
      <div class={styles.transport} classList={{[styles['is-compact-transport']]: !showModes()}} dir="ltr">
        <Show when={showModes()}>
          <button
            type="button"
            class={styles.modeBtn}
            classList={{[styles.active]: Boolean(params().shuffle)}}
            aria-label={I18n.format('Exterayond.Player.Shuffle', true)}
            aria-pressed={Boolean(params().shuffle)}
            onClick={toggleShuffle}
          >
            <IconTsx icon="shuffle" />
          </button>
        </Show>
        <button
          type="button"
          class={styles.skipBtn}
          aria-label={I18n.format('KeyboardShortcuts.Action.PreviousMedia', true)}
          onClick={() => run(() => controller.previous())}
        >
          <PrevGlyph />
        </button>
        <button
          type="button"
          class={styles.play}
          classList={{[styles['is-playing-btn']]: playing()}}
          aria-label={I18n.format(playing() ? 'Pause' : 'Play', true)}
          onClick={() => run(() => controller.toggle())}
        >
          <PlayGlyph playing={playing()} />
        </button>
        <button
          type="button"
          class={styles.skipBtn}
          disabled={details().isSlotted}
          aria-label={I18n.format('KeyboardShortcuts.Action.NextMedia', true)}
          onClick={() => run(() => controller.next())}
        >
          <NextGlyph />
        </button>
        <Show when={showModes()}>
          <button
            type="button"
            class={styles.modeBtn}
            classList={{[styles.active]: params().round || params().loop}}
            aria-label={I18n.format(params().loop ? 'Exterayond.Md3.RepeatTrack' : params().round ? 'Exterayond.Md3.RepeatPlaylist' : 'Exterayond.Md3.RepeatOff', true)}
            onClick={() => run(() => controller.cycleRepeatMode())}
          >
            <IconTsx icon={params().loop ? 'audio_repeat_single' : 'audio_repeat'} />
          </button>
        </Show>
      </div>
    );

    const actionsBlock = () => (
      <Show when={exterayondSettings.OEPlayerShowActions}>
        <div
          class={styles.actionsRow}
          classList={{[styles.actionsIsland]: exterayondSettings.OEPlayerActionsStyle === 1}}
        >
          <button
            type="button"
            class={styles.actionPill}
            aria-label={I18n.format('Exterayond.Player.Speed', true)}
            onClick={cycleSpeed}
          >
            {formatSpeed(params().playbackRate || 1)}
          </button>
          <button
            type="button"
            class={styles.actionPill}
            classList={{[styles.actionPillActive]: panel() === 'lyrics'}}
            aria-pressed={panel() === 'lyrics'}
            onClick={() => setPanel(panel() === 'lyrics' ? 'none' : 'lyrics')}
          >
            <IconTsx icon="message_text" />
            <span>{i18n('Exterayond.Player.Lyrics')}</span>
          </button>
          <button
            type="button"
            class={styles.actionPill}
            classList={{[styles.actionPillActive]: panel() === 'queue'}}
            aria-pressed={panel() === 'queue'}
            onClick={() => setPanel(panel() === 'queue' ? 'none' : 'queue')}
          >
            <IconTsx icon="list" />
            <span>{i18n('Exterayond.Player.Queue')}</span>
          </button>
        </div>
      </Show>
    );

    const showInChat = () => {
      const current = details();
      if(current.isLocal || current.isSavedMusic) return;
      context.hide();
      void appImManager.setInnerPeer({
        peerId: current.message.peerId,
        lastMsgId: current.message.mid
      });
    };

    const downloadTrack = () => {
      const doc = details().doc;
      setMenuOpen(false);
      void appDownloadManager.downloadToDisc({media: doc});
    };

    return (
      <>
        <Show when={bgMode() === 1 && coverStyle() !== 2}>
          <div class={`${styles.backdrop} ${styles.backdropGradient}`} aria-hidden="true" />
        </Show>
        <Show when={bgMode() === 2 && coverStyle() !== 2 && coverSrc()}>
          <div class={styles.backdrop} aria-hidden="true">
            <img class={styles.backdropImg} src={coverSrc()} alt="" />
            <div class={styles.backdropScrim} />
          </div>
        </Show>
        <Show when={exterayondSettings.OEPlayerRhythmBackground}>
          <div
            class={styles.rhythmBackdrop}
            style={{
              '--oe-rhythm-level': rhythmLevel().toFixed(3),
              '--oe-rhythm-bass': rhythmBass().toFixed(3)
            }}
            aria-hidden="true"
          />
        </Show>
        <div
          ref={contentEl}
          class={contentClass()}
          classList={{[styles['is-rhythm']]: exterayondSettings.OEPlayerRhythmBackground}}
          style={styleVars()}
          aria-label={I18n.format('Exterayond.Md3.Player', true)}
          onClick={() => menuOpen() && setMenuOpen(false)}
        >
          <div class={styles.topRow}>
            <button
              type="button"
              class={styles.topIconBtn}
              aria-label={I18n.format('Close', true)}
              onClick={() => context.hide()}
            >
              <ChevronDownGlyph />
            </button>
            <div
              class={styles.source}
              classList={{[styles.hidden]: !exterayondSettings.OEPlayerShowSource}}
              aria-hidden={!exterayondSettings.OEPlayerShowSource}
            >
              <span>{i18n(details().isSavedMusic ? 'Exterayond.Player.FromProfile' : 'Exterayond.Player.FromChat')}</span>
              <PeerTitleTsx peerId={details().message.peerId} meAsNotes={details().isSavedMusic} />
            </div>
            <div class={styles.headerActions} onClick={(e) => e.stopPropagation()}>
              <Show when={DOCUMENT_PICTURE_IN_PICTURE_SUPPORTED}>
                <button
                  type="button"
                  class={styles.topIconBtn}
                  aria-label={I18n.format('Exterayond.MusicPip.Open', true)}
                  onClick={() => { void import('@components/exterayondMusicPip').then(({default: openMusicPip}) => openMusicPip()); }}
                >
                  <IconTsx icon="pip" />
                </button>
              </Show>
              <Show when={!details().isLocal}>
                <button
                  type="button"
                  class={styles.topIconBtn}
                  aria-label="More"
                  onClick={() => setMenuOpen((open) => !open)}
                >
                  <IconTsx icon="more" />
                </button>
                <Show when={menuOpen()}>
                  <div class={styles.moreMenu} role="menu">
                    <Show when={!details().isSavedMusic}>
                      <button type="button" class={styles.moreMenuItem} role="menuitem" onClick={showInChat}>
                        <IconTsx icon="forward" />
                        <span>{i18n('Exterayond.Player.ShowInChat')}</span>
                      </button>
                    </Show>
                    <button type="button" class={styles.moreMenuItem} role="menuitem" onClick={downloadTrack}>
                      <IconTsx icon="download" />
                      <span>{i18n('Exterayond.Player.Download')}</span>
                    </button>
                    <button type="button" class={styles.moreMenuItem} role="menuitem" onClick={() => { setMenuOpen(false); toggleSaveToProfile(); }}>
                      <IconTsx icon="savedmessages" />
                      <span>{i18n(savedInProfile() ? 'Exterayond.Player.RemoveFromProfile' : 'Exterayond.Player.SaveToProfile')}</span>
                    </button>
                  </div>
                </Show>
              </Show>
            </div>
          </div>
          <Show when={panel() === 'none' && titleAbove()}>{metadata()}</Show>
          <Show when={panel() === 'lyrics'}>
            <Md3LyricsPanel
              state={lyricsState()}
              lyrics={lyricsData()}
              timeMs={time() * 1000}
              autoFetch={exterayondSettings.OEPlayerLrclibAllowed}
              onToggleAutoFetch={() => {
                const next = !exterayondSettings.OEPlayerLrclibAllowed;
                setExterayondSetting('OEPlayerLrclibAllowed', next);
                if(next) loadLyrics(true);
              }}
              onSeek={seekToMs}
              onOfferAccept={() => {
                setExterayondSetting('OEPlayerLrclibAllowed', true);
                loadLyrics(true);
              }}
              onRetry={() => loadLyrics(true)}
            />
          </Show>
          <Show when={panel() === 'queue'}>
            <Md3QueuePanel
              items={queueItems()}
              playing={playing()}
              shuffle={Boolean(params().shuffle)}
              onToggleShuffle={toggleShuffle}
              onJump={(peerId, mid) => {
                run(() => {
                  (controller as Partial<Pick<AppMediaPlaybackController, 'jumpToQueueItem'>>).jumpToQueueItem?.(peerId, mid);
                  refreshQueue();
                });
              }}
            />
          </Show>
          <div
            ref={coverBox}
            class={styles.cover}
            style={{display: panel() === 'none' ? undefined : 'none'}}
            classList={{
              [styles['is-swipeable']]: framed() && exterayondSettings.OEPlayerCoverSwipe,
              [styles['is-paused-scale']]: framed() && !playing()
            }}
          >
            <Show when={exterayondSettings.OEPlayerCoverExtend && !framed() && coverSrc()}>
              <img class={styles.coverExtend} src={coverSrc()} alt="" aria-hidden="true" />
            </Show>
            <IconTsx icon="music_filled" />
            <div ref={cover} class={styles.artwork} />
            <Show when={coverStyle() === 3}>
              <div class={styles.discHole} aria-hidden="true" />
            </Show>
          </div>
          <Show when={panel() === 'none' && !titleAbove()}>{metadata()}</Show>
          <For each={getPlayerBlockOrder()}>
            {(block) => (
              <Show when={block === 0} fallback={
                <Show when={block === 1} fallback={actionsBlock()}>
                  {controlsBlock()}
                </Show>
              }>
                {progressBlock()}
              </Show>
            )}
          </For>
        </div>
      </>
    );
  }

  createPopup(() => (
    <PopupElement class={styles.popup} managers={managers} closable>
      <Content />
    </PopupElement>
  ));
}
