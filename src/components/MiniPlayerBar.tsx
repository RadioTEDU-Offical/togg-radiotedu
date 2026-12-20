import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Minus,
  Plus,
  Loader2,
} from 'lucide-react';
import type { AudioEngineState } from '../hooks/useAudioEngine';
import { EqualizerBars } from './EqualizerBars';

interface Props {
  audio: AudioEngineState;
  isEmbeddedInVehicle: boolean;
  onOpenNowPlaying: () => void;
}

const FALLBACK_ART = '/assets/stations/radiotedu.png';

export function MiniPlayerBar({ audio, isEmbeddedInVehicle, onOpenNowPlaying }: Props) {
  const { activeMedia, isPlaying, status, statusText, liveMetadata, volume, isMuted } = audio;
  const isStation = activeMedia.kind === 'station';
  const coverSrc = isStation
    ? liveMetadata?.artworkUrl || activeMedia.station.artwork
    : activeMedia.episode.artwork;
  const title = isStation ? activeMedia.station.name : activeMedia.episode.title;
  const subText =
    isStation && liveMetadata?.title
      ? `${liveMetadata.artist ? `${liveMetadata.artist} · ` : ''}${liveMetadata.title}`
      : statusText;
  const effectiveVol = isMuted ? 0 : volume;

  return (
    <div
      className="shrink-0 w-full min-h-[76px] px-3 sm:px-4 py-2 border-t flex items-center justify-between gap-2.5 z-10"
      style={{
        backgroundColor: 'var(--rt-card)',
        borderColor: 'var(--rt-border-strong)',
      }}
      role="region"
      aria-label="Hızlı oynatıcı"
    >
      {/* Driver-side (left): Artwork + Title + Live ICY/Status */}
      <button
        type="button"
        data-focusable="true"
        onClick={onOpenNowPlaying}
        className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-2xl p-1.5 pr-3 transition-transform active:scale-[0.99] min-h-[60px]"
        style={{ backgroundColor: 'var(--rt-chip)' }}
      >
        <img
          src={coverSrc}
          alt={title}
          onError={(e) => {
            if (e.currentTarget.src !== window.location.origin + FALLBACK_ART) {
              e.currentTarget.src = FALLBACK_ART;
            }
          }}
          className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover shrink-0 rt-artwork-frame border"
          style={{ borderColor: 'var(--rt-border)' }}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="px-2 py-0.5 rounded-md text-xs font-extrabold uppercase tracking-wide shrink-0"
              style={{
                backgroundColor: isStation ? 'var(--rt-primary)' : 'var(--rt-elevated)',
                color: isStation ? '#FFFFFF' : 'var(--rt-text)',
              }}
            >
              {isStation ? 'CANLI' : 'PODCAST'}
            </span>
            <span
              className="text-sm sm:text-base font-extrabold truncate"
              style={{ color: 'var(--rt-text)' }}
            >
              {title}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <EqualizerBars active={isPlaying} color={isPlaying ? '#34C759' : '#B8BCC5'} />
            <span
              className="text-xs sm:text-sm font-medium truncate"
              style={{ color: 'var(--rt-text-muted)' }}
            >
              {subText}
            </span>
          </div>
        </div>
      </button>

      {/* Right: Stepped volume (hidden in vehicle-embedded mode) + Transport */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {!isEmbeddedInVehicle && (
          <div className="hidden md:flex items-center gap-1.5 mr-1">
            <button
              type="button"
              data-focusable="true"
              onClick={() =>
                audio.setVolume(Math.max(0, Number((effectiveVol - 0.1).toFixed(2))))
              }
              aria-label="Sesi kıs"
              className="w-12 h-12 rounded-xl flex items-center justify-center border transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--rt-surface)',
                borderColor: 'var(--rt-border-strong)',
                color: 'var(--rt-text)',
              }}
            >
              <Minus className="w-5 h-5" />
            </button>
            <span
              className="min-w-[44px] text-center text-sm font-bold tabular-nums whitespace-nowrap"
              style={{ color: 'var(--rt-text)' }}
            >
              %{Math.round(effectiveVol * 100)}
            </span>
            <button
              type="button"
              data-focusable="true"
              onClick={() =>
                audio.setVolume(Math.min(1, Number((effectiveVol + 0.1).toFixed(2))))
              }
              aria-label="Sesi aç"
              className="w-12 h-12 rounded-xl flex items-center justify-center border transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--rt-surface)',
                borderColor: 'var(--rt-border-strong)',
                color: 'var(--rt-text)',
              }}
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        )}

        {isStation ? (
          <button
            type="button"
            data-focusable="true"
            onClick={audio.playPrevStation}
            aria-label="Önceki kanal"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center border transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--rt-surface)',
              borderColor: 'var(--rt-border-strong)',
              color: 'var(--rt-text)',
            }}
          >
            <SkipBack className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        ) : (
          <button
            type="button"
            data-focusable="true"
            onClick={() => audio.seekBy(-15)}
            aria-label="15 saniye geri"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex flex-col items-center justify-center border transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--rt-surface)',
              borderColor: 'var(--rt-border-strong)',
              color: 'var(--rt-text)',
            }}
          >
            <RotateCcw className="w-4 h-4" />
            <span className="text-xs font-bold leading-none">15</span>
          </button>
        )}

        <button
          type="button"
          data-focusable="true"
          onClick={audio.togglePlayPause}
          aria-label={isPlaying ? 'Duraklat' : 'Oynat'}
          className="w-[56px] h-[56px] sm:w-[60px] sm:h-[60px] rounded-full flex items-center justify-center text-white shadow-lg transition-transform active:scale-95"
          style={{ backgroundColor: 'var(--rt-primary)' }}
        >
          {status === 'loading' ? (
            <Loader2 className="w-7 h-7 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-7 h-7 fill-current" />
          ) : (
            <Play className="w-7 h-7 fill-current ml-0.5" />
          )}
        </button>

        {isStation ? (
          <button
            type="button"
            data-focusable="true"
            onClick={audio.playNextStation}
            aria-label="Sonraki kanal"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center border transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--rt-surface)',
              borderColor: 'var(--rt-border-strong)',
              color: 'var(--rt-text)',
            }}
          >
            <SkipForward className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        ) : (
          <button
            type="button"
            data-focusable="true"
            onClick={() => audio.seekBy(15)}
            aria-label="15 saniye ileri"
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex flex-col items-center justify-center border transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--rt-surface)',
              borderColor: 'var(--rt-border-strong)',
              color: 'var(--rt-text)',
            }}
          >
            <RotateCw className="w-4 h-4" />
            <span className="text-xs font-bold leading-none">15</span>
          </button>
        )}
      </div>
    </div>
  );
}
