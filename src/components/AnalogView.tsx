import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RADIO_STATIONS } from '../data/stations';
import type { AudioEngineState } from '../hooks/useAudioEngine';
import type { GearMode, ThemeMode } from '../types/media';

interface Props {
  audio: AudioEngineState;
  theme: ThemeMode;
  gear: GearMode;
  onClose: () => void;
}

interface AnalogStatePayload {
  playing: boolean;
  stationId: string;
  title: string;
  subtitle: string;
  artwork: string;
  volume: number;
  theme: ThemeMode;
  gear: GearMode;
}

function normalizeStationId(rawId: string): string {
  return rawId === 'radiotedu-spark' ? 'radiotedu-energize' : rawId;
}

export function AnalogView({ audio, theme, gear, onClose }: Props) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [iframeReady, setIframeReady] = useState(false);

  const payload = useMemo<AnalogStatePayload>(() => {
    if (audio.activeMedia.kind === 'station') {
      const station = audio.activeMedia.station;
      const live = audio.liveMetadata;
      const hasTrack = Boolean(live && live.title && !live.isJingle);
      return {
        playing: audio.isPlaying || audio.status === 'loading',
        stationId: station.id,
        title: hasTrack ? live!.title : station.name,
        subtitle: hasTrack && live!.artist ? live!.artist : station.description,
        artwork: (hasTrack && live!.artworkUrl) || station.artwork,
        volume: audio.isMuted ? 0 : audio.volume,
        theme,
        gear,
      };
    }

    const fallbackStation =
      RADIO_STATIONS.find((s) => s.id === audio.activeStationId) ?? RADIO_STATIONS[0];
    return {
      playing: false,
      stationId: fallbackStation.id,
      title: fallbackStation.name,
      subtitle: fallbackStation.description,
      artwork: fallbackStation.artwork,
      volume: audio.isMuted ? 0 : audio.volume,
      theme,
      gear,
    };
  }, [
    audio.activeMedia,
    audio.activeStationId,
    audio.isMuted,
    audio.isPlaying,
    audio.liveMetadata,
    audio.status,
    audio.volume,
    gear,
    theme,
  ]);

  const payloadRef = useRef(payload);
  payloadRef.current = payload;

  const pushState = useCallback((nextPayload: AnalogStatePayload) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        { type: 'analog:state', payload: nextPayload },
        window.location.origin,
      );
    } catch {
      // ignore if iframe not ready
    }
  }, []);

  useEffect(() => {
    if (!iframeReady) return;
    pushState(payload);
  }, [iframeReady, payload, pushState]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as
        | { type?: string; stationId?: string; volume?: number }
        | null
        | undefined;
      if (!data || typeof data.type !== 'string') return;

      switch (data.type) {
        case 'analog:ready': {
          setIframeReady(true);
          pushState(payloadRef.current);
          break;
        }
        case 'analog:toggle': {
          if (audio.activeMedia.kind === 'station') {
            audio.togglePlayPause();
          } else {
            const station =
              RADIO_STATIONS.find((s) => s.id === audio.activeStationId) ??
              RADIO_STATIONS[0];
            audio.playStation(station);
          }
          break;
        }
        case 'analog:selectStation': {
          if (typeof data.stationId !== 'string') break;
          const mappedId = normalizeStationId(data.stationId);
          const station = RADIO_STATIONS.find((s) => s.id === mappedId);
          if (station) audio.playStation(station);
          break;
        }
        case 'analog:setVolume': {
          if (typeof data.volume === 'number' && Number.isFinite(data.volume)) {
            audio.setVolume(Math.max(0, Math.min(1, data.volume)));
          }
          break;
        }
        case 'analog:close': {
          onClose();
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [audio, onClose, pushState]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <iframe
        ref={iframeRef}
        src="/analog-radio/embed.html"
        title="RadioTEDU Analog Radyo"
        className="w-full h-full border-0 block bg-transparent"
      />
    </div>
  );
}
