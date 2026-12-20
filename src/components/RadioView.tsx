import { AlertTriangle, Lock, ShieldCheck, Radio, Star } from 'lucide-react';
import { RADIO_STATIONS } from '../data/stations';
import type { AudioEngineState } from '../hooks/useAudioEngine';
import type { GearMode, StreamQuality } from '../types/media';
import { DriveCollapse } from './DriveCollapse';
import { EqualizerBars } from './EqualizerBars';
import { MiniPlayerBar } from './MiniPlayerBar';

interface Props {
  audio: AudioEngineState;
  gear: GearMode;
  isEmbeddedInVehicle: boolean;
  favoriteIds: string[];
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
  onOpenNowPlaying: () => void;
}

const QUALITIES: { id: StreamQuality; label: string; desc: string }[] = [
  { id: 'low', label: 'Düşük', desc: 'Veri tasarrufu' },
  { id: 'normal', label: 'Normal', desc: 'Önerilen kalite' },
  { id: 'flac', label: 'Hi-Fi FLAC', desc: 'Classical & Jazz' },
];

const FALLBACK_ART = '/assets/stations/radiotedu.png';

export function RadioView({
  audio,
  gear,
  isEmbeddedInVehicle,
  favoriteIds,
  isFavorite,
  onToggleFavorite,
  onOpenNowPlaying,
}: Props) {
  const { activeMedia, isPlaying, preferredQuality, effectiveQuality, statusText, liveMetadata } =
    audio;
  const isDriving = gear === 'D';

  const orderedStations = [...RADIO_STATIONS].sort(
    (a, b) => Number(favoriteIds.includes(b.id)) - Number(favoriteIds.includes(a.id)),
  );

  return (
    <div className="h-full w-full flex flex-col overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col p-4 sm:p-5 gap-3.5 overflow-hidden">
        {/* Header + Large 64px Stream Quality Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'rgba(227, 30, 38, 0.16)' }}
            >
              <Radio className="w-6 h-6 text-[#E31E26]" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold leading-tight">Canlı Radyolar</h1>
              <p className="text-sm" style={{ color: 'var(--rt-text-muted)' }}>
                7 RadioTEDU istasyonu · Favoriler en üstte sabitlenir
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {QUALITIES.map((q) => {
              const active = preferredQuality === q.id;
              const locked = isDriving && q.id === 'flac';
              return (
                <button
                  key={q.id}
                  type="button"
                  data-focusable="true"
                  disabled={locked}
                  onClick={() => audio.setQuality(q.id)}
                  className="min-h-[60px] px-4 rounded-2xl border-2 text-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 disabled:opacity-45"
                  style={{
                    backgroundColor: active ? 'var(--rt-primary)' : 'var(--rt-card)',
                    borderColor: active ? 'var(--rt-primary)' : 'var(--rt-border-strong)',
                    color: active ? '#FFFFFF' : 'var(--rt-text)',
                  }}
                >
                  <div className="flex items-center gap-1.5 text-sm font-extrabold leading-tight">
                    {locked && <Lock className="w-3.5 h-3.5" />}
                    <span>{q.label}</span>
                  </div>
                  <div className="text-xs opacity-90 mt-0.5">{q.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Driving Lock & FLAC/Watchdog Banners (smooth collapse, zero phantom gap) */}
        <div className="shrink-0 -mt-3.5 flex flex-col">
          <DriveCollapse open={isDriving}>
            <div className="pt-3.5">
              <div
                className="flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-sm font-semibold"
                style={{
                  backgroundColor: 'rgba(227, 30, 38, 0.12)',
                  borderColor: 'rgba(227, 30, 38, 0.4)',
                  color: 'var(--rt-text)',
                }}
              >
                <Lock className="w-4 h-4 text-[#E31E26] shrink-0" />
                <span>
                  <strong>Hi-Fi FLAC</strong> geçişi sürüş güvenliği ve veri kararlılığı için{' '}
                  <strong>Park (P)</strong> konumunda kullanılabilir.
                </span>
              </div>
            </div>
          </DriveCollapse>

          <DriveCollapse open={!isDriving && (preferredQuality === 'flac' || audio.status === 'fallback')}>
            <div className="pt-3.5">
              <div
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl text-sm font-semibold"
                style={{
                  backgroundColor: 'rgba(255, 159, 10, 0.14)',
                  color: 'var(--rt-warning)',
                }}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  {audio.status === 'fallback'
                    ? `${statusText} (Yedek deneme: ${audio.fallbackAttempts}/3)`
                    : 'FLAC yüksek mobil veri tüketir. Sadece Classical ve Jazz kanallarında mevcuttur.'}
                </span>
              </div>
            </div>
          </DriveCollapse>
        </div>

        {/* 7 Station Large Touch Grid (2-line safe titles + 48px Favorite button) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 flex-1 min-h-0 rt-scroll pr-1 content-start">
          {orderedStations.map((station) => {
            const isCurrent =
              activeMedia.kind === 'station' && activeMedia.station.id === station.id;
            const fav = isFavorite(station.id);
            const cardSubtitle =
              isCurrent && liveMetadata?.title
                ? `${liveMetadata.artist ? `${liveMetadata.artist} · ` : ''}${liveMetadata.title}`
                : station.description;
            return (
              <div
                key={station.id}
                className="relative flex flex-col justify-between p-4 rounded-3xl border-2 text-left min-h-[168px]"
                style={{
                  backgroundColor: isCurrent
                    ? 'rgba(227, 30, 38, 0.14)'
                    : 'var(--rt-card)',
                  borderColor: isCurrent ? 'var(--rt-primary)' : 'var(--rt-border)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    data-focusable="true"
                    onClick={() => audio.playStation(station)}
                    className="rounded-2xl overflow-hidden shrink-0 shadow-lg border rt-artwork-frame transition-transform active:scale-95"
                    style={{ borderColor: `${station.color}55` }}
                  >
                    <img
                      src={station.artwork}
                      alt={station.name}
                      onError={(e) => {
                        if (e.currentTarget.src !== window.location.origin + FALLBACK_ART) {
                          e.currentTarget.src = FALLBACK_ART;
                        }
                      }}
                      className="w-20 h-20 object-cover"
                    />
                  </button>

                  <div className="flex flex-col items-end gap-1.5">
                    <button
                      type="button"
                      data-focusable="true"
                      onClick={() => onToggleFavorite(station.id)}
                      aria-label={fav ? `${station.name} favorilerden çıkar` : `${station.name} favorilere ekle`}
                      className="w-12 h-12 rounded-2xl flex items-center justify-center border transition-transform active:scale-95"
                      style={{
                        backgroundColor: fav ? 'rgba(255, 193, 7, 0.16)' : 'var(--rt-chip)',
                        borderColor: fav ? '#E5A000' : 'var(--rt-border)',
                      }}
                    >
                      <Star
                        className={`w-5 h-5 ${fav ? 'fill-amber-400 text-amber-400' : ''}`}
                        style={!fav ? { color: 'var(--rt-text-muted)' } : undefined}
                      />
                    </button>
                    {isCurrent && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E31E26] text-white text-xs font-extrabold uppercase tracking-wider">
                        {effectiveQuality === 'low'
                          ? 'LOW'
                          : effectiveQuality === 'flac'
                            ? 'FLAC'
                            : 'CANLI'}
                      </span>
                    )}
                    {!isCurrent && station.streams.flac && (
                      <span
                        className="px-2.5 py-0.5 rounded-full text-xs font-bold border"
                        style={{
                          borderColor: 'var(--rt-border-strong)',
                          color: 'var(--rt-text-muted)',
                        }}
                      >
                        Hi-Fi
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => audio.playStation(station)}
                  className="mt-3 flex items-end justify-between gap-2 text-left rounded-xl p-1 -m-1 transition-transform active:scale-[0.98]"
                >
                  <div className="min-w-0">
                    <h2
                      className="text-base sm:text-lg font-extrabold leading-snug line-clamp-2"
                      style={{ color: 'var(--rt-text)' }}
                    >
                      {station.name}
                    </h2>
                    <p
                      className="text-xs sm:text-sm line-clamp-1 mt-0.5"
                      style={{ color: 'var(--rt-text-muted)' }}
                    >
                      {cardSubtitle}
                    </p>
                  </div>
                  {isCurrent && <EqualizerBars active={isPlaying} color="#E31E26" />}
                </button>
              </div>
            );
          })}
        </div>

        {/* Driver-friendly info line (only in Park mode) */}
        <DriveCollapse open={!isDriving} className="shrink-0 -mt-3.5">
          <div
            className="flex items-center gap-2 text-xs sm:text-sm pt-3.5"
            style={{ color: 'var(--rt-text-muted)' }}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--rt-success)' }} />
            <span>
              Kesintisiz sürüş modu: Yayın 6 sn içinde başlamazsa otomatik olarak düşük bant
              yedeğine geçilir.
            </span>
          </div>
        </DriveCollapse>
      </div>

      <MiniPlayerBar
        audio={audio}
        isEmbeddedInVehicle={isEmbeddedInVehicle}
        onOpenNowPlaying={onOpenNowPlaying}
      />
    </div>
  );
}
