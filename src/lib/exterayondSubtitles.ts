/**
 * Client-side `.srt` / `.vtt` subtitle parser and `<video>` track attacher
 * (`VideoSubtitlesHelper`).
 */

const SRT_TIME_RE = /(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})/g;

/** Converts `.srt` subtitle content into WebVTT format. */
export const srtToVtt = (raw: string): string => {
  const normalized = raw.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if(normalized.startsWith('WEBVTT')) {
    return normalized;
  }
  const converted = normalized.replace(
    SRT_TIME_RE,
    '$1:$2:$3.$4 --> $5:$6:$7.$8'
  );
  return `WEBVTT\n\n${converted}\n`;
};

const SUBTITLE_ATTR = 'data-oe-custom-subtitle';

/** Removes any custom subtitle `<track>` previously attached to a video element. */
export const clearVideoSubtitles = (video: HTMLVideoElement): void => {
  const existing = video.querySelectorAll(`track[${SUBTITLE_ATTR}]`);
  existing.forEach((node) => {
    const track = node as HTMLTrackElement;
    if(track.src.startsWith('blob:')) {
      URL.revokeObjectURL(track.src);
    }
    track.remove();
  });
};

/** Attaches `.srt` or `.vtt` text as an active subtitle track on `video`. */
export const attachSubtitlesToVideo = (
  video: HTMLVideoElement,
  subtitleText: string,
  label = 'Custom subtitles',
  srclang = 'en'
): HTMLTrackElement => {
  clearVideoSubtitles(video);
  const vtt = srtToVtt(subtitleText);
  const blob = new Blob([vtt], {type: 'text/vtt;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const track = document.createElement('track');
  track.kind = 'subtitles';
  track.label = label;
  track.srclang = srclang;
  track.src = url;
  track.default = true;
  track.setAttribute(SUBTITLE_ATTR, '1');
  video.append(track);
  track.addEventListener('load', () => {
    if(track.track) track.track.mode = 'showing';
  }, {once: true});
  if(track.track) {
    track.track.mode = 'showing';
  }
  return track;
};

/** Opens a local `.srt`/`.vtt` file picker and attaches it to `video`. */
export const pickAndAttachSubtitles = (video: HTMLVideoElement): Promise<string | null> => {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.srt,.vtt,text/vtt';
    input.onchange = async() => {
      const file = input.files?.[0];
      if(!file) {
        resolve(null);
        return;
      }
      const text = await file.text();
      attachSubtitlesToVideo(video, text, file.name);
      resolve(file.name);
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
};
