import { useCallback, useEffect, useRef, useState } from 'react';
import { AnalogView } from './components/AnalogView';
import { CarDock } from './components/CarDock';
import { CockpitSimulatorBar } from './components/CockpitSimulatorBar';
import { DancingAmbientBg } from './components/DancingAmbientBg';
import { DashboardView } from './components/DashboardView';
import { DriveCollapse } from './components/DriveCollapse';
import { NowPlayingView } from './components/NowPlayingView';
import { PodcastView } from './components/PodcastView';
import { RadioView } from './components/RadioView';
import { DRIVER_PROFILES, MOOD_PRESETS, getSuggestedMoodByHour } from './data/profiles';
import { RADIO_STATIONS } from './data/stations';
import { useAudioEngine } from './hooks/useAudioEngine';
import { useFavorites } from './hooks/useFavorites';
import { useOfflinePodcasts } from './hooks/useOfflinePodcasts';
import { usePodcastFeeds } from './hooks/usePodcastFeeds';
import { useRotaryNavigation } from './hooks/useRotaryNavigation';
import type {
  CockpitTab,
  GearMode,
  MoodPresetId,
  ThemeMode,
  ViewportProfile,
} from './types/media';

const DRIVE_AUTO_RETURN_SEC = 60;
const DRIVE_LYRICS_CLOSE_SEC = 15;

const TAB_ORDER: Record<CockpitTab, number> = {
  dashboard: 0,
  radio: 1,
  podcasts: 2,
  'now-playing': 3,
  analog: 4,
};

const VIEWPORT_DIMS: Record<
  Exclude<ViewportProfile, 'fullscreen'>,
  { w: number; h: number; label: string }
> = {
  'togg-29': { w: 1920, h: 720, label: 'Togg 29" Geniş Kokpit (1920 × 720)' },
  'togg-split': { w: 1280, h: 720, label: 'Togg Bölünmüş Ekran (1280 × 720)' },
  compact: { w: 1024, h: 600, label: 'Kompakt Head Unit (1024 × 600)' },
};

