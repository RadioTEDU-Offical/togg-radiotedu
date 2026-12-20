import type { CSSProperties } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Loader2,
  Radio,
  Podcast,
  Lock,
  Music2,
} from 'lucide-react';
import { formatDuration } from '../data/podcasts';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import type { AudioEngineState } from '../hooks/useAudioEngine';
import type { OfflinePodcastsState } from '../hooks/useOfflinePodcasts';
import type { GearMode, SleepTimerMinutes, StreamQuality } from '../types/media';
import { DancingAmbientBg } from './DancingAmbientBg';
import { EqualizerBars } from './EqualizerBars';
import { LyricsPanel } from './LyricsPanel';
import { VehicleQuickStrip } from './VehicleQuickStrip';
import { VolumeControl } from './VolumeControl';

interface Props {
  audio: AudioEngineState;
  offline: OfflinePodcastsState;
  gear: GearMode;
  isEmbeddedInVehicle: boolean;
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  lyricsOpen: boolean;
  lyricsAutoCloseSec: number | null;
  onToggleLyrics: () => void;
  onCloseLyrics: () => void;
}

const RATES = [1, 1.25, 1.5, 2];
const SLEEP_OPTIONS: SleepTimerMinutes[] = [0, 15, 30, 45];
const FALLBACK_ART = '/assets/stations/radiotedu.png';

