import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { PORTFOLIO_CONTENT } from '../content';
import { link } from '../work/router';
import { MaskLine, clamp01, prefersReduced, useSeen } from '../site/motion';

/* /journey: the long version of the story. One road, drawn as you scroll,
   from "what is a variable?" in Pune to whatever team comes next. */

const stops = PORTFOLIO_CONTENT.journey.stops;

// Where each stop sits on the road (0..1 along the path), and which side its card goes.
const ROAD_W = 1000;
const STEP = 520;
const H = STEP * (stops.length + 0.4);
const stopY = (i: number) => STEP * (i + 0.7);
const stopX = (i: number) => ROAD_W / 2 + (i % 2 ? 1 : -1) * 230;

function roadPath() {
  let d = `M ${ROAD_W / 2} 0`;
  let px = ROAD_W / 2;
  let py = 0;
  stops.forEach((_, i) => {
    const x = stopX(i);
    const y = stopY(i);
    d += ` C ${px} ${py + STEP * 0.45}, ${x} ${y - STEP * 0.45}, ${x} ${y}`;
    px = x;
    py = y;
  });
  d += ` C ${px} ${py + STEP * 0.3}, ${ROAD_W / 2} ${H - 80}, ${ROAD_W / 2} ${H}`;
  return d;
}

/** Scroll progress through the road section (0 at its top, 1 at its bottom). */
function useRoadProgress(ref: React.RefObject<HTMLElement | null>) {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.height === 0) {
        // the road is hidden on phones: follow the page scroll instead
        const max = document.documentElement.scrollHeight - window.innerHeight;
        setP(max > 0 ? clamp01(window.scrollY / max) : 1);
        return;
      }
      setP(clamp01((window.innerHeight * 0.55 - r.top) / r.height));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, [ref]);
  return p;
}

const StopCard: React.FC<{ i: number; reached: boolean }> = ({ i, reached }) => {
  const s = stops[i];
  const right = i % 2 === 1;
  return (
    <div
      className="absolute w-[min(400px,42%)]"
      style={{
        top: `${(stopY(i) / H) * 100}%`,
        left: right ? undefined : `${((stopX(i) + 60) / ROAD_W) * 100}%`,
        right: right ? `${((ROAD_W - stopX(i) + 60) / ROAD_W) * 100}%` : undefined,
        transform: `translateY(-50%) translateX(${reached ? 0 : right ? -24 : 24}px)`,
        opacity: reached ? 1 : 0.12,
        transition: 'opacity .6s, transform .8s cubic-bezier(.2,.7,.2,1)',
      }}
    >
      <Card i={i} />
    </div>
  );
};