export function App() {
  const [activeTab, setActiveTab] = useState<CockpitTab>('dashboard');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [gear, setGear] = useState<GearMode>('P');
  const [profile, setProfile] = useState<ViewportProfile>('fullscreen');
  const [showSimulatorBar, setShowSimulatorBar] = useState(true);
  const [isEmbeddedInVehicle, setIsEmbeddedInVehicle] = useState(false);
  const [driverIndex, setDriverIndex] = useState(0);
  const [activeMood, setActiveMood] = useState<MoodPresetId>(() => getSuggestedMoodByHour());
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [lyricsAutoCloseSec, setLyricsAutoCloseSec] = useState<number | null>(null);
  const [driveReturnSec, setDriveReturnSec] = useState<number | null>(null);

  const activeDriver = DRIVER_PROFILES[driverIndex];

  const stageRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const prevGearRef = useRef<GearMode>(gear);
  const prevTabRef = useRef<CockpitTab>(activeTab);
  const slideDirRef = useRef<'left' | 'right' | null>(null);
  const lastDriveSecRef = useRef<number>(DRIVE_AUTO_RETURN_SEC);
  const [stageSize, setStageSize] = useState({ w: 1440, h: 760 });

  if (prevTabRef.current !== activeTab) {
    slideDirRef.current =
      TAB_ORDER[activeTab] >= TAB_ORDER[prevTabRef.current] ? 'left' : 'right';
    prevTabRef.current = activeTab;
  }

  if (driveReturnSec !== null) {
    lastDriveSecRef.current = driveReturnSec;
  }

  const displayedDriveSec = driveReturnSec ?? lastDriveSecRef.current;
  const viewAnimClass =
    slideDirRef.current === 'left'
      ? 'rt-view-slide-left'
      : slideDirRef.current === 'right'
        ? 'rt-view-slide-right'
        : 'rt-view-enter';

  const offline = useOfflinePodcasts();
  const favorites = useFavorites(activeDriver.id);
  const audio = useAudioEngine({
    profileId: activeDriver.id,
    resolveOfflineUrl: offline.getCachedBlobUrl,
  });
  const library = usePodcastFeeds();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0C0D0F' : '#EBEBE6');
    }
  }, [theme]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setStageSize({ w: r.width, h: r.height });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [profile, showSimulatorBar]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const toggleGear = useCallback(() => {
    setGear((prev) => (prev === 'P' ? 'D' : 'P'));
  }, []);

  const cycleDriverProfile = useCallback(() => {
    setDriverIndex((prev) => (prev + 1) % DRIVER_PROFILES.length);
  }, []);

  const selectMood = useCallback(
    (moodId: MoodPresetId) => {
      setActiveMood(moodId);
      const preset = MOOD_PRESETS.find((m) => m.id === moodId);
      const station = RADIO_STATIONS.find((s) => s.id === preset?.stationId);
      if (station) audio.playStation(station);
    },
    [audio],
  );

  const activeStation =
    audio.activeMedia.kind === 'station' ? audio.activeMedia.station : null;
  const lyricsSupported = Boolean(activeStation?.supportsLyrics);

  useEffect(() => {
    if (!lyricsSupported && lyricsOpen) {
      setLyricsOpen(false);
    }
  }, [lyricsOpen, lyricsSupported]);

  // P -> D transition on Kokpit automatically opens Çalıyor (preserve lyricsOpen so 15s countdown runs)
  useEffect(() => {
    const prevGear = prevGearRef.current;
    prevGearRef.current = gear;
    if (prevGear !== 'D' && gear === 'D' && activeTab === 'dashboard') {
      setActiveTab('now-playing');
    }
  }, [gear, activeTab]);

  // While in Drive (D), auto-close the Lyrics side panel after 15s
  useEffect(() => {
    if (gear !== 'D' || !lyricsOpen || !lyricsSupported) {
      setLyricsAutoCloseSec(null);
      return;
    }

    const deadline = Date.now() + DRIVE_LYRICS_CLOSE_SEC * 1000;
    setLyricsAutoCloseSec(DRIVE_LYRICS_CLOSE_SEC);

    const intervalId = window.setInterval(() => {
      const remaining = Math.ceil((deadline - Date.now()) / 1000);
      if (remaining <= 0) {
        window.clearInterval(intervalId);
        setLyricsAutoCloseSec(null);
        setLyricsOpen(false);
      } else {
        setLyricsAutoCloseSec(remaining);
      }
    }, 250);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [gear, lyricsOpen, lyricsSupported]);

  // While in Drive (D) on non-player views (except Analog), auto-return to Çalıyor after 60s of inactivity
  useEffect(() => {
    const shouldAutoReturn =
      gear === 'D' && activeTab !== 'now-playing' && activeTab !== 'analog';
    if (!shouldAutoReturn) {
      setDriveReturnSec(null);
      return;
    }

    let deadline = Date.now() + DRIVE_AUTO_RETURN_SEC * 1000;
    setDriveReturnSec(DRIVE_AUTO_RETURN_SEC);

    const resetTimer = () => {
      deadline = Date.now() + DRIVE_AUTO_RETURN_SEC * 1000;
      setDriveReturnSec(DRIVE_AUTO_RETURN_SEC);
    };

    const mainEl = mainRef.current;
    mainEl?.addEventListener('pointerdown', resetTimer, true);
    mainEl?.addEventListener('keydown', resetTimer, true);

    const intervalId = window.setInterval(() => {
      const remaining = Math.ceil((deadline - Date.now()) / 1000);
      if (remaining <= 0) {
        window.clearInterval(intervalId);
        setDriveReturnSec(null);
        setLyricsOpen(false);
        setActiveTab('now-playing');
      } else {
        setDriveReturnSec(remaining);
      }
    }, 1000);

    return () => {
      window.clearInterval(intervalId);
      mainEl?.removeEventListener('pointerdown', resetTimer, true);
      mainEl?.removeEventListener('keydown', resetTimer, true);
    };
  }, [gear, activeTab]);

  const escapeToDashboard = useCallback(() => {
    if (lyricsOpen) {
      setLyricsOpen(false);
      return;
    }
    setActiveTab('dashboard');
  }, [lyricsOpen]);

  useRotaryNavigation({
    onTogglePlayPause: audio.togglePlayPause,
    onEscapeToDashboard: escapeToDashboard,
  });

  const cockpitContent = (
    <div
      className="relative w-full h-full flex overflow-hidden"
      style={{
        backgroundColor: 'var(--rt-bg)',
        color: 'var(--rt-text)',
      }}
    >
      {/* Subtle animated global aurora dancing behind the cockpit */}
      <DancingAmbientBg
        primaryColor={activeStation?.color ?? '#E31E26'}
        secondaryColor={activeStation?.secondaryColor ?? '#FF6B4A'}
        isPlaying={audio.isPlaying}
        intensity="backdrop"
      />

      <CarDock
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isPlaying={audio.isPlaying}
        isOnline={audio.isOnline}
        gear={gear}
        onToggleGear={toggleGear}
        theme={theme}
        onToggleTheme={toggleTheme}
        showSimulatorBar={showSimulatorBar}
        onToggleSimulatorBar={() => setShowSimulatorBar((v) => !v)}
        isEmbeddedInVehicle={isEmbeddedInVehicle}
        activeProfile={activeDriver}
        onCycleProfile={cycleDriverProfile}
      />

      <main
        ref={mainRef}
        className="relative z-10 flex-1 h-full min-w-0 flex flex-col overflow-hidden"
      >
        <DriveCollapse open={driveReturnSec !== null} className="shrink-0">
          <div
            className="relative overflow-hidden px-3.5 py-1.5 border-b flex items-center justify-between gap-2 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--rt-surface)',
              borderColor: 'var(--rt-border-strong)',
              color: 'var(--rt-text)',
            }}
            role="status"
            aria-live="off"
          >
            <div className="flex items-center gap-2 min-w-0 truncate">
              <span
                className="inline-block w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: '#E31E26' }}
              />
              <span className="truncate tabular-nums">
                Sürüş (D) · {displayedDriveSec} sn sonra Çalıyor ekranına dönülecek
              </span>
            </div>
            <button
              type="button"
              data-focusable={driveReturnSec !== null ? 'true' : undefined}
              tabIndex={driveReturnSec !== null ? undefined : -1}
              onClick={() => {
                setLyricsOpen(false);
                setActiveTab('now-playing');
              }}
              className="shrink-0 min-h-[34px] px-3 rounded-full text-xs font-bold transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--rt-primary)',
                color: '#FFFFFF',
              }}
            >
              Şimdi Geç
            </button>
            <div
              className="absolute left-0 bottom-0 h-[2px] transition-[width] duration-1000 linear pointer-events-none"
              style={{
                backgroundColor: '#E31E26',
                width: `${Math.max(0, Math.min(100, (displayedDriveSec / DRIVE_AUTO_RETURN_SEC) * 100))}%`,
              }}
            />
          </div>
        </DriveCollapse>

        <div
          key={activeTab}
          className={`${viewAnimClass} flex-1 min-h-0 w-full overflow-hidden`}
        >
          {activeTab === 'dashboard' && (
            <DashboardView
              audio={audio}
              offline={offline}
              recentEpisodes={library.allEpisodes}
              usingFallbackFeeds={library.usingFallback}
              gear={gear}
              isEmbeddedInVehicle={isEmbeddedInVehicle}
              favoriteIds={favorites.favoriteIds}
              isFavorite={favorites.isFavorite}
              onToggleFavorite={favorites.toggleFavorite}
              activeMood={activeMood}
              onSelectMood={selectMood}
              onNavigate={setActiveTab}
              lyricsOpen={lyricsOpen}
              lyricsAutoCloseSec={lyricsAutoCloseSec}
              onToggleLyrics={() => setLyricsOpen((v) => !v)}
              onCloseLyrics={() => setLyricsOpen(false)}
            />
          )}
          {activeTab === 'radio' && (
            <RadioView
              audio={audio}
              gear={gear}
              isEmbeddedInVehicle={isEmbeddedInVehicle}
              favoriteIds={favorites.favoriteIds}
              isFavorite={favorites.isFavorite}
              onToggleFavorite={favorites.toggleFavorite}
              onOpenNowPlaying={() => setActiveTab('now-playing')}
            />
          )}
          {activeTab === 'podcasts' && (
            <PodcastView
              audio={audio}
              library={library}
              offline={offline}
              gear={gear}
              isEmbeddedInVehicle={isEmbeddedInVehicle}
              onOpenNowPlaying={() => setActiveTab('now-playing')}
            />
          )}
          {activeTab === 'now-playing' && (
            <NowPlayingView
              audio={audio}
              offline={offline}
              gear={gear}
              isEmbeddedInVehicle={isEmbeddedInVehicle}
              isFavorite={favorites.isFavorite}
              onToggleFavorite={favorites.toggleFavorite}
              lyricsOpen={lyricsOpen}
              lyricsAutoCloseSec={lyricsAutoCloseSec}
              onToggleLyrics={() => setLyricsOpen((v) => !v)}
              onCloseLyrics={() => setLyricsOpen(false)}
            />
          )}
          {activeTab === 'analog' && (
            <AnalogView
              audio={audio}
              theme={theme}
              gear={gear}
              onClose={() => setActiveTab('dashboard')}
            />
          )}
        </div>
      </main>
    </div>
  );

  const dims = profile === 'fullscreen' ? null : VIEWPORT_DIMS[profile];
  const bezelPad = 24;
  const labelHeight = 30;
  const scale = dims
    ? Math.min(
        (stageSize.w - 40 - bezelPad) / dims.w,
        (stageSize.h - 32 - labelHeight - bezelPad) / dims.h,
        1,
      )
    : 1;
  const safeScale = Number.isFinite(scale) && scale > 0.1 ? scale : 1;

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{ backgroundColor: dims ? '#050608' : 'var(--rt-bg)' }}
    >
      {showSimulatorBar && (
        <CockpitSimulatorBar
          profile={profile}
          onProfileChange={setProfile}
          gear={gear}
          onGearChange={setGear}
          theme={theme}
          onToggleTheme={toggleTheme}
          isEmbeddedInVehicle={isEmbeddedInVehicle}
          onToggleEmbedded={() => setIsEmbeddedInVehicle((v) => !v)}
          activeProfile={activeDriver}
          onCycleProfile={cycleDriverProfile}
          isPlaying={audio.isPlaying}
          onPrev={audio.playPrevStation}
          onPlayPause={audio.togglePlayPause}
          onNext={audio.playNextStation}
          tunnelSimulated={audio.tunnelSimulated}
          onToggleTunnel={audio.toggleTunnelSimulation}
          onClose={() => setShowSimulatorBar(false)}
        />
      )}

      {dims ? (
        <div
          ref={stageRef}
          className="flex-1 min-h-0 w-full flex flex-col items-center justify-center p-4 gap-2.5 overflow-hidden"
        >
          <div className="text-xs font-semibold tracking-widest uppercase text-neutral-300 shrink-0">
            {dims.label} · Ölçek %{Math.round(safeScale * 100)}
          </div>
          <div
            className="rounded-[24px] p-3 bg-[#101216] shadow-[0_32px_90px_rgba(0,0,0,0.85)] border border-white/15 shrink-0"
            style={{
              width: Math.round(dims.w * safeScale + bezelPad),
              height: Math.round(dims.h * safeScale + bezelPad),
            }}
          >
            <div
              className="overflow-hidden rounded-[14px] border border-white/10"
              style={{
                width: Math.round(dims.w * safeScale),
                height: Math.round(dims.h * safeScale),
              }}
            >
              <div
                style={{
                  width: dims.w,
                  height: dims.h,
                  transform: `scale(${safeScale})`,
                  transformOrigin: 'top left',
                }}
              >
                {cockpitContent}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div ref={stageRef} className="flex-1 min-h-0 w-full overflow-hidden">
          {cockpitContent}
        </div>
      )}
    </div>
  );
}

export default App;
