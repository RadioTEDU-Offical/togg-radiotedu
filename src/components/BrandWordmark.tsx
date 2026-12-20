export function BrandWordmark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 select-none font-black tracking-[-0.04em] leading-none ${className}`}
      aria-label="RadioTEDU"
    >
      <span style={{ color: 'var(--rt-text)' }}>RADIO</span>
      <span style={{ color: 'var(--rt-primary)' }}>TEDU</span>
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="-mt-1 shrink-0"
      >
        <circle cx="5" cy="19" r="2.5" fill="var(--rt-primary)" />
        <path
          d="M5 12.5A6.5 6.5 0 0 1 11.5 19"
          stroke="var(--rt-primary)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M5 6.5A12.5 12.5 0 0 1 17.5 19"
          stroke="var(--rt-primary)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
