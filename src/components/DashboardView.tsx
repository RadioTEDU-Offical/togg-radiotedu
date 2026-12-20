import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  AlertTriangle,
  Radio,
  Podcast,
  ChevronRight,
  Loader2,
  Lock,
  Maximize2,
  Star,
  Sparkles,
  Music2,
} from 'lucide-react';
import { RADIO_STATIONS } from '../data/stations';
import { MOOD_PRESETS } from '../data/profiles';
import { formatDuration } from '../data/podcasts';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import type { AudioEngineState } from '../hooks/useAudioEngine';
import type { OfflinePodcastsState } from '../hooks/useOfflinePodcasts';
import type {
  CockpitTab,
  GearMode,
  MoodPresetId,
  PodcastEpisode,
  SleepTimerMinutes,
  StreamQuality,
} from '../types/media';
import { BrandWordmark } from './BrandWordmark';
import { DancingAmbientBg } from './DancingAmbientBg';
import { EqualizerBars } from './EqualizerBars';
import { LyricsPanel } from './LyricsPanel';
import { VehicleQuickStrip } from './VehicleQuickStrip';
import { VolumeControl } from './VolumeControl';

interface Props {
  audio: AudioEngineState;
  offline: OfflinePodcastsState;
  recentEpisodes: PodcastEpisode[];
  usingFallbackFeeds: boolean;
  gear: GearMode;
  isEmbeddedInVehicle: boolean;
  favoriteIds: string[];
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  activeMood: MoodPresetId;
  onSelectMood: (mood: MoodPresetId) => void;
  onNavigate: (tab: CockpitTab) => void;
  lyricsOpen: boolean;
  lyricsAutoCloseSec: number | null;
  onToggleLyrics: () => void;
  onCloseLyrics: () => void;
}

const FALLBACK_ART = '/assets/stations/radiotedu.png';
const SLEEP_OPTIONS: SleepTimerMinutes[] = [0, 15, 30, 45];
const RATE_OPTIONS = [1, 1.25, 1.5, 2];

