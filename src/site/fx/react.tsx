import React, { useEffect, useRef } from 'react';
import { useGSAP } from '@gsap/react';
import { DUR, EASE, gsap, reducedMotion, ScrollTrigger, SplitText, startSmoothScroll } from './engine';

gsap.registerPlugin(useGSAP);

/** Mount once at the root: starts Lenis and keeps ScrollTrigger measured. */
export function useSmoothScroll() {
  useEffect(() => {
    startSmoothScroll();
    // fonts change line heights; re-measure once they're in
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);
    return () => window.removeEventListener('load', onLoad);
  }, []);
}

type RevealStyle = 'rise' | 'blur' | 'type';

/**
 * A headline that reveals itself when scrolled into view.
 *   rise: lines slide up out of a mask (default)
 *   blur: characters sharpen out of a blur
 *   type: characters appear one by one, like typing
 */
export const SplitReveal: React.FC<{
  as?: keyof React.JSX.IntrinsicElements;
  style?: RevealStyle;
  delay?: number;
  /** Play as soon as it mounts instead of when scrolled into view (for text inside pinned scenes). */
  immediate?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ as: Tag = 'h2', style = 'rise', delay = 0, immediate = false, className = '', children }) => {
  const ref = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el || reducedMotion()) return;
      const split = SplitText.create(el, {
        type: style === 'rise' ? 'lines' : 'words,chars',
        mask: style === 'rise' ? 'lines' : undefined,
        linesClass: 'split-line',
        autoSplit: true,
        onSplit(self: SplitText) {
          const targets = style === 'rise' ? self.lines : self.chars;
          const from =
            style === 'rise'
              ? { yPercent: 110 }
              : style === 'blur'
                ? { opacity: 0, filter: 'blur(10px)', y: 8 }
                : { opacity: 0 };
          // onSplit's return value is reverted and re-run on every re-split (resize, fonts)
          return gsap.from(targets, {
            ...from,
            duration: style === 'type' ? 0.01 : DUR.reveal,
            ease: style === 'rise' ? EASE.expo : EASE.out,
            stagger: style === 'rise' ? 0.1 : style === 'blur' ? 0.018 : 0.035,
            delay,
            ...(immediate ? {} : { scrollTrigger: { trigger: el, start: 'top 85%', once: true } }),
          });
        },
      });
      return () => split.revert();
    },
    { scope: ref, dependencies: [style, delay, immediate] }
  );
  return React.createElement(Tag, { ref, className }, children);
};

/** A number that counts up to its value when it scrolls into view. Keeps any prefix/suffix. */
export const CountUp: React.FC<{ value: string; className?: string }> = ({ value, className = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const m = value.match(/^([^\d]*)([\d,.]+)(.*)$/);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el || !m || reducedMotion()) return;
      const target = parseFloat(m[2].replace(/,/g, ''));
      const decimals = (m[2].split('.')[1] || '').length;
      const comma = m[2].includes(',');
      const obj = { v: 0 };
      const fmt = (v: number) => {
        const s = v.toFixed(decimals);
        return comma ? Number(s).toLocaleString('en-US', { minimumFractionDigits: decimals }) : s;
      };
      el.textContent = m[1] + fmt(0) + m[3];
      gsap.to(obj, {
        v: target,
        duration: DUR.slow * 1.4,
        ease: EASE.out,
        scrollTrigger: { trigger: el, start: 'top 90%', once: true },
        onUpdate: () => (el.textContent = m[1] + fmt(obj.v) + m[3]),
      });
    },
    { scope: ref, dependencies: [value] }
  );
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {value}
    </span>
  );
};

/** Buttons and links that lean toward the cursor. */
export const Magnetic: React.FC<{ strength?: number; className?: string; children: React.ReactElement }> = ({ strength = 0.28, className = '', children }) => {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const el = ref.current;
      if (!el || reducedMotion() || window.matchMedia('(pointer: coarse)').matches) return;
      const x = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
      const y = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'elastic.out(1, 0.4)' });
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        x((e.clientX - (r.left + r.width / 2)) * strength);
        y((e.clientY - (r.top + r.height / 2)) * strength);
      };
      const leave = () => {
        x(0);
        y(0);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerleave', leave);
      return () => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerleave', leave);
      };
    },
    { scope: ref }
  );
  return (
    <span ref={ref} className={`inline-block will-change-transform ${className}`}>
      {children}
    </span>
  );
};

/** Thin bar across the top that shows how far down the page you are. */
export const ScrollProgress: React.FC<{ color?: string }> = ({ color = '#FF3B2F' }) => {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (!ref.current) return;
    gsap.fromTo(ref.current, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
  });
  return <div ref={ref} aria-hidden="true" className="fixed left-0 right-0 top-0 z-[70] h-[2px] origin-left pointer-events-none" style={{ background: color, transform: 'scaleX(0)' }} />;
};

/**
 * A soft warm light that follows the cursor across its parent, like a
 * flashlight on paper. Fills the parent; the parent must be `relative`.
 */
export const CursorGlow: React.FC<{ color?: string; size?: number }> = ({ color = 'rgba(255,59,47,0.10)', size = 520 }) => {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!el || !host || reducedMotion() || window.matchMedia('(pointer: coarse)').matches) return;
    const x = gsap.quickTo(el, '--gx', { duration: 0.6, ease: EASE.out });
    const y = gsap.quickTo(el, '--gy', { duration: 0.6, ease: EASE.out });
    const move = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      x(e.clientX - r.left);
      y(e.clientY - r.top);
      gsap.to(el, { opacity: 1, duration: 0.4, overwrite: 'auto' });
    };
    const leave = () => gsap.to(el, { opacity: 0, duration: 0.6 });
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    return () => {
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
    };
  });
  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 opacity-0"
      style={{ background: `radial-gradient(${size}px circle at calc(var(--gx, -999) * 1px) calc(var(--gy, -999) * 1px), ${color}, transparent 60%)` }}
    />
  );
};

export { useGSAP };
