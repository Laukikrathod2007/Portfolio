import React, { useMemo, useRef, useState } from 'react';
import { Kicker, useMediaQuery } from './motion';
import { gsap, reducedMotion } from './fx/engine';
import { SplitReveal, useGSAP } from './fx/react';

// ECG geometry (viewBox units)
const W = 1200;
const H = 320;
const BASE = 200;
const AMP = 150;
const BEAT = 104;
const BEATS_END = 0.56 * W;
const FLAT_END = 0.76 * W;

const gs = (t: number, c: number, w: number) => Math.exp(-(((t - c) / w) ** 2));
/** One heartbeat: P wave, QRS spike, T wave. t in [0, 1). */
const beat = (t: number) =>
  0.12 * gs(t, 0.16, 0.035) - 0.14 * gs(t, 0.3, 0.012) + gs(t, 0.33, 0.014) - 0.3 * gs(t, 0.365, 0.013) + 0.26 * gs(t, 0.6, 0.06);

function ecgPath() {
  const pts: string[] = [];
  for (let x = 0; x <= FLAT_END; x += 2) {
    // steady beats, one weak last beat, then a flat line
    const a = x < BEATS_END ? 1 : x < BEATS_END + BEAT ? 0.3 : 0;
    pts.push(`${x} ${(BASE - beat((x % BEAT) / BEAT) * AMP * a).toFixed(1)}`);
  }
  return 'M ' + pts.join(' L ');
}

const CODE = ['$ python3', '>>> x = 1', '>>> print("hello, world")', 'hello, world', '>>> '];
const FULL = CODE.join('\n');

const PHASES = [
  { t: 'The plan was medicine.', s: 'Steady heartbeat. Future decided. I was going to be a doctor.', hr: '72 BPM', plan: 'MBBS', label: 'HEART RATE' },
  { t: 'Then the plan flatlined.', s: 'I ended up in B.Tech IT. In my first year, I didn’t know what a variable was.', hr: '— —', plan: 'NONE', label: 'HEART RATE' },
  { t: 'Something else started beating.', s: 'My first variable. Then one more problem and one more build, every day since.', hr: '1 / DAY', plan: 'BUILD', label: 'PROBLEMS' },
];

// Where each act starts on the pinned timeline (0..1 of the scroll distance).
const ACT = { flat: 0.42, code: 0.6, hold: 0.86 };

