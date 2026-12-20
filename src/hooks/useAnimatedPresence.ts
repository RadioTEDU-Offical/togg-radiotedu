import { useEffect, useState } from 'react';

export function useAnimatedPresence(
  open: boolean,
  durationMs = 420,
): { mounted: boolean; entered: boolean } {
  const [mounted, setMounted] = useState(open);
  const [entered, setEntered] = useState(open);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let timer = 0;

    if (open) {
      setMounted(true);
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setEntered(true);
        });
      });
    } else {
      setEntered(false);
      timer = window.setTimeout(() => {
        setMounted(false);
      }, durationMs);
    }

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [durationMs, open]);

  return { mounted, entered };
}
