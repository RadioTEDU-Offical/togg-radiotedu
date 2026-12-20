import { useCallback, useRef, useState } from 'react';
import type { PodcastEpisode } from '../types/media';

const OFFLINE_CACHE_NAME = 'radiotedu-togg-offline-podcasts-v1';
const INDEX_KEY = 'radiotedu_togg_offline_index_v1';

function readIndex(): string[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function writeIndex(ids: string[]) {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

function cacheRequestKey(episodeId: string): string {
  return `/offline-podcast/${encodeURIComponent(episodeId)}`;
}

export interface OfflinePodcastsState {
  downloadedIds: string[];
  downloadingId: string | null;
  offlineError: string | null;
  isDownloaded: (episodeId: string) => boolean;
  downloadEpisode: (episode: PodcastEpisode) => Promise<void>;
  removeDownload: (episodeId: string) => Promise<void>;
  getCachedBlobUrl: (episodeId: string) => Promise<string | null>;
}

export function useOfflinePodcasts(): OfflinePodcastsState {
  const [downloadedIds, setDownloadedIds] = useState<string[]>(readIndex);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [offlineError, setOfflineError] = useState<string | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const isDownloaded = useCallback(
    (episodeId: string) => downloadedIds.includes(episodeId),
    [downloadedIds],
  );

  const downloadEpisode = useCallback(async (episode: PodcastEpisode) => {
    if (typeof caches === 'undefined') {
      setOfflineError('Bu tarayıcı çevrimdışı önbelleği desteklemiyor.');
      return;
    }
    setOfflineError(null);
    setDownloadingId(episode.id);
    try {
      const proxyUrl = `/api/audio-proxy?url=${encodeURIComponent(episode.audioUrl)}`;
      const res = await fetch(proxyUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      await cache.put(cacheRequestKey(episode.id), res.clone());
      setDownloadedIds((prev) => {
        const next = prev.includes(episode.id) ? prev : [...prev, episode.id];
        writeIndex(next);
        return next;
      });
    } catch {
      setOfflineError('Bölüm indirilemedi (ağ veya depolama kotası).');
    } finally {
      setDownloadingId(null);
    }
  }, []);

  const removeDownload = useCallback(async (episodeId: string) => {
    try {
      if (typeof caches !== 'undefined') {
        const cache = await caches.open(OFFLINE_CACHE_NAME);
        await cache.delete(cacheRequestKey(episodeId));
      }
    } catch {
      // ignore cache errors
    }
    setDownloadedIds((prev) => {
      const next = prev.filter((id) => id !== episodeId);
      writeIndex(next);
      return next;
    });
  }, []);

  const getCachedBlobUrl = useCallback(async (episodeId: string): Promise<string | null> => {
    if (typeof caches === 'undefined') return null;
    try {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      const match = await cache.match(cacheRequestKey(episodeId));
      if (!match) return null;
      const blob = await match.blob();
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(blob);
      blobUrlRef.current = nextUrl;
      return nextUrl;
    } catch {
      return null;
    }
  }, []);

  return {
    downloadedIds,
    downloadingId,
    offlineError,
    isDownloaded,
    downloadEpisode,
    removeDownload,
    getCachedBlobUrl,
  };
}
