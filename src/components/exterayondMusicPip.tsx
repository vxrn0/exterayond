import {createSignal, For, onCleanup, onMount, Show} from 'solid-js';
import {delegateEvents, render} from 'solid-js/web';
import DOCUMENT_PICTURE_IN_PICTURE_SUPPORTED from '@environment/documentPictureInPictureSupport';
import mirrorDocumentStyles from '@helpers/dom/mirrorDocumentStyles';
import ListenerSetter from '@helpers/listenerSetter';
import toHHMMSS from '@helpers/string/toHHMMSS';
import themeController from '@helpers/themeController';
import appMediaPlaybackController from '@components/appMediaPlaybackController';
import getAudioTitles from '@appManagers/utils/docs/getAudioTitles';
import {IconTsx} from '@components/iconTsx';
import {extractPaletteFromImage, paletteToCssVars, type Md3PlayerPalette} from '@components/popups/md3PlayerColors';
import {buildLyricsQuery, getCachedLyrics, type LyricsData} from '@components/popups/md3PlayerLyrics';
import wrapPhoto from '@components/wrappers/photo';
import {getMiddleware} from '@helpers/middleware';
import rootScope from '@lib/rootScope';
import {toastNew} from '@components/toast';
import {i18n} from '@lib/langPack';
import styles from './exterayondMusicPip.module.scss';

const PIP_COMPACT_W = 380;
const PIP_COMPACT_H = 196;
const PIP_LYRICS_H = 380;
const SPEEDS = [1, 1.25, 1.5, 2, 0.75] as const;

let pipState: {
  window: Window;
  dispose: () => void;
  disposeStyles: () => void;
} | undefined;

export function isMusicPipOpen(): boolean {
  return !!pipState;
}

export function closeMusicPip(): void {
  if(!pipState) return;
  const s = pipState;
  pipState = undefined;
  s.dispose();
  s.disposeStyles();
  try {
    s.window.close();
  } catch{}
}

