import { useEffect, useState } from 'react';
import type { SyncedLyricLine } from '../types/media';

interface LyricsState {
  lines: string[];
  syncedLines: SyncedLyricLine[];
  instrumental: boolean;
  loading: boolean;
  error: boolean;
  fetchedForKey: string;
}

export function useLyrics(
  enabled: boolean,
  track: string | undefined,
  artist: string | undefined,
): LyricsState {
  const cleanTrack = (track ?? '').trim();
  const cleanArtist = (artist ?? '').trim();
  const trackKey = `${cleanArtist}|${cleanTrack}`;

  const [state, setState] = useState<LyricsState>({
    lines: [],
    syncedLines: [],
    instrumental: false,
    loading: false,
    error: false,
    fetchedForKey: '',
  });

  useEffect(() => {
    if (!enabled || !cleanTrack) {
      return;
    }

    const controller = new AbortController();
    const debounceId = window.setTimeout(async () => {
      setState({
        lines: [],
        syncedLines: [],
        instrumental: false,
        loading: true,
        error: false,
        fetchedForKey: trackKey,
      });

      try {
        const qs = new URLSearchParams({
          track: cleanTrack,
          ...(cleanArtist ? { artist: cleanArtist } : {}),
        });
        const res = await fetch(`/api/lyrics?${qs.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          lines?: string[];
          syncedLines?: SyncedLyricLine[];
          instrumental?: boolean;
        };
        setState({
          lines: Array.isArray(data.lines) ? data.lines : [],
          syncedLines: Array.isArray(data.syncedLines) ? data.syncedLines : [],
          instrumental: Boolean(data.instrumental),
          loading: false,
          error: false,
          fetchedForKey: trackKey,
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setState({
          lines: [],
          syncedLines: [],
          instrumental: false,
          loading: false,
          error: true,
          fetchedForKey: trackKey,
        });
      }
    }, 300);

    return () => {
      window.clearTimeout(debounceId);
      controller.abort();
    };
  }, [cleanArtist, cleanTrack, enabled, trackKey]);

  return state;
}
