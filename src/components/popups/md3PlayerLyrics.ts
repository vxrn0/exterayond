/**
 * LRC lyrics parser and LRCLIB online lyrics client for the MD3 music player
 * (LYRICS-01..03 / Android `Lyrics.java` + `OnlineLyrics.java`).
 *
 * Network access only runs when explicitly requested by the caller (gated by
 * `OEPlayerLrclibAllowed` or an explicit user button click).
 */

export type LyricWord = {
  time: number;
  endTime?: number;
  text: string;
};

export type LyricLine = {
  /** Timestamp in milliseconds, or `-1` for plain unsynced lyrics. */
  time: number;
  text: string;
  /** Optional word-by-word timestamps (ELRC `<mm:ss.xx>`, TTML `<span>`, or `yrc`). */
  words?: LyricWord[];
};

export type LyricsSource = 'file' | 'online';

export type LyricsData = {
  lines: LyricLine[];
  synced: boolean;
  instrumental: boolean;
  source: LyricsSource;
  provider?: string;
};

export type LyricsQuery = {
  artist?: string;
  title: string;
  album?: string;
  duration: number;
  key: string;
};

export type LyricsFetchResult = {
  lyrics?: LyricsData;
  status: 'ok' | 'not_found' | 'error';
};

const TIME_RE = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?]/g;
const WORD_TAG_RE = /<(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?>/g;
const YRC_LINE_RE = /^\[(\d+),(\d+)](.+)$/;
const YRC_WORD_RE = /\((\d+),(\d+),\d+\)([^(]*)/g;
const OFFSET_RE = /^\[offset:\s*([+-]?\d+)\s*]/i;
const META_RE = /^\[[a-zA-Z#]+:.*]$/;
const AUDIO_EXT_RE = /\.(mp3|m4a|flac|ogg|oga|opus|wav|aac|alac|wma)$/i;
const DECORATION_RE = /\s*[([][^)\]]*(official|lyric|video|audio|visualizer|remaster|hq|hd)[^)\]]*[)\]]/gi;

const LRCLIB_BASE = 'https://lrclib.net/api/';
const LRCLIB_PROVIDER = 'LRCLIB';
const LYRICS_OVH_BASE = 'https://api.lyrics.ovh/v1/';
const CACHE_PREFIX = 'oe_lyrics_v1:';
const MAX_CACHE_ENTRIES = 40;
const MAX_DURATION_DIFF = 3;

const memoryCache = new Map<string, LyricsData>();
const missingKeys = new Set<string>();

function toMillis(min: string, sec: string, frac?: string): number {
  let ms = Number.parseInt(min, 10) * 60_000 + Number.parseInt(sec, 10) * 1000;
  if(frac) {
    const f = Number.parseInt(frac, 10);
    if(frac.length === 1) ms += f * 100;
    else if(frac.length === 2) ms += f * 10;
    else ms += f;
  }
  return ms;
}

