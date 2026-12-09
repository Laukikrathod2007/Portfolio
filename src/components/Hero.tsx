import React, { useRef } from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { PORTFOLIO_CONTENT } from '../content';
import { gsap, reducedMotion, SplitText, EASE } from '../site/fx/engine';
import { Magnetic, useGSAP } from '../site/fx/react';
import { link } from '../work/router';
import { HeroPeak } from './peak/HeroPeak';

/* The landing: a three-line statement on the left, a live 3D peak under a red
   sun on the right (the climb, and the next stop, Japan), and the facts that
   matter most in a narrow column at the edge. */

const FACTS: [string, string, boolean?][] = [
  ['Focus', 'Agentic AI · RAG · Audits'],
  ['Standing', '3rd Year · Class of 2028'],
  ['Work mode', 'Remote · On-site · Anywhere', true],
];

export const Hero: React.FC = () => {
  const { hero } = PORTFOLIO_CONTENT;
  const sectionRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  // words rise out of a mask, the red underline draws itself, the rest fades up
  useGSAP(
    () => {
      if (reducedMotion()) return;
      const split = SplitText.create(titleRef.current!, { type: 'words', mask: 'words', wordsClass: 'hero-word' });
      const tl = gsap.timeline({ defaults: { ease: EASE.expo } });
      tl.from(split.words, { yPercent: 115, duration: 1.1, stagger: 0.055 }, 0.15)
        .fromTo('.hero-mark', { scaleX: 0 }, { scaleX: 1, duration: 0.8, ease: EASE.inOut }, '-=0.55')
        .from('.hero-in', { y: 16, opacity: 0, duration: 0.8, ease: EASE.out, stagger: 0.07 }, 0.35)
        .from('.hero-peak', { opacity: 0, scale: 0.96, duration: 1.4, ease: EASE.out }, 0.3);
      return () => split.revert();
    },
    { scope: sectionRef }
  );

  // "that ship" is the one red phrase; the rest of the line stays ink
  const [a, b, c, d] = hero.headlineParts.map((p) => p.text);

  return (
    <section ref={sectionRef} id="top" className="relative mx-auto max-w-[1160px] px-4 sm:px-8 pt-8 sm:pt-12 overflow-x-clip">
      <p className="hero-in flex items-center gap-2.5 font-mono-label text-[11px] tracking-[0.18em] text-stone-600 dark:text-[#A4A0B2]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#E82C20]" />
        AI ENGINEER
        <span aria-hidden="true" className="inline-flex items-center text-stone-400">—•—</span>
        RESEARCHER
        <span aria-hidden="true" className="inline-flex items-center text-stone-400">—•—</span>
        BUILDER
      </p>

      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center">
        <div className="relative z-10 lg:col-span-7 pt-3">
          <h1
            ref={titleRef}
            className="font-display font-bold leading-[1.02] tracking-[-0.035em] text-[#0E0E0F] dark:text-[#EDEDEA] text-[clamp(2.4rem,4.1vw,3.65rem)]"
          >
            <span>{a}</span>
            <br className="hidden sm:block" />
            <span className="relative whitespace-nowrap text-[#E82C20] dark:text-[#FF3B2F]">
              {b.trim()},
              <svg aria-hidden="true" viewBox="0 0 200 12" preserveAspectRatio="none" className="hero-mark pointer-events-none absolute -bottom-[0.1em] left-0 h-[0.2em] w-[96%] origin-left">
                <path d="M2 8 C 40 2, 90 11, 140 5 S 190 6, 198 4" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
              </svg>
            </span>{' '}
            <span>{c.replace(/^,\s*/, '').trim()}</span>
            <br className="hidden sm:block" /> <span>{d}</span>
          </h1>

          <p className="hero-in mt-6 max-w-[34rem] text-[15.5px] leading-relaxed text-stone-600 dark:text-[#A4A0B2]">{hero.intro}</p>

          <div className="hero-in mt-7 flex flex-wrap items-center gap-5">
            <Magnetic strength={0.22}>
              <a
                href="#work"
                className="group relative inline-flex items-center gap-2 overflow-hidden rounded-md bg-[#0E0E0F] px-5 py-3 text-sm font-semibold text-[#EDEDEA] dark:bg-[#EDEDEA] dark:text-[#0E0E0F] focus-visible:outline-2 focus-visible:outline-[#FF3B2F]"
              >
                <span aria-hidden="true" className="absolute inset-0 origin-left scale-x-0 bg-[#E82C20] transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:scale-x-100" />
                <span className="relative">Explore my work</span>
                <ArrowRight className="relative h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </a>
            </Magnetic>
            <span aria-hidden="true" className="hidden sm:block h-8 w-px bg-stone-300 dark:bg-white/15" />
            <a {...link('/grimoire')} className="group inline-flex items-center gap-3 text-sm font-medium text-stone-800 dark:text-[#EDEDEA]">
              <span className="grid h-10 w-10 place-items-center rounded-full border border-stone-400/70 transition-colors group-hover:border-[#E82C20] group-hover:text-[#E82C20] dark:border-white/25">
                <BookOpen className="h-4 w-4" />
              </span>
              Read my story
            </a>
          </div>
        </div>

        {/* the peak and the facts */}
        <div className="relative lg:col-span-5 h-[300px] sm:h-[380px] lg:h-[410px] -mx-4 sm:mx-0">
          <HeroPeak className="hero-peak absolute inset-y-0 lg:top-[-64px] lg:bottom-[-24px] left-[-18%] right-[18%] lg:left-[-38%] lg:right-[28%]" />
          <dl className="hero-in absolute right-0 top-1/2 hidden sm:flex -translate-y-1/2 flex-col gap-6 w-[170px] text-[13px]">
            {FACTS.map(([k, v, red]) => (
              <div key={k}>
                <dt className="font-mono-label text-[10.5px] tracking-[0.18em] uppercase text-stone-500 dark:text-[#8E899E]">{k}</dt>
                <dd className="mt-1.5 leading-snug text-stone-900 dark:text-[#EDEDEA]">
                  {red ? <span className="border-b-2 border-[#E82C20] pb-0.5">{v}</span> : v}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      <div className="hero-in mt-6 flex items-center justify-between">
        <p className="flex items-center gap-3 font-mono-label text-[11px] tracking-[0.22em] text-stone-700 dark:text-[#C5C0D1]">
          <span className="h-[2px] w-7 bg-[#E82C20]" />
          FEATURED PROJECT
        </p>
        <a {...link('/work')} className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-stone-800 hover:text-[#E82C20] dark:text-[#EDEDEA]">
          View all projects <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </a>
      </div>
    </section>
  );
};
