import { useCallback, useEffect, useRef, useState } from 'react';
import { RADIO_STATIONS, resolveStationStreamUrl } from '../data/stations';
import type {
  ActiveMedia,
  LiveTrackMetadata,
  PlaybackStatus,
  PodcastEpisode,
  RadioStation,
  SleepTimerMinutes,
  StreamQuality,
} from '../types/media';

const WATCHDOG_TIMEOUT_MS = 6000;
const MAX_LOW_RECOVERY_ATTEMPTS = 3;
const LIVE_POLL_INTERVAL_MS = 10_000;
const VOLUME_STORAGE_KEY = 'radiotedu_togg_volume_v1';
const QUALITY_STORAGE_KEY = 'radiotedu_togg_quality_v1';

export type ProgressMap = Record<string, { time: number; duration: number; updatedAt?: number }>;

function progressStorageKey(profileId: string): string {
  return `radiotedu_togg_${profileId}_progress_v1`;
}

function readProgressMap(profileId: string): ProgressMap {
  try {
    const raw = localStorage.getItem(progressStorageKey(profileId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as ProgressMap) : {};
  } catch {
    return {};
  }
}

function writeProgressMap(profileId: string, map: ProgressMap) {
  try {
    localStorage.setItem(progressStorageKey(profileId), JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function readInitialVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    const num = raw ? Number(raw) : 0.85;
    return Number.isFinite(num) && num >= 0 && num <= 1 ? num : 0.85;
  } catch {
    return 0.85;
  }
}

function readInitialQuality(): StreamQuality {
  try {
    const raw = localStorage.getItem(QUALITY_STORAGE_KEY);
    if (raw === 'low' || raw === 'normal' || raw === 'flac') return raw;
    return 'normal';
  } catch {
    return 'normal';
  }
}

function extractMountFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.pathname.replace(/^\/+/, '');
  } catch {
    return '';
  }
}

interface UseAudioEngineOptions {
  profileId: string;
  resolveOfflineUrl?: (episodeId: string) => Promise<string | null>;
}

