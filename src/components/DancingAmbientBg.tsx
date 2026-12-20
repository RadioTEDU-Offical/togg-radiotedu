interface Props {
  primaryColor: string;
  secondaryColor?: string;
  isPlaying: boolean;
  intensity?: 'card' | 'fullscreen' | 'backdrop';
}

export function DancingAmbientBg({
  primaryColor,
  secondaryColor = '#FF6B4A',
  isPlaying,
  intensity = 'card',
}: Props) {
  const opacityClass =
    intensity === 'fullscreen'
      ? 'rt-aurora-fullscreen'
      : intensity === 'backdrop'
        ? 'rt-aurora-backdrop'
        : 'rt-aurora-card';

  return (
    <div
      className={`rt-aurora-layer ${opacityClass} ${isPlaying ? 'rt-aurora-playing' : 'rt-aurora-idle'}`}
      aria-hidden="true"
    >
      <div
        className="rt-aurora-orb rt-aurora-orb-1"
        style={{
          background: `radial-gradient(circle, ${primaryColor} 0%, transparent 70%)`,
        }}
      />
      <div
        className="rt-aurora-orb rt-aurora-orb-2"
        style={{
          background: `radial-gradient(circle, ${secondaryColor} 0%, transparent 70%)`,
        }}
      />
      <div
        className="rt-aurora-orb rt-aurora-orb-3"
        style={{
          background: `radial-gradient(circle, ${primaryColor} 0%, ${secondaryColor}55 40%, transparent 74%)`,
        }}
      />
    </div>
  );
}
