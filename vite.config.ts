import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const ALLOWED_RSS_PREFIXES = ['https://anchor.fm/'];
const ALLOWED_AUDIO_PREFIXES = [
  'https://anchor.fm/',
  'https://d3ctxlq1ktw2nl.cloudfront.net/',
  'https://dts.podtrac.com/',
  'https://aphid.fireside.fm/',
  'https://traffic.megaphone.fm/',
  'https://chrt.fm/',
  'https://stream.radiotedu.com/',
];
const ALLOWED_ICY_MOUNTS = new Set([
  'radio',
  'radio-low',
  'classic',
  'classic-low',
  'cazz',
  'cazz-low',
  'lofi',
  'lofi-low',
  'energize',
  'energize-low',
  'rock',
  'rock-low',
  'maincharacter',
]);

const ALLOWED_STATION_IDS = new Set([
  'radiotedu-main',
  'radiotedu-classic',
  'radiotedu-jazz',
  'radiotedu-lofi',
  'radiotedu-energize',
  'radiotedu-rock',
  'radiotedu-maincharacter',
]);

const RSS_TIMEOUT_MS = 10_000;
const ICY_TIMEOUT_MS = 4_500;
const LIVE_API_TIMEOUT_MS = 5_000;
const ARTWORK_TIMEOUT_MS = 6_000;
const LYRICS_TIMEOUT_MS = 7_000;
const LYRICS_BACKOFF_MS = 60_000;
const MAX_CACHE_ENTRIES = 200;

const ANALOG_TIMEOUT_MS = 6_000;

const ANALOG_STATIONS = [
  { id: 'radiotedu-main', title: 'RadioTEDU' },
  { id: 'radiotedu-classic', title: 'RadioTEDU Classical' },
  { id: 'radiotedu-jazz', title: 'RadioTEDU Jazz' },
  { id: 'radiotedu-lofi', title: 'RadioTEDU Lo-Fi' },
  { id: 'radiotedu-energize', title: 'RadioTEDU Energize' },
  { id: 'radiotedu-rock', title: 'RadioTEDU Rock' },
  { id: 'radiotedu-maincharacter', title: 'Main Character' },
];

const ANALOG_ALLOWLIST_PATTERNS: RegExp[] = [
  /^\/wp-json\/radiotedu\/v1\/stations\/radiotedu-main\/schedule(?:\?.*)?$/i,
  /^\/wp-json\/radiotedu\/v1\/podcasts(?:\?.*)?$/i,
  /^\/wp-json\/radiotedu\/v1\/podcasts\/[a-z0-9_-]+\/episodes(?:\?.*)?$/i,
  /^\/wp-json\/wp\/v2\/posts(?:\?.*)?$/i,
  /^\/bilet\/(?:\?.*)?$/i,
  /^\/bilet\/uploads\/[a-z0-9._-]+\.(?:png|jpe?g|webp|gif)(?:\?.*)?$/i,
  /^\/wp-content\/themes\/radiotedu\/assets\/images\/stations\/[a-z0-9._-]+\.(?:png|jpe?g|webp|gif)(?:\?.*)?$/i,
  /^\/api\/v1\/newspapers(?:\?.*)?$/i,
  /^\/situation\/api\/news(?:\?.*)?$/i,
  /^\/listeler\/(?:\?.*)?$/i,
];

const JINGLE_PATTERN = /^(TEDU[_-]?\d+|JINGLE|RADIOTEDU\s*ID|SWEEPER|STATION\s*ID|ANONS)/i;
const LRCLIB_HEADERS: Record<string, string> = {
  Accept: 'application/json',
  'User-Agent': 'RadioTEDU-Togg-Cockpit/1.0 (https://radiotedu.com)',
};

const artworkCache = new Map<string, string | null>();
const lyricsCache = new Map<
  string,
  {
    lines: string[];
    syncedLines: Array<{ timeSec: number; text: string }>;
    instrumental: boolean;
    synced: boolean;
    source: 'lrclib' | 'none';
  }
>();
let lyricsBlockedUntil = 0;

