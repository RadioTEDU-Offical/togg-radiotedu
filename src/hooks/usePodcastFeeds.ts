import { useEffect, useState } from 'react';
import { XMLParser } from 'fast-xml-parser';
import { FALLBACK_EPISODES, PODCAST_FEEDS } from '../data/podcasts';
import type { PodcastEpisode, PodcastFeedDef } from '../types/media';

function stripHtml(input: string): string {
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function parseItunesDuration(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function toArray<T>(val: T | T[] | undefined): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function parseFeedXml(xml: string, feed: PodcastFeedDef): PodcastEpisode[] {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    trimValues: true,
  });
  const doc = parser.parse(xml) as {
    rss?: {
      channel?: {
        'itunes:image'?: { '@_href'?: string };
        image?: { url?: string };
        item?: Record<string, unknown> | Record<string, unknown>[];
      };
    };
  };

  const channel = doc.rss?.channel;
  if (!channel) return [];

  const channelArtwork =
    channel['itunes:image']?.['@_href'] || channel.image?.url || feed.fallbackArtwork;

  const items = toArray(channel.item).slice(0, 12);
  const parsed: PodcastEpisode[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const enclosure = item.enclosure as { '@_url'?: string } | undefined;
    const audioUrl = enclosure?.['@_url'] ?? '';
    if (!audioUrl) continue;

    const guidRaw = item.guid;
    const guid =
      typeof guidRaw === 'string'
        ? guidRaw
        : typeof guidRaw === 'object' && guidRaw && '#text' in guidRaw
          ? String((guidRaw as { '#text'?: unknown })['#text'])
          : `${feed.id}-${i}`;

    const itemImage = item['itunes:image'] as { '@_href'?: string } | undefined;
    const artwork = itemImage?.['@_href'] || channelArtwork;
    const descRaw =
      typeof item['itunes:summary'] === 'string'
        ? item['itunes:summary']
        : typeof item.description === 'string'
          ? item.description
          : '';

    parsed.push({
      id: `${feed.id}:${guid}`,
      feedId: feed.id,
      feedTitle: feed.title,
      title: typeof item.title === 'string' ? stripHtml(item.title) : `Bölüm ${i + 1}`,
      description: stripHtml(descRaw),
      audioUrl,
      durationSec: parseItunesDuration(item['itunes:duration']),
      pubDate: typeof item.pubDate === 'string' ? item.pubDate : '',
      artwork,
    });
  }

  return parsed;
}

export interface PodcastLibraryState {
  episodesByFeed: Record<string, PodcastEpisode[]>;
  allEpisodes: PodcastEpisode[];
  loading: boolean;
  usingFallback: boolean;
  liveFeedCount: number;
}

export function usePodcastFeeds(): PodcastLibraryState {
  const [episodesByFeed, setEpisodesByFeed] = useState<Record<string, PodcastEpisode[]>>(() => {
    const initial: Record<string, PodcastEpisode[]> = {};
    for (const feed of PODCAST_FEEDS) {
      initial[feed.id] = FALLBACK_EPISODES.filter((ep) => ep.feedId === feed.id);
    }
    return initial;
  });
  const [loading, setLoading] = useState(true);
  const [liveFeedCount, setLiveFeedCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      const results = await Promise.allSettled(
        PODCAST_FEEDS.map(async (feed) => {
          const proxyUrl = `/api/rss?url=${encodeURIComponent(feed.rssUrl)}`;
          const res = await fetch(proxyUrl);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const xml = await res.text();
          const episodes = parseFeedXml(xml, feed);
          if (episodes.length === 0) throw new Error('Empty feed');
          return { feedId: feed.id, episodes };
        }),
      );

      if (cancelled) return;

      let loadedLive = 0;
      const nextMap: Record<string, PodcastEpisode[]> = {};
      for (let i = 0; i < PODCAST_FEEDS.length; i++) {
        const feed = PODCAST_FEEDS[i];
        const result = results[i];
        if (result.status === 'fulfilled') {
          nextMap[feed.id] = result.value.episodes;
          loadedLive += 1;
        } else {
          nextMap[feed.id] = FALLBACK_EPISODES.filter((ep) => ep.feedId === feed.id);
        }
      }

      setEpisodesByFeed(nextMap);
      setLiveFeedCount(loadedLive);
      setLoading(false);
    }

    loadAll();
    return () => {
      cancelled = true;
    };
  }, []);

  const allEpisodes = PODCAST_FEEDS.flatMap((feed) => episodesByFeed[feed.id] ?? []).sort(
    (a, b) => {
      const ta = new Date(a.pubDate).getTime() || 0;
      const tb = new Date(b.pubDate).getTime() || 0;
      return tb - ta;
    },
  );

  return {
    episodesByFeed,
    allEpisodes,
    loading,
    usingFallback: liveFeedCount === 0,
    liveFeedCount,
  };
}
