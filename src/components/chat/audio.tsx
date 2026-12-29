import {createEffect, createRoot, createSignal, JSX, Show, onCleanup} from 'solid-js';
import appMediaPlaybackController, {AppMediaPlaybackController} from '@components/appMediaPlaybackController';
import cancelEvent from '@helpers/dom/cancelEvent';
import {attachClickEvent} from '@helpers/dom/clickEvent';
import PeerTitle from '@components/peerTitle';
import I18n, {i18n} from '@lib/langPack';
import {formatFullSentTime} from '@helpers/date';
import getAudioTitles from '@appManagers/utils/docs/getAudioTitles';
import MediaProgressLine from '@components/mediaProgressLine';
import VolumeSelector from '@components/volumeSelector';
import wrapEmojiText from '@lib/richTextProcessor/wrapEmojiText';
import {TabManagers} from '@lib/managers';
import getFwdFromName from '@appManagers/utils/messages/getFwdFromName';
import toHHMMSS from '@helpers/string/toHHMMSS';
import {PlaybackRateButton} from '@components/playbackRateButton';
import createAudioAnimatedIcon, {createPlayPauseIcon} from '@components/audioAnimatedIcon';
import apiManagerProxy from '@lib/apiManagerProxy';
import {doubleRaf} from '@helpers/schedulers';
import ListenerSetter from '@helpers/listenerSetter';
import SetTransition from '@components/singleTransition';
import {ChatType} from './chatType';
import type {AppImManager} from '@lib/appImManager';
import findUpClassName from '@helpers/dom/findUpClassName';
import toggleDisability from '@helpers/dom/toggleDisability';
import {openSavedMusicTab} from '@components/savedMusicActions';
import TopbarPlate, {createTopbarPlate} from '@components/chat/topbarPlate';
import Button from '@components/buttonTsx';
import documentFragmentToNodes from '@helpers/dom/documentFragmentToNodes';
import classNames from '@helpers/string/classNames';
import {setDirection} from '@helpers/dom/setInnerHTML';
import {hotReloadGuard} from '@lib/solidjs/hotReloadGuardProvider';
import {exterayondSettings, getPlayerMiniCover, getPlayerMiniProgress, miniProgressLineVisible} from '@stores/exterayondSettings';
import {extractPaletteFromImage} from '@components/popups/md3PlayerColors';
import themeController from '@helpers/themeController';
import wrapPhoto from '@components/wrappers/photo';
import {IconTsx} from '@components/iconTsx';
import {getMiddleware} from '@helpers/middleware';
import {bindManagersToSession} from '@lib/accounts/bindManagersToAccount';
import type {MyDocument} from '@appManagers/appDocsManager';

export type ChatAudioController = {
  container: HTMLElement,
  destroy: () => void
};