const Card: React.FC<{ i: number }> = ({ i }) => {
  const s = stops[i];
  return (
    <div className="rounded-3xl border border-[#0E0E0F]/10 bg-white/80 p-6 shadow-[0_18px_50px_-28px_rgba(14,14,15,.45)] backdrop-blur" style={{ borderTop: `4px solid ${s.color}` }}>
      <p className="font-mono-label text-[10.5px] tracking-[0.2em] text-[#80807C]">
        {s.when.toUpperCase()} · {s.place.toUpperCase()}
      </p>
      <h3 className="mt-2 font-display text-[26px] font-extrabold leading-[1.05] tracking-[-0.03em]">{s.headline}</h3>
      <p className="mt-3 text-[15.5px] leading-relaxed text-[#0E0E0F]/70">{s.story}</p>
      {s.stats && s.stats.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#0E0E0F]/10 pt-4">
          {s.stats.map((st) => (
            <div key={st.l}>
              <div className="font-display text-2xl font-extrabold tracking-[-0.03em]" style={{ color: s.color }}>
                {st.v}
              </div>
              <div className="text-[12px] text-[#80807C]">{st.l}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const Journey: React.FC = () => {
  const road = useRef<HTMLElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const p = useRoadProgress(road);
  const [len, setLen] = useState(1);
  const [heroRef, heroSeen] = useSeen<HTMLDivElement>(0.2);
  const d = useMemo(roadPath, []);
  const reduced = prefersReduced();

  useEffect(() => {
    document.title = 'Journey · Laukik Rathod';
    if (pathRef.current) setLen(pathRef.current.getTotalLength());
  }, []);

  const drawn = reduced ? 1 : p;
  // the traveller dot follows the drawn end of the road
  const dot = useMemo(() => {
    const el = pathRef.current;
    if (!el || len <= 1) return { x: ROAD_W / 2, y: 0 };
    const pt = el.getPointAtLength(len * drawn);
    return { x: pt.x, y: pt.y };
  }, [drawn, len]);
  const reachedY = dot.y;
  const current = stops.reduce((a, _, i) => (stopY(i) <= reachedY + 40 ? i : a), -1);

  return (
    <div className="min-h-screen bg-paper text-[#0E0E0F]">
      <header className="sticky top-0 z-40 border-b border-[#0E0E0F]/10 bg-[#EDEDEA]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 sm:px-10 py-3.5">
          <a {...link('/#experience')} className="inline-flex items-center gap-2 text-sm text-[#0E0E0F]/70 hover:text-[#0E0E0F]">
            <ArrowLeft className="h-4 w-4" /> Laukik Rathod
          </a>
          <span className="font-mono-label text-[10.5px] tracking-[0.24em] text-[#80807C]">
            JOURNEY · 旅 {current >= 0 && <span className="hidden sm:inline">· {String(current + 1).padStart(2, '0')}/{String(stops.length).padStart(2, '0')}</span>}
          </span>
        </div>
        <div className="h-[3px] bg-[#E82C20] origin-left" style={{ transform: `scaleX(${drawn})` }} />
      </header>

      {/* hero */}
      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pt-20 sm:pt-28 pb-10">
        <div ref={heroRef}>
          <p className="font-mono-label text-[11px] tracking-[0.28em] text-[#E82C20]">THE JOURNEY · PUNE → 東京</p>
          <h1 className="mt-6 font-display font-extrabold tracking-[-0.05em] leading-[0.9] text-[clamp(3rem,8.5vw,7.5rem)]">
            <MaskLine on={heroSeen}>Pre-med by plan.</MaskLine>
            <MaskLine on={heroSeen} delay={120}>
              <span className="text-[#E82C20]">Engineer by obsession.</span>
            </MaskLine>
          </h1>
          <p className="mt-8 max-w-[620px] text-[18px] leading-relaxed text-[#0E0E0F]/65">
            In 2024 I didn’t know what a variable was. This is the road from there, one stop at a time. Scroll and the road draws itself.
          </p>
        </div>
      </section>

      {/* the road (tablet and up) */}
      <section ref={road} className="relative mx-auto hidden md:block max-w-[1240px] px-5 sm:px-10" style={{ height: H }}>
        <div className="relative h-full">
          <svg viewBox={`0 0 ${ROAD_W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <path d={d} fill="none" stroke="#0E0E0F" strokeOpacity=".08" strokeWidth="26" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <path d={d} fill="none" stroke="#0E0E0F" strokeOpacity=".18" strokeWidth="2" strokeDasharray="2 14" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            <path
              ref={pathRef}
              d={d}
              fill="none"
              stroke="#E82C20"
              strokeWidth="5"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              strokeDasharray={len}
              strokeDashoffset={len * (1 - drawn)}
            />
          </svg>
          {/* stations and the traveller, in HTML so they stay round on any width */}
          {stops.map((s, i) => {
            const on = i <= current;
            return (
              <div
                key={s.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 grid place-items-center rounded-full font-display font-extrabold text-white"
                style={{
                  left: `${(stopX(i) / ROAD_W) * 100}%`,
                  top: `${(stopY(i) / H) * 100}%`,
                  width: 64,
                  height: 64,
                  fontSize: s.badge.length > 2 ? 14 : 20,
                  background: on ? s.color : '#E5DED0',
                  color: on ? '#fff' : '#80807C',
                  boxShadow: on ? `0 0 0 8px ${s.color}22, 0 12px 30px -10px ${s.color}` : 'none',
                  transform: `translate(-50%, -50%) scale(${on ? 1 : 0.82})`,
                  transition: 'all .5s cubic-bezier(.2,.7,.2,1)',
                }}
              >
                {s.badge}
              </div>
            );
          })}
          <div
            aria-hidden="true"
            className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-[#0E0E0F] shadow-lg"
            style={{ left: `${(dot.x / ROAD_W) * 100}%`, top: `${(dot.y / H) * 100}%` }}
          />
          {stops.map((s, i) => (
            <StopCard key={s.id} i={i} reached={reduced || i <= current} />
          ))}
        </div>
      </section>

      {/* phones: a simple vertical road */}
      <section className="md:hidden px-5 pb-10">
        <ol className="relative border-l-4 border-[#E82C20]/30 pl-6 space-y-6">
          {stops.map((s, i) => (
            <MobileStop key={s.id} i={i} />
          ))}
        </ol>
      </section>

      {/* ending */}
      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 py-24">
        <div className="rounded-[32px] bg-ink p-8 sm:p-14 text-[#EDEDEA]">
          <p className="font-mono-label text-[11px] tracking-[0.26em] text-[#FF3B2F]">NEXT STOP · 次</p>
          <p className="mt-4 font-display font-extrabold tracking-[-0.045em] leading-[0.95] text-[clamp(2.4rem,6vw,5rem)]">
            The road keeps going.
            <br />
            <span className="text-[#EDEDEA]/40">Next: the right team, anywhere.</span>
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <a {...link('/work')} className="inline-flex items-center gap-2 rounded-full bg-[#EDEDEA] px-6 py-3 font-semibold text-[#0E0E0F]">
              See what I built <ArrowUpRight className="h-4 w-4" />
            </a>
            <a {...link('/arena')} className="inline-flex items-center gap-2 rounded-full border border-[#EDEDEA]/25 px-6 py-3 font-semibold">
              Enter the arena <ArrowUpRight className="h-4 w-4" />
            </a>
            <a {...link('/#contact')} className="inline-flex items-center gap-2 rounded-full border border-[#EDEDEA]/25 px-6 py-3 font-semibold">
              Get in touch <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};

const MobileStop: React.FC<{ i: number }> = ({ i }) => {
  const [ref, seen] = useSeen<HTMLLIElement>(0.2);
  const s = stops[i];
  return (
    <li ref={ref} className="relative" style={{ opacity: seen ? 1 : 0, transform: seen ? 'none' : 'translateY(18px)', transition: 'opacity .6s, transform .7s' }}>
      <span className="absolute -left-[46px] top-4 grid h-9 w-9 place-items-center rounded-full font-display text-[11px] font-extrabold text-white" style={{ background: s.color }}>
        {s.badge}
      </span>
      <Card i={i} />
    </li>
  );
};