function setBoundedCache<T>(map: Map<string, T>, key: string, value: T) {
  if (map.size >= MAX_CACHE_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown, cacheControl = 'no-store') {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.end(JSON.stringify(payload));
}

function parseIcyTitle(rawMeta: string): { title: string; artist: string; isJingle: boolean } {
  const match = rawMeta.match(/StreamTitle='([^']*)'/i);
  const raw = (match?.[1] ?? '').trim();
  if (!raw) return { title: '', artist: '', isJingle: false };

  let artist = '';
  let title = raw;
  const sep = raw.indexOf(' - ');
  if (sep > 0 && sep < raw.length - 3) {
    artist = raw.slice(0, sep).trim();
    title = raw.slice(sep + 3).trim();
  }

  const isJingle =
    JINGLE_PATTERN.test(title) || JINGLE_PATTERN.test(`${artist} ${title}`.trim());
  if (isJingle) {
    return { title: 'RadioTEDU Jingle', artist: 'RadioTEDU', isJingle: true };
  }
  return { title, artist, isJingle: false };
}

async function fetchIcyMetadata(mount: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ICY_TIMEOUT_MS);

  try {
    const res = await fetch(`https://stream.radiotedu.com/${mount}`, {
      headers: {
        'Icy-MetaData': '1',
        'User-Agent': 'RadioTEDU-Togg-Cockpit/1.0',
      },
      signal: controller.signal,
    });

    const metaintHeader = res.headers.get('icy-metaint');
    const bitrate = res.headers.get('icy-br') ?? '';
    const metaint = metaintHeader ? Number(metaintHeader) : 0;

    if (!res.ok || !res.body || !Number.isFinite(metaint) || metaint <= 0) {
      controller.abort();
      return { title: '', artist: '', isJingle: false, bitrate };
    }

    const reader = res.body.getReader();
    const collected: Uint8Array[] = [];
    let totalBytes = 0;
    const maxRead = metaint + 1 + 255 * 16;

    while (totalBytes < maxRead) {
      const { value, done } = await reader.read();
      if (done || !value) break;
      collected.push(value);
      totalBytes += value.byteLength;

      if (totalBytes >= metaint + 1) {
        const merged = Buffer.concat(collected);
        const lenByte = merged[metaint] ?? 0;
        const metaLen = lenByte * 16;
        if (metaLen === 0) {
          await reader.cancel().catch(() => undefined);
          return { title: '', artist: '', isJingle: false, bitrate };
        }
        if (merged.byteLength >= metaint + 1 + metaLen) {
          const metaBuf = merged.subarray(metaint + 1, metaint + 1 + metaLen);
          const rawMeta = metaBuf.toString('utf-8').replace(/\0+$/g, '');
          await reader.cancel().catch(() => undefined);
          return { ...parseIcyTitle(rawMeta), bitrate };
        }
      }
    }

    await reader.cancel().catch(() => undefined);
    return { title: '', artist: '', isJingle: false, bitrate };
  } catch {
    return { title: '', artist: '', isJingle: false, bitrate: '' };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchStationLiveJson(stationId: string) {
  const apiId = stationId === 'radiotedu-energize' ? 'radiotedu-spark' : stationId;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LIVE_API_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://radiotedu.com/wp-json/radiotedu/v1/stations/${encodeURIComponent(apiId)}/live?player=1`,
      {
        headers: { Accept: 'application/json', 'User-Agent': 'RadioTEDU-Togg-Cockpit/1.0' },
        signal: controller.signal,
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      online?: boolean;
      track?: string;
      artist?: string;
      artwork_url?: string;
      track_started_at?: string;
      checked_at?: string;
    };
    if (!data || !data.online || !data.track) return null;

    const track = String(data.track).trim();
    const artist = String(data.artist ?? '').trim();
    const isJingle =
      JINGLE_PATTERN.test(track) || JINGLE_PATTERN.test(`${artist} ${track}`.trim());

    const startedMs = data.track_started_at ? Date.parse(data.track_started_at) : NaN;
    const checkedMs = data.checked_at ? Date.parse(data.checked_at) : Date.now();
    const elapsedSec =
      Number.isFinite(startedMs) && Number.isFinite(checkedMs)
        ? Math.max(0, (checkedMs - startedMs) / 1000)
        : undefined;

    const rawArt = String(data.artwork_url ?? '').trim();
    const artworkUrl =
      /^https:\/\//i.test(rawArt)
        ? rawArt.replace(/\/\d+x\d+bb\./i, '/600x600bb.')
        : null;

    return {
      online: true,
      title: isJingle ? 'RadioTEDU Jingle' : track,
      artist: isJingle ? 'RadioTEDU' : artist,
      isJingle,
      artworkUrl: isJingle ? null : artworkUrl,
      elapsedSec,
      trackStartedAt: data.track_started_at ?? undefined,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAlbumArtwork(term: string): Promise<string | null> {
  const key = term.trim().toLowerCase();
  if (!key) return null;
  if (artworkCache.has(key)) {
    return artworkCache.get(key) ?? null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ARTWORK_TIMEOUT_MS);
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      term.trim(),
    )}&media=music&entity=song&limit=1`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      resultCount?: number;
      results?: Array<{ artworkUrl100?: string }>;
    };
    const rawArt = data?.results?.[0]?.artworkUrl100;
    const highRes =
      data?.resultCount && data.resultCount > 0 && typeof rawArt === 'string'
        ? rawArt.replace('100x100bb', '600x600bb')
        : null;
    setBoundedCache(artworkCache, key, highRes);
    return highRes;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

interface LrcLibCandidate {
  trackName?: string;
  artistName?: string;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

const normLyrics = (value: unknown): string =>
  String(value ?? '')
    .toLocaleLowerCase('en-US')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/\b(feat|featuring|ft)\.?\b.*$/i, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const scoreLyricsCandidate = (
  candidate: LrcLibCandidate,
  track: string,
  artist: string,
): number => {
  const wantedTrack = normLyrics(track);
  const wantedArtist = normLyrics(artist);
  const resultTrack = normLyrics(candidate.trackName);
  const resultArtist = normLyrics(candidate.artistName);
  if (!wantedTrack || !resultTrack) return -1;
  if (
    wantedArtist &&
    (!resultArtist ||
      !(
        resultArtist === wantedArtist ||
        resultArtist.includes(wantedArtist) ||
        wantedArtist.includes(resultArtist)
      ))
  ) {
    return -1;
  }

  let score =
    resultTrack === wantedTrack
      ? 12
      : resultTrack.includes(wantedTrack) || wantedTrack.includes(resultTrack)
        ? 5
        : -8;
  if (wantedArtist) {
    score +=
      resultArtist === wantedArtist
        ? 8
        : resultArtist.includes(wantedArtist) || wantedArtist.includes(resultArtist)
          ? 3
          : -5;
  }
  return score;
};

const parseLyricsLines = (source: unknown): string[] =>
  String(source ?? '')
    .split(/\r?\n/)
    .map((line) => line.replace(/\[(?:\d{1,2}:)?\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '').trim())
    .filter(Boolean)
    .slice(0, 500);

const parseSyncedLrc = (source: unknown): Array<{ timeSec: number; text: string }> => {
  const result: Array<{ timeSec: number; text: string }> = [];
  const rawLines = String(source ?? '').split(/\r?\n/);
  const tagRe = /\[(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const raw of rawLines) {
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    tagRe.lastIndex = 0;
    while ((match = tagRe.exec(raw)) !== null) {
      const h = match[1] ? Number(match[1]) : 0;
      const m = Number(match[2]);
      const s = Number(match[3]);
      const fracRaw = match[4] ?? '0';
      const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
      timestamps.push(h * 3600 + m * 60 + s + frac);
    }
    if (timestamps.length === 0) continue;
    const text = raw.replace(tagRe, '').trim();
    if (!text) continue;
    for (const timeSec of timestamps) {
      result.push({ timeSec, text });
    }
  }

  return result.sort((a, b) => a.timeSec - b.timeSec).slice(0, 500);
};

async function fetchLyrics(track: string, artist: string) {
  const cleanTrack = track.trim();
  const cleanArtist = artist.trim();
  const cacheKey = `${normLyrics(cleanArtist)}|${normLyrics(cleanTrack)}`;
  if (!cleanTrack) {
    return {
      lines: [],
      syncedLines: [],
      instrumental: false,
      synced: false,
      source: 'none' as const,
    };
  }
  if (lyricsCache.has(cacheKey)) {
    return lyricsCache.get(cacheKey)!;
  }
  if (Date.now() < lyricsBlockedUntil) {
    return {
      lines: [],
      syncedLines: [],
      instrumental: false,
      synced: false,
      source: 'none' as const,
    };
  }

  const baseTrack = cleanTrack.replace(/\s*(?:\[|\().*$/, '').trim();
  const strippedTrack = cleanTrack
    .replace(
      /\s*(?:\[|\().*?(?:remaster|live|mono|stereo|version|mix|edit|deluxe|bonus|anniversary).*?(?:\]|\))/gi,
      '',
    )
    .trim();

  const noteStatus = (status: number) => {
    if (status === 429 || status >= 500) {
      lyricsBlockedUntil = Date.now() + LYRICS_BACKOFF_MS;
    }
  };

  const toPayload = (item: LrcLibCandidate) => {
    const syncedLines = item.syncedLyrics ? parseSyncedLrc(item.syncedLyrics) : [];
    const lines = parseLyricsLines(item.plainLyrics || item.syncedLyrics || '');
    return {
      lines: lines.length > 0 ? lines : syncedLines.map((l) => l.text),
      syncedLines,
      instrumental: Boolean(item.instrumental && lines.length === 0 && syncedLines.length === 0),
      synced: syncedLines.length > 0,
      source: 'lrclib' as const,
    };
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LYRICS_TIMEOUT_MS);

  try {
    // 1. Direct exact get attempts
    if (cleanArtist) {
      const primaryArtist = cleanArtist.split(/[,/&]/)[0]?.trim() || cleanArtist;
      const trackVariants = [baseTrack, cleanTrack, strippedTrack].filter(
        (t, i, arr) => t && arr.indexOf(t) === i,
      );
      const artistVariants = [cleanArtist, primaryArtist].filter(
        (a, i, arr) => a && arr.indexOf(a) === i,
      );
      for (const a of artistVariants) {
        for (const t of trackVariants) {
          const qs = new URLSearchParams({ track_name: t, artist_name: a });
          const res = await fetch(`https://lrclib.net/api/get?${qs.toString()}`, {
            headers: LRCLIB_HEADERS,
            signal: controller.signal,
          });
          noteStatus(res.status);
          if (Date.now() < lyricsBlockedUntil) break;
          if (res.ok) {
            const item = (await res.json()) as LrcLibCandidate;
            const payload = toPayload(item);
            if (payload.lines.length > 0 || payload.syncedLines.length > 0 || payload.instrumental) {
              setBoundedCache(lyricsCache, cacheKey, payload);
              return payload;
            }
          }
        }
      }
    }

    // 2. Scored search fallback (prefer synced candidates!)
    if (Date.now() >= lyricsBlockedUntil) {
      const q = `${cleanArtist} ${baseTrack || cleanTrack}`.trim();
      const searchRes = await fetch(
        `https://lrclib.net/api/search?q=${encodeURIComponent(q)}`,
        {
          headers: LRCLIB_HEADERS,
          signal: controller.signal,
        },
      );
      noteStatus(searchRes.status);
      if (searchRes.ok) {
        const list = (await searchRes.json()) as LrcLibCandidate[];
        if (Array.isArray(list)) {
          const best = list
            .map((item) => ({
              item,
              score:
                scoreLyricsCandidate(item, cleanTrack, cleanArtist) +
                (item.syncedLyrics ? 4 : 0),
            }))
            .filter((entry) => entry.score >= 4)
            .sort((a, b) => b.score - a.score)[0]?.item;

          if (best) {
            const payload = toPayload(best);
            if (payload.lines.length > 0 || payload.syncedLines.length > 0 || payload.instrumental) {
              setBoundedCache(lyricsCache, cacheKey, payload);
              return payload;
            }
          }
        }
      }
    }

    const empty = {
      lines: [],
      syncedLines: [],
      instrumental: false,
      synced: false,
      source: 'none' as const,
    };
    setBoundedCache(lyricsCache, cacheKey, empty);
    return empty;
  } catch {
    return {
      lines: [],
      syncedLines: [],
      instrumental: false,
      synced: false,
      source: 'none' as const,
    };
  } finally {
    clearTimeout(timer);
  }
}

