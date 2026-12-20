export type StreamQuality = 'low' | 'normal' | 'flac';

export type CockpitTab = 'dashboard' | 'radio' | 'podcasts' | 'now-playing' | 'analog';

export type ThemeMode = 'dark' | 'light';

export type GearMode = 'P' | 'D';

export type ViewportProfile = 'fullscreen' | 'togg-29' | 'togg-split' | 'compact';

export type SleepTimerMinutes = 0 | 15 | 30 | 45;

export type MoodPresetId = 'night-drive' | 'long-road' | 'focus' | 'energy';

export interface DriverProfile {
  id: string;
  name: string;
  initial: string;
  avatarColor: string;
}

export interface SyncedLyricLine {
  timeSec: number;
  text: string;
}

export interface LiveTrackMetadata {
  title: string;
  artist: string;
  isJingle?: boolean;
  bitrate?: string;
  artworkUrl?: string | null;
  elapsedSec?: number;
  syncedAtPerfMs?: number;
  trackStartedAt?: string;
}

export interface MoodPreset {
  id: MoodPresetId;
  label: string;
  stationId: string;
  hint: string;
}

export interface RadioStation {
  id: string;
  name: string;
  shortName: string;
  description: string;
  color: string;
  secondaryColor: string;
  artwork: string;
  streams: {
    normal: string;
    low?: string;
    flac?: string;
  };
  codecLabels: Partial<Record<StreamQuality, string>>;
  dataWarning?: string;
  supportsLyrics: boolean;
  stationOnlyMetadata?: boolean;
}

export interface PodcastFeedDef {
  id: string;
  title: string;
  subtitle: string;
  rssUrl: string;
  color: string;
  fallbackArtwork: string;
}

export interface PodcastEpisode {
  id: string;
  feedId: string;
  feedTitle: string;
  title: string;
  description: string;
  audioUrl: string;
  durationSec: number;
  pubDate: string;
  artwork: string;
  isFallback?: boolean;
}

export type ActiveMedia =
  | { kind: 'station'; station: RadioStation }
  | { kind: 'podcast'; episode: PodcastEpisode };

export type PlaybackStatus =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'fallback'
  | 'error'
  | 'offline';
