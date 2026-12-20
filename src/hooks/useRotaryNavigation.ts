import { useEffect } from 'react';

interface RotaryNavOptions {
  onTogglePlayPause: () => void;
  onEscapeToDashboard: () => void;
}

function getFocusableElements(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('[data-focusable="true"]'),
  ).filter((el) => {
    const disabled = (el as HTMLButtonElement).disabled;
    if (disabled) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function findSpatialNext(
  current: HTMLElement,
  candidates: HTMLElement[],
  direction: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight',
): HTMLElement | null {
  const rect = current.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of candidates) {
    if (el === current) continue;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const dx = x - cx;
    const dy = y - cy;

    let primary = 0;
    let secondary = 0;
    if (direction === 'ArrowRight') {
      if (dx <= 10) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (direction === 'ArrowLeft') {
      if (dx >= -10) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (direction === 'ArrowDown') {
      if (dy <= 10) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      if (dy >= -10) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    // Strongly favor elements aligned on the same row/column
    const score = primary + secondary * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  return best;
}

export function useRotaryNavigation({
  onTogglePlayPause,
  onEscapeToDashboard,
}: RotaryNavOptions) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTextInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable) &&
        (target as HTMLInputElement).type !== 'range';

      if (isTextInput) {
        if (e.key === 'Escape') {
          target.blur();
          onEscapeToDashboard();
        }
        return;
      }

      if (e.key === ' ') {
        if (target?.tagName === 'BUTTON') return;
        e.preventDefault();
        onTogglePlayPause();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        onEscapeToDashboard();
        return;
      }

      if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        // Preserve range slider stepping
        if (target?.tagName === 'INPUT' && (target as HTMLInputElement).type === 'range') {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return;
        }
        const focusables = getFocusableElements();
        if (focusables.length === 0) return;

        const active = document.activeElement as HTMLElement | null;
        if (!active || !focusables.includes(active)) {
          e.preventDefault();
          focusables[0].focus();
          return;
        }

        const next = findSpatialNext(active, focusables, e.key);
        if (next) {
          e.preventDefault();
          next.focus();
          next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        }
        return;
      }

      if (e.key === 'Enter' && target?.getAttribute('data-focusable') === 'true') {
        if (target.tagName !== 'BUTTON') {
          e.preventDefault();
          target.click();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEscapeToDashboard, onTogglePlayPause]);
}