function MusicPipApp(props: {pipWindow: Window}) {
  const [title, setTitle] = createSignal('');
  const [artist, setArtist] = createSignal('');
  const [playing, setPlaying] = createSignal(false);
  const [hasTrack, setHasTrack] = createSignal(false);
  const [currentTime, setCurrentTime] = createSignal(0);
  const [duration, setDuration] = createSignal(0);
  const [speed, setSpeed] = createSignal(1);
  const [loop, setLoop] = createSignal<0 | 1 | 2>(0);
  const [shuffle, setShuffle] = createSignal(false);
  const [palette, setPalette] = createSignal<Md3PlayerPalette | undefined>();
  const [showLyrics, setShowLyrics] = createSignal(false);
  const [lyrics, setLyrics] = createSignal<LyricsData | undefined>();

  let coverEl: HTMLDivElement | undefined;
  let coverCleanup: (() => void) | undefined;
  let lastDocId: DocId | undefined;
  const listeners = new ListenerSetter();
  const mediaListeners = new ListenerSetter();
  const middlewareHelper = getMiddleware();

  const syncFromController = () => {
    const details = appMediaPlaybackController.getPlayingDetails();
    if(!details || details.doc.type !== 'audio') {
      setHasTrack(false);
      setPlaying(false);
      return;
    }

    setHasTrack(true);
    setPlaying(!details.media.paused);
    setCurrentTime(details.media.currentTime || 0);
    setDuration(details.doc.duration || details.media.duration || 0);
    setSpeed(details.playbackParams.playbackRate || 1);
    setLoop(details.playbackParams.loop ? 2 : details.playbackParams.round ? 1 : 0);
    setShuffle(!!appMediaPlaybackController.shuffle);

    const titles = getAudioTitles(details.doc);
    setTitle(titles.title || 'Unknown Track');
    setArtist(titles.performer || '');

    const query = buildLyricsQuery(titles.title, titles.performer, details.doc.duration);
    setLyrics(query ? getCachedLyrics(query) : undefined);

    mediaListeners.removeAll();
    mediaListeners.add(details.media)('play', () => setPlaying(true));
    mediaListeners.add(details.media)('pause', () => setPlaying(false));
    mediaListeners.add(details.media)('timeupdate', () => setCurrentTime(details.media.currentTime || 0));

    if(details.doc.id !== lastDocId && coverEl) {
      lastDocId = details.doc.id;
      coverCleanup?.();
      coverEl.replaceChildren();
      setPalette(undefined);
      if(details.doc.thumbs?.length) {
        const child = middlewareHelper.get().create();
        coverCleanup = () => child.destroy();
        void wrapPhoto({
          photo: details.doc,
          message: null,
          container: coverEl,
          boxWidth: 128,
          boxHeight: 128,
          withoutPreloader: true,
          middleware: child.get(),
          managers: rootScope.managers
        }).then(() => {
          const img = coverEl?.querySelector('img');
          if(img?.complete) {
            setPalette(extractPaletteFromImage(img, themeController.isNight()));
          } else if(img) {
            img.addEventListener('load', () => setPalette(extractPaletteFromImage(img, themeController.isNight())), {once: true});
          }
        }).catch(() => {});
      }
    }
  };

  onMount(() => {
    listeners.add(appMediaPlaybackController)('play', syncFromController);
    listeners.add(appMediaPlaybackController)('pause', syncFromController);
    listeners.add(appMediaPlaybackController)('stop', syncFromController);
    listeners.add(appMediaPlaybackController)('playbackParams', syncFromController);
    syncFromController();
  });

  onCleanup(() => {
    listeners.removeAll();
    mediaListeners.removeAll();
    coverCleanup?.();
    middlewareHelper.destroy();
  });

  const cssVars = () => {
    const p = palette();
    if(!p) return {};
    const vars = paletteToCssVars(p);
    return {
      '--oe-mp-surface': vars['--oe-p-surface'],
      '--oe-mp-on-surface': vars['--oe-p-on-surface'],
      '--oe-mp-primary': vars['--oe-p-primary']
    };
  };

  const toggleLyrics = () => {
    const next = !showLyrics();
    setShowLyrics(next);
    try {
      props.pipWindow.resizeTo(PIP_COMPACT_W, next ? PIP_LYRICS_H : PIP_COMPACT_H);
    } catch{}
  };

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(speed() as (typeof SPEEDS)[number]);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    appMediaPlaybackController.playbackRate = next;
    setSpeed(next);
  };

  const cycleLoop = () => {
    const next = ((loop() + 1) % 3) as 0 | 1 | 2;
    appMediaPlaybackController.setPlaybackParams({
      ...appMediaPlaybackController.getPlaybackParams(),
      loop: next === 2,
      round: next === 1
    });
    setLoop(next);
  };

  const activeLyricIndex = () => {
    const lines = lyrics()?.lines;
    if(!lines?.length) return -1;
    const t = currentTime();
    let idx = -1;
    for(let i = 0; i < lines.length; i++) {
      if(lines[i].time !== undefined && lines[i].time! <= t) idx = i;
    }
    return idx;
  };

  return (
    <div class={styles.root} style={cssVars()}>
      <Show when={hasTrack()} fallback={<div class={styles.empty}>{i18n('Exterayond.MusicPip.NoTrack')}</div>}>
        <div class={styles.top}>
          <div class={styles.cover} ref={coverEl}>
            <IconTsx icon="audio_repeat" />
          </div>
          <div class={styles.meta}>
            <div class={styles.title}>{title()}</div>
            <Show when={artist()}>
              <div class={styles.artist}>{artist()}</div>
            </Show>
          </div>
        </div>
        <div class={styles.progressRow}>
          <span>{toHHMMSS(Math.floor(currentTime()))}</span>
          <input
            type="range"
            class={styles.seek}
            min={0}
            max={Math.max(1, duration())}
            step={0.1}
            value={Math.min(currentTime(), Math.max(1, duration()))}
            onInput={(e) => {
              const details = appMediaPlaybackController.getPlayingDetails();
              if(details) details.media.currentTime = Number(e.currentTarget.value);
              setCurrentTime(Number(e.currentTarget.value));
            }}
          />
          <span>{toHHMMSS(Math.floor(duration()))}</span>
        </div>
        <div class={styles.controls}>
          <button type="button" class={styles.iconBtn} onClick={cycleSpeed} title="Playback speed">
            {`${speed()}x`}
          </button>
          <div class={styles.centerControls}>
            <button
              type="button"
              class={`${styles.iconBtn} ${shuffle() ? styles.iconBtnActive : ''}`}
              onClick={() => {
                appMediaPlaybackController.shuffle = !shuffle();
                setShuffle(!shuffle());
              }}
              aria-label="Shuffle"
            >
              <IconTsx icon="shuffle" />
            </button>
            <button
              type="button"
              class={styles.iconBtn}
              onClick={() => appMediaPlaybackController.previous()}
              aria-label="Previous"
            >
              <IconTsx icon="previous" />
            </button>
            <button
              type="button"
              class={styles.playBtn}
              onClick={() => appMediaPlaybackController.toggle()}
              aria-label={playing() ? 'Pause' : 'Play'}
            >
              <IconTsx icon={playing() ? 'pause_filled' : 'play_filled'} />
            </button>
            <button
              type="button"
              class={styles.iconBtn}
              onClick={() => appMediaPlaybackController.next()}
              aria-label="Next"
            >
              <IconTsx icon="next" />
            </button>
            <button
              type="button"
              class={`${styles.iconBtn} ${loop() > 0 ? styles.iconBtnActive : ''}`}
              onClick={cycleLoop}
              aria-label="Repeat"
            >
              <IconTsx icon={loop() === 2 ? 'audio_repeat_single' : 'audio_repeat'} />
            </button>
          </div>
          <button
            type="button"
            class={`${styles.iconBtn} ${showLyrics() ? styles.iconBtnActive : ''}`}
            onClick={toggleLyrics}
            aria-label="Lyrics"
          >
            <IconTsx icon="blockquote" />
          </button>
        </div>
        <Show when={showLyrics()}>
          <div class={styles.lyricsBox}>
            <Show when={lyrics()?.lines?.length} fallback={<div>{i18n('Exterayond.MusicPip.NoLyrics')}</div>}>
              <For each={lyrics()!.lines}>
                {(line, idx) => (
                  <div class={`${styles.lyricLine} ${idx() === activeLyricIndex() ? styles.lyricLineActive : ''}`}>
                    {line.text}
                  </div>
                )}
              </For>
            </Show>
          </div>
        </Show>
      </Show>
    </div>
  );
}

