import { useEffect, useRef, useState } from 'react';

export const MODAL_EXIT_MS = 190;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Keeps a modal/sheet mounted during its exit animation so closing glides out
 * smoothly instead of disappearing on the same frame.
 */
export function useModalPresence(open: boolean, exitMs = MODAL_EXIT_MS): {
  mounted: boolean;
  closing: boolean;
} {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (open) {
      setMounted(true);
      setClosing(false);
      return;
    }

    if (mounted) {
      if (prefersReducedMotion() || exitMs <= 0) {
        setMounted(false);
        setClosing(false);
        return;
      }

      setClosing(true);
      timerRef.current = window.setTimeout(() => {
        setMounted(false);
        setClosing(false);
        timerRef.current = null;
      }, exitMs);
    }

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [open, exitMs, mounted]);

  return { mounted, closing };
}

/**
 * Caches the latest non-null snapshot/payload so a closing card keeps showing
 * its content while animating out.
 */
export function useCachedValue<T>(value: T | null | undefined, keep: boolean): T | null {
  const ref = useRef<T | null>(value ?? null);
  if (value !== null && value !== undefined) {
    ref.current = value;
  } else if (!keep) {
    ref.current = null;
  }
  return value !== null && value !== undefined ? value : keep ? ref.current : null;
}
