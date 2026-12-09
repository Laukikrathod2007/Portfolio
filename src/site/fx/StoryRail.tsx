import React, { useEffect, useRef, useState } from 'react';
import { reducedMotion, scrollToTarget } from './engine';

/* The route. One thin line in the left margin with a station for every
   chapter of the story. A red train rides it: it reaches each station
   exactly when that chapter starts, so the eight chapters read as one
   journey instead of eight demos. Click a station to jump there.
   Desktop: a vertical rail. Phones: a small pill with the chapter name. */

const CHAPTERS = [
  { id: 'origin', name: 'Heartbeat' },
  { id: 'grind', name: 'The grind' },
  { id: 'journey', name: 'The ledger' },
  { id: 'work', name: 'Receipts' },
  { id: 'experience', name: 'The journey' },
  { id: 'japan', name: 'To Japan' },
  { id: 'about', name: 'After hours' },
  { id: 'contact', name: 'Contact' },
];
const N = CHAPTERS.length;
const num = (i: number) => String(i + 1).padStart(2, '0');

/** Ink on paper, paper on ink and on red. */
function toneFor(el: HTMLElement | null): string {
  if (!el) return '#0E0E0F';
  const m = getComputedStyle(el).backgroundColor.match(/\d+/g);
  if (!m) return '#0E0E0F';
  const [r, g, b] = m.map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#0E0E0F' : '#EDEDEA';
}

