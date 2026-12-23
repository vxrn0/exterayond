import EventListenerBase from '@helpers/eventListenerBase';
import type {AppMediaPlaybackController} from '@components/appMediaPlaybackController';
import {audioDocument} from '@components/popupSandbox/fixtures';
import type {Message} from '@layer';

/** Disposable playback state; never plays media or contacts Telegram. */
export default function createMusicPlayerFixture(message: Message.message, trackDoc = audioDocument) {
  const events = new EventListenerBase<any>();
  const media = document.createElement('audio');
  let paused = true;
  Object.defineProperty(media, 'paused', {get: () => paused});
  const playbackParams = {volume: 1, muted: false, boost: 1, playbackRate: 1, loop: false, round: false, shuffle: false};
  let track = 1;
  const details = () => ({
    doc: {...trackDoc, type: 'audio', duration: 214, attributes: [{
      _: 'documentAttributeAudio', pFlags: {}, duration: 214,
      title: `Sandbox Track ${track}`, performer: 'Mock Artist'
    }]},
    message, media, playbackParams: {...playbackParams}, isSavedMusic: false, isLocal: true, isSlotted: false
  });
  const changeTrack = (delta: number) => {
    track = Math.max(1, Math.min(3, track + delta));
    media.currentTime = 0;
    events.dispatchEvent('play', details());
  };
  const controller = Object.assign(events, {
    get playbackRate() {
      return playbackParams.playbackRate;
    },
    set playbackRate(value: number) {
      playbackParams.playbackRate = value;
      events.dispatchEvent('playbackParams', {...playbackParams});
    },
    getPlayingDetails: details,
    getPlaybackParams: () => ({...playbackParams}),
    previous: () => changeTrack(-1),
    next: () => changeTrack(1),
    toggle: () => {
      paused = !paused;
      media.dispatchEvent(new Event(paused ? 'pause' : 'play'));
    },
    cycleRepeatMode: () => {
      if(!playbackParams.round) playbackParams.round = true;
      else if(playbackParams.loop) {
        playbackParams.round = false;
        playbackParams.loop = false;
      } else playbackParams.loop = true;
      events.dispatchEvent('playbackParams', {...playbackParams});
    },
    toggleShuffle: () => {
      playbackParams.shuffle = !playbackParams.shuffle;
      events.dispatchEvent('playbackParams', {...playbackParams});
    },
    getQueue: () => ({
      currentIndex: track - 1,
      items: [1, 2, 3].map((mid) => ({
        peerId: message.peerId,
        mid,
        message: {...message, mid},
        doc: {...trackDoc, type: 'audio', duration: 214, attributes: [{
          _: 'documentAttributeAudio', pFlags: {}, duration: 214,
          title: `Sandbox Track ${mid}`, performer: 'Mock Artist'
        }]},
        current: mid === track
      }))
    }),
    jumpToQueueItem: (_peerId: PeerId, mid: number) => {
      if(mid < 1 || mid > 3 || mid === track) return false;
      track = mid;
      media.currentTime = 0;
      events.dispatchEvent('play', details());
      return true;
    },
    stop: () => events.dispatchEvent('stop')
  });
  return controller as unknown as AppMediaPlaybackController;
}