export function DashboardView({
  audio,
  offline,
  recentEpisodes,
  usingFallbackFeeds,
  gear,
  isEmbeddedInVehicle,
  favoriteIds,
  isFavorite,
  onToggleFavorite,
  activeMood,
  onSelectMood,
  onNavigate,
  lyricsOpen,
  lyricsAutoCloseSec,
  onToggleLyrics,
  onCloseLyrics,
}: Props) {
  const {
    activeMedia,
    isPlaying,
    status,
    statusText,
    effectiveQuality,
    liveMetadata,
    reconnectCountdownSec,
    volume,
    isMuted,
    progressMap,
  } = audio;
  const isDriving = gear === 'D';
  const isStation = activeMedia.kind === 'station';
  const hasAlbumArt = Boolean(isStation && liveMetadata?.artworkUrl);
  const coverSrc = isStation
    ? liveMetadata?.artworkUrl || activeMedia.station.artwork
    : activeMedia.episode.artwork;
  const accentColor = isStation ? activeMedia.station.color : '#E31E26';
  const secondaryColor = isStation ? activeMedia.station.secondaryColor : '#FF6B4A';
  const lyricsSupported = isStation && activeMedia.station.supportsLyrics;
  const showLyrics = Boolean(lyricsOpen && isStation && lyricsSupported);
  const { mounted: lyricsMounted, entered: lyricsEntered } = useAnimatedPresence(
    showLyrics,
    420,
  );
  const rightBgRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = rightBgRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (el) el.inert = lyricsEntered;
  }, [lyricsEntered]);
  const title = isStation ? activeMedia.station.name : activeMedia.episode.title;
  const subtitle = isStation
    ? liveMetadata?.title
      ? `${liveMetadata.artist ? `${liveMetadata.artist} · ` : ''}${liveMetadata.title}`
      : activeMedia.station.description
    : activeMedia.episode.feedTitle;

  const qualityBadge = isStation
    ? effectiveQuality === 'flac'
      ? 'HI-FI'
      : effectiveQuality === 'low'
        ? 'LOW'
        : 'NORMAL'
    : `${audio.playbackRate}x`;

  const displayStatus =
    reconnectCountdownSec > 0
      ? `Yeniden bağlanılıyor (${reconnectCountdownSec} sn)`
      : statusText;

  const statusColor =
    status === 'playing'
      ? 'var(--rt-success)'
      : status === 'fallback' || status === 'offline'
        ? 'var(--rt-warning)'
        : status === 'error'
          ? 'var(--rt-danger)'
          : 'var(--rt-text-muted)';

  // Pin favorites first in Quick Station Picker
  const orderedStations = [...RADIO_STATIONS]
    .sort((a, b) => Number(favoriteIds.includes(b.id)) - Number(favoriteIds.includes(a.id)))
    .slice(0, 6);

  // Float the most recently resumed unfinished episode to the top (P2.1)
  const resumedEpisodeId = Object.entries(progressMap)
    .filter(([, p]) => p.time > 3 && (!p.duration || p.time < p.duration - 15))
    .sort((a, b) => (b[1].updatedAt ?? 0) - (a[1].updatedAt ?? 0))[0]?.[0];

  const orderedEpisodes = [...recentEpisodes]
    .sort((a, b) => {
      if (a.id === resumedEpisodeId) return -1;
      if (b.id === resumedEpisodeId) return 1;
      return 0;
    })
    .slice(0, 3);

  const cycleQuality = () => {
    const order: StreamQuality[] = isDriving ? ['low', 'normal'] : ['low', 'normal', 'flac'];
    const idx = order.indexOf(audio.preferredQuality);
    audio.setQuality(order[(idx + 1) % order.length]);
  };

  const cycleSleepTimer = () => {
    const idx = SLEEP_OPTIONS.indexOf(audio.sleepTimerMin);
    audio.setSleepTimer(SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length]);
  };

  const cyclePlaybackRate = () => {
    const idx = RATE_OPTIONS.indexOf(audio.playbackRate);
    audio.setPlaybackRate(RATE_OPTIONS[(idx + 1) % RATE_OPTIONS.length]);
  };

  const activeEpisode = activeMedia.kind === 'podcast' ? activeMedia.episode : null;
  const activeDownloaded = activeEpisode ? offline.isDownloaded(activeEpisode.id) : false;
  const activeDownloading = activeEpisode ? offline.downloadingId === activeEpisode.id : false;

  const toggleActiveDownload = () => {
    if (!activeEpisode) return;
    void (activeDownloaded
      ? offline.removeDownload(activeEpisode.id)
      : offline.downloadEpisode(activeEpisode));
  };

  const progressPctNow = Math.min(
    100,
    Math.round((audio.currentTime / Math.max(audio.duration, 1)) * 100),
  );

  return (
    <div className="h-full w-full flex flex-row gap-3 p-3 sm:gap-3.5 sm:p-3.5 overflow-hidden">
      {/* LEFT PANEL (%43): Container-Aware Now Playing Card */}
      <section
        className="rt-now-container relative w-[43%] min-w-0 h-full rounded-[26px] overflow-hidden border flex flex-col justify-between p-3.5 sm:p-5 shrink-0"
        style={{
          backgroundColor: 'var(--rt-card)',
          borderColor: 'var(--rt-border-strong)',
        }}
        aria-label="Şimdi Çalıyor"
      >
        {/* Dancing Aurora Gradient Background */}
        <DancingAmbientBg
          primaryColor={accentColor}
          secondaryColor={secondaryColor}
          isPlaying={isPlaying}
          intensity="card"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'var(--rt-ambient-fade)', opacity: 0.72 }}
        />

        {/* Top row: Mode pill, Quality badge, Lyrics & Fullscreen button */}
        <div className="relative z-10 flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-extrabold tracking-wider uppercase shrink-0"
              style={{
                backgroundColor: isStation ? 'var(--rt-primary)' : 'var(--rt-elevated)',
                color: isStation ? '#FFFFFF' : 'var(--rt-text)',
              }}
            >
              {isStation ? <Radio className="w-3.5 h-3.5" /> : <Podcast className="w-3.5 h-3.5" />}
              {isStation ? 'CANLI' : 'POD'}
            </span>
            <span
              className="rt-quality-pill px-2.5 py-1.5 rounded-full text-xs font-bold tracking-wider uppercase border shrink-0 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--rt-chip)',
                borderColor: 'var(--rt-border-strong)',
                color: 'var(--rt-text)',
              }}
            >
              {qualityBadge}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {lyricsSupported && (
              <button
                type="button"
                data-focusable="true"
                onClick={onToggleLyrics}
                aria-pressed={lyricsOpen}
                aria-label={isDriving ? 'Şarkı sözü (Park konumunda)' : lyricsOpen ? 'Şarkı sözünü kapat' : 'Şarkı sözü göster'}
                className="min-w-[48px] min-h-[48px] flex items-center justify-center gap-1.5 text-sm font-bold px-3 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 shrink-0 border"
                style={{
                  backgroundColor: lyricsOpen
                    ? 'var(--rt-primary)'
                    : isDriving
                      ? 'rgba(227, 30, 38, 0.12)'
                      : 'rgba(227, 30, 38, 0.18)',
                  borderColor: 'var(--rt-primary)',
                  color: lyricsOpen ? '#FFFFFF' : 'var(--rt-text)',
                }}
              >
                {isDriving ? (
                  <Lock className={`w-4 h-4 shrink-0 ${lyricsOpen ? 'text-white' : 'text-[#E31E26]'}`} />
                ) : (
                  <Music2 className={`w-4 h-4 shrink-0 ${lyricsOpen ? 'text-white' : 'text-[#E31E26]'}`} />
                )}
                <span className="rt-lyrics-label whitespace-nowrap">Sözler</span>
              </button>
            )}

            <button
              type="button"
              data-focusable="true"
              onClick={() => onNavigate('now-playing')}
              aria-label="Tam ekran oynatıcı"
              className="min-w-[48px] min-h-[48px] flex items-center justify-center gap-1 text-sm font-bold px-3 rounded-full transition-transform active:scale-95 shrink-0 border"
              style={{
                backgroundColor: 'var(--rt-chip)',
                borderColor: 'var(--rt-border-strong)',
                color: 'var(--rt-text)',
              }}
            >
              <Maximize2 className="w-4 h-4 shrink-0" />
              <span className="rt-fs-label whitespace-nowrap">Tam Ekran</span>
              <ChevronRight className="rt-fs-label w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>

        {/* Center: Larger Album Cover / RadioTEDU Logo + Corner Station Badge */}
        <div className="relative z-10 rt-now-body my-auto py-1 min-w-0 w-full">
          <button
            type="button"
            data-focusable="true"
            onClick={() => onNavigate('now-playing')}
            className="rt-now-artwork relative rounded-[26px] overflow-hidden shrink-0 shadow-2xl border-2 transition-transform active:scale-95"
            style={{ borderColor: `${accentColor}88` }}
          >
            <img
              src={coverSrc}
              alt={title}
              onError={(e) => {
                const fallback = isStation ? activeMedia.station.artwork : FALLBACK_ART;
                if (e.currentTarget.src !== window.location.origin + fallback) {
                  e.currentTarget.src = fallback;
                }
              }}
              className={`w-full h-full object-cover ${hasAlbumArt ? '' : 'rt-artwork-frame'}`}
            />
            {hasAlbumArt && isStation && (
              <img
                src={activeMedia.station.artwork}
                alt={activeMedia.station.name}
                className="absolute bottom-2.5 right-2.5 w-14 h-14 sm:w-[70px] sm:h-[70px] rounded-2xl object-cover border-2 border-white/85 shadow-2xl bg-white"
              />
            )}
          </button>

          <div className="min-w-0 flex-1 w-full">
            <h1
              className="rt-now-title font-extrabold line-clamp-2 break-words"
              style={{ color: 'var(--rt-text)' }}
            >
              {title}
            </h1>
            <p
              className="text-sm sm:text-base mt-1 line-clamp-2 font-medium"
              style={{ color: 'var(--rt-text-muted)' }}
            >
              {subtitle}
            </p>

            {/* Status Strip */}
            <div
              className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-semibold max-w-full"
              style={{
                backgroundColor: 'var(--rt-chip)',
                color: statusColor,
              }}
            >
              {status === 'loading' ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : status === 'fallback' || status === 'offline' || status === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <EqualizerBars active={isPlaying} color={isPlaying ? '#34C759' : '#B8BCC5'} />
              )}
              <span className="truncate">{displayStatus}</span>
            </div>
          </div>
        </div>

        {/* Podcast Progress Bar — LOCKED read-only in Sürüş (D) mode (P1.2) */}
        {!isStation && (
          <div className="relative z-10 mb-1">
            {isDriving ? (
              <div key="seek-locked" className="rt-drive-slide-in py-2">
                <div
                  className="w-full h-2.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--rt-slider-track)' }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${progressPctNow}%`,
                      backgroundColor: 'var(--rt-primary)',
                    }}
                  />
                </div>
                <div
                  className="flex items-center justify-between text-xs font-bold tabular-nums mt-1.5"
                  style={{ color: 'var(--rt-text-muted)' }}
                >
                  <span>{formatDuration(audio.currentTime)}</span>
                  <span className="inline-flex items-center gap-1 text-[#E31E26]">
                    <Lock className="w-3 h-3" />
                    ±15 sn aktif
                  </span>
                  <span>{formatDuration(audio.duration)}</span>
                </div>
              </div>
            ) : (
              <div key="seek-open" className="rt-drive-slide-in">
                <input
                  type="range"
                  min={0}
                  max={Math.max(audio.duration, 1)}
                  value={Math.min(audio.currentTime, Math.max(audio.duration, 1))}
                  onChange={(e) => audio.seekTo(Number(e.target.value))}
                  className="w-full rt-slider"
                  style={{ '--slider-pct': `${progressPctNow}%` } as CSSProperties}
                  aria-label="Podcast ilerleme"
                />
                <div
                  className="flex justify-between text-xs font-bold tabular-nums -mt-1.5"
                  style={{ color: 'var(--rt-text-muted)' }}
                >
                  <span>{formatDuration(audio.currentTime)}</span>
                  <span>{formatDuration(audio.duration)}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Controls Row: Huge 76px Play/Pause + Volume OR Vehicle Value-Add Strip */}
        <div className="relative z-10 flex flex-col gap-2.5 shrink-0">
          <div className="flex items-center justify-center gap-4">
            {isStation ? (
              <button
                type="button"
                data-focusable="true"
                onClick={audio.playPrevStation}
                aria-label="Önceki kanal"
                className="w-16 h-16 rounded-full flex items-center justify-center transition-transform active:scale-95 border"
                style={{
                  backgroundColor: 'var(--rt-surface)',
                  borderColor: 'var(--rt-border-strong)',
                  color: 'var(--rt-text)',
                }}
              >
                <SkipBack className="w-7 h-7" />
              </button>
            ) : (
              <button
                type="button"
                data-focusable="true"
                onClick={() => audio.seekBy(-15)}
                aria-label="15 saniye geri"
                className="w-16 h-16 rounded-full flex flex-col items-center justify-center transition-transform active:scale-95 border"
                style={{
                  backgroundColor: 'var(--rt-surface)',
                  borderColor: 'var(--rt-border-strong)',
                  color: 'var(--rt-text)',
                }}
              >
                <RotateCcw className="w-5 h-5" />
                <span className="text-xs font-bold leading-none mt-0.5">15</span>
              </button>
            )}

            <button
              type="button"
              data-focusable="true"
              onClick={audio.togglePlayPause}
              aria-label={isPlaying ? 'Duraklat' : 'Oynat'}
              className="w-[76px] h-[76px] rounded-full flex items-center justify-center shadow-2xl transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--rt-primary)',
                color: '#FFFFFF',
                boxShadow: '0 12px 32px rgba(227, 30, 38, 0.42)',
              }}
            >
              {status === 'loading' ? (
                <Loader2 className="w-9 h-9 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-9 h-9 fill-current" />
              ) : (
                <Play className="w-9 h-9 fill-current ml-1" />
              )}
            </button>

            {isStation ? (
              <button
                type="button"
                data-focusable="true"
                onClick={audio.playNextStation}
                aria-label="Sonraki kanal"
                className="w-16 h-16 rounded-full flex items-center justify-center transition-transform active:scale-95 border"
                style={{
                  backgroundColor: 'var(--rt-surface)',
                  borderColor: 'var(--rt-border-strong)',
                  color: 'var(--rt-text)',
                }}
              >
                <SkipForward className="w-7 h-7" />
              </button>
            ) : (
              <button
                type="button"
                data-focusable="true"
                onClick={() => audio.seekBy(15)}
                aria-label="15 saniye ileri"
                className="w-16 h-16 rounded-full flex flex-col items-center justify-center transition-transform active:scale-95 border"
                style={{
                  backgroundColor: 'var(--rt-surface)',
                  borderColor: 'var(--rt-border-strong)',
                  color: 'var(--rt-text)',
                }}
              >
                <RotateCw className="w-5 h-5" />
                <span className="text-xs font-bold leading-none mt-0.5">15</span>
              </button>
            )}
          </div>

          {isEmbeddedInVehicle ? (
            <VehicleQuickStrip
              isStation={isStation}
              isFavorite={isStation && isFavorite(activeMedia.station.id)}
              onToggleFavorite={() => isStation && onToggleFavorite(activeMedia.station.id)}
              quality={effectiveQuality}
              onCycleQuality={cycleQuality}
              playbackRate={audio.playbackRate}
              onCyclePlaybackRate={cyclePlaybackRate}
              isDownloaded={activeDownloaded}
              isDownloading={activeDownloading}
              onToggleDownload={toggleActiveDownload}
              sleepTimerMin={audio.sleepTimerMin}
              sleepRemainingSec={audio.sleepRemainingSec}
              onCycleSleepTimer={cycleSleepTimer}
              gear={gear}
            />
          ) : (
            <VolumeControl
              volume={volume}
              isMuted={isMuted}
              onVolumeChange={audio.setVolume}
              onToggleMute={audio.toggleMute}
            />
          )}
        </div>
      </section>

      {/* RIGHT PANEL (%57): Animated Split Lyrics Drawer OVER Quick Stations + Podcasts */}
      <div className="relative flex-1 min-w-0 h-full overflow-hidden">
        <div
          ref={rightBgRef}
          aria-hidden={lyricsEntered}
          className={`h-full w-full flex flex-col gap-3 overflow-hidden transition-[opacity,transform] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            lyricsEntered
              ? 'opacity-0 scale-[0.97] -translate-x-4 pointer-events-none'
              : 'opacity-100 scale-100 translate-x-0'
          }`}
        >
        {/* Top Half: Quick Station Picker (container-query heading & grid) */}
        <section
          className="rt-station-panel flex-[1.12] min-h-0 flex flex-col rounded-[26px] border p-3.5 sm:p-4 overflow-hidden"
          style={{
            backgroundColor: 'var(--rt-card)',
            borderColor: 'var(--rt-border)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-2 shrink-0 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandWordmark className="text-xl sm:text-2xl shrink-0" />
              <h2 className="text-sm sm:text-base font-bold tracking-tight whitespace-nowrap">
                <span className="rt-station-heading-full">Hızlı Kanal Seçici</span>
                <span className="rt-station-heading-short">Kanallar</span>
              </h2>
            </div>
            <button
              type="button"
              data-focusable="true"
              onClick={() => onNavigate('radio')}
              className="min-h-[48px] text-xs sm:text-sm font-bold px-3.5 rounded-full flex items-center gap-1 border shrink-0 transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--rt-chip)',
                borderColor: 'var(--rt-border-strong)',
                color: 'var(--rt-text)',
              }}
            >
              Tümü ({RADIO_STATIONS.length})
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* P2.3: Smart Context Mood Chips (wrap cleanly, automotive 44px touch height) */}
          <div className="flex flex-wrap items-center gap-1.5 mb-2.5 shrink-0">
            {MOOD_PRESETS.map((mood) => {
              const active = activeMood === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  data-focusable="true"
                  onClick={() => onSelectMood(mood.id)}
                  className="min-h-[44px] px-3 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 border transition-transform active:scale-95"
                  style={{
                    backgroundColor: active ? 'rgba(227, 30, 38, 0.16)' : 'var(--rt-surface)',
                    borderColor: active ? 'var(--rt-primary)' : 'var(--rt-border)',
                    color: active ? 'var(--rt-primary)' : 'var(--rt-text-muted)',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{mood.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rt-station-grid flex-1 min-h-0 rt-scroll pr-1 content-start">
            {orderedStations.map((station) => {
              const isCurrent =
                activeMedia.kind === 'station' && activeMedia.station.id === station.id;
              const fav = isFavorite(station.id);
              const qualityLabel =
                station.streams.flac
                  ? isCurrent && effectiveQuality === 'flac'
                    ? 'FLAC Aktif'
                    : 'Canlı · Hi-Fi'
                  : 'Canlı';
              return (
                <button
                  key={station.id}
                  type="button"
                  data-focusable="true"
                  onClick={() => audio.playStation(station)}
                  className="flex items-center gap-2.5 p-2.5 rounded-2xl border-2 text-left transition-transform active:scale-[0.98] min-h-[68px] min-w-0 relative"
                  style={{
                    backgroundColor: isCurrent
                      ? 'rgba(227, 30, 38, 0.14)'
                      : 'var(--rt-surface)',
                    borderColor: isCurrent ? 'var(--rt-primary)' : 'var(--rt-border)',
                  }}
                >
                  {fav && (
                    <span
                      aria-label="Favori kanal"
                      className="absolute top-1.5 left-1.5 z-10 w-5 h-5 rounded-full bg-black/75 flex items-center justify-center shadow pointer-events-none"
                    >
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    </span>
                  )}
                  <img
                    src={station.artwork}
                    alt={station.name}
                    onError={(e) => {
                      if (e.currentTarget.src !== window.location.origin + FALLBACK_ART) {
                        e.currentTarget.src = FALLBACK_ART;
                      }
                    }}
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-cover shrink-0 shadow rt-artwork-frame"
                  />
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-sm font-extrabold leading-tight truncate"
                      style={{ color: 'var(--rt-text)' }}
                    >
                      {station.shortName}
                    </div>
                    <div className="flex items-center justify-between gap-1 mt-1">
                      <span
                        className="text-xs truncate"
                        style={{
                          color:
                            isCurrent && effectiveQuality === 'flac' && station.streams.flac
                              ? 'var(--rt-primary)'
                              : 'var(--rt-text-muted)',
                        }}
                      >
                        {qualityLabel}
                      </span>
                      {isCurrent && <EqualizerBars active={isPlaying} color="#E31E26" />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Bottom Half: 3 Clean Recent/Resume Podcast Rows */}
        <section
          className="flex-1 min-h-0 flex flex-col rounded-[26px] border p-3.5 sm:p-4 overflow-hidden"
          style={{
            backgroundColor: 'var(--rt-card)',
            borderColor: 'var(--rt-border)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-2 shrink-0 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <Podcast className="w-5 h-5 text-[#E31E26] shrink-0" />
              <h2 className="text-sm sm:text-base font-bold tracking-tight truncate">
                Son Podcast Bölümleri
              </h2>
              {usingFallbackFeeds && (
                <span
                  className="text-xs font-bold px-2 py-0.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: 'rgba(255, 159, 10, 0.16)',
                    color: 'var(--rt-warning)',
                  }}
                >
                  Yedek
                </span>
              )}
            </div>
            <button
              type="button"
              data-focusable="true"
              onClick={() => onNavigate('podcasts')}
              className="min-h-[48px] text-xs sm:text-sm font-bold px-3.5 rounded-full flex items-center gap-1 border shrink-0 transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--rt-chip)',
                borderColor: 'var(--rt-border-strong)',
                color: 'var(--rt-text)',
              }}
            >
              Tüm Seriler
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col gap-2 flex-1 min-h-0 rt-scroll pr-1">
            {orderedEpisodes.map((ep) => {
              const isCurrent =
                activeMedia.kind === 'podcast' && activeMedia.episode.id === ep.id;
              const isResume = ep.id === resumedEpisodeId;
              const saved = progressMap[ep.id];
              const progressPct =
                saved && (ep.durationSec || saved.duration)
                  ? Math.min(
                      100,
                      Math.round((saved.time / (ep.durationSec || saved.duration)) * 100),
                    )
                  : 0;
              return (
                <button
                  key={ep.id}
                  type="button"
                  data-focusable="true"
                  onClick={() => audio.playPodcast(ep)}
                  className="flex items-center gap-3 p-2.5 rounded-2xl border-2 text-left transition-transform active:scale-[0.99] min-h-[66px] shrink-0"
                  style={{
                    backgroundColor: isCurrent
                      ? 'rgba(227, 30, 38, 0.14)'
                      : 'var(--rt-surface)',
                    borderColor: isCurrent ? 'var(--rt-primary)' : 'var(--rt-border)',
                  }}
                >
                  <img
                    src={ep.artwork}
                    alt={ep.title}
                    onError={(e) => {
                      if (e.currentTarget.src !== window.location.origin + FALLBACK_ART) {
                        e.currentTarget.src = FALLBACK_ART;
                      }
                    }}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 rt-artwork-frame"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="text-sm font-bold truncate"
                        style={{ color: 'var(--rt-text)' }}
                      >
                        {ep.title}
                      </span>
                      {isResume && (
                        <span className="px-2 py-0.5 rounded-full bg-[#E31E26] text-white text-[11px] font-bold shrink-0 whitespace-nowrap">
                          Devam Et
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-xs">
                      <span
                        className="truncate font-medium"
                        style={{ color: 'var(--rt-text-muted)' }}
                      >
                        {ep.feedTitle}
                      </span>
                      <span style={{ color: 'var(--rt-text-muted)' }}>·</span>
                      <span
                        className="tabular-nums shrink-0"
                        style={{ color: 'var(--rt-text-muted)' }}
                      >
                        {formatDuration(ep.durationSec)}
                      </span>
                      {progressPct > 0 && (
                        <span className="text-xs font-bold text-[#E31E26] shrink-0">
                          %{progressPct}
                        </span>
                      )}
                    </div>
                    {progressPct > 0 && (
                      <div
                        className="w-full h-1.5 rounded-full mt-1.5 overflow-hidden"
                        style={{ backgroundColor: 'var(--rt-border-strong)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${progressPct}%`,
                            backgroundColor: 'var(--rt-primary)',
                          }}
                        />
                      </div>
                    )}
                  </div>
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: isCurrent ? 'var(--rt-primary)' : 'var(--rt-chip)',
                      color: isCurrent ? '#FFFFFF' : 'var(--rt-text)',
                    }}
                  >
                    {isCurrent && isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
        </div>

        {lyricsMounted && isStation && (
          <div
            aria-hidden={!lyricsEntered}
            className={`absolute inset-0 z-20 transition-[opacity,transform] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
              lyricsEntered
                ? 'opacity-100 translate-x-0'
                : 'opacity-0 translate-x-10 pointer-events-none'
            }`}
          >
            <LyricsPanel
              onClose={onCloseLyrics}
              station={activeMedia.station}
              liveMetadata={liveMetadata}
              gear={gear}
              isPlaying={isPlaying}
              autoCloseSec={lyricsAutoCloseSec}
            />
          </div>
        )}
      </div>
    </div>
  );
}