export function NowPlayingView({
  audio,
  offline,
  gear,
  isEmbeddedInVehicle,
  isFavorite,
  onToggleFavorite,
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
  const title = isStation ? activeMedia.station.name : activeMedia.episode.title;
  const subtitle = isStation
    ? liveMetadata?.title
      ? `${liveMetadata.artist ? `${liveMetadata.artist} · ` : ''}${liveMetadata.title}`
      : activeMedia.station.description
    : activeMedia.episode.feedTitle;

  const displayStatus =
    reconnectCountdownSec > 0
      ? `Yeniden bağlanılıyor (${reconnectCountdownSec} sn)`
      : statusText;

  const progressPct = Math.min(
    100,
    Math.round((audio.currentTime / Math.max(audio.duration, 1)) * 100),
  );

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
    const idx = RATES.indexOf(audio.playbackRate);
    audio.setPlaybackRate(RATES[(idx + 1) % RATES.length]);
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

  const showSplitLyrics = Boolean(lyricsOpen && isStation && lyricsSupported);
  const { mounted: lyricsMounted, entered: lyricsEntered } = useAnimatedPresence(
    showSplitLyrics,
    420,
  );

  return (
    <div
      className={`rt-np-container relative h-full w-full overflow-hidden flex items-center transition-[padding,gap] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        lyricsEntered ? 'p-3.5 sm:p-4 gap-4' : 'justify-center p-4 sm:p-6 gap-0'
      }`}
      style={{ backgroundColor: 'var(--rt-bg)' }}
    >
      {/* Dancing Aurora Fullscreen Ambient Gradient */}
      <DancingAmbientBg
        primaryColor={accentColor}
        secondaryColor={secondaryColor}
        isPlaying={isPlaying}
        intensity="fullscreen"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'var(--rt-np-radial)', opacity: 0.72 }}
      />

      <div
        className={`relative z-10 min-w-0 flex items-center transition-all duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          lyricsEntered
            ? 'rt-np-left-split w-[46%] h-full max-h-full flex-col justify-evenly gap-4 px-2 sm:px-3 shrink-0 overflow-hidden'
            : 'w-full max-w-5xl flex-col md:flex-row gap-6 md:gap-12'
        }`}
      >
        {/* Large Cover Artwork / RadioTEDU Logo + Corner Station Badge */}
        <div
          className={`relative rounded-[30px] overflow-hidden shadow-2xl border-2 shrink-0 transition-[width,height] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            lyricsEntered ? 'rt-np-art-split' : 'rt-np-art-full'
          }`}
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
              className={`absolute bottom-3 right-3 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white/85 shadow-2xl bg-white ${
                lyricsEntered ? 'rt-np-art-badge-split' : ''
              }`}
            />
          )}
        </div>

        {/* Info + Oversized Automotive Controls */}
        <div
          className={`flex-1 min-w-0 w-full flex flex-col gap-4 sm:gap-5 ${
            lyricsEntered
              ? 'rt-np-info-split items-center text-center flex-none'
              : 'items-center md:items-start text-center md:text-left'
          }`}
        >
          <div
            className={`flex flex-wrap items-center gap-2 ${
              lyricsEntered ? 'justify-center' : 'justify-center md:justify-start'
            }`}
          >
            <span
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wider text-white"
              style={{ backgroundColor: 'var(--rt-primary)' }}
            >
              {isStation ? <Radio className="w-3.5 h-3.5" /> : <Podcast className="w-3.5 h-3.5" />}
              {isStation ? 'CANLI YAYIN' : 'PODCAST'}
            </span>
            <span
              className="px-3.5 py-1.5 rounded-full text-xs font-bold uppercase border"
              style={{
                backgroundColor: 'var(--rt-chip)',
                borderColor: 'var(--rt-border-strong)',
                color: 'var(--rt-text)',
              }}
            >
              {isStation
                ? effectiveQuality === 'flac'
                  ? 'FLAC HI-FI'
                  : effectiveQuality === 'low'
                    ? 'LOW · YEDEK'
                    : 'AAC NORMAL'
                : `${audio.playbackRate}x HIZ`}
            </span>
            <EqualizerBars active={isPlaying} color={isPlaying ? '#34C759' : '#B8BCC5'} />

            {lyricsSupported && (
              <button
                type="button"
                data-focusable="true"
                onClick={onToggleLyrics}
                aria-pressed={lyricsOpen}
                className={`min-h-[48px] px-4 rounded-full border-2 inline-flex items-center gap-2 text-sm font-extrabold transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 ${
                  lyricsEntered ? 'rt-np-lyrics-btn-split' : ''
                }`}
                style={{
                  backgroundColor: lyricsOpen
                    ? 'var(--rt-primary)'
                    : isDriving
                      ? 'rgba(227, 30, 38, 0.12)'
                      : 'rgba(227, 30, 38, 0.2)',
                  borderColor: 'var(--rt-primary)',
                  color: lyricsOpen ? '#FFFFFF' : 'var(--rt-text)',
                }}
              >
                {isDriving ? (
                  <Lock className={`w-4 h-4 ${lyricsOpen ? 'text-white' : 'text-[#E31E26]'}`} />
                ) : (
                  <Music2 className={`w-4 h-4 ${lyricsOpen ? 'text-white' : 'text-[#E31E26]'}`} />
                )}
                <span>Şarkı Sözü</span>
              </button>
            )}
          </div>

          <div className="w-full min-w-0">
            <h1
              className={`text-3xl sm:text-5xl font-extrabold leading-tight line-clamp-2 break-words ${
                lyricsEntered ? 'rt-np-title-split' : ''
              }`}
            >
              {title}
            </h1>
            <p
              className={`text-base sm:text-xl mt-2 font-medium line-clamp-2 ${
                lyricsEntered ? 'rt-np-subtitle-split' : ''
              }`}
              style={{ color: 'var(--rt-text-muted)' }}
            >
              {subtitle}
            </p>
            <p
              className={`text-sm sm:text-base font-semibold mt-1.5 ${
                lyricsEntered ? 'rt-np-status-split' : ''
              }`}
              style={{
                color:
                  status === 'fallback' || status === 'offline'
                    ? 'var(--rt-warning)'
                    : status === 'error'
                      ? 'var(--rt-danger)'
                      : status === 'playing'
                        ? 'var(--rt-success)'
                        : 'var(--rt-text-muted)',
              }}
            >
              {displayStatus}
            </p>
          </div>

          {/* Podcast Seekbar (LOCKED read-only in Drive D mode — P1.2) & 52px Speed Pills */}
          {!isStation && (
            <div className="w-full space-y-2.5">
              {isDriving ? (
                <div key="seek-locked" className="rt-drive-slide-in space-y-1.5">
                  <div
                    className="w-full h-3 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--rt-slider-track)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${progressPct}%`, backgroundColor: 'var(--rt-primary)' }}
                    />
                  </div>
                  <div
                    className="flex items-center justify-between text-sm font-bold tabular-nums"
                    style={{ color: 'var(--rt-text-muted)' }}
                  >
                    <span>{formatDuration(audio.currentTime)}</span>
                    <span className="inline-flex items-center gap-1.5 text-[#E31E26]">
                      <Lock className="w-4 h-4" />
                      Sürüşte sadece ±15 sn aktif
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
                    style={{ '--slider-pct': `${progressPct}%` } as CSSProperties}
                    aria-label="Bölüm ilerlemesi"
                  />
                  <div className="flex items-center justify-between text-sm font-bold tabular-nums">
                    <span>{formatDuration(audio.currentTime)}</span>
                    <span>{formatDuration(audio.duration)}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-center md:justify-start gap-2 flex-wrap">
                {RATES.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    data-focusable="true"
                    onClick={() => audio.setPlaybackRate(rate)}
                    className="min-w-[64px] min-h-[52px] px-3 rounded-xl text-sm font-extrabold transition-transform active:scale-95"
                    style={{
                      backgroundColor:
                        audio.playbackRate === rate ? 'var(--rt-primary)' : 'var(--rt-chip)',
                      color: audio.playbackRate === rate ? '#FFFFFF' : 'var(--rt-text)',
                    }}
                  >
                    {rate}x
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Oversized Transport (76px / 88px / 76px) */}
          <div className={`flex items-center gap-6 pt-1 ${lyricsEntered ? 'rt-np-controls-split' : ''}`}>
            {isStation ? (
              <button
                type="button"
                data-focusable="true"
                onClick={audio.playPrevStation}
                aria-label="Önceki kanal"
                className={`w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full flex items-center justify-center border active:scale-95 transition-transform ${
                  lyricsEntered ? 'rt-np-skip-split' : ''
                }`}
                style={{
                  backgroundColor: 'var(--rt-surface)',
                  borderColor: 'var(--rt-border-strong)',
                  color: 'var(--rt-text)',
                }}
              >
                <SkipBack className="w-8 h-8" />
              </button>
            ) : (
              <button
                type="button"
                data-focusable="true"
                onClick={() => audio.seekBy(-15)}
                aria-label="15 saniye geri"
                className={`w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full flex flex-col items-center justify-center border active:scale-95 transition-transform ${
                  lyricsEntered ? 'rt-np-skip-split' : ''
                }`}
                style={{
                  backgroundColor: 'var(--rt-surface)',
                  borderColor: 'var(--rt-border-strong)',
                  color: 'var(--rt-text)',
                }}
              >
                <RotateCcw className="w-6 h-6" />
                <span className="text-xs font-extrabold">15</span>
              </button>
            )}

            <button
              type="button"
              data-focusable="true"
              onClick={audio.togglePlayPause}
              aria-label={isPlaying ? 'Duraklat' : 'Oynat'}
              className={`w-[84px] h-[84px] sm:w-24 sm:h-24 rounded-full flex items-center justify-center text-white shadow-2xl active:scale-95 transition-transform ${
                lyricsEntered ? 'rt-np-play-split' : ''
              }`}
              style={{
                backgroundColor: 'var(--rt-primary)',
                boxShadow: '0 14px 40px rgba(227, 30, 38, 0.45)',
              }}
            >
              {status === 'loading' ? (
                <Loader2 className="w-11 h-11 animate-spin" />
              ) : isPlaying ? (
                <Pause className="w-11 h-11 fill-current" />
              ) : (
                <Play className="w-11 h-11 fill-current ml-1" />
              )}
            </button>

            {isStation ? (
              <button
                type="button"
                data-focusable="true"
                onClick={audio.playNextStation}
                aria-label="Sonraki kanal"
                className={`w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full flex items-center justify-center border active:scale-95 transition-transform ${
                  lyricsEntered ? 'rt-np-skip-split' : ''
                }`}
                style={{
                  backgroundColor: 'var(--rt-surface)',
                  borderColor: 'var(--rt-border-strong)',
                  color: 'var(--rt-text)',
                }}
              >
                <SkipForward className="w-8 h-8" />
              </button>
            ) : (
              <button
                type="button"
                data-focusable="true"
                onClick={() => audio.seekBy(15)}
                aria-label="15 saniye ileri"
                className={`w-[72px] h-[72px] sm:w-20 sm:h-20 rounded-full flex flex-col items-center justify-center border active:scale-95 transition-transform ${
                  lyricsEntered ? 'rt-np-skip-split' : ''
                }`}
                style={{
                  backgroundColor: 'var(--rt-surface)',
                  borderColor: 'var(--rt-border-strong)',
                  color: 'var(--rt-text)',
                }}
              >
                <RotateCw className="w-6 h-6" />
                <span className="text-xs font-extrabold">15</span>
              </button>
            )}
          </div>

          <div className={`w-full max-w-lg pt-1 ${lyricsEntered ? 'rt-np-vol-split' : ''}`}>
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
                size={lyricsEntered ? 'default' : 'large'}
              />
            )}
          </div>
        </div>
      </div>

      {/* Right Half: Animated Split-Screen Lyrics Panel */}
      {lyricsMounted && isStation && (
        <div
          aria-hidden={!lyricsEntered}
          className={`relative z-10 h-full min-w-0 overflow-hidden shrink-0 transition-[flex-basis,width,opacity,transform] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            lyricsEntered
              ? 'basis-[54%] w-[54%] opacity-100 translate-x-0'
              : 'basis-0 w-0 opacity-0 translate-x-10 pointer-events-none'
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
  );
}
