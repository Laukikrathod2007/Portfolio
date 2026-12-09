import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

/* One motion system for the whole site.
   - Lenis gives weighted, smooth scrolling, driven by GSAP's ticker so
     ScrollTrigger and Lenis always agree on the scroll position.
   - Shared durations and eases, so every animation moves the same way.
   Everything turns off for visitors who prefer reduced motion. */

gsap.registerPlugin(ScrollTrigger, SplitText);

export const EASE = {
  out: 'power3.out',
  inOut: 'power2.inOut',
  // a soft overshoot for small things that "land"
  land: 'back.out(1.6)',
  // long, expensive-feeling settle for big reveals
  expo: 'expo.out',
} as const;

export const DUR = { fast: 0.35, base: 0.7, slow: 1.1, reveal: 1.25 } as const;

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let lenis: Lenis | null = null;
let tick: ((t: number) => void) | null = null;

/** Start smooth scrolling once, for the whole app. Safe to call again. */
export function startSmoothScroll() {
  if (lenis || reducedMotion() || typeof window === 'undefined') return lenis;
  // ?lenis=off: plain native scrolling, so screenshot scripts can jump to exact positions
  if (new URLSearchParams(window.location.search).get('lenis') === 'off') return null;
  // touch screens already scroll smoothly; Lenis only smooths wheel and keys
  lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true, syncTouch: false });
  lenis.on('scroll', ScrollTrigger.update);
  tick = (time: number) => lenis?.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  document.documentElement.classList.add('lenis-on');
  return lenis;
}

export function stopSmoothScroll() {
  if (tick) gsap.ticker.remove(tick);
  lenis?.destroy();
  lenis = null;
  tick = null;
  document.documentElement.classList.remove('lenis-on');
}

/** Scroll to an element or y position, smoothly when Lenis is running. */
export function scrollToTarget(target: string | HTMLElement | number, offset = 0) {
  if (lenis) {
    lenis.scrollTo(target, { offset, duration: 1.2 });
    return;
  }
  if (typeof target === 'number') window.scrollTo({ top: target + offset });
  else {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    el?.scrollIntoView();
  }
}

/** Jump to the top instantly (used on route changes). */
export function resetScroll() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
  else window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  ScrollTrigger.refresh();
}

export const getLenis = () => lenis;
export { gsap, ScrollTrigger, SplitText };
