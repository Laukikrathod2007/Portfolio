import { useEffect, useState, type RefObject } from 'react';
import { calculateSectionParallaxY } from '../utils/streetParallax';

/**
 * Computes a smooth, reduced-motion-safe vertical compositor parallax offset (px)
 * for an anchored section or panel as it moves through the viewport.
 */
export function useParallaxY(
  ref: RefObject<HTMLElement | null>,
  amplitudePx = 10,
  reducedMotionOverride?: boolean
): number {
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [offsetY, setOffsetY] = useState(0);

  useEffect(() => {
    if (reducedMotionOverride !== undefined || typeof window === 'undefined') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [reducedMotionOverride]);

  const reducedMotion = reducedMotionOverride ?? prefersReduced;

  useEffect(() => {
    if (reducedMotion) {
      setOffsetY(0);
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const next = calculateSectionParallaxY(
        rect.top,
        rect.height,
        window.innerHeight || 900,
        amplitudePx,
        reducedMotion
      );
      setOffsetY((prev) => (Math.abs(prev - next) < 0.2 ? prev : next));
    };

    const schedule = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [ref, amplitudePx, reducedMotion]);

  return offsetY;
}
