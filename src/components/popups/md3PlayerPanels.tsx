import {createEffect, createMemo, For, Show} from 'solid-js';
import type {MyDocument} from '@appManagers/appDocsManager';
import getAudioTitles from '@appManagers/utils/docs/getAudioTitles';
import {IconTsx} from '@components/iconTsx';
import toHHMMSS from '@helpers/string/toHHMMSS';
import I18n, {i18n} from '@lib/langPack';
import {lyricIndexAt, type LyricLine, type LyricsData} from '@components/popups/md3PlayerLyrics';
import styles from '@components/popups/md3Player.module.scss';

export type Md3LyricsState = 'idle' | 'loading' | 'offer' | 'not_found' | 'error' | 'instrumental' | 'ready';

export type Md3QueueEntry = {
  peerId: PeerId;
  mid: number;
  doc?: MyDocument;
  current: boolean;
};

/**
 * Inline synced/plain lyrics panel for the MD3 music player (LYRICS-01..03).
 */
export function Md3LyricsPanel(props: {
  state: Md3LyricsState;
  lyrics?: LyricsData;
  timeMs: number;
  autoFetch: boolean;
  onToggleAutoFetch: () => void;
  onSeek: (ms: number) => void;
  onOfferAccept: () => void;
  onRetry: () => void;
}) {
  let scrollRef: HTMLDivElement | undefined;
  let lastActive = -1;
  let userPausedUntil = 0;

  const activeIndex = createMemo(() =>
    props.state === 'ready' ? lyricIndexAt(props.lyrics, props.timeMs) : -1
  );

  createEffect(() => {
    const idx = activeIndex();
    if(idx < 0 || idx === lastActive || !scrollRef) return;
    lastActive = idx;
    if(Date.now() < userPausedUntil) return;
    const node = scrollRef.querySelector<HTMLElement>(`[data-lyric-index="${idx}"]`);
    if(node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({block: 'center', behavior: 'smooth'});
    }
  });

  const sourceLabel = () => {
    const data = props.lyrics;
    if(!data) return '';
    const provider = data.provider || 'LRCLIB';
    return data.synced
      ? I18n.format('Exterayond.Player.Lyrics.SourceSynced', true, [provider])
      : I18n.format('Exterayond.Player.Lyrics.SourcePlain', true, [provider]);
  };

  const renderLineContent = (line: LyricLine, lineIdx: number, nextLineTime?: number) => {
    const words = line.words;
    if(!words?.length || lineIdx !== activeIndex()) {
      return line.text;
    }
    return (
      <For each={words}>
        {(word, wIdx) => {
          const progress = () => {
            const now = props.timeMs;
            if(now < word.time) return 0;
            const end = word.endTime ?? words[wIdx() + 1]?.time ?? nextLineTime ?? (word.time + 600);
            if(now >= end || end <= word.time) return 1;
            return Math.max(0, Math.min(1, (now - word.time) / (end - word.time)));
          };
          const pct = () => `${(progress() * 100).toFixed(1)}%`;
          return (
            <span
              class={styles.lyricWord}
              classList={{
                [styles.lyricWordPast]: progress() >= 1,
                [styles.lyricWordActive]: progress() > 0 && progress() < 1
              }}
              style={{'--word-progress': pct()}}
            >
              {word.text}
            </span>
          );
        }}
      </For>
    );
  };

  return (
    <div class={styles.panelCard}>
      <div class={styles.panelHeader}>
        <strong>{i18n('Exterayond.Player.Lyrics')}</strong>
        <button
          type="button"
          class={styles.queueChip}
          classList={{[styles.queueChipActive]: props.autoFetch}}
          aria-pressed={props.autoFetch}
          onClick={props.onToggleAutoFetch}
        >
          <span>{i18n('Exterayond.Player.Lyrics.AutoFetch')}</span>
        </button>
      </div>
      <Show
        when={props.state === 'ready' && props.lyrics}
        fallback={
          <div class={styles.lyricsState}>
            <IconTsx icon="music_filled" />
            <Show when={props.state === 'loading'}>
              <p>{i18n('Exterayond.Player.Lyrics.Loading')}</p>
            </Show>
            <Show when={props.state === 'offer'}>
              <strong>{i18n('Exterayond.Player.Lyrics.OfferTitle')}</strong>
              <p>{i18n('Exterayond.Player.Lyrics.OfferText')}</p>
              <button type="button" class={styles.lyricsActionBtn} onClick={props.onOfferAccept}>
                {i18n('Exterayond.Player.Lyrics.OfferButton')}
              </button>
              <p class={styles.lyricsHint}>{i18n('Exterayond.Player.Lyrics.OfferHint')}</p>
            </Show>
            <Show when={props.state === 'not_found'}>
              <strong>{i18n('Exterayond.Player.Lyrics.NotFound')}</strong>
            </Show>
            <Show when={props.state === 'instrumental'}>
              <strong>{i18n('Exterayond.Player.Lyrics.Instrumental')}</strong>
            </Show>
            <Show when={props.state === 'error'}>
              <strong>{i18n('Exterayond.Player.Lyrics.Error')}</strong>
              <button type="button" class={styles.lyricsActionBtn} onClick={props.onRetry}>
                {i18n('Exterayond.Player.Lyrics.Retry')}
              </button>
            </Show>
          </div>
        }
      >
        <div
          ref={scrollRef}
          class={styles.lyricsScroll}
          onWheel={() => { userPausedUntil = Date.now() + 2500; }}
          onTouchMove={() => { userPausedUntil = Date.now() + 2500; }}
        >
          <For each={props.lyrics!.lines}>
            {(line, idx) => (
              <Show
                when={line.text}
                fallback={<div class={`${styles.lyricLine} ${styles.lyricLineSpacer}`} />}
              >
                <button
                  type="button"
                  data-lyric-index={idx()}
                  class={styles.lyricLine}
                  classList={{
                    [styles.lyricLineSynced]: props.lyrics!.synced,
                    [styles.lyricLineActive]: idx() === activeIndex()
                  }}
                  disabled={!props.lyrics!.synced}
                  onClick={() => props.lyrics!.synced && props.onSeek(line.time)}
                >
                  {renderLineContent(line, idx(), props.lyrics!.lines[idx() + 1]?.time)}
                </button>
              </Show>
            )}
          </For>
        </div>
        <div class={styles.lyricsSource}>{sourceLabel()}</div>
      </Show>
    </div>
  );
}