/** 01 · The ECG of the doctor plan beats, flatlines, and becomes code. */
export const Heartbeat: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  const line = useRef<SVGPathElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const alarm = useRef<SVGRectElement>(null);
  const term = useRef<HTMLSpanElement>(null);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const d = useMemo(ecgPath, []);
  // React only re-renders when the act changes, not on every scroll frame
  const [phase, setPhase] = useState(0);
  const ph = PHASES[phase];

  useGSAP(
    () => {
      if (!desktop || reducedMotion()) {
        setPhase(2);
        return;
      }
      const path = line.current!;
      const len = path.getTotalLength();
      const typed = { n: 0 };
      const head = { t: 0 };
      gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
      if (term.current) term.current.textContent = '';

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: '+=220%',
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          onUpdate: (st) => setPhase(st.progress < ACT.flat ? 0 : st.progress < ACT.code ? 1 : 2),
        },
      });
      // act 1 + 2: the line draws, beats, then goes flat
      tl.to(path, { strokeDashoffset: 0, duration: ACT.code - 0.02 }, 0.02);
      tl.to(
        head,
        {
          t: 1,
          duration: ACT.code - 0.02,
          onUpdate: () => {
            const pt = path.getPointAtLength(len * head.t);
            dot.current?.setAttribute('cx', String(pt.x));
            dot.current?.setAttribute('cy', String(pt.y));
            dot.current?.setAttribute('opacity', head.t > 0.002 && head.t < 0.998 ? '1' : '0');
          },
        },
        0.02
      );
      // the moment it goes flat: a red alarm wash over the monitor
      tl.fromTo(alarm.current, { opacity: 0 }, { opacity: 0.14, duration: 0.05 }, ACT.flat - 0.02).to(alarm.current, { opacity: 0, duration: 0.08 }, ACT.flat + 0.04);
      // act 3: code types itself onto the flat line
      tl.to(
        typed,
        {
          n: FULL.length,
          duration: ACT.hold - ACT.code,
          onUpdate: () => {
            if (term.current) term.current.textContent = FULL.slice(0, Math.round(typed.n));
          },
        },
        ACT.code
      );
      tl.fromTo('.hb-term', { opacity: 0 }, { opacity: 1, duration: 0.02 }, ACT.code);
      // hold the last frame so it can be read
      tl.to({}, { duration: 1 - ACT.hold });
    },
    { scope: root, dependencies: [desktop] }
  );

  return (
    <section ref={root} id="origin" className="relative bg-ink text-[#EDEDEA] overflow-hidden">
      <div className={`${desktop ? 'h-[100svh]' : ''}`}>
        <div className="mx-auto flex h-full max-w-[1240px] flex-col justify-center px-6 sm:px-10 py-24 lg:py-10">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <Kicker n="01">HEARTBEAT</Kicker>
            <div className="flex gap-10 font-mono-label text-[11px] tracking-[0.18em]">
              <div>
                <div className="text-[#EDEDEA]/40">{ph.label}</div>
                <div className={`mt-1 text-lg ${phase === 1 ? 'text-[#EDEDEA]/40' : 'text-[#FF3B2F]'} ${phase === 0 && desktop ? 'heartbeat-pulse' : ''}`}>{ph.hr}</div>
              </div>
              <div>
                <div className="text-[#EDEDEA]/40">PLAN</div>
                <div className="mt-1 text-lg">{ph.plan}</div>
              </div>
            </div>
          </div>

          <div className="relative mt-8">
            <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full max-h-[38svh] overflow-visible" preserveAspectRatio="xMinYMid meet" aria-hidden="true">
              <defs>
                <pattern id="ecg-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M40 0 L0 0 0 40" fill="none" stroke="#EDEDEA" strokeOpacity="0.06" />
                </pattern>
                <filter id="ecg-glow" x="-20%" y="-50%" width="140%" height="200%">
                  <feGaussianBlur stdDeviation="4" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <rect width={W} height={H} fill="url(#ecg-grid)" />
              <rect ref={alarm} width={W} height={H} fill="#FF3B2F" opacity="0" />
              <path d={d} fill="none" stroke="#EDEDEA" strokeOpacity="0.07" strokeWidth="2" />
              <path ref={line} d={d} fill="none" stroke="#FF3B2F" strokeWidth="3" strokeLinejoin="round" filter="url(#ecg-glow)" />
              <circle ref={dot} r="6" cx="0" cy={BASE} fill="#FFB3A8" filter="url(#ecg-glow)" opacity="0" />
            </svg>
            {desktop && (
              <pre
                className="hb-term absolute font-mono-label text-[13px] leading-[1.7] text-[#EDEDEA] whitespace-pre"
                style={{ left: `calc(${(FLAT_END / W) * 100}% + 14px)`, top: `${(BASE / H) * 100}%`, transform: 'translateY(-1.1em)', opacity: reducedMotion() ? 1 : 0 }}
              >
                <span ref={term}>{reducedMotion() ? FULL : ''}</span>
                <span className="caret-blink ml-px inline-block h-[1.05em] w-[0.55em] translate-y-[0.18em] bg-[#FF3B2F]" />
              </pre>
            )}
          </div>
          {!desktop && (
            <pre className="mt-6 font-mono-label text-[12px] leading-[1.7] text-[#EDEDEA] whitespace-pre">
              {FULL}
              <span className="caret-blink ml-px inline-block h-[1.05em] w-[0.55em] translate-y-[0.18em] bg-[#FF3B2F]" />
            </pre>
          )}

          {desktop ? (
            <div key={phase} className="mt-6 xl:mt-10 max-w-[680px]" aria-live="polite">
              <SplitReveal as="h2" style="rise" className="font-display font-extrabold tracking-[-0.045em] leading-[0.95] text-[clamp(2.4rem,5vw,4.6rem)]" immediate>
                {ph.t}
              </SplitReveal>
              <p className="mt-4 text-[17px] leading-relaxed text-[#EDEDEA]/60 heartbeat-in" style={{ animationDelay: '.25s' }}>
                {ph.s}
              </p>
            </div>
          ) : (
            <div className="mt-12 space-y-8">
              {PHASES.map((x) => (
                <div key={x.t}>
                  <SplitReveal as="h2" style="rise" className="font-display font-extrabold tracking-[-0.04em] leading-[0.95] text-[2.2rem]">
                    {x.t}
                  </SplitReveal>
                  <p className="mt-2 text-[16px] leading-relaxed text-[#EDEDEA]/60">{x.s}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