function parseTtmlTimestamp(raw: string | null): number {
  if(!raw) return -1;
  const trimmed = raw.trim();
  const hms = /^(\d+):(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/.exec(trimmed);
  if(hms) {
    return Number.parseInt(hms[1], 10) * 3_600_000 + toMillis(hms[2], hms[3], hms[4]);
  }
  const msMatch = /^(\d{1,3}):(\d{1,2})(?:[.,](\d{1,3}))?$/.exec(trimmed);
  if(msMatch) {
    return toMillis(msMatch[1], msMatch[2], msMatch[3]);
  }
  const secMatch = /^(\d+(?:\.\d+)?)s$/i.exec(trimmed);
  if(secMatch) return Math.round(Number.parseFloat(secMatch[1]) * 1000);
  return -1;
}

function parseTtmlLyrics(xml: string, source: LyricsSource, provider?: string): LyricsData | undefined {
  if(typeof DOMParser === 'undefined') return undefined;
  try {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if(doc.querySelector('parsererror')) return undefined;
    const paragraphs = Array.from(doc.getElementsByTagName('p'));
    const lines: LyricLine[] = [];
    for(const p of paragraphs) {
      const startMs = parseTtmlTimestamp(p.getAttribute('begin'));
      if(startMs < 0) continue;
      const spans = Array.from(p.getElementsByTagName('span'));
      const words: LyricWord[] = [];
      for(const span of spans) {
        const wStart = parseTtmlTimestamp(span.getAttribute('begin'));
        const wEnd = parseTtmlTimestamp(span.getAttribute('end'));
        const wText = span.textContent || '';
        if(wStart >= 0 && wText.trim()) {
          words.push({time: wStart, endTime: wEnd >= 0 ? wEnd : undefined, text: wText});
        }
      }
      const text = (p.textContent || '').replace(/\s+/g, ' ').trim();
      if(!text) continue;
      lines.push(words.length ? {time: startMs, text, words} : {time: startMs, text});
    }
    if(!lines.length) return undefined;
    lines.sort((a, b) => a.time - b.time);
    return {lines, synced: true, instrumental: false, source, provider};
  } catch{
    return undefined;
  }
}

function parseEnhancedWords(rawContent: string, offset: number): {text: string; words?: LyricWord[]} {
  WORD_TAG_RE.lastIndex = 0;
  const words: LyricWord[] = [];
  let lastEnd = 0;
  let pendingTime: number | null = null;
  let match: RegExpExecArray | null;
  let plain = '';

  while((match = WORD_TAG_RE.exec(rawContent))) {
    const seg = rawContent.slice(lastEnd, match.index);
    plain += seg;
    if(pendingTime !== null && seg) {
      words.push({time: Math.max(0, pendingTime - offset), text: seg});
    }
    pendingTime = toMillis(match[1], match[2], match[3]);
    lastEnd = match.index + match[0].length;
  }
  const tail = rawContent.slice(lastEnd);
  plain += tail;
  if(pendingTime !== null && tail) {
    words.push({time: Math.max(0, pendingTime - offset), text: tail});
  }
  const text = plain.trim();
  return words.length ? {text, words} : {text};
}

/**
 * Parses `.lrc` (including enhanced `<mm:ss.xx>` word-by-word tags), `yrc`
 * karaoke lines, TTML XML (`<p begin="..." end="...">`), or plain lyrics.
 */
export function parseLyrics(text: string | undefined | null, source: LyricsSource = 'file', provider?: string): LyricsData | undefined {
  if(!text) return undefined;
  const trimmedStart = text.trimStart();
  if(trimmedStart.startsWith('<?xml') || trimmedStart.startsWith('<tt')) {
    const ttml = parseTtmlLyrics(text, source, provider);
    if(ttml) return ttml;
  }

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const raw = normalized.split('\n');
  let offset = 0;
  const timed: LyricLine[] = [];

  for(const row of raw) {
    const line = row.trim();
    const offMatch = OFFSET_RE.exec(line);
    if(offMatch) {
      const parsed = Number.parseInt(offMatch[1], 10);
      if(Number.isFinite(parsed)) offset = parsed;
      continue;
    }

    const yrcMatch = YRC_LINE_RE.exec(line);
    if(yrcMatch) {
      const startMs = Number.parseInt(yrcMatch[1], 10);
      const body = yrcMatch[3];
      const words: LyricWord[] = [];
      let plain = '';
      YRC_WORD_RE.lastIndex = 0;
      let wm: RegExpExecArray | null;
      while((wm = YRC_WORD_RE.exec(body))) {
        const wStart = Number.parseInt(wm[1], 10);
        const wDur = Number.parseInt(wm[2], 10);
        const wText = wm[3] || '';
        plain += wText;
        if(wText) {
          words.push({time: Math.max(0, wStart - offset), endTime: Math.max(0, wStart + wDur - offset), text: wText});
        }
      }
      if(plain.trim()) {
        timed.push({time: Math.max(0, startMs - offset), text: plain.trim(), words: words.length ? words : undefined});
        continue;
      }
    }

    TIME_RE.lastIndex = 0;
    const times: number[] = [];
    let end = 0;
    let match: RegExpExecArray | null;
    while((match = TIME_RE.exec(line)) && match.index === end) {
      times.push(toMillis(match[1], match[2], match[3]));
      end = match.index + match[0].length;
    }

    if(!times.length) continue;
    const {text: content, words} = parseEnhancedWords(line.slice(end), offset);
    for(const t of times) {
      timed.push(words ? {time: Math.max(0, t - offset), text: content, words} : {time: Math.max(0, t - offset), text: content});
    }
  }

  if(timed.length) {
    timed.sort((a, b) => a.time - b.time);
    const out: LyricLine[] = [];
    for(let i = 0; i < timed.length; i++) {
      const entry = timed[i];
      const blank = !entry.text;
      if(blank && (!out.length || !out[out.length - 1].text || i === timed.length - 1)) {
        continue;
      }
      out.push(entry);
    }
    return out.length ? {lines: out, synced: true, instrumental: false, source, provider} : undefined;
  }

  const plain: LyricLine[] = [];
  for(const row of raw) {
    const line = row.trim();
    if(META_RE.test(line)) continue;
    if(!line && (!plain.length || !plain[plain.length - 1].text)) continue;
    plain.push({time: -1, text: line});
  }
  while(plain.length && !plain[plain.length - 1].text) {
    plain.pop();
  }
  return plain.length ? {lines: plain, synced: false, instrumental: false, source, provider} : undefined;
}

/** Binary search for the active lyric line index at `positionMs`. */
export function lyricIndexAt(lyrics: LyricsData | undefined, positionMs: number): number {
  if(!lyrics?.synced || !lyrics.lines.length) return -1;
  let lo = 0;
  let hi = lyrics.lines.length - 1;
  let found = -1;
  while(lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if(lyrics.lines[mid].time <= positionMs) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

/** Builds a normalized LRCLIB query from raw audio document metadata. */
export function buildLyricsQuery(artistRaw?: string, titleRaw?: string, duration = 0, albumRaw?: string): LyricsQuery | undefined {
  let artist = artistRaw?.trim() || undefined;
  let title = titleRaw?.trim() || '';
  if(!title) return undefined;

  title = title.replace(AUDIO_EXT_RE, '').replace(/_/g, ' ').trim();
  if(!artist) {
    const dash = title.indexOf(' - ');
    if(dash > 0) {
      artist = title.slice(0, dash).trim() || undefined;
      title = title.slice(dash + 3).trim();
    }
  }

  const stripped = title.replace(DECORATION_RE, '').trim();
  title = stripped || title;
  if(!title) return undefined;

  const album = albumRaw?.trim() || undefined;
  const roundedDuration = Math.max(0, Math.round(duration || 0));
  const key = `${(artist || '').toLowerCase()}\u0001${title.toLowerCase()}\u0001${roundedDuration}`;
  return {artist, title, album, duration: roundedDuration, key};
}

function hashKey(key: string): string {
  let h = 2166136261;
  for(let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return CACHE_PREFIX + (h >>> 0).toString(36);
}

function formatLyricsText(lyrics: LyricsData): string {
  return lyrics.lines.map((line) => {
    if(!lyrics.synced) return line.text;
    const t = Math.max(0, Math.round(line.time));
    const min = String(Math.floor(t / 60_000)).padStart(2, '0');
    const sec = String(Math.floor(t / 1000) % 60).padStart(2, '0');
    const cs = String(Math.floor((t % 1000) / 10)).padStart(2, '0');
    return `[${min}:${sec}.${cs}]${line.text}`;
  }).join('\n');
}

export function getCachedLyrics(query: LyricsQuery): LyricsData | undefined {
  const hit = memoryCache.get(query.key);
  if(hit) return hit;

  try {
    if(typeof localStorage === 'undefined') return undefined;
    const raw = localStorage.getItem(hashKey(query.key));
    if(!raw) return undefined;
    const parsed = JSON.parse(raw) as {provider?: string, instrumental?: boolean, text?: string};
    const provider = parsed.provider || LRCLIB_PROVIDER;
    const data: LyricsData | undefined = parsed.instrumental
      ? {lines: [], synced: false, instrumental: true, source: 'online', provider}
      : parseLyrics(parsed.text, 'online', provider);
    if(data) rememberLyrics(query.key, data, false);
    return data;
  } catch{
    return undefined;
  }
}

export function isLyricsKnownMissing(query: LyricsQuery): boolean {
  return missingKeys.has(query.key);
}

function rememberLyrics(key: string, data: LyricsData, persist: boolean) {
  memoryCache.delete(key);
  memoryCache.set(key, data);
  while(memoryCache.size > MAX_CACHE_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if(oldest === undefined) break;
    memoryCache.delete(oldest);
  }
  missingKeys.delete(key);

  if(!persist || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(hashKey(key), JSON.stringify({
      provider: data.provider || LRCLIB_PROVIDER,
      instrumental: data.instrumental,
      text: data.instrumental ? '' : formatLyricsText(data)
    }));
  } catch{
    // Ignore storage quota errors — the in-memory LRU still holds the result.
  }
}

type LrclibRecord = {
  instrumental?: boolean;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  duration?: number;
};

function fromLrclib(record: LrclibRecord | null | undefined): LyricsData | undefined {
  if(!record) return undefined;
  if(record.instrumental) {
    return {lines: [], synced: false, instrumental: true, source: 'online', provider: LRCLIB_PROVIDER};
  }
  if(record.syncedLyrics) {
    const parsed = parseLyrics(record.syncedLyrics, 'online', LRCLIB_PROVIDER);
    if(parsed) return parsed;
  }
  if(record.plainLyrics) {
    const parsed = parseLyrics(record.plainLyrics, 'online', LRCLIB_PROVIDER);
    if(parsed) return parsed;
  }
  return undefined;
}

async function fetchJson(url: string, signal?: AbortSignal): Promise<{ok: true, data: any} | {ok: false, notFound: boolean}> {
  const response = await fetch(url, {
    signal,
    headers: {Accept: 'application/json'}
  });
  if(response.status === 404) return {ok: false, notFound: true};
  if(!response.ok) return {ok: false, notFound: false};
  return {ok: true, data: await response.json()};
}

/** Fetches synced/plain lyrics from LRCLIB (`/get`, then `/search` fallback). */
export async function fetchOnlineLyrics(query: LyricsQuery, signal?: AbortSignal): Promise<LyricsFetchResult> {
  const cached = getCachedLyrics(query);
  if(cached) return {lyrics: cached, status: 'ok'};

  try {
    if(query.artist) {
      const params = new URLSearchParams({
        artist_name: query.artist,
        track_name: query.title
      });
      if(query.album) params.set('album_name', query.album);
      if(query.duration > 0) params.set('duration', String(query.duration));
      const exact = await fetchJson(`${LRCLIB_BASE}get?${params.toString()}`, signal);
      if(exact.ok) {
        const found = fromLrclib(exact.data as LrclibRecord);
        if(found) {
          rememberLyrics(query.key, found, true);
          return {lyrics: found, status: 'ok'};
        }
      } else if(exact.ok === false && !exact.notFound) {
        return {status: 'error'};
      }
    }

    const searchParams = new URLSearchParams({track_name: query.title});
    if(query.artist) searchParams.set('artist_name', query.artist);
    const search = await fetchJson(`${LRCLIB_BASE}search?${searchParams.toString()}`, signal);
    if(search.ok === false) {
      return {status: search.notFound ? 'not_found' : 'error'};
    }

    const list = Array.isArray(search.data) ? search.data as LrclibRecord[] : [];
    let best: LyricsData | undefined;
    let bestScore = -Infinity;
    for(const item of list) {
      const found = fromLrclib(item);
      if(!found) continue;
      let score = found.synced ? 40 : 0;
      if(query.duration > 0 && typeof item.duration === 'number') {
        const diff = Math.abs(Math.round(item.duration) - query.duration);
        score -= diff <= MAX_DURATION_DIFF ? diff : 20 + Math.min(diff, 60);
      }
      if(score > bestScore) {
        bestScore = score;
        best = found;
      }
    }

    if(best) {
      rememberLyrics(query.key, best, true);
      return {lyrics: best, status: 'ok'};
    }

    if(query.artist) {
      const ovh = await fetchJson(
        `${LYRICS_OVH_BASE}${encodeURIComponent(query.artist)}/${encodeURIComponent(query.title)}`,
        signal
      );
      if(ovh.ok && typeof ovh.data?.lyrics === 'string') {
        const parsed = parseLyrics(ovh.data.lyrics, 'online', 'lyrics.ovh');
        if(parsed) {
          rememberLyrics(query.key, parsed, true);
          return {lyrics: parsed, status: 'ok'};
        }
      }
    }

    missingKeys.add(query.key);
    return {status: 'not_found'};
  } catch{
    return {status: 'error'};
  }
}

export function clearLyricsCache() {
  memoryCache.clear();
  missingKeys.clear();
}