export default function createChatAudio(
  appImManager: AppImManager,
  managers: TabManagers
): ChatAudioController {
  const listenerSetter = new ListenerSetter();
  let duration: number;

  // ───────────────────────── Reactive state ─────────────────────────

  const [title, setTitle] = createSignal<JSX.Element>();
  const [subtitle, setSubtitle] = createSignal<JSX.Element>();
  const [timeText, setTimeText] = createSignal('');
  // the seek glyphs rest on their finished frame and replay on every press
  const rewindIcon = createAudioAnimatedIcon('rewind');
  const forwardIcon = createAudioAnimatedIcon('forward');
  let playIconContainer!: HTMLDivElement;
  const setPlayIcon = createPlayPauseIcon(() => playIconContainer);

  // The controller announces a play one task late (see its `onPlay`), so a press that lands inside
  // that gap is told about a play that is already over, and the glyph sits out the change. The media
  // itself is never late, so the plate follows it directly — the same rule the row's button follows.
  const mediaListenerSetter = new ListenerSetter();
  let playingMedia: HTMLMediaElement;
  const [playing, setPlaying] = createSignal(false);
  const [isMusic, setIsMusic] = createSignal(false);
  const [musicDoc, setMusicDoc] = createSignal<MyDocument>();
  const [progressFraction, setProgressFraction] = createSignal(0);
  const [miniPalette, setMiniPalette] = createSignal<{primary: string, container: string, onSurface: string}>();

  const applyMiniCoverPalette = (cover: HTMLDivElement) => {
    const img = cover?.querySelector<HTMLImageElement>('img');
    if(!img) {
      setMiniPalette(undefined);
      return;
    }
    const read = () => {
      let dark = true;
      try { dark = themeController.isNight(); } catch{}
      const palette = extractPaletteFromImage(img, dark);
      if(palette) {
        setMiniPalette({
          primary: palette.primary,
          container: palette.primaryContainer,
          onSurface: palette.onSurface
        });
      }
    };
    if(img.complete && img.naturalWidth > 0) read();
    else img.addEventListener('load', read, {once: true});
  };

  const MusicCover = () => {
    let cover: HTMLDivElement;
    createEffect(() => {
      const doc = musicDoc();
      setMiniPalette(undefined);
      if(!exterayondSettings.OEAppearanceMd3MiniPlayer || !doc?.thumbs?.length) return;
      // * PLAYER-22: a hidden cover has no box to render into — the artwork
      // * is not fetched for it (Android's mini view binds no artwork for its
      // * hidden cover either); the store read keeps the wrap live for the
      // * rounded/round modes
      if(getPlayerMiniCover() === 2) return;
      const middleware = getMiddleware();
      const boundManagers = bindManagersToSession(managers);
      void wrapPhoto({
        photo: doc, message: null, container: cover, boxWidth: 36, boxHeight: 36,
        withoutPreloader: true, middleware: middleware.get(), managers: boundManagers
      }).then(() => applyMiniCoverPalette(cover)).catch(() => {});
      onCleanup(() => {
        middleware.destroy();
        cover.replaceChildren();
      });
    });
    return <div class="pinned-audio-cover"><IconTsx icon="music_filled" /><div ref={cover} class="pinned-audio-artwork" /></div>;
  };
  const syncPlayIcon = () => {
    const isPlaying = !!playingMedia && !playingMedia.paused;
    setPlaying(isPlaying);
    setPlayIcon(isPlaying);
  };

  const followMedia = (media: HTMLMediaElement) => {
    if(playingMedia !== media) {
      mediaListenerSetter.removeAll();
      playingMedia = media;
      (['play', 'pause', 'emptied'] as const).forEach((event) => {
        mediaListenerSetter.add(media)(event, syncPlayIcon);
      });
    }

    syncPlayIcon();
  };

  const [repeatIcon, setRepeatIcon] = createSignal<Icon>('audio_repeat');

  // A track picked in the music search popup plays off a message that only ever existed inside that
  // popup — there is nothing to open, so the plate's content stops being a button altogether.
  const [sourceInert, setInert] = createSignal(false);
  const inert = () => sourceInert() && !(isMusic() && exterayondSettings.OEAppearanceMd3Player);

  // Refs to JSX-rendered buttons that need imperative classList toggles or
  // disability state changes after the initial render.
  let prevEl!: HTMLElement;
  let nextEl!: HTMLElement;
  let repeatEl!: HTMLElement;
  let closeEl!: HTMLElement;

  // ───────────────────────── Imperative widgets ─────────────────────────

  const playbackRateButton = PlaybackRateButton({direction: 'bottom-left'});

  const volumeSelector = new VolumeSelector({listenerSetter, vertical: true, useGlobalVolume: 'auto'});
  const volumeProgressLineContainer = document.createElement('div');
  volumeProgressLineContainer.classList.add('progress-line-container');
  // * a horizontal slider turned upright: it fills from the bottom whatever the reading direction
  volumeProgressLineContainer.dir = 'ltr';
  volumeProgressLineContainer.append(volumeSelector.container);
  const tunnel = document.createElement('div');
  tunnel.classList.add('pinned-audio-volume-tunnel');
  volumeSelector.btn.classList.add('pinned-audio-volume');
  volumeSelector.btn.prepend(tunnel);
  volumeSelector.btn.append(volumeProgressLineContainer);

  const progressLine = new MediaProgressLine({
    withTransition: true,
    useTransform: true,
    onTimeUpdate: (t) => {
      setTimeText(toHHMMSS(t, true));
      setProgressFraction(duration > 0 ? Math.max(0, Math.min(1, t / duration)) : 0);
    }
  });
  progressLine.container.classList.add('pinned-audio-progress');

  // ───────────────────────── Plate ─────────────────────────

  // The audio plate uses its own visibility logic (`is-visible` + `body.is-pinned-audio-shown`)
  // wired below in `toggle()`. The default `hide` class would conflict with the SCSS
  // `:not(.is-visible) { display: none !important }` rule, so we keep the plate root unmarked.
  const plate = createTopbarPlate({
    modifier: 'audio',
    height: 48,
    initiallyHidden: false,
    class: () => isMusic() ? 'is-music' : '',
    render: () => (
      <>
        <TopbarPlate.Body noRipple>
          {/* playback runs along the tape, not the reading direction: previous stays on the left */}
          <div class="pinned-audio-transport" dir="ltr">
            <Button
              ref={prevEl}
              class="btn-icon"
              noRipple
              aria-label={I18n.format('KeyboardShortcuts.Action.PreviousMedia', true)}
              onClick={(e) => { cancelEvent(e); rewindIcon.play(); appMediaPlaybackController.previous(); }}
            >
              {rewindIcon.element}
            </Button>
            <Button
              class="btn-icon pinned-audio-ico"
              noRipple
              aria-label={I18n.format(playing() ? 'Pause' : 'Play', true)}
              onClick={(e) => { cancelEvent(e); appMediaPlaybackController.toggle(); }}
            >
              <Show when={isMusic() && exterayondSettings.OEAppearanceMd3MiniPlayer && getPlayerMiniProgress() === 0}>
                <svg class="pinned-audio-ring" viewBox="0 0 36 36" aria-hidden="true">
                  <circle class="pinned-audio-ring-track" cx="18" cy="18" r="16" />
                  <circle
                    class="pinned-audio-ring-fill"
                    cx="18"
                    cy="18"
                    r="16"
                    stroke-dasharray={`${2 * Math.PI * 16}`}
                    stroke-dashoffset={`${2 * Math.PI * 16 * (1 - progressFraction())}`}
                  />
                </svg>
              </Show>
              <div class="pinned-audio-play-icon" ref={playIconContainer} />
            </Button>
            <Button
              ref={nextEl}
              class="btn-icon"
              noRipple
              aria-label={I18n.format('KeyboardShortcuts.Action.NextMedia', true)}
              onClick={(e) => { cancelEvent(e); forwardIcon.play(); appMediaPlaybackController.next(); }}
            >
              {forwardIcon.element}
            </Button>
          </div>
          <MusicCover />
          <TopbarPlate.Content class={classNames('hover-effect', inert() && 'pinned-audio-content-inert')} ripple clickable disabled={inert()}>
            <TopbarPlate.Title dir="auto">{title()}</TopbarPlate.Title>
            <TopbarPlate.Subtitle>
              <span class="pinned-audio-time">{timeText()}</span>
              {/* * PLAYER-27 (`OEPlayerMiniArtist`, default true): the artist
                * leaves the subtitle; a voice message's date is not an artist
                * and stays like Android's own mini player */}
              <Show when={!(isMusic() && !exterayondSettings.OEPlayerMiniArtist)}>
                {' • '}
                {subtitle()}
              </Show>
            </TopbarPlate.Subtitle>
          </TopbarPlate.Content>
          <div class="pinned-container-wrapper-utils pinned-audio-wrapper-utils">
            {volumeSelector.btn}
            {playbackRateButton.element}
            <Button.Icon
              ref={repeatEl}
              icon={repeatIcon()}
              noRipple
              aria-label={I18n.format('Schedule.Repeat', true)}
              onClick={(e) => {
                cancelEvent(e);
                appMediaPlaybackController.cycleRepeatMode();
              }}
            />
            <TopbarPlate.CloseButton
              ref={closeEl}
              onClick={() => appMediaPlaybackController.stop(undefined, true)}
            />
          </div>
        </TopbarPlate.Body>
        {/* * PLAYER-24 (`OEPlayerMiniProgress`): the web plate's only progress
          * surface is the bottom line — "none" removes it, the ring and the
          * border draw along shapes the web does not have and keep the line */}
        <Show when={!isMusic() || !exterayondSettings.OEAppearanceMd3MiniPlayer || miniProgressLineVisible()}>
          <div class="pinned-audio-progress-wrapper" dir="ltr">
            {progressLine.container}
          </div>
        </Show>
      </>
    )
  });

  // PLAYER-29/30 (`OEPlayerMiniNext`/`OEPlayerMiniClose`, defaults true = the
  // stock plate): the next-track and close buttons leave with their toggles
  // off, like Android's `PlayerMiniView.applyStyle` hides its own rows. The
  // plate is created imperatively, outside any Solid root — these effects get
  // their own and the dispose rides the plate's destroy.
  const disposeMiniToggles = createRoot((dispose) => {
    createEffect(() => prevEl.classList.toggle('hide', isMusic() && exterayondSettings.OEAppearanceMd3MiniPlayer && !exterayondSettings.OEPlayerMiniPrevious));
    createEffect(() => nextEl.classList.toggle('hide', !exterayondSettings.OEPlayerMiniNext));
    createEffect(() => closeEl.classList.toggle('hide', !exterayondSettings.OEPlayerMiniClose));
    createEffect(() => {
      plate.container.style.setProperty('--oe-mini-progress', `${Math.round(progressFraction() * 1000) / 10}%`);
    });
    createEffect(() => {
      const palette = isMusic() && exterayondSettings.OEAppearanceMd3MiniPlayer && exterayondSettings.OEPlayerMiniColors === 0
        ? miniPalette()
        : undefined;
      if(palette) {
        plate.container.style.setProperty('--oe-mini-primary', palette.primary);
        plate.container.style.setProperty('--oe-mini-container', palette.container);
        plate.container.style.setProperty('--oe-mini-on-surface', palette.onSurface);
      } else {
        plate.container.style.removeProperty('--oe-mini-primary');
        plate.container.style.removeProperty('--oe-mini-container');
        plate.container.style.removeProperty('--oe-mini-on-surface');
      }
    });
    return dispose;
  });

  // Click on the central content (title/subtitle) → open the source chat /
  // saved music tab. Clicks anywhere else on the plate do nothing.
  attachClickEvent(plate.container, (e) => {
    if(inert() || !findUpClassName(e.target, 'pinned-container-content')) {
      return;
    }

    if(isMusic() && exterayondSettings.OEAppearanceMd3Player) {
      hotReloadGuard.showMd3Player(appMediaPlaybackController);
      return;
    }

    const mid = +plate.container.dataset.mid;
    const peerId = plate.container.dataset.peerId.toPeerId();
    const savedMusicDocId = plate.container.dataset.savedMusicDocId;
    if(savedMusicDocId) {
      openSavedMusicTab(hotReloadGuard.appSidebarRight, peerId);
      return;
    }

    const searchContext = appMediaPlaybackController.getSearchContext();
    appImManager.setInnerPeer({
      peerId,
      lastMsgId: mid,
      type: searchContext.isScheduled ? ChatType.Scheduled : undefined,
      threadId: searchContext.threadId
    });
  }, {listenerSetter});

  // ───────────────────────── State / event handlers ─────────────────────────

  function toggle(hide?: boolean): void {
    const current = !plate.container.classList.contains('is-visible');
    if((hide ??= !current) === current) return;
    if(hide) playbackRateButton.closeMenu();

    SetTransition({
      element: plate.container,
      duration: 250,
      className: 'is-visible',
      forwards: !hide,
      onTransitionStart: () => {
        doubleRaf().then(() => {
          document.body.classList.toggle('is-pinned-audio-shown', !hide);
        });
      }
    });
  }

  const onPlaybackParams = (playbackParams: ReturnType<AppMediaPlaybackController['getPlaybackParams']>) => {
    playbackRateButton.setIcon();
    playbackRateButton.element.classList.toggle('active', playbackParams.playbackRate !== 1);
    setRepeatIcon(playbackParams.loop ? 'audio_repeat_single' : 'audio_repeat');
    repeatEl.classList.toggle('active', playbackParams.loop || playbackParams.round);
  };

  const onMediaPlay = ({doc, message, media, playbackParams, isSavedMusic, isLocal, isSlotted}: ReturnType<AppMediaPlaybackController['getPlayingDetails']>) => {
    let titleVal: JSX.Element, subtitleVal: JSX.Element;
    const isMusic = doc.type !== 'voice' && doc.type !== 'round';
    setIsMusic(isMusic);
    setMusicDoc(isMusic ? doc : undefined);
    if(!isMusic) {
      titleVal = new PeerTitle({peerId: message.fromId, fromName: getFwdFromName(message.fwd_from)}).element;
      subtitleVal = formatFullSentTime(message.date);
    } else {
      const titles = getAudioTitles(doc);
      titleVal = wrapEmojiText(titles?.title);
      subtitleVal = titles?.performer ? wrapEmojiText(titles.performer) : i18n('AudioUnknownArtist');
    }

    // Slotted media (e.g. poll description / explanation audio) is played in
    // isolation — there's no next track to advance to, and looping/repeat
    // doesn't make sense for a one-off attachment. `previous` stays enabled
    // because `seekToStart` lets it act as a "restart" button.
    repeatEl.classList.toggle('hide', !isMusic || isSlotted);
    onPlaybackParams(playbackParams);
    volumeSelector.setMaxVolume(isMusic ? 1 : 2);
    volumeSelector.setGlobalVolume();

    progressLine.setMedia({media, duration: duration = doc.duration});
    toggleDisability([prevEl, nextEl], !message.peerId);
    // Visually mute the next button for slotted playback — there's no
    // next track to advance to. The click handler is a safe no-op on the
    // empty list loader, so we leave the button enabled.
    nextEl.classList.toggle('pinned-audio-no-next', isSlotted);

    plate.container.dataset.peerId = '' + message.peerId;
    plate.container.dataset.mid = '' + message.mid;
    if(isSavedMusic) {
      plate.container.dataset.savedMusicDocId = '' + doc.id;
    } else {
      delete plate.container.dataset.savedMusicDocId;
    }

    // The saved-music tab is a real destination even for a locally built message; anything else
    // local (the music picker) has none.
    setInert(!isSavedMusic && isLocal);

    setTitle(titleVal);

    // Solid is throwing an error when trying to set the subtitle as a fragment / array of nodes
    const subtitleSpan = document.createElement('span');
    // * a performer's name, isolated from the time before it
    setDirection(subtitleSpan);
    subtitleSpan.append(subtitleVal);

    setSubtitle(subtitleSpan);

    followMedia(media);
    toggle(false);
  };

  const onPause = () => syncPlayIcon();
  const onStop = () => {
    setMusicDoc(undefined);
    toggle(true);
  };

  const toggleActivity = (active: boolean) => {
    apiManagerProxy.invokeVoid('toggleUninteruptableActivity', {
      activity: 'PlayingMedia',
      active
    });
  };

  listenerSetter.add(appMediaPlaybackController)('play', () => toggleActivity(true));
  listenerSetter.add(appMediaPlaybackController)('pause', () => toggleActivity(false));
  listenerSetter.add(appMediaPlaybackController)('stop', () => toggleActivity(false));
  listenerSetter.add(appMediaPlaybackController)('play', onMediaPlay);
  listenerSetter.add(appMediaPlaybackController)('pause', onPause);
  listenerSetter.add(appMediaPlaybackController)('stop', onStop);
  listenerSetter.add(appMediaPlaybackController)('playbackParams', onPlaybackParams);

  const playingDetails = appMediaPlaybackController.getPlayingDetails();
  if(playingDetails) {
    onMediaPlay(playingDetails);
    onPlaybackParams(playingDetails.playbackParams);
  }

  return {
    container: plate.container,
    destroy: () => {
      playbackRateButton.closeMenu();
      progressLine?.removeListeners();
      listenerSetter.removeAll();
      mediaListenerSetter.removeAll();
      plate.destroy();
      disposeMiniToggles();
      // * the class drives the topbar's floating-audio height reservation —
      // * a destroyed plate must not leave a phantom gap behind
      document.body.classList.remove('is-pinned-audio-shown');
    }
  };
}
