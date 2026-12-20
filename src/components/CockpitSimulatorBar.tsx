import {
  Monitor,
  Moon,
  Sun,
  Car,
  ParkingSquare,
  X,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  WifiOff,
  User,
  Gauge,
} from 'lucide-react';
import type { DriverProfile, GearMode, ThemeMode, ViewportProfile } from '../types/media';

interface Props {
  profile: ViewportProfile;
  onProfileChange: (profile: ViewportProfile) => void;
  gear: GearMode;
  onGearChange: (gear: GearMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isEmbeddedInVehicle: boolean;
  onToggleEmbedded: () => void;
  activeProfile: DriverProfile;
  onCycleProfile: () => void;
  isPlaying: boolean;
  onPrev: () => void;
  onPlayPause: () => void;
  onNext: () => void;
  tunnelSimulated: boolean;
  onToggleTunnel: () => void;
  onClose: () => void;
}

const PROFILES: { id: ViewportProfile; label: string; hint: string }[] = [
  { id: 'fullscreen', label: 'Tam Ekran', hint: 'Araç/PWA' },
  { id: 'togg-29', label: 'Togg 29"', hint: '1920×720' },
  { id: 'togg-split', label: 'Bölünmüş', hint: '1280×720' },
  { id: 'compact', label: 'Kompakt', hint: '1024×600' },
];

export function CockpitSimulatorBar({
  profile,
  onProfileChange,
  gear,
  onGearChange,
  theme,
  onToggleTheme,
  isEmbeddedInVehicle,
  onToggleEmbedded,
  activeProfile,
  onCycleProfile,
  isPlaying,
  onPrev,
  onPlayPause,
  onNext,
  tunnelSimulated,
  onToggleTunnel,
  onClose,
}: Props) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b text-xs shrink-0 z-30"
      style={{
        backgroundColor: 'var(--rt-card)',
        borderColor: 'var(--rt-border-strong)',
        color: 'var(--rt-text)',
      }}
    >
      {/* Left: Screen presets + Vehicle mode + Tru.ID Profile */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className="flex items-center gap-1.5 font-extrabold tracking-wide uppercase text-xs mr-1"
          style={{ color: 'var(--rt-text-muted)' }}
        >
          <Monitor className="w-4 h-4 text-[#E31E26]" />
          Simülatör
        </span>

        <div
          className="flex flex-wrap items-center gap-1 p-1 rounded-xl"
          style={{ backgroundColor: 'var(--rt-chip)' }}
        >
          {PROFILES.map((item) => {
            const active = profile === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-focusable="true"
                onClick={() => onProfileChange(item.id)}
                className="min-h-[48px] px-2.5 rounded-lg font-bold transition-transform active:scale-95 flex items-center gap-1 text-xs"
                style={{
                  backgroundColor: active ? 'var(--rt-primary)' : 'transparent',
                  color: active ? '#FFFFFF' : 'var(--rt-text)',
                }}
              >
                <span>{item.label}</span>
                <span className="opacity-80 hidden 2xl:inline">{item.hint}</span>
              </button>
            );
          })}
        </div>

        {/* P1.3: Vehicle-embedded vs Simulator layout toggle */}
        <button
          type="button"
          data-focusable="true"
          onClick={onToggleEmbedded}
          className="min-h-[48px] px-3 rounded-xl font-bold flex items-center gap-1.5 border transition-transform active:scale-95"
          style={{
            backgroundColor: isEmbeddedInVehicle ? 'rgba(227, 30, 38, 0.16)' : 'var(--rt-surface)',
            borderColor: isEmbeddedInVehicle ? 'var(--rt-primary)' : 'var(--rt-border-strong)',
            color: 'var(--rt-text)',
          }}
        >
          <Gauge className="w-4 h-4 text-[#E31E26]" />
          <span>{isEmbeddedInVehicle ? 'Araç İçi: Açık' : 'Araç İçi'}</span>
        </button>

