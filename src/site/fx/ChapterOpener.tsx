import React, { useRef } from 'react';
import { gsap, reducedMotion } from './engine';
import { useGSAP } from './react';

/* A chapter opener: one huge word between chapters, the way Noomo and KPR
   use type as an image. As you scroll past:
   - the word drifts left, a ghost outline copy drifts right behind it
   - a red line draws across and weaves through the letters, passing under
     one and over the next.
   The weave is two copies of the word: the back copy, the line, then a front
   copy that only shows every other letter. Both copies are split the same way,
   so the letters line up exactly. */

type Tone = 'ink' | 'paper' | 'red';
const TONES: Record<Tone, { bg: string; fg: string; dim: string; line: string }> = {
  ink: { bg: 'bg-ink', fg: '#EDEDEA', dim: 'rgba(237,237,234,.45)', line: '#FF3B2F' },
  paper: { bg: 'bg-paper', fg: '#0E0E0F', dim: 'rgba(14,14,15,.5)', line: '#E82C20' },
  red: { bg: 'bg-[#E82C20]', fg: '#FFFFFF', dim: 'rgba(255,244,236,.6)', line: '#0E0E0F' },
};

const Letters: React.FC<{ word: string; front?: boolean }> = ({ word, front }) => (
  <>
    {[...word].map((ch, i) => (
      <span key={i} style={front && i % 2 === 0 ? { visibility: 'hidden' } : undefined}>
        {ch}
      </span>
    ))}
  </>
);

export const ChapterOpener: React.FC<{
  /** id of the chapter this opens, so the route rail counts it as that chapter */
  chapter: string;
  word: string;
  range: string;
  jp: string;
  line: string;
  tone?: Tone;
}> = ({ chapter, word, range, jp, line, tone = 'ink' }) => {
  const root = useRef<HTMLElement>(null);
  const t = TONES[tone];

  useGSAP(
    () => {
      if (reducedMotion()) return;
      const st = { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: 0.5 };
      gsap.fromTo('.co-word', { xPercent: 9 }, { xPercent: -9, ease: 'none', scrollTrigger: st });
      gsap.fromTo('.co-ghost', { xPercent: -14 }, { xPercent: 6, ease: 'none', scrollTrigger: st });
      gsap.fromTo(
        '.co-line',
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top 75%', end: 'center 40%', scrub: 0.5 } }
      );
      gsap.from('.co-meta', {
        y: 18,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.08,
        scrollTrigger: { trigger: root.current, start: 'top 70%', once: true },
      });
    },
    { scope: root }
  );

  return (
    <section
      ref={root}
      data-chapter={chapter}
      aria-label={`${word.toLowerCase()}, chapters ${range}`}
      className={`chapter-opener relative overflow-hidden ${t.bg}`}
      style={{ color: t.fg }}
    >
      <div className="relative mx-auto flex min-h-[78svh] lg:min-h-[86svh] max-w-[1240px] flex-col justify-between px-6 sm:px-10 py-20 lg:py-24">
        <div className="co-meta flex items-center justify-between font-mono-label text-[11px] tracking-[0.28em]" style={{ color: t.dim }}>
          <span>
            <span style={{ color: t.line }}>CH {range}</span>
            <span className="mx-3 inline-block h-px w-8 align-middle bg-current opacity-50" />
            {word}
          </span>
          <span className="font-jp text-base tracking-normal">{jp}</span>
        </div>

        {/* the word, wider than the screen on purpose */}
        <div aria-hidden="true" className="relative -mx-6 sm:-mx-10 select-none">
          <div
            className="co-ghost absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[38%] whitespace-nowrap font-display font-extrabold leading-[0.8] tracking-[-0.05em] text-[clamp(5rem,24vw,24rem)]"
            style={{ color: 'transparent', WebkitTextStroke: `1px ${t.fg}`, opacity: 0.16 }}
          >
            {word}
          </div>
          <div className="co-word relative flex justify-center">
            <div className="relative whitespace-nowrap font-display font-extrabold leading-[0.8] tracking-[-0.05em] text-[clamp(4.2rem,19vw,19rem)]">
              <Letters word={word} />
              <svg className="absolute left-[-6%] top-[30%] h-[42%] w-[112%] overflow-visible" viewBox="0 0 1000 100" preserveAspectRatio="none">
                <path
                  className="co-line"
                  d="M0 62 C 120 10, 240 96, 380 52 S 640 4, 760 56 S 920 96, 1000 30"
                  fill="none"
                  stroke={t.line}
                  strokeWidth="7"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  pathLength={1}
                  strokeDasharray="1"
                  strokeDashoffset={reducedMotion() ? 0 : 1}
                />
              </svg>
              <span className="absolute inset-0">
                <Letters word={word} front />
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-6">
          <p className="co-meta max-w-[440px] text-[clamp(1.05rem,1.6vw,1.35rem)] leading-snug">{line}</p>
          <p className="co-meta font-mono-label text-[11px] tracking-[0.24em]" style={{ color: t.dim }}>
            SCROLL ↓
          </p>
        </div>
      </div>
    </section>
  );
};
