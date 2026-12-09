import { useEffect, useState, type RefObject } from 'react';
import {
  calculateStreetParallaxOffsets,
  ZERO_STREET_PARALLAX,
  type StreetParallaxOffsets,
} from '../utils/streetParallax';

interface UseStreetScrollParallaxOptions {
  reducedMotion?: boolean;
  enabled?: boolean;
}

/**
 * Custom hook that computes scroll-based parallax offsets for the street layers
 * inside StreetStrip, throttled via requestAnimationFrame.
 */
export function useStreetScrollParallax(
  containerRef: RefObject<HTMLElement | null>,
  { reducedMotion = false, enabled = true }: UseStreetScrollParallaxOptions = {}
): StreetParallaxOffsets {
  const [offsets, setOffsets] = useState<StreetParallaxOffsets>(ZERO_STREET_PARALLAX);

  useEffect(() => {
    if (reducedMotion) {
      setOffsets(ZERO_STREET_PARALLAX);
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const rect = containerRef.current?.getBoundingClientRect();
      const next = calculateStreetParallaxOffsets({
        scrollY: window.scrollY || window.pageYOffset || 0,
        viewportHeight: window.innerHeight || 900,
        elementTop: rect?.top,
        reducedMotion,
      });

      setOffsets((prev) => {
        if (
          Math.abs(prev.foreground.x - next.foreground.x) < 0.05 &&
          Math.abs(prev.skyline.x - next.skyline.x) < 0.05 &&
          Math.abs(prev.skyline.y - next.skyline.y) < 0.05
        ) {
          return prev;
        }
        return next;
      });
    };

    const scheduleUpdate = () => {
      if (!enabled && rafId !== 0) return;
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    // Sync once immediately for current scroll position
    update();

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [containerRef, reducedMotion, enabled]);

  return offsets;
}
