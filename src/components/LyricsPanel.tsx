import { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Music2,
  Lock,
  Loader2,
  Radio,
  AlertCircle,
  RotateCcw,
  Minus,
  Plus,
} from 'lucide-react';
import { formatDuration } from '../data/podcasts';
import { useLyrics } from '../hooks/useLyrics';
import type { GearMode, LiveTrackMetadata, RadioStation } from '../types/media';
import { DancingAmbientBg } from './DancingAmbientBg';

interface Props {
  onClose: () => void;
  station: RadioStation;
  liveMetadata: LiveTrackMetadata | null;
  gear: GearMode;
  isPlaying: boolean;
  autoCloseSec?: number | null;
}

const FALLBACK_ART = '/assets/stations/radiotedu.png';
const OFFSET_STORAGE_KEY = 'radiotedu_togg_lyrics_offset_v1';
const DEFAULT_BUFFER_OFFSET_SEC = 3.5;
const AUTO_CLOSE_TOTAL_SEC = 15;

function readInitialOffset(): number {
  try {
    const raw = localStorage.getItem(OFFSET_STORAGE_KEY);
    if (raw === null) return DEFAULT_BUFFER_OFFSET_SEC;
    const num = Number(raw);
    return Number.isFinite(num) && num >= -30 && num <= 60 ? num : DEFAULT_BUFFER_OFFSET_SEC;
  } catch {
    return DEFAULT_BUFFER_OFFSET_SEC;
  }
}