function radioteduProxiesPlugin(): Plugin {
  const attach = (middlewares: {
    use: (
      path: string,
      handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void,
    ) => void;
  }) => {
    // 1. RSS Feed Proxy
    middlewares.use('/api/rss', async (req, res) => {
      if (req.method && req.method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }

      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const targetUrl = new URLSearchParams(rawQuery).get('url') ?? '';
      let parsed: URL;
      try {
        parsed = new URL(targetUrl);
      } catch {
        sendJson(res, 400, { error: 'Invalid URL' });
        return;
      }

      const normalized = parsed.toString();
      if (!ALLOWED_RSS_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
        sendJson(res, 400, { error: 'Host not permitted' });
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), RSS_TIMEOUT_MS);
      try {
        const upstream = await fetch(normalized, {
          signal: controller.signal,
          headers: {
            Accept: 'application/rss+xml, application/xml, text/xml, */*',
            'User-Agent': 'RadioTEDU-Togg-Cockpit/1.0',
          },
          redirect: 'follow',
        });
        const xml = await upstream.text();
        res.statusCode = upstream.status;
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.end(xml);
      } catch (err) {
        sendJson(res, 502, {
          error:
            err instanceof Error && err.name === 'AbortError'
              ? 'RSS upstream timeout'
              : 'RSS upstream fetch failed',
        });
      } finally {
        clearTimeout(timer);
      }
    });

    // 2. Live ICY Metadata Endpoint
    middlewares.use('/api/icy', async (req, res) => {
      if (req.method && req.method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }

      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const mount = (new URLSearchParams(rawQuery).get('mount') ?? '').replace(/^\/+/, '');
      if (!ALLOWED_ICY_MOUNTS.has(mount)) {
        sendJson(res, 400, { error: 'Mount not permitted' });
        return;
      }

      const meta = await fetchIcyMetadata(mount);
      sendJson(res, 200, meta);
    });

    // 2b. Official RadioTEDU Live Station API (includes server-accurate track_started_at & checked_at)
    middlewares.use('/api/live', async (req, res) => {
      if (req.method && req.method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const stationId = new URLSearchParams(rawQuery).get('stationId') ?? '';
      if (!ALLOWED_STATION_IDS.has(stationId)) {
        sendJson(res, 400, { error: 'Station not permitted' });
        return;
      }
      const data = await fetchStationLiveJson(stationId);
      if (!data) {
        sendJson(res, 200, { online: false, title: '', artist: '' });
        return;
      }
      sendJson(res, 200, data);
    });

    // 3. Album Artwork Lookup (iTunes Search API -> 600x600)
    middlewares.use('/api/artwork', async (req, res) => {
      if (req.method && req.method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const term = new URLSearchParams(rawQuery).get('term') ?? '';
      if (!term.trim()) {
        sendJson(res, 400, { error: 'Missing term parameter' });
        return;
      }
      const artworkUrl = await fetchAlbumArtwork(term);
      sendJson(res, 200, { artworkUrl }, 'public, max-age=3600');
    });

    // 4. Song Lyrics Lookup (LRCLIB with 60s backoff policy)
    middlewares.use('/api/lyrics', async (req, res) => {
      if (req.method && req.method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const params = new URLSearchParams(rawQuery);
      const track = params.get('track') ?? '';
      const artist = params.get('artist') ?? '';
      if (!track.trim()) {
        sendJson(res, 400, { error: 'Missing track parameter' });
        return;
      }
      const data = await fetchLyrics(track, artist);
      sendJson(res, 200, data, 'public, max-age=1800');
    });

    // 5. Podcast Audio Proxy (Range + 206 Partial Content support)
    middlewares.use('/api/audio-proxy', async (req, res) => {
      if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }

      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const targetUrl = new URLSearchParams(rawQuery).get('url') ?? '';
      let parsed: URL;
      try {
        parsed = new URL(targetUrl);
      } catch {
        sendJson(res, 400, { error: 'Invalid URL' });
        return;
      }

      const normalized = parsed.toString();
      if (!ALLOWED_AUDIO_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
        sendJson(res, 400, { error: 'Audio host not permitted' });
        return;
      }

      try {
        const headers: Record<string, string> = {
          'User-Agent': 'RadioTEDU-Togg-Cockpit/1.0',
        };
        const range = req.headers.range;
        if (typeof range === 'string' && range.trim()) {
          headers.Range = range;
        }

        const upstream = await fetch(normalized, {
          method: req.method === 'HEAD' ? 'HEAD' : 'GET',
          headers,
          redirect: 'follow',
        });

        res.statusCode = upstream.status;
        res.setHeader('Access-Control-Allow-Origin', '*');
        for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
          const val = upstream.headers.get(h);
          if (val) res.setHeader(h, val);
        }
        if (!upstream.headers.get('accept-ranges')) {
          res.setHeader('Accept-Ranges', 'bytes');
        }

        if (req.method === 'HEAD' || !upstream.body) {
          res.end();
          return;
        }

        const nodeStream = Readable.fromWeb(
          upstream.body as Parameters<typeof Readable.fromWeb>[0],
        );
        nodeStream.on('error', () => {
          if (!res.writableEnded) res.end();
        });
        req.on('close', () => {
          nodeStream.destroy();
        });
        nodeStream.pipe(res);
      } catch {
        if (!res.headersSent) {
          sendJson(res, 502, { error: 'Audio proxy failed' });
        }
      }
    });

    // 6. Analog Radio Same-Origin Proxy (stations, live track, allowlisted news/schedule)
    middlewares.use('/api/analog', async (req, res) => {
      if (req.method && req.method !== 'GET') {
        sendJson(res, 405, { error: 'Method not allowed' });
        return;
      }

      const rawUrl = req.url ?? '/';
      const subpath = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
      const pathOnly = subpath.split('?')[0] ?? '/';

      // 6a. Exact 7 cockpit stations for 1-to-1 dial mapping
      if (pathOnly === '/wp-json/radiotedu/v1/stations') {
        sendJson(res, 200, ANALOG_STATIONS, 'public, max-age=300');
        return;
      }

      // 6b. Live station track endpoint
      const liveMatch = subpath.match(
        /^\/wp-json\/radiotedu\/v1\/stations\/([a-z0-9-]+)\/live(?:\?.*)?$/i,
      );
      if (liveMatch) {
        const rawStationId = liveMatch[1].toLowerCase();
        const isAllowed =
          ALLOWED_STATION_IDS.has(rawStationId) || rawStationId === 'radiotedu-spark';
        if (!isAllowed) {
          sendJson(res, 400, { error: 'Station not permitted' });
          return;
        }
        const apiId =
          rawStationId === 'radiotedu-energize' ? 'radiotedu-spark' : rawStationId;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), LIVE_API_TIMEOUT_MS);
        try {
          const upstream = await fetch(
            `https://radiotedu.com/wp-json/radiotedu/v1/stations/${encodeURIComponent(apiId)}/live?player=1`,
            {
              headers: {
                Accept: 'application/json',
                'User-Agent': 'RadioTEDU-Togg-Cockpit/1.0',
              },
              signal: controller.signal,
            },
          );
          if (!upstream.ok) {
            sendJson(res, 200, { online: false, track: '', artist: '', artwork_url: '' });
            return;
          }
          const body = await upstream.text();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(body);
        } catch {
          sendJson(res, 200, { online: false, track: '', artist: '', artwork_url: '' });
        } finally {
          clearTimeout(timer);
        }
        return;
      }

      // 6c. Strict allowlisted news/content endpoints
      if (!ANALOG_ALLOWLIST_PATTERNS.some((re) => re.test(subpath))) {
        sendJson(res, 400, { error: 'Analog endpoint not permitted' });
        return;
      }

      const isSituationNews = /^\/situation\/api\/news(?:\?.*)?$/i.test(subpath);
      const isListeler = /^\/listeler\/(?:\?.*)?$/i.test(subpath);
      const isImagePath = /\.(?:png|jpe?g|webp|gif)(?:\?.*)?$/i.test(subpath);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), ANALOG_TIMEOUT_MS);
      try {
        const upstream = await fetch(`https://radiotedu.com${subpath}`, {
          headers: {
            Accept: isImagePath
              ? 'image/*,*/*'
              : isListeler || pathOnly === '/bilet/'
                ? 'text/html,application/xhtml+xml,*/*'
                : 'application/json,*/*',
            'User-Agent': 'RadioTEDU-Togg-Cockpit/1.0',
          },
          signal: controller.signal,
          redirect: 'follow',
        });

        if (upstream.status === 404 && isSituationNews) {
          sendJson(res, 200, { articles: [] }, 'public, max-age=180');
          return;
        }
        if (upstream.status === 404 && isListeler) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=180');
          res.end('');
          return;
        }

        const ct = upstream.headers.get('content-type') || '';
        res.statusCode = upstream.status;
        if (isImagePath || ct.toLowerCase().startsWith('image/')) {
          const buf = Buffer.from(await upstream.arrayBuffer());
          res.setHeader('Content-Type', ct || 'image/png');
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.end(buf);
          return;
        }

        const text = await upstream.text();
        res.setHeader(
          'Content-Type',
          ct || (isListeler || pathOnly === '/bilet/' ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8'),
        );
        res.setHeader('Cache-Control', 'public, max-age=180');
        res.end(text);
      } catch {
        if (isSituationNews) {
          sendJson(res, 200, { articles: [] }, 'no-store');
          return;
        }
        if (isListeler) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end('');
          return;
        }
        sendJson(res, 502, { error: 'Analog upstream fetch failed' });
      } finally {
        clearTimeout(timer);
      }
    });
  };

  return {
    name: 'radiotedu-proxies',
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), radioteduProxiesPlugin()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: true,
    port: 5173,
    strictPort: true,
  },
});