export interface AudioEngineState {
  activeMedia: ActiveMedia;
  activeStationId: string;
  isPlaying: boolean;
  status: PlaybackStatus;
  statusText: string;
  preferredQuality: StreamQuality;
  effectiveQuality: StreamQuality;
  volume: number;
  isMuted: boolean;
  isOnline: boolean;
  tunnelSimulated: boolean;
  reconnectCountdownSec: number;
  currentTime: number;
  duration: number;
  playbackRate: number;
  fallbackAttempts: number;
  liveMetadata: LiveTrackMetadata | null;
  progressMap: ProgressMap;
  sleepTimerMin: SleepTimerMinutes;
  sleepRemainingSec: number;
  playingFromOfflineCache: boolean;
  playStation: (station: RadioStation, qualityOverride?: StreamQuality) => void;
  playPodcast: (episode: PodcastEpisode) => void;
  togglePlayPause: () => void;
  playNextStation: () => void;
  playPrevStation: () => void;
  seekBy: (deltaSec: number) => void;
  seekTo: (timeSec: number) => void;
  setQuality: (quality: StreamQuality) => void;
  setPlaybackRate: (rate: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  setSleepTimer: (minutes: SleepTimerMinutes) => void;
  toggleTunnelSimulation: () => void;
}

export function useAudioEngine({
  profileId,
  resolveOfflineUrl,
}: UseAudioEngineOptions): AudioEngineState {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const watchdogRef = useRef<number | null>(null);
  const attemptsRef = useRef<number>(0);
  const activeMediaRef = useRef<ActiveMedia>({
    kind: 'station',
    station: RADIO_STATIONS[0],
  });
  const preferredQualityRef = useRef<StreamQuality>(readInitialQuality());
  const profileIdRef = useRef<string>(profileId);
  const lastSavedSecRef = useRef<number>(-1);
  const pendingResumeRef = useRef<number | null>(null);
  const artworkKeyRef = useRef<string>('');
  const artworkUrlRef = useRef<string | null>(null);

  const [activeMedia, setActiveMedia] = useState<ActiveMedia>({
    kind: 'station',
    station: RADIO_STATIONS[0],
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [statusText, setStatusText] = useState('Dinlemeye hazır');
  const [preferredQuality, setPreferredQuality] = useState<StreamQuality>(readInitialQuality);
  const [effectiveQuality, setEffectiveQuality] = useState<StreamQuality>(readInitialQuality);
  const [volume, setVolumeState] = useState<number>(readInitialVolume);
  const [isMuted, setIsMuted] = useState(false);
  const [browserOnline, setBrowserOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [tunnelSimulated, setTunnelSimulated] = useState(false);
  const [reconnectCountdownSec, setReconnectCountdownSec] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [fallbackAttempts, setFallbackAttempts] = useState(0);
  const [liveMetadata, setLiveMetadata] = useState<LiveTrackMetadata | null>(null);
  const [progressMap, setProgressMap] = useState<ProgressMap>(() => readProgressMap(profileId));
  const [sleepTimerMin, setSleepTimerMin] = useState<SleepTimerMinutes>(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [playingFromOfflineCache, setPlayingFromOfflineCache] = useState(false);

  const isOnline = browserOnline && !tunnelSimulated;

  // Keep profileId ref synced and reload isolated Tru.ID progress map on profile switch
  useEffect(() => {
    profileIdRef.current = profileId;
    setProgressMap(readProgressMap(profileId));
  }, [profileId]);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current !== null) {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  const ensureAudio = useCallback((): HTMLAudioElement => {
    if (!audioRef.current) {
      const el = new Audio();
      el.preload = 'none';
      // IMPORTANT (P0.1): Do NOT set crossOrigin='anonymous' — Anchor/Spotify podcast CDNs
      // do not send Access-Control-Allow-Origin headers, which blocks HTML5 audio playback.
      el.volume = readInitialVolume();
      audioRef.current = el;
    }
    return audioRef.current;
  }, []);

  const savePodcastProgress = useCallback(
    (episodeId: string, time: number, dur: number) => {
      if (!Number.isFinite(time) || time < 0) return;
      const pid = profileIdRef.current;
      setProgressMap((prev) => {
        const next: ProgressMap = {
          ...prev,
          [episodeId]: {
            time,
            duration: dur || prev[episodeId]?.duration || 0,
            updatedAt: Date.now(),
          },
        };
        writeProgressMap(pid, next);
        return next;
      });
    },
    [],
  );

  // Arm the 6s live buffering watchdog matching RadioTeduCarService.kt
  const armLiveWatchdog = useCallback(
    (station: RadioStation) => {
      clearWatchdog();
      if (!station.streams.low) return;

      watchdogRef.current = window.setTimeout(() => {
        const current = activeMediaRef.current;
        if (current.kind !== 'station' || current.station.id !== station.id) return;
        const audio = audioRef.current;
        if (!audio || audio.paused) return;

        if (attemptsRef.current >= MAX_LOW_RECOVERY_ATTEMPTS) {
          clearWatchdog();
          audio.pause();
          setIsPlaying(false);
          setStatus('error');
          setStatusText('Yayın sunucusuna ulaşılamadı. Tekrar deneyin.');
          return;
        }

        attemptsRef.current += 1;
        setFallbackAttempts(attemptsRef.current);
        setEffectiveQuality('low');
        setStatus('fallback');
        setStatusText('Bağlantı optimize edildi (Düşük Bant)');

        const lowUrl = station.streams.low;
        if (lowUrl) {
          const bustUrl = `${lowUrl}${lowUrl.includes('?') ? '&' : '?'}r=${Date.now()}`;
          audio.src = bustUrl;
          audio.load();
          audio.play().catch(() => {
            setStatus('error');
            setStatusText('Otomatik oynatma engellendi, Play tuşuna basın.');
            setIsPlaying(false);
          });
          armLiveWatchdog(station);
        }
      }, WATCHDOG_TIMEOUT_MS);
    },
    [clearWatchdog],
  );

  const playStation = useCallback(
    (station: RadioStation, qualityOverride?: StreamQuality) => {
      const audio = ensureAudio();
      clearWatchdog();
      attemptsRef.current = 0;
      setFallbackAttempts(0);
      setPlayingFromOfflineCache(false);
      pendingResumeRef.current = null;
      setLiveMetadata(null);

      const targetQuality = qualityOverride ?? preferredQualityRef.current;
      const { url, effectiveQuality: resolvedQ } = resolveStationStreamUrl(
        station,
        targetQuality,
      );

      const nextMedia: ActiveMedia = { kind: 'station', station };
      activeMediaRef.current = nextMedia;
      setActiveMedia(nextMedia);
      setEffectiveQuality(resolvedQ);
      setCurrentTime(0);
      setDuration(0);

      audio.pause();
      audio.playbackRate = 1;
      audio.src = url;
      audio.load();

      if (!navigator.onLine || tunnelSimulated) {
        setStatus('offline');
        setStatusText('Tünel / zayıf sinyal — Yeniden bağlanılıyor...');
        setReconnectCountdownSec(6);
        setIsPlaying(false);
        return;
      }

      setStatus('loading');
      setStatusText(`${station.name} bağlanıyor...`);
      setIsPlaying(true);

      if (resolvedQ !== 'low' && station.streams.low) {
        armLiveWatchdog(station);
      }

      audio.play().catch(() => {
        clearWatchdog();
        setIsPlaying(false);
        setStatus('paused');
        setStatusText('Başlatmak için Play tuşuna basın');
      });
    },
    [armLiveWatchdog, clearWatchdog, ensureAudio, tunnelSimulated],
  );

  const playPodcast = useCallback(
    async (episode: PodcastEpisode) => {
      const audio = ensureAudio();
      clearWatchdog();
      attemptsRef.current = 0;
      setFallbackAttempts(0);
      setLiveMetadata(null);

      const saved = readProgressMap(profileIdRef.current)[episode.id];
      const resumeAt =
        saved && saved.time > 3 && (!episode.durationSec || saved.time < episode.durationSec - 15)
          ? saved.time
          : 0;
      pendingResumeRef.current = resumeAt > 0 ? resumeAt : null;

      const nextMedia: ActiveMedia = { kind: 'podcast', episode };
      activeMediaRef.current = nextMedia;
      setActiveMedia(nextMedia);
      setCurrentTime(resumeAt);
      setDuration(episode.durationSec || saved?.duration || 0);

      // Prefer offline cached blob if available
      let targetUrl = episode.audioUrl;
      let usedCache = false;
      if (resolveOfflineUrl) {
        const cached = await resolveOfflineUrl(episode.id);
        if (cached) {
          targetUrl = cached;
          usedCache = true;
        }
      }
      setPlayingFromOfflineCache(usedCache);

      if (!usedCache && (!navigator.onLine || tunnelSimulated)) {
        audio.pause();
        setStatus('offline');
        setStatusText('Çevrimdışı — Bölüm indirilmemiş');
        setIsPlaying(false);
        return;
      }

      audio.pause();
      audio.src = targetUrl;
      audio.playbackRate = playbackRate;
      audio.load();

      setStatus('loading');
      setStatusText(usedCache ? 'Çevrimdışı önbellekten açılıyor...' : 'Podcast yükleniyor...');
      setIsPlaying(true);

      audio.play().catch(() => {
        setIsPlaying(false);
        setStatus('paused');
        setStatusText('Başlatmak için Play tuşuna basın');
      });
    },
    [clearWatchdog, ensureAudio, playbackRate, resolveOfflineUrl, tunnelSimulated],
  );

  const togglePlayPause = useCallback(() => {
    const audio = ensureAudio();
    const current = activeMediaRef.current;

    if (!audio.src) {
      if (current.kind === 'station') {
        playStation(current.station);
      } else {
        void playPodcast(current.episode);
      }
      return;
    }

    if (audio.paused) {
      setStatus('loading');
      setStatusText(
        current.kind === 'station' ? 'Canlı yayına bağlanıyor...' : 'Devam ediliyor...',
      );
      setIsPlaying(true);
      if (
        current.kind === 'station' &&
        effectiveQuality !== 'low' &&
        current.station.streams.low
      ) {
        armLiveWatchdog(current.station);
      }
      audio.play().catch(() => {
        clearWatchdog();
        setIsPlaying(false);
        setStatus('error');
        setStatusText('Oynatma başlatılamadı');
      });
    } else {
      clearWatchdog();
      audio.pause();
      setIsPlaying(false);
      setStatus('paused');
      setStatusText('Duraklatıldı');
    }
  }, [armLiveWatchdog, clearWatchdog, effectiveQuality, ensureAudio, playPodcast, playStation]);

  const playNextStation = useCallback(() => {
    const current = activeMediaRef.current;
    const currentId = current.kind === 'station' ? current.station.id : RADIO_STATIONS[0].id;
    const idx = RADIO_STATIONS.findIndex((s) => s.id === currentId);
    const next = RADIO_STATIONS[(idx + 1) % RADIO_STATIONS.length];
    playStation(next);
  }, [playStation]);

  const playPrevStation = useCallback(() => {
    const current = activeMediaRef.current;
    const currentId = current.kind === 'station' ? current.station.id : RADIO_STATIONS[0].id;
    const idx = RADIO_STATIONS.findIndex((s) => s.id === currentId);
    const prev = RADIO_STATIONS[(idx - 1 + RADIO_STATIONS.length) % RADIO_STATIONS.length];
    playStation(prev);
  }, [playStation]);

  const seekBy = useCallback(
    (deltaSec: number) => {
      const audio = audioRef.current;
      if (!audio || activeMediaRef.current.kind !== 'podcast') return;
      const max = Number.isFinite(audio.duration) ? audio.duration : duration || 0;
      const next = Math.max(
        0,
        max > 0 ? Math.min(max, audio.currentTime + deltaSec) : audio.currentTime + deltaSec,
      );
      audio.currentTime = next;
      setCurrentTime(next);
      savePodcastProgress(activeMediaRef.current.episode.id, next, max);
    },
    [duration, savePodcastProgress],
  );

  const seekTo = useCallback(
    (timeSec: number) => {
      const audio = audioRef.current;
      if (!audio || activeMediaRef.current.kind !== 'podcast') return;
      const max = Number.isFinite(audio.duration) ? audio.duration : duration || 0;
      const clamped = Math.max(0, max > 0 ? Math.min(max, timeSec) : timeSec);
      audio.currentTime = clamped;
      setCurrentTime(clamped);
      savePodcastProgress(activeMediaRef.current.episode.id, clamped, max);
    },
    [duration, savePodcastProgress],
  );

  const setQuality = useCallback(
    (quality: StreamQuality) => {
      preferredQualityRef.current = quality;
      setPreferredQuality(quality);
      try {
        localStorage.setItem(QUALITY_STORAGE_KEY, quality);
      } catch {
        // ignore
      }
      const current = activeMediaRef.current;
      if (current.kind === 'station') {
        const { effectiveQuality: resolvedQ } = resolveStationStreamUrl(
          current.station,
          quality,
        );
        setEffectiveQuality(resolvedQ);
        if (isPlaying || audioRef.current?.src) {
          playStation(current.station, quality);
        }
      }
    },
    [isPlaying, playStation],
  );

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current && activeMediaRef.current.kind === 'podcast') {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  }, []);

  const setSleepTimer = useCallback((minutes: SleepTimerMinutes) => {
    setSleepTimerMin(minutes);
    setSleepRemainingSec(minutes * 60);
  }, []);

  // Toggle Tunnel / Weak Signal live demo simulation (P2.5)
  const toggleTunnelSimulation = useCallback(() => {
    setTunnelSimulated((prev) => {
      const next = !prev;
      const current = activeMediaRef.current;
      if (next) {
        clearWatchdog();
        setReconnectCountdownSec(6);
        setStatus('offline');
        setStatusText('Tünel / zayıf sinyal — Yeniden bağlanılıyor...');
        if (current.kind === 'station' && current.station.streams.low) {
          setEffectiveQuality('low');
        }
      } else {
        setReconnectCountdownSec(0);
        if (current.kind === 'station') {
          setStatus('fallback');
          setStatusText('Bağlantı geri geldi (Düşük Bant Yedeği)');
          if (audioRef.current && !audioRef.current.paused) {
            setIsPlaying(true);
          }
        } else {
          setStatus('paused');
          setStatusText('Bağlantı geri geldi');
        }
      }
      return next;
    });
  }, [clearWatchdog]);

  // Countdown tick during tunnel simulation -> demonstrates 6s auto low-band recovery
  useEffect(() => {
    if (!tunnelSimulated || reconnectCountdownSec <= 0) return;
    const id = window.setTimeout(() => {
      setReconnectCountdownSec((prev) => {
        if (prev <= 1) {
          const current = activeMediaRef.current;
          if (current.kind === 'station' && current.station.streams.low) {
            attemptsRef.current = 1;
            setFallbackAttempts(1);
            setEffectiveQuality('low');
            setStatus('fallback');
            setStatusText('Tünel çıkışı: Düşük bant yedeğiyle devam ediliyor');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearTimeout(id);
  }, [reconnectCountdownSec, tunnelSimulated]);

  // Sleep timer countdown (P1.3 value-add control)
  useEffect(() => {
    if (sleepRemainingSec <= 0) return;
    const id = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          setSleepTimerMin(0);
          if (audioRef.current) audioRef.current.pause();
          setIsPlaying(false);
          setStatus('paused');
          setStatusText('Uyku zamanlayıcısı tamamlandı');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepRemainingSec]);

  // Live metadata polling: official /api/live (server elapsedSec for synced karaoke!) -> /api/icy fallback
  useEffect(() => {
    if (
      activeMedia.kind !== 'station' ||
      !isOnline ||
      activeMedia.station.stationOnlyMetadata
    ) {
      artworkKeyRef.current = '';
      artworkUrlRef.current = null;
      setLiveMetadata(null);
      return;
    }

    const stationId = activeMedia.station.id;
    const { url } = resolveStationStreamUrl(activeMedia.station, effectiveQuality);
    const mount = extractMountFromUrl(url).replace(/-flac$/, '');

    let cancelled = false;

    const enrichArtworkIfNeeded = async (
      songKey: string,
      artist: string,
      title: string,
    ) => {
      const term = `${artist ? `${artist} ` : ''}${title}`.trim();
      try {
        const artRes = await fetch(`/api/artwork?term=${encodeURIComponent(term)}`);
        if (!artRes.ok) return;
        const artData = (await artRes.json()) as { artworkUrl?: string | null };
        const resolvedArt = typeof artData.artworkUrl === 'string' ? artData.artworkUrl : null;
        if (!cancelled && artworkKeyRef.current === songKey) {
          artworkUrlRef.current = resolvedArt;
          setLiveMetadata((prev) =>
            prev && `${prev.artist}|${prev.title}` === songKey
              ? { ...prev, artworkUrl: resolvedArt }
              : prev,
          );
        }
      } catch {
        // keep station logo fallback
      }
    };

    const poll = async () => {
      try {
        // 1. Prefer official /api/live for exact track_started_at & checked_at sync
        const liveRes = await fetch(`/api/live?stationId=${encodeURIComponent(stationId)}`);
        if (liveRes.ok) {
          const live = (await liveRes.json()) as LiveTrackMetadata & { online?: boolean };
          if (!cancelled && live && live.online && live.title) {
            const syncedAtPerfMs = performance.now();
            if (live.isJingle) {
              artworkKeyRef.current = '';
              artworkUrlRef.current = null;
              setLiveMetadata({ ...live, artworkUrl: null, syncedAtPerfMs });
              return;
            }
            const songKey = `${live.artist}|${live.title}`;
            const knownArt =
              live.artworkUrl ||
              (songKey === artworkKeyRef.current ? artworkUrlRef.current : null);
            artworkKeyRef.current = songKey;
            artworkUrlRef.current = knownArt;
            setLiveMetadata({
              ...live,
              artworkUrl: knownArt,
              syncedAtPerfMs,
            });
            if (!knownArt) {
              void enrichArtworkIfNeeded(songKey, live.artist, live.title);
            }
            return;
          }
        }

        // 2. Fallback to ICY stream header metadata
        if (!mount) return;
        const res = await fetch(`/api/icy?mount=${encodeURIComponent(mount)}`);
        if (!res.ok) return;
        const data = (await res.json()) as LiveTrackMetadata;
        if (cancelled || !data || !data.title) return;

        if (data.isJingle) {
          artworkKeyRef.current = '';
          artworkUrlRef.current = null;
          setLiveMetadata({ ...data, artworkUrl: null });
          return;
        }

        const songKey = `${data.artist}|${data.title}`;
        if (songKey === artworkKeyRef.current) {
          setLiveMetadata((prev) => ({
            ...data,
            artworkUrl: artworkUrlRef.current,
            elapsedSec: prev?.elapsedSec,
            syncedAtPerfMs: prev?.syncedAtPerfMs,
          }));
          return;
        }

        artworkKeyRef.current = songKey;
        artworkUrlRef.current = null;
        setLiveMetadata({ ...data, artworkUrl: null });
        void enrichArtworkIfNeeded(songKey, data.artist, data.title);
      } catch {
        // graceful fallback to station description
      }
    };

    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, LIVE_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeMedia, effectiveQuality, isOnline]);

  // Wire audio element events once
  useEffect(() => {
    const audio = ensureAudio();

    const onPlaying = () => {
      clearWatchdog();
      setIsPlaying(true);
      const current = activeMediaRef.current;
      if (current.kind === 'station') {
        if (attemptsRef.current > 0) {
          setStatus('fallback');
          setStatusText('Bağlantı optimize edildi (Düşük Bant)');
        } else {
          setStatus('playing');
          setStatusText('Canlı Yayında');
        }
      } else {
        setStatus('playing');
        setStatusText(
          playingFromOfflineCache ? 'Çevrimdışı Oynatılıyor' : 'Podcast Oynatılıyor',
        );
      }
    };

    const onWaiting = () => {
      const current = activeMediaRef.current;
      if (!audio.paused) {
        setStatus('loading');
        setStatusText('Ara belleğe alınıyor...');
        if (
          current.kind === 'station' &&
          watchdogRef.current === null &&
          attemptsRef.current < MAX_LOW_RECOVERY_ATTEMPTS &&
          current.station.streams.low
        ) {
          armLiveWatchdog(current.station);
        }
      }
    };

    const onPause = () => {
      clearWatchdog();
      setIsPlaying(false);
      setStatus((prev) => (prev === 'error' || prev === 'offline' ? prev : 'paused'));
    };

    const onLoadedMetadata = () => {
      const current = activeMediaRef.current;
      if (current.kind === 'podcast') {
        const dur = Number.isFinite(audio.duration) ? audio.duration : current.episode.durationSec;
        setDuration(dur);
        if (pendingResumeRef.current !== null) {
          const target = pendingResumeRef.current;
          pendingResumeRef.current = null;
          if (!Number.isFinite(dur) || target < dur - 10) {
            audio.currentTime = target;
            setCurrentTime(target);
          }
        }
      }
    };

    const onTimeUpdate = () => {
      const current = activeMediaRef.current;
      if (current.kind !== 'podcast') return;
      const t = audio.currentTime;
      const dur = Number.isFinite(audio.duration) ? audio.duration : current.episode.durationSec;
      setCurrentTime(t);
      if (dur > 0) setDuration(dur);
      const secBucket = Math.floor(t / 5);
      if (secBucket !== lastSavedSecRef.current) {
        lastSavedSecRef.current = secBucket;
        savePodcastProgress(current.episode.id, t, dur);
      }
    };

    const onEnded = () => {
      clearWatchdog();
      const current = activeMediaRef.current;
      setIsPlaying(false);
      setStatus('paused');
      setStatusText('Bölüm tamamlandı');
      if (current.kind === 'podcast') {
        savePodcastProgress(current.episode.id, 0, duration);
      }
    };

    const onError = () => {
      const current = activeMediaRef.current;
      if (
        current.kind === 'station' &&
        current.station.streams.low &&
        attemptsRef.current < MAX_LOW_RECOVERY_ATTEMPTS
      ) {
        attemptsRef.current += 1;
        setFallbackAttempts(attemptsRef.current);
        setEffectiveQuality('low');
        setStatus('fallback');
        setStatusText('Bağlantı optimize edildi (Düşük Bant)');
        const lowUrl = current.station.streams.low;
        audio.src = `${lowUrl}?r=${Date.now()}`;
        audio.load();
        audio.play().catch(() => {
          setIsPlaying(false);
          setStatus('error');
          setStatusText('Yayın akışı açılamadı');
        });
        armLiveWatchdog(current.station);
        return;
      }

      clearWatchdog();
      setIsPlaying(false);
      setStatus(navigator.onLine ? 'error' : 'offline');
      setStatusText(
        navigator.onLine ? 'Yayın şu anda yanıt vermiyor' : 'Çevrimdışı — Bağlantı bekleniyor',
      );
    };

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      clearWatchdog();
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [armLiveWatchdog, clearWatchdog, duration, ensureAudio, playingFromOfflineCache, savePodcastProgress]);

  // Network online / offline monitoring
  useEffect(() => {
    const onOnline = () => {
      setBrowserOnline(true);
      setReconnectCountdownSec(0);
      setStatus((prev) => (prev === 'offline' ? 'paused' : prev));
      setStatusText((prev) => (prev.startsWith('Çevrimdışı') ? 'Bağlantı geri geldi' : prev));
    };
    const onOffline = () => {
      setBrowserOnline(false);
      setStatus('offline');
      setStatusText('Çevrimdışı — Tünel / otopark modu');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Web Media Session API (steering wheel / system media card — P1.5)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const isStation = activeMedia.kind === 'station';
    const title = isStation
      ? liveMetadata?.title || activeMedia.station.name
      : activeMedia.episode.title;
    const artist = isStation
      ? liveMetadata?.artist || activeMedia.station.name
      : activeMedia.episode.feedTitle;
    const artwork = isStation
      ? liveMetadata?.artworkUrl || activeMedia.station.artwork
      : activeMedia.episode.artwork;

    try {
      ms.metadata = new MediaMetadata({
        title,
        artist,
        album: 'RadioTEDU for Togg',
        artwork: [{ src: artwork, sizes: '512x512', type: 'image/png' }],
      });
      ms.playbackState = isPlaying ? 'playing' : 'paused';
      if (!isStation && duration > 0 && 'setPositionState' in ms) {
        ms.setPositionState({
          duration,
          playbackRate,
          position: Math.min(currentTime, duration),
        });
      }
      ms.setActionHandler('play', () => togglePlayPause());
      ms.setActionHandler('pause', () => togglePlayPause());
      ms.setActionHandler('nexttrack', () => playNextStation());
      ms.setActionHandler('previoustrack', () => playPrevStation());
      ms.setActionHandler('seekbackward', () => seekBy(-15));
      ms.setActionHandler('seekforward', () => seekBy(15));
    } catch {
      // ignore unsupported handlers
    }
  }, [
    activeMedia,
    currentTime,
    duration,
    isPlaying,
    liveMetadata,
    playNextStation,
    playPrevStation,
    playbackRate,
    seekBy,
    togglePlayPause,
  ]);

  const activeStationId =
    activeMedia.kind === 'station' ? activeMedia.station.id : RADIO_STATIONS[0].id;

  return {
    activeMedia,
    activeStationId,
    isPlaying,
    status,
    statusText,
    preferredQuality,
    effectiveQuality,
    volume,
    isMuted,
    isOnline,
    tunnelSimulated,
    reconnectCountdownSec,
    currentTime,
    duration,
    playbackRate,
    fallbackAttempts,
    liveMetadata,
    progressMap,
    sleepTimerMin,
    sleepRemainingSec,
    playingFromOfflineCache,
    playStation,
    playPodcast: (ep) => {
      void playPodcast(ep);
    },
    togglePlayPause,
    playNextStation,
    playPrevStation,
    seekBy,
    seekTo,
    setQuality,
    setPlaybackRate,
    setVolume,
    toggleMute,
    setSleepTimer,
    toggleTunnelSimulation,
  };
}