export function LyricsPanel({
  onClose,
  station,
  liveMetadata,
  gear,
  isPlaying,
  autoCloseSec = null,
}: Props) {
  const isDriving = gear === 'D';
  const track = liveMetadata && !liveMetadata.isJingle ? liveMetadata.title : '';
  const artist = liveMetadata && !liveMetadata.isJingle ? liveMetadata.artist : '';

  const lyrics = useLyrics(!isDriving, track, artist);
  const coverSrc = liveMetadata?.artworkUrl || station.artwork;

  const [bufferOffsetSec, setBufferOffsetSec] = useState<number>(readInitialOffset);
  const [liveSec, setLiveSec] = useState<number>(0);
  const [manualScrollPausedUntil, setManualScrollPausedUntil] = useState<number>(0);

  const lineRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lastScrolledIdxRef = useRef<number>(-1);

  const hasSync =
    !isDriving &&
    lyrics.syncedLines.length > 0 &&
    typeof liveMetadata?.elapsedSec === 'number' &&
    typeof liveMetadata?.syncedAtPerfMs === 'number';

  const updateOffset = (next: number) => {
    const clamped = Math.max(-30, Math.min(60, Number(next.toFixed(1))));
    setBufferOffsetSec(clamped);
    try {
      localStorage.setItem(OFFSET_STORAGE_KEY, String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  // Smooth 200ms clock synced against server track_started_at / checked_at
  useEffect(() => {
    if (!hasSync) return;
    const computeNow = () => {
      const base = liveMetadata?.elapsedSec ?? 0;
      const syncedAt = liveMetadata?.syncedAtPerfMs ?? performance.now();
      const rawElapsed = base + (performance.now() - syncedAt) / 1000;
      return Math.max(0, rawElapsed - bufferOffsetSec);
    };

    setLiveSec(computeNow());
    const id = window.setInterval(() => {
      setLiveSec(computeNow());
    }, 200);
    return () => window.clearInterval(id);
  }, [
    bufferOffsetSec,
    hasSync,
    liveMetadata?.elapsedSec,
    liveMetadata?.syncedAtPerfMs,
  ]);

  const activeLineIdx = useMemo(() => {
    if (!hasSync) return -1;
    const arr = lyrics.syncedLines;
    let found = -1;
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].timeSec <= liveSec) {
        found = i;
      } else {
        break;
      }
    }
    return found;
  }, [hasSync, liveSec, lyrics.syncedLines]);

  // Reset scroll tracker when track changes
  useEffect(() => {
    lastScrolledIdxRef.current = -1;
  }, [track, artist]);

  // Auto-scroll active line cleanly to center
  useEffect(() => {
    if (!hasSync || activeLineIdx < 0) return;
    if (Date.now() < manualScrollPausedUntil) return;
    if (activeLineIdx === lastScrolledIdxRef.current) return;
    const el = lineRefs.current[activeLineIdx];
    if (el) {
      lastScrolledIdxRef.current = activeLineIdx;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLineIdx, hasSync, manualScrollPausedUntil]);

  // Tap-to-sync: align current live playback position to the clicked lyric line
  const handleTapToSync = (lineTimeSec: number) => {
    if (
      typeof liveMetadata?.elapsedSec !== 'number' ||
      typeof liveMetadata?.syncedAtPerfMs !== 'number'
    ) {
      return;
    }
    const rawElapsed =
      liveMetadata.elapsedSec + (performance.now() - liveMetadata.syncedAtPerfMs) / 1000;
    updateOffset(rawElapsed - lineTimeSec);
    setManualScrollPausedUntil(0);
    lastScrolledIdxRef.current = -1;
  };

  return (
    <section
      className="relative w-full h-full rounded-[26px] border overflow-hidden flex flex-col shadow-xl"
      style={{
        backgroundColor: 'var(--rt-card)',
        borderColor: 'var(--rt-border-strong)',
      }}
      aria-label="Şarkı Sözleri Paneli"
    >
      {/* Dancing ambient aurora background */}
      <DancingAmbientBg
        primaryColor={station.color}
        secondaryColor={station.secondaryColor}
        isPlaying={isPlaying}
        intensity="card"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'var(--rt-ambient-fade)', opacity: 0.78 }}
      />

      {/* Header */}
      <div
        className="relative z-10 flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b shrink-0"
        style={{ borderColor: 'var(--rt-border)' }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={coverSrc}
            alt={track || station.name}
            onError={(e) => {
              if (e.currentTarget.src !== window.location.origin + FALLBACK_ART) {
                e.currentTarget.src = FALLBACK_ART;
              }
            }}
            className="w-12 h-12 rounded-xl object-cover shrink-0 border shadow"
            style={{ borderColor: 'var(--rt-border-strong)' }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider text-white shrink-0"
                style={{ backgroundColor: 'var(--rt-primary)' }}
              >
                <Music2 className="w-3 h-3" />
                {hasSync ? 'Canlı Söz' : 'Şarkı Sözü'}
              </span>
              <span
                className="text-xs font-semibold truncate"
                style={{ color: 'var(--rt-text-muted)' }}
              >
                {station.name}
              </span>
            </div>
            <h2
              className="text-base sm:text-lg font-extrabold truncate mt-0.5"
              style={{ color: 'var(--rt-text)' }}
            >
              {track || station.name}
            </h2>
            {artist && (
              <p
                className="text-xs sm:text-sm font-medium truncate"
                style={{ color: 'var(--rt-text-muted)' }}
              >
                {artist}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          data-focusable="true"
          onClick={onClose}
          aria-label="Şarkı sözlerini kapat"
          className="min-w-[48px] h-12 px-3 rounded-2xl border flex items-center justify-center gap-1.5 shrink-0 transition-transform active:scale-95 text-sm font-bold"
          style={{
            backgroundColor: 'var(--rt-surface)',
            borderColor: 'var(--rt-border-strong)',
            color: 'var(--rt-text)',
          }}
        >
          <X className="w-5 h-5 shrink-0" />
          <span className="hidden sm:inline">Kapat</span>
        </button>
      </div>

      {/* Body */}
      <div
        className="relative z-10 flex-1 min-h-0 rt-scroll px-5 sm:px-8 py-6"
        onWheel={() => setManualScrollPausedUntil(Date.now() + 4000)}
        onTouchStart={() => setManualScrollPausedUntil(Date.now() + 4000)}
      >
        {isDriving ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-4 px-4">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'rgba(227, 30, 38, 0.16)' }}
            >
              <Lock className="w-9 h-9 text-[#E31E26]" />
            </div>
            <h3 className="text-2xl font-extrabold">Sürüş Güvenliği Kilidi</h3>
            <p
              className="text-base max-w-md font-medium"
              style={{ color: 'var(--rt-text-muted)' }}
            >
              Şarkı sözleri sürüş güvenliği için <strong>Park (P)</strong> konumunda
              görüntülenebilir.
            </p>
            {typeof autoCloseSec === 'number' && autoCloseSec > 0 && (
              <div className="w-full max-w-sm flex flex-col items-center gap-2.5 mt-1">
                <span
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--rt-surface)',
                    borderColor: 'rgba(227, 30, 38, 0.45)',
                    color: 'var(--rt-text)',
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full animate-pulse shrink-0"
                    style={{ backgroundColor: '#E31E26' }}
                  />
                  Side panel {autoCloseSec} sn sonra otomatik kapanacak
                </span>
                <div
                  className="w-full h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--rt-slider-track)' }}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-1000 linear"
                    style={{
                      backgroundColor: '#E31E26',
                      width: `${Math.max(0, Math.min(100, (autoCloseSec / AUTO_CLOSE_TOTAL_SEC) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        ) : !track ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-3 px-4">
            <Radio className="w-12 h-12 opacity-60" style={{ color: 'var(--rt-text-muted)' }} />
            <p className="text-lg font-bold">Canlı parça bilgisi bekleniyor</p>
            <p className="text-sm" style={{ color: 'var(--rt-text-muted)' }}>
              Yeni bir şarkı başladığında sözler otomatik olarak yüklenir.
            </p>
          </div>
        ) : lyrics.loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-10 h-10 animate-spin text-[#E31E26]" />
            <p className="text-base font-semibold" style={{ color: 'var(--rt-text-muted)' }}>
              Şarkı sözleri aranıyor...
            </p>
          </div>
        ) : lyrics.instrumental ? (
          <div className="h-full flex flex-col items-center justify-center text-center gap-3">
            <Music2 className="w-12 h-12 text-[#E31E26]" />
            <p className="text-xl font-extrabold">Enstrümantal Parça</p>
            <p className="text-sm" style={{ color: 'var(--rt-text-muted)' }}>
              Bu kayıt sözsüz (enstrümantal) olarak işaretlenmiş.
            </p>
          </div>
        ) : hasSync ? (
          <div className="flex flex-col gap-3 max-w-2xl mx-auto py-16">
            {lyrics.syncedLines.map((item, idx) => {
              const isActive = idx === activeLineIdx;
              const isPast = activeLineIdx >= 0 && idx < activeLineIdx;
              return (
                <button
                  key={`${idx}-${item.timeSec}`}
                  type="button"
                  ref={(el) => {
                    lineRefs.current[idx] = el;
                  }}
                  onClick={() => handleTapToSync(item.timeSec)}
                  title="Bu satıra hizala"
                  className={`w-full text-center px-4 py-2 rounded-2xl transition-all duration-300 ${
                    isActive
                      ? 'text-2xl sm:text-3xl font-extrabold scale-[1.03]'
                      : 'text-lg sm:text-xl font-semibold hover:opacity-95'
                  }`}
                  style={{
                    color: 'var(--rt-text)',
                    opacity: isActive ? 1 : isPast ? 0.36 : 0.68,
                    backgroundColor: isActive ? 'rgba(227, 30, 38, 0.16)' : 'transparent',
                    boxShadow: isActive ? 'inset 3px 0 0 #E31E26' : 'none',
                  }}
                >
                  {item.text}
                </button>
              );
            })}
            <p
              className="text-xs font-medium text-center pt-6 opacity-65"
              style={{ color: 'var(--rt-text-muted)' }}
            >
              Satıra dokunarak anında hizalayabilirsiniz · Kaynak: LRCLIB
            </p>
          </div>
        ) : lyrics.lines.length > 0 ? (
          <div className="space-y-3.5 max-w-2xl mx-auto text-center pb-8">
            {lyrics.lines.map((line, i) => (
              <p
                key={`${i}-${line.slice(0, 8)}`}
                className="text-xl sm:text-2xl font-semibold leading-relaxed tracking-tight"
                style={{ color: 'var(--rt-text)' }}
              >
                {line}
              </p>
            ))}
            <p
              className="text-xs font-medium pt-6 opacity-65"
              style={{ color: 'var(--rt-text-muted)' }}
            >
              Zaman damgasız sözler · Kaynak: LRCLIB
            </p>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center gap-3 px-4">
            <AlertCircle
              className="w-12 h-12 opacity-65"
              style={{ color: 'var(--rt-text-muted)' }}
            />
            <p className="text-lg font-extrabold">
              {lyrics.error
                ? 'Şarkı sözü servisine şu an ulaşılamıyor'
                : 'Bu parça için şarkı sözü bulunamadı'}
            </p>
            <p className="text-sm" style={{ color: 'var(--rt-text-muted)' }}>
              {artist ? `${artist} · ` : ''}
              {track}
            </p>
          </div>
        )}
      </div>

      {/* Live Sync Control Bar (only when synced lyrics are active) */}
      {hasSync && (
        <div
          className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-t shrink-0"
          style={{
            borderColor: 'var(--rt-border)',
            backgroundColor: 'rgba(12, 13, 15, 0.25)',
          }}
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span style={{ color: 'var(--rt-text)' }}>CANLI SENKRON</span>
            <span
              className="tabular-nums px-2 py-0.5 rounded-lg"
              style={{ backgroundColor: 'var(--rt-chip)', color: 'var(--rt-text-muted)' }}
            >
              {formatDuration(liveSec)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-focusable="true"
              onClick={() => updateOffset(bufferOffsetSec + 1)}
              aria-label="Sözleri 1 saniye geciktir"
              className="min-h-[44px] px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--rt-surface)',
                borderColor: 'var(--rt-border-strong)',
                color: 'var(--rt-text)',
              }}
            >
              <Minus className="w-3.5 h-3.5" />
              1 sn
            </button>

            <span
              className="min-w-[48px] text-center text-xs font-bold tabular-nums"
              style={{ color: 'var(--rt-text-muted)' }}
            >
              {bufferOffsetSec >= 0 ? `-${bufferOffsetSec.toFixed(1)}` : `+${Math.abs(bufferOffsetSec).toFixed(1)}`}s
            </span>

            <button
              type="button"
              data-focusable="true"
              onClick={() => updateOffset(bufferOffsetSec - 1)}
              aria-label="Sözleri 1 saniye öne al"
              className="min-h-[44px] px-3 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--rt-surface)',
                borderColor: 'var(--rt-border-strong)',
                color: 'var(--rt-text)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              1 sn
            </button>

            <button
              type="button"
              data-focusable="true"
              onClick={() => updateOffset(DEFAULT_BUFFER_OFFSET_SEC)}
              aria-label="Senkronu sıfırla"
              title="Varsayılan senkrona dön"
              className="min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--rt-chip)',
                borderColor: 'var(--rt-border)',
                color: 'var(--rt-text-muted)',
              }}
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