/**
 * Inline playback queue panel for the MD3 music player (PLAYER-19).
 */
export function Md3QueuePanel(props: {
  items: Md3QueueEntry[];
  playing: boolean;
  shuffle: boolean;
  onToggleShuffle: () => void;
  onJump: (peerId: PeerId, mid: number) => void;
}) {
  return (
    <div class={styles.panelCard}>
      <div class={styles.panelHeader}>
        <div>
          <strong>{i18n('Exterayond.Player.Queue')}</strong>
          <Show when={props.items.length > 0}>
            {' · '}
            <span>{I18n.format('Exterayond.Player.QueueCount', true, [props.items.length])}</span>
          </Show>
        </div>
        <button
          type="button"
          class={styles.queueChip}
          classList={{[styles.queueChipActive]: props.shuffle}}
          aria-pressed={props.shuffle}
          onClick={props.onToggleShuffle}
        >
          <IconTsx icon="shuffle" />
          <span>{i18n('Exterayond.Player.Shuffle')}</span>
        </button>
      </div>
      <Show
        when={props.items.length > 0}
        fallback={
          <div class={styles.lyricsState}>
            <p>{i18n('Exterayond.Player.QueueEmpty')}</p>
          </div>
        }
      >
        <div class={styles.queueScroll}>
          <For each={props.items}>
            {(item) => {
              const titles = () => item.doc ? getAudioTitles(item.doc) : undefined;
              return (
                <button
                  type="button"
                  class={styles.queueItem}
                  classList={{[styles.queueItemActive]: item.current}}
                  onClick={() => props.onJump(item.peerId, item.mid)}
                >
                  <div class={styles.queueIcon}>
                    <IconTsx icon="music_filled" />
                  </div>
                  <div class={styles.queueMeta}>
                    <strong dir="auto">{titles()?.title || i18n('AudioUnknownTitle')}</strong>
                    <span dir="auto">{titles()?.performer || i18n('AudioUnknownArtist')}</span>
                  </div>
                  <Show
                    when={item.current}
                    fallback={
                      <Show when={item.doc?.duration}>
                        <span class={styles.queueDuration}>{toHHMMSS(item.doc!.duration, true)}</span>
                      </Show>
                    }
                  >
                    <span class={styles.queueEqualizer} classList={{[styles['is-playing']]: props.playing}}>
                      <i /><i /><i />
                    </span>
                  </Show>
                </button>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}
