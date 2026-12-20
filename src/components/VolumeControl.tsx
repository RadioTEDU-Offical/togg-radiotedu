import type { CSSProperties } from 'react';
import { Minus, Plus, Volume2, VolumeX } from 'lucide-react';

interface Props {
  volume: number;
  isMuted: boolean;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  size?: 'default' | 'large';
}

const STEP = 0.1;

export function VolumeControl({
  volume,
  isMuted,
  onVolumeChange,
  onToggleMute,
  size = 'default',
}: Props) {
  const effective = isMuted ? 0 : volume;
  const pct = Math.round(effective * 100);
  const btnClass = size === 'large' ? 'w-14 h-14 rounded-2xl' : 'w-12 h-12 rounded-xl';

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 w-full min-w-0">
      <button
        type="button"
        data-focusable="true"
        onClick={onToggleMute}
        aria-label={isMuted ? 'Sesi aç' : 'Sesi kapat'}
        className={`rt-vol-mute ${btnClass} items-center justify-center shrink-0 border transition-transform active:scale-95`}
        style={{
          backgroundColor: 'var(--rt-chip)',
          borderColor: 'var(--rt-border)',
          color: 'var(--rt-text)',
        }}
      >
        {isMuted || volume === 0 ? (
          <VolumeX className="w-5 h-5" />
        ) : (
          <Volume2 className="w-5 h-5" />
        )}
      </button>

      <button
        type="button"
        data-focusable="true"
        onClick={() => onVolumeChange(Math.max(0, Number((effective - STEP).toFixed(2))))}
        aria-label="Sesi kıs"
        className={`${btnClass} flex items-center justify-center shrink-0 border transition-transform active:scale-95`}
        style={{
          backgroundColor: 'var(--rt-surface)',
          borderColor: 'var(--rt-border-strong)',
          color: 'var(--rt-text)',
        }}
      >
        <Minus className="w-5 h-5" />
      </button>

      <input
        type="range"
        min={0}
        max={1}
        step={0.02}
        value={effective}
        onChange={(e) => onVolumeChange(Number(e.target.value))}
        className="flex-1 min-w-0 rt-slider"
        style={{ '--slider-pct': `${pct}%` } as CSSProperties}
        aria-label="Ses seviyesi"
      />

      <button
        type="button"
        data-focusable="true"
        onClick={() => onVolumeChange(Math.min(1, Number((effective + STEP).toFixed(2))))}
        aria-label="Sesi aç"
        className={`${btnClass} flex items-center justify-center shrink-0 border transition-transform active:scale-95`}
        style={{
          backgroundColor: 'var(--rt-surface)',
          borderColor: 'var(--rt-border-strong)',
          color: 'var(--rt-text)',
        }}
      >
        <Plus className="w-5 h-5" />
      </button>

      <span
        className="min-w-[44px] text-right text-sm font-extrabold tabular-nums shrink-0 whitespace-nowrap"
        style={{ color: 'var(--rt-text)' }}
      >
        %{pct}
      </span>
    </div>
  );
}
