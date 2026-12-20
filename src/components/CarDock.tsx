import type { CSSProperties } from 'react';
import { useEffect, useState } from 'react';
import {
  LayoutGrid,
  Radio,
  Podcast,
  Disc3,
  Sun,
  Moon,
  SlidersHorizontal,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { CockpitTab, DriverProfile, GearMode, ThemeMode } from '../types/media';

function AnalogRadioIcon({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 10a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="m7 8 9-5" />
      <circle cx="8.5" cy="14" r="2.5" />
      <circle cx="16.5" cy="12" r="1" />
      <path d="M14.5 17h4" />
    </svg>
  );
}

interface Props {
  activeTab: CockpitTab;
  onSelectTab: (tab: CockpitTab) => void;
  isPlaying: boolean;
  isOnline: boolean;
  gear: GearMode;
  onToggleGear: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  showSimulatorBar: boolean;
  onToggleSimulatorBar: () => void;
  isEmbeddedInVehicle: boolean;
  activeProfile: DriverProfile;
  onCycleProfile: () => void;
}

const NAV_ITEMS: {
  id: CockpitTab;
  label: string;
  icon: typeof LayoutGrid | typeof AnalogRadioIcon;
}[] = [
  { id: 'dashboard', label: 'Kokpit', icon: LayoutGrid },
  { id: 'radio', label: 'Radyolar', icon: Radio },
  { id: 'podcasts', label: 'Podcast', icon: Podcast },
  { id: 'now-playing', label: 'Çalıyor', icon: Disc3 },
  { id: 'analog', label: 'Analog', icon: AnalogRadioIcon },
];

function formatClock(date: Date): string {
  return new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function CarDock({
  activeTab,
  onSelectTab,
  isPlaying,
  isOnline,
  gear,
  onToggleGear,
  theme,
  onToggleTheme,
  showSimulatorBar,
  onToggleSimulatorBar,
  isEmbeddedInVehicle,
  activeProfile,
  onCycleProfile,
}: Props) {
  const [timeText, setTimeText] = useState(() => formatClock(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => setTimeText(formatClock(new Date())), 15_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <aside
      className="w-[96px] shrink-0 h-full flex flex-col items-center justify-between py-2.5 px-2 border-r select-none z-20 gap-2"
      style={{
        backgroundColor: 'var(--rt-card)',
        borderColor: 'var(--rt-border)',
      }}
      aria-label="Togg Kokpit Navigasyonu"
    >
      {/* Top: Simulator shows clock/signal/P-D; Embedded vehicle hides redundant OS indicators */}
      {isEmbeddedInVehicle ? (
        <div className="flex flex-col items-center gap-1.5 w-full shrink-0">
          <img
            src="/assets/stations/radiotedu.png"
            alt="RadioTEDU"
            className="w-10 h-10 rounded-xl object-cover rt-artwork-frame border"
            style={{ borderColor: 'var(--rt-border-strong)' }}
          />
          <button
            type="button"
            data-focusable="true"
            onClick={onCycleProfile}
            title={`Tru.ID Profili: ${activeProfile.name} (Değiştir)`}
            className="min-w-[52px] min-h-[32px] px-2 rounded-full text-xs font-extrabold text-white transition-transform active:scale-95"
            style={{ backgroundColor: activeProfile.avatarColor }}
          >
            {activeProfile.initial}
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1.5 w-full shrink-0">
          <div
            className="text-xl font-extrabold tracking-tight tabular-nums leading-none"
            style={{ color: 'var(--rt-text)' }}
          >
            {timeText}
          </div>
          <div className="flex items-center gap-1.5">
            {isOnline ? (
              <Wifi className="w-4 h-4" style={{ color: 'var(--rt-success)' }} />
            ) : (
              <WifiOff className="w-4 h-4" style={{ color: 'var(--rt-warning)' }} />
            )}
            <button
              type="button"
              data-focusable="true"
              onClick={onToggleGear}
              title={`Vites durumu: ${gear === 'P' ? 'Park' : 'Sürüş'} (Değiştirmek için dokun)`}
              className="min-w-[40px] h-[30px] px-2 rounded-lg text-sm font-extrabold tracking-wide transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95"
              style={{
                backgroundColor: gear === 'P' ? '#208043' : '#E31E26',
                color: '#FFFFFF',
              }}
            >
              {gear}
            </button>
          </div>
        </div>
      )}

      {/* Center: 5 Main Automotive Touch Tabs */}
      <nav
        className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 w-full"
        aria-label="Ana menü"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          const spinning = id === 'now-playing' && isPlaying;
          return (
            <button
              key={id}
              type="button"
              data-focusable="true"
              onClick={() => onSelectTab(id)}
              aria-current={active ? 'page' : undefined}
              className="w-full min-h-[52px] flex-1 max-h-[66px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-95 relative"
              style={{
                backgroundColor: active ? 'var(--rt-primary)' : 'var(--rt-chip)',
                color: active ? '#FFFFFF' : 'var(--rt-text-muted)',
                boxShadow: active ? '0 8px 22px rgba(227, 30, 38, 0.34)' : 'none',
              }}
            >
              <Icon
                className={`w-6 h-6 ${spinning ? 'animate-spin' : ''}`}
                style={spinning ? { animationDuration: '6s' } : undefined}
              />
              <span className="text-xs font-bold tracking-tight leading-none">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom: Theme & Simulator Bar Toggle */}
      <div className="flex flex-col items-center gap-1.5 w-full shrink-0">
        <button
          type="button"
          data-focusable="true"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Gündüz moduna geç' : 'Gece moduna geç'}
          aria-label={theme === 'dark' ? 'Gündüz moduna geç' : 'Gece moduna geç'}
          className="w-full min-h-[48px] rounded-xl flex items-center justify-center transition-transform active:scale-95 border"
          style={{
            backgroundColor: 'var(--rt-surface)',
            borderColor: 'var(--rt-border-strong)',
            color: 'var(--rt-text)',
          }}
        >
          {theme === 'dark' ? (
            <Sun className="w-5 h-5 text-amber-400" />
          ) : (
            <Moon className="w-5 h-5" />
          )}
        </button>

        <button
          type="button"
          data-focusable="true"
          onClick={onToggleSimulatorBar}
          title="Togg Kokpit Simülatör Çubuğunu aç/kapat"
          aria-label="Togg Kokpit Simülatör Çubuğunu aç/kapat"
          className="w-full min-h-[48px] rounded-xl flex items-center justify-center transition-transform active:scale-95 border"
          style={{
            backgroundColor: showSimulatorBar
              ? 'rgba(227, 30, 38, 0.16)'
              : 'var(--rt-surface)',
            borderColor: showSimulatorBar
              ? 'var(--rt-primary)'
              : 'var(--rt-border-strong)',
            color: showSimulatorBar ? 'var(--rt-primary)' : 'var(--rt-text-muted)',
          }}
        >
          <SlidersHorizontal className="w-5 h-5" />
        </button>
      </div>
    </aside>
  );
}
