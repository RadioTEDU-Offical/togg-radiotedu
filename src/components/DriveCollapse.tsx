import type { ReactNode } from 'react';

interface Props {
  open: boolean;
  children: ReactNode;
  className?: string;
}

export function DriveCollapse({ open, children, className = '' }: Props) {
  return (
    <div
      aria-hidden={!open}
      className={`grid transition-[grid-template-rows,opacity,transform] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open
          ? 'grid-rows-[1fr] opacity-100 translate-y-0'
          : 'grid-rows-[0fr] opacity-0 -translate-y-2 pointer-events-none'
      } ${className}`}
    >
      <div className="overflow-hidden min-h-0">{children}</div>
    </div>
  );
}
