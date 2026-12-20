export function EqualizerBars({ active, color = '#E31E26' }: { active: boolean; color?: string }) {
  return (
    <div className="flex items-end gap-[3px] h-5" aria-hidden="true">
      {[0, 1, 2, 3].map((idx) => (
        <span
          key={idx}
          className={`w-[3px] rounded-full ${active ? 'rt-eq-bar' : 'opacity-40'}`}
          style={{
            height: active ? '100%' : `${35 + (idx % 2) * 30}%`,
            backgroundColor: color,
          }}
        />
      ))}
    </div>
  );
}