export default async function openMusicPip(): Promise<void> {
  if(!DOCUMENT_PICTURE_IN_PICTURE_SUPPORTED) {
    toastNew({langPackKey: 'Exterayond.MusicPip.Unsupported'});
    return;
  }

  if(pipState) {
    try {
      pipState.window.focus();
    } catch{}
    return;
  }

  let pipWindow: Window;
  try {
    pipWindow = await window.documentPictureInPicture!.requestWindow({
      width: PIP_COMPACT_W,
      height: PIP_COMPACT_H
    });
  } catch{
    return;
  }

  const doc = pipWindow.document;
  const disposeStyles = mirrorDocumentStyles(document, doc);
  const reset = doc.createElement('style');
  reset.textContent = 'html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden}';
  doc.head.append(reset);
  doc.title = 'exterayond Player';
  if(themeController.isNight()) {
    doc.documentElement.classList.add('night');
  }

  delegateEvents([], document);
  const delegated = (document as unknown as {'_$DX_DELEGATE'?: Set<string>})['_$DX_DELEGATE'];
  if(delegated) delegateEvents([...delegated], doc);

  const root = doc.createElement('div');
  root.style.width = '100%';
  root.style.height = '100%';
  doc.body.append(root);

  const dispose = render(() => <MusicPipApp pipWindow={pipWindow} />, root);
  pipState = {window: pipWindow, dispose, disposeStyles};
  pipWindow.addEventListener('pagehide', closeMusicPip, {once: true});
}
