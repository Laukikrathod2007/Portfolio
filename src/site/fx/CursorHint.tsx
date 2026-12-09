import React, { useEffect, useRef, useState } from 'react';
import { EASE, gsap, reducedMotion } from './engine';

/* A small label that follows the cursor and says what you can do with the
   thing under it ("drag across the strings", "click a station"). Any element
   with data-hint="..." gets one. Mouse and trackpad only: touch screens never
   see it, because there is no hover to explain. */

export const CursorHint: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');

  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const still = reducedMotion();
    const x = still ? (v: number) => gsap.set(el, { x: v }) : gsap.quickTo(el, 'x', { duration: 0.45, ease: EASE.out });
    const y = still ? (v: number) => gsap.set(el, { y: v }) : gsap.quickTo(el, 'y', { duration: 0.45, ease: EASE.out });
    let current: Element | null = null;
    let hidden = true;

    const hide = () => {
      if (hidden) return;
      hidden = true;
      gsap.to(el, { opacity: 0, scale: 0.6, duration: 0.25, ease: EASE.out, overwrite: 'auto' });
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return hide();
      const t = (e.target as Element | null)?.closest?.('[data-hint]') ?? null;
      // stay quiet while someone is typing in the field the hint explains
      const typing = t && t.contains(document.activeElement) && document.activeElement?.tagName === 'INPUT';
      if (!t || typing) {
        current = null;
        return hide();
      }
      current = t;
      // read every move, so hints that change ("Click to copy" → "Copied") update in place
      setText(t.getAttribute('data-hint') || '');
      // flip to the left near the right edge so the label never clips
      const flip = e.clientX > window.innerWidth - 240;
      x(e.clientX + (flip ? -18 : 18));
      y(e.clientY + 18);
      gsap.set(el, { xPercent: flip ? -100 : 0 });
      if (hidden) {
        hidden = false;
        gsap.set(el, { x: e.clientX + (flip ? -18 : 18), y: e.clientY + 18 });
        gsap.to(el, { opacity: 1, scale: 1, duration: 0.35, ease: EASE.land, overwrite: 'auto' });
      }
    };
    const out = (e: PointerEvent) => !e.relatedTarget && hide();
    // scrolling moves content under a still cursor; drop the hint if it left
    const scroll = () => current && !current.matches(':hover') && hide();
    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerout', out);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerout', out);
      window.removeEventListener('scroll', scroll);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="cursor-hint pointer-events-none fixed left-0 top-0 z-[80] flex items-center gap-2 rounded-full bg-[#0E0E0F] py-1.5 pl-2 pr-3 text-[#EDEDEA] shadow-[0_12px_30px_-10px_rgba(0,0,0,.55)] ring-1 ring-white/10"
      style={{ opacity: 0, transform: 'scale(.6)', transformOrigin: '0 0' }}
    >
      <span className="relative grid h-3 w-3 place-items-center">
        <span className="cursor-hint-ping absolute inset-0 rounded-full bg-[#FF3B2F]" />
        <span className="relative h-1.5 w-1.5 rounded-full bg-[#FF3B2F]" />
      </span>
      <span className="font-mono-label text-[10px] tracking-[0.18em] whitespace-nowrap">{text.toUpperCase()}</span>
    </div>
  );
};
