import { Star, SlidersHorizontal, Moon, Gauge, Download, CheckCircle2, Lock, Loader2 } from 'lucide-react';
import type { GearMode, SleepTimerMinutes, StreamQuality } from '../types/media';

interface Props {
  isStation: boolean;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  quality: StreamQuality;
  onCycleQuality: () => void;
  playbackRate: number;
  onCyclePlaybackRate: () => void;
  isDownloaded: boolean;
  isDownloading: boolean;
  onToggleDownload: () => void;
  sleepTimerMin: SleepTimerMinutes;
  sleepRemainingSec: number;
  onCycleSleepTimer: () => void;
  gear: GearMode;
}

const QUALITY_FULL: Record<StreamQuality, string> = {
  low: 'Düşük',
  normal: 'Normal',
  flac: 'FLAC',
};

const QUALITY_SHORT: Record<StreamQuality, string> = {
  low: 'LOW',
  normal: 'AAC',
  flac: 'FLAC',
};

export function VehicleQuickStrip({
  isStation,
  isFavorite,
  onToggleFavorite,
  quality,
  onCycleQuality,
  playbackRate,
  onCyclePlaybackRate,
  isDownloaded,
  isDownloading,
  onToggleDownload,
  sleepTimerMin,
  sleepRemainingSec,
  onCycleSleepTimer,
  gear,
}: Props) {
  const isDriving = gear === 'D';
  const sleepFull =
    sleepRemainingSec > 0
      ? `${Math.ceil(sleepRemainingSec / 60)} dk`
      : sleepTimerMin > 0
        ? `${sleepTimerMin} dk`
        : 'Uyku';
  const sleepShort =
    sleepRemainingSec > 0
      ? `${Math.ceil(sleepRemainingSec / 60)}d`
      : sleepTimerMin > 0
        ? `${sleepTimerMin}d`
        : 'Uyku';

  return (
    <div className="grid grid-cols-3 gap-2 w-full">
      {isStation ? (
        <>
          <button
            type="button"
            data-focusable="true"
            onClick={onToggleFavorite}
            aria-label={isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
            className="rt-vqs-btn rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition-transform active:scale-95"
            style={{
              backgroundColor: isFavorite ? 'rgba(255, 193, 7, 0.16)' : 'var(--rt-surface)',
              borderColor: isFavorite ? '#E5A000' : 'var(--rt-border-strong)',
              color: 'var(--rt-text)',
            }}
          >
            <Star
              className={`w-4 h-4 shrink-0 ${isFavorite ? 'fill-amber-400 text-amber-400' : ''}`}
            />
            <span className="rt-vqs-label-full whitespace-nowrap">
              {isFavorite ? 'Favori' : 'Favorile'}
            </span>
            <span className="rt-vqs-label-short whitespace-nowrap">Fav</span>
          </button>

          <button
            type="button"
            data-focusable="true"
            onClick={onCycleQuality}
            aria-label={`Ses kalitesi: ${QUALITY_FULL[quality]}`}
            className="rt-vqs-btn rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--rt-surface)',
              borderColor: 'var(--rt-border-strong)',
              color: 'var(--rt-text)',
            }}
            title={isDriving ? 'Sürüşte Düşük/Normal arası geçiş' : 'Ses kalitesi değiştir'}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0 text-[#E31E26]" />
            <span className="rt-vqs-label-full whitespace-nowrap">{QUALITY_FULL[quality]}</span>
            <span className="rt-vqs-label-short whitespace-nowrap">{QUALITY_SHORT[quality]}</span>
          </button>
        </>
      ) : (
        <>
          {/* Podcast mode Slot 1: Playback speed cycle */}
          <button
            type="button"
            data-focusable="true"
            onClick={onCyclePlaybackRate}
            aria-label={`Oynatma hızı: ${playbackRate}x`}
            className="rt-vqs-btn rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition-transform active:scale-95"
            style={{
              backgroundColor:
                playbackRate !== 1 ? 'rgba(227, 30, 38, 0.14)' : 'var(--rt-surface)',
              borderColor:
                playbackRate !== 1 ? 'var(--rt-primary)' : 'var(--rt-border-strong)',
              color: 'var(--rt-text)',
            }}
          >
            <Gauge className="w-4 h-4 shrink-0 text-[#E31E26]" />
            <span className="rt-vqs-label-full whitespace-nowrap">Hız {playbackRate}x</span>
            <span className="rt-vqs-label-short whitespace-nowrap">{playbackRate}x</span>
          </button>

          {/* Podcast mode Slot 2: Offline download (Park) or locked indicator (Drive) */}
          <button
            type="button"
            data-focusable="true"
            disabled={isDriving || isDownloading}
            onClick={onToggleDownload}
            aria-label={
              isDriving
                ? 'Çevrimdışı indirme sadece Park konumunda'
                : isDownloaded
                  ? 'Çevrimdışı kaydı sil'
                  : 'Bölümü çevrimdışı indir'
            }
            className="rt-vqs-btn rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition-transform active:scale-95 disabled:opacity-55"
            style={{
              backgroundColor: isDownloaded
                ? 'rgba(52, 199, 89, 0.16)'
                : 'var(--rt-surface)',
              borderColor: isDownloaded ? 'var(--rt-success)' : 'var(--rt-border-strong)',
              color: isDownloaded ? 'var(--rt-success)' : 'var(--rt-text)',
            }}
          >
            {isDownloading ? (
              <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#E31E26]" />
            ) : isDriving ? (
              <Lock className="w-4 h-4 shrink-0 text-[#E31E26]" />
            ) : isDownloaded ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <Download className="w-4 h-4 shrink-0" />
            )}
            <span className="rt-vqs-label-full whitespace-nowrap">
              {isDriving ? "Park'ta" : isDownloaded ? 'Hazır' : 'İndir'}
            </span>
            <span className="rt-vqs-label-short whitespace-nowrap">
              {isDriving ? 'Park' : isDownloaded ? 'Hazır' : 'İndir'}
            </span>
          </button>
        </>
      )}

      {/* Slot 3 (both modes): Sleep Timer */}
      <button
        type="button"
        data-focusable="true"
        onClick={onCycleSleepTimer}
        aria-label={`Uyku zamanlayıcısı: ${sleepFull}`}
        className="rt-vqs-btn rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition-transform active:scale-95"
        style={{
          backgroundColor: sleepRemainingSec > 0 ? 'rgba(227, 30, 38, 0.16)' : 'var(--rt-surface)',
          borderColor: sleepRemainingSec > 0 ? 'var(--rt-primary)' : 'var(--rt-border-strong)',
          color: 'var(--rt-text)',
        }}
      >
        <Moon className="w-4 h-4 shrink-0" />
        <span className="rt-vqs-label-full whitespace-nowrap">{sleepFull}</span>
        <span className="rt-vqs-label-short whitespace-nowrap">{sleepShort}</span>
      </button>
    </div>
  );
}