        {/* P2.1: Tru.ID Profile switcher */}
        <button
          type="button"
          data-focusable="true"
          onClick={onCycleProfile}
          className="min-h-[48px] px-3 rounded-xl font-bold flex items-center gap-1.5 border transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--rt-surface)',
            borderColor: 'var(--rt-border-strong)',
            color: 'var(--rt-text)',
          }}
          title="Tru.ID sürücü profilini değiştir"
        >
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold text-white"
            style={{ backgroundColor: activeProfile.avatarColor }}
          >
            {activeProfile.initial}
          </span>
          <User className="w-3.5 h-3.5 hidden sm:inline opacity-70" />
          <span>{activeProfile.name}</span>
        </button>
      </div>

      {/* Right: Steering Wheel Keys, Tunnel Sim, Gear, Theme, Close */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* P2.5: Simulated Steering Wheel Controls */}
        <div
          className="flex items-center p-1 rounded-xl gap-0.5 border"
          style={{ backgroundColor: 'var(--rt-chip)', borderColor: 'var(--rt-border)' }}
          aria-label="Direksiyon medya tuşları simülatörü"
        >
          <button
            type="button"
            data-focusable="true"
            onClick={onPrev}
            aria-label="Direksiyon Önceki"
            className="w-11 h-10 rounded-lg flex items-center justify-center transition-transform active:scale-95"
          >
            <SkipBack className="w-4 h-4" />
          </button>
          <button
            type="button"
            data-focusable="true"
            onClick={onPlayPause}
            aria-label="Direksiyon Oynat/Duraklat"
            className="w-11 h-10 rounded-lg flex items-center justify-center transition-transform active:scale-95"
            style={{ backgroundColor: 'var(--rt-primary)', color: '#FFFFFF' }}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            type="button"
            data-focusable="true"
            onClick={onNext}
            aria-label="Direksiyon Sonraki"
            className="w-11 h-10 rounded-lg flex items-center justify-center transition-transform active:scale-95"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* P2.5: Tunnel / Weak Signal Simulation */}
        <button
          type="button"
          data-focusable="true"
          onClick={onToggleTunnel}
          className="min-h-[48px] px-3 rounded-xl font-bold flex items-center gap-1.5 border transition-transform active:scale-95"
          style={{
            backgroundColor: tunnelSimulated ? 'rgba(255, 159, 10, 0.22)' : 'var(--rt-surface)',
            borderColor: tunnelSimulated ? 'var(--rt-warning)' : 'var(--rt-border-strong)',
            color: tunnelSimulated ? 'var(--rt-warning)' : 'var(--rt-text)',
          }}
        >
          <WifiOff className="w-4 h-4" />
          <span>{tunnelSimulated ? 'Tünel Aktif' : 'Tünel Testi'}</span>
        </button>

        {/* P / D Gear with sliding thumb */}
        <div
          className="relative grid grid-cols-2 p-1 rounded-xl"
          style={{ backgroundColor: 'var(--rt-chip)' }}
        >
          <span
            aria-hidden="true"
            className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg shadow transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              gear === 'D' ? 'translate-x-full' : 'translate-x-0'
            }`}
            style={{
              backgroundColor: gear === 'P' ? '#208043' : '#E31E26',
            }}
          />
          <button
            type="button"
            data-focusable="true"
            onClick={() => onGearChange('P')}
            className="relative z-10 min-h-[40px] px-2.5 rounded-lg font-bold flex items-center justify-center gap-1 transition-[color,transform] duration-200 active:scale-95"
            style={{
              color: gear === 'P' ? '#FFFFFF' : 'var(--rt-text-muted)',
            }}
          >
            <ParkingSquare className="w-4 h-4" />
            P
          </button>
          <button
            type="button"
            data-focusable="true"
            onClick={() => onGearChange('D')}
            className="relative z-10 min-h-[40px] px-2.5 rounded-lg font-bold flex items-center justify-center gap-1 transition-[color,transform] duration-200 active:scale-95"
            style={{
              color: gear === 'D' ? '#FFFFFF' : 'var(--rt-text-muted)',
            }}
          >
            <Car className="w-4 h-4" />
            D
          </button>
        </div>

        <button
          type="button"
          data-focusable="true"
          onClick={onToggleTheme}
          className="min-h-[48px] px-3 rounded-xl font-bold flex items-center gap-1.5 border transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--rt-surface)',
            borderColor: 'var(--rt-border-strong)',
            color: 'var(--rt-text)',
          }}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Gündüz</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4" />
              <span className="hidden sm:inline">Gece</span>
            </>
          )}
        </button>

        <button
          type="button"
          data-focusable="true"
          onClick={onClose}
          title="Simülatör çubuğunu gizle"
          aria-label="Simülatör çubuğunu gizle"
          className="w-[48px] h-[48px] rounded-xl border flex items-center justify-center transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--rt-surface)',
            borderColor: 'var(--rt-border-strong)',
            color: 'var(--rt-text-muted)',
          }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