export const StoryRail: React.FC = () => {
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(false);
  const [tone, setTone] = useState('#EDEDEA');
  const train = useRef<HTMLSpanElement>(null);
  const fill = useRef<HTMLSpanElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const last = useRef({ active: -1, shown: false });

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      // a chapter starts at its opener (data-chapter) if it has one, else at its section
      const els = CHAPTERS.map((c) => document.querySelector<HTMLElement>(`[data-chapter="${c.id}"]`) ?? document.getElementById(c.id));
      if (els.some((e) => !e)) return;
      const vh = window.innerHeight;
      const mark = vh * 0.5;
      const tops = els.map((e) => e!.getBoundingClientRect().top);
      // which chapter owns the middle of the screen, and how far through it we are
      let i = -1;
      for (let k = 0; k < N; k++) if (tops[k] <= mark) i = k;
      const endOf = (k: number) => (k + 1 < N ? tops[k + 1] : els[k]!.getBoundingClientRect().bottom);
      const frac = i < 0 ? 0 : Math.min(1, Math.max(0, (mark - tops[i]) / Math.max(1, endOf(i) - tops[i])));
      // the train sits on station i at the start of chapter i and slides toward i+1
      const pos = i < 0 ? 0 : i + (i < N - 1 ? frac : 0);
      const pct = (pos / (N - 1)) * 100;
      if (train.current) train.current.style.top = `${pct}%`;
      if (fill.current) fill.current.style.height = `${pct}%`;
      if (pill.current) pill.current.style.transform = `scaleX(${i < 0 ? 0 : (i + frac) / N})`;

      const show = tops[0] < vh * 0.6 && els[N - 1]!.getBoundingClientRect().bottom > vh * 0.45;
      const a = Math.max(0, i);
      if (a !== last.current.active) {
        last.current.active = a;
        setActive(a);
        setTone(toneFor(els[a]));
      }
      if (show !== last.current.shown) {
        last.current.shown = show;
        setShown(show);
      }
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    // sections mount and pin after us; measure again once they're in
    const t = window.setTimeout(read, 300);
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, []);

  const go = (id: string) => scrollToTarget(`#${id}`);
  const ease = reducedMotion() ? 'none' : 'opacity .5s ease, transform .6s cubic-bezier(.2,.7,.2,1), color .5s ease, background-color .5s ease';

  return (
    <>
      {/* desktop rail */}
      <nav
        aria-label="Chapters"
        className="story-rail fixed left-3 xl:left-5 top-1/2 z-[45] hidden lg:flex flex-col items-center rounded-full px-2 py-4 backdrop-blur-md"
        style={{
          color: tone,
          // a frosted capsule, so the rail reads where a dark section meets a light one
          background: tone === '#0E0E0F' ? 'rgba(237,237,234,.72)' : 'rgba(14,14,15,.62)',
          boxShadow: `inset 0 0 0 1px ${tone === '#0E0E0F' ? 'rgba(14,14,15,.08)' : 'rgba(237,237,234,.1)'}`,
          ['--rail-bg' as string]: tone === '#0E0E0F' ? '#EDEDEA' : '#0E0E0F',
          opacity: shown ? 1 : 0,
          transform: `translate(${shown ? 0 : -14}px, -50%)`,
          pointerEvents: shown ? 'auto' : 'none',
          transition: ease,
        }}
      >
        <span className="font-mono-label text-[9px] tracking-[0.2em] opacity-50 mb-3">PUNE</span>
        <div className="relative h-[52svh] w-6">
          <span aria-hidden="true" className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-current opacity-20" />
          <span ref={fill} aria-hidden="true" className="absolute left-1/2 top-0 w-px -translate-x-1/2 bg-[#FF3B2F]" style={{ height: 0 }} />
          {CHAPTERS.map((c, i) => {
            const on = i === active;
            const passed = i < active;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => go(c.id)}
                aria-label={`Chapter ${num(i)}: ${c.name}`}
                aria-current={on ? 'step' : undefined}
                className="story-stop group absolute left-1/2 -translate-x-1/2 -translate-y-1/2 grid h-6 w-6 place-items-center cursor-pointer outline-none"
                style={{ top: `${(i / (N - 1)) * 100}%` }}
              >
                <span
                  className="block rounded-full border transition-all duration-500"
                  style={{
                    width: on ? 9 : 7,
                    height: on ? 9 : 7,
                    borderColor: passed || on ? '#FF3B2F' : 'currentColor',
                    background: passed ? '#FF3B2F' : 'var(--rail-bg, transparent)',
                    opacity: passed || on ? 1 : 0.45,
                  }}
                />
                <span className="story-tip pointer-events-none absolute left-7 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-[#0E0E0F] px-3 py-1.5 font-mono-label text-[10px] tracking-[0.16em] text-[#EDEDEA] shadow-lg ring-1 ring-white/10">
                  <span className="text-[#FF3B2F]">{num(i)}</span> {c.name.toUpperCase()}
                </span>
              </button>
            );
          })}
          <span ref={train} aria-hidden="true" className="story-train absolute left-1/2 top-0 h-[13px] w-[13px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#FF3B2F]" />
        </div>
        <span className="font-mono-label text-[9px] tracking-[0.2em] opacity-50 mt-3">東京</span>
        <span
          key={active}
          className="story-now mt-5 font-mono-label text-[10px] tracking-[0.24em]"
          style={{ writingMode: 'vertical-rl' }}
        >
          <span className="text-[#FF3B2F]">{num(active)}</span>
          <span className="opacity-40"> / {num(N - 1)} · </span>
          {CHAPTERS[active].name.toUpperCase()}
        </span>
      </nav>

      {/* phone: a small pill with the chapter and a progress bar */}
      <button
        type="button"
        onClick={() => go(CHAPTERS[Math.min(N - 1, active + 1)].id)}
        aria-label={`Chapter ${num(active)}: ${CHAPTERS[active].name}. Go to the next chapter`}
        className="fixed left-4 bottom-5 z-[45] lg:hidden overflow-hidden rounded-full bg-[#0E0E0F]/92 px-4 py-2.5 text-[#EDEDEA] shadow-[0_10px_30px_-8px_rgba(0,0,0,.5)] ring-1 ring-white/10 backdrop-blur cursor-pointer"
        style={{ opacity: shown ? 1 : 0, transform: `translateY(${shown ? 0 : 16}px)`, pointerEvents: shown ? 'auto' : 'none', transition: ease }}
      >
        <span className="relative z-10 font-mono-label text-[10.5px] tracking-[0.18em]">
          <span className="text-[#FF3B2F]">{num(active)}</span>
          <span className="opacity-40">/{num(N - 1)}</span> {CHAPTERS[active].name.toUpperCase()}
        </span>
        <span ref={pill} aria-hidden="true" className="absolute left-0 bottom-0 h-[2px] w-full origin-left bg-[#FF3B2F]" style={{ transform: 'scaleX(0)' }} />
      </button>
    </>
  );
};
