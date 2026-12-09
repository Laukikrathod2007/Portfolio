import React, { useRef } from 'react';
import { reducedMotion, ScrollTrigger } from './engine';
import { useGSAP } from './react';

/* Section seams: where one section's colour meets the next, the new colour
   rises up over the old one in a curved edge that flattens as you scroll in,
   like a page being turned. Each seam is a zero-height marker between the two
   sections, so it never changes the layout or the pinned sections' spacers. */

const colorOf = (el: Element) => {
  const s = el.matches('section,footer') ? el : el.querySelector('section,footer') || el;
  return getComputedStyle(s).backgroundColor;
};
const isClear = (c: string) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);

/** Mount inside <main>. It finds the colour changes between direct children by itself. */
export const Seams: React.FC<{ fallback?: string }> = ({ fallback = 'rgb(237, 237, 234)' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(() => {
    const main = ref.current?.parentElement;
    if (!main) return;
    const made: HTMLElement[] = [];
    const build = () => {
      made.splice(0).forEach((n) => n.remove());
      const kids = [...main.children].filter((k) => k !== ref.current && !(k as HTMLElement).dataset.seam) as HTMLElement[];
      for (let i = 1; i < kids.length; i++) {
        const prev = isClear(colorOf(kids[i - 1])) ? fallback : colorOf(kids[i - 1]);
        const next = isClear(colorOf(kids[i])) ? fallback : colorOf(kids[i]);
        if (prev === next) continue;
        // the curve is drawn in the *incoming* colour, bulging up into the outgoing section
        const seam = document.createElement('div');
        seam.dataset.seam = '1';
        seam.setAttribute('aria-hidden', 'true');
        seam.className = 'section-seam';
        seam.style.setProperty('--seam', next);
        seam.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 100 L0 100 Q50 0 100 100 Z"/></svg>';
        kids[i].before(seam);
        made.push(seam);
        if (reducedMotion()) {
          seam.style.display = 'none';
          continue;
        }
        const path = seam.querySelector('path')!;
        // curve height follows scroll: tall arc as the boundary enters, flat when it reaches the top third.
        // The trigger is the incoming section itself, so pinned neighbours (and their spacers) are measured right.
        ScrollTrigger.create({
          trigger: kids[i],
          start: 'top bottom',
          end: 'top 35%',
          scrub: 0.4,
          refreshPriority: -1, // measure after pinned sections have added their spacers
          onUpdate: (self) => path.setAttribute('d', `M0 100 L0 100 Q50 ${(100 * self.progress).toFixed(1)} 100 100 Z`),
          onRefresh: (self) => path.setAttribute('d', `M0 100 L0 100 Q50 ${(100 * self.progress).toFixed(1)} 100 100 Z`),
        });
      }
      ScrollTrigger.refresh();
    };
    // let pinned sections create their spacers first
    const id = window.setTimeout(build, 80);
    return () => {
      window.clearTimeout(id);
      made.forEach((n) => n.remove());
    };
  });
  return <span ref={ref} hidden />;
};
