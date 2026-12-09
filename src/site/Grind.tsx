import React, { useMemo, useRef } from 'react';
import { Kicker, MaskLine, seg, useMediaQuery, usePinProgress, useSeen } from './motion';
import { link } from '../work/router';

const WEEKS = 53;
const CELLS = WEEKS * 7;
const TOTAL = 500;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SHADE = ['rgba(14,14,15,0.08)', 'rgba(232,44,32,0.28)', 'rgba(232,44,32,0.5)', 'rgba(232,44,32,0.75)', '#E82C20'];

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
}

/** 02 · A year of practice fills in one square at a time as you scroll. */
export const Grind: React.FC = () => {
  const trackRef = useRef<HTMLElement>(null);
  const p = usePinProgress(trackRef);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [headRef, seen] = useSeen<HTMLDivElement>(0.3);

  // Practice gets more frequent and heavier through the year.
  const { levels, cum } = useMemo(() => {
    const r = rng(2025);
    const lv: number[] = Array.from({ length: CELLS }, (_, i) => {
      const t = i / CELLS;
      if (r() > 0.3 + 0.6 * t) return 0;
      const v = r() * (0.55 + t);
      return v < 0.3 ? 1 : v < 0.65 ? 2 : v < 1 ? 3 : 4;
    });
    const c: number[] = [];
    lv.reduce((a, v, i) => (c[i] = a + v), 0);
    return { levels: lv, cum: c };
  }, []);

  const filled = desktop ? Math.floor(seg(p, 0.06, 0.86) * CELLS) : CELLS;
  const count = filled === 0 ? 0 : Math.round((cum[filled - 1] / cum[CELLS - 1]) * TOTAL);
  const day = new Date(2025, 0, 1 + Math.max(0, filled - 1));

  return (
    <section ref={trackRef} id="grind" className="relative bg-paper text-[#0E0E0F]" style={{ height: desktop ? '240svh' : 'auto' }}>
      <div className={`${desktop ? 'sticky top-0 h-[100svh]' : ''} overflow-hidden`}>
        <div className="mx-auto flex h-full max-w-[1240px] flex-col justify-center px-6 sm:px-10 py-24 lg:py-0">
          <div ref={headRef}>
            <Kicker n="02">THE GRIND</Kicker>
            <h2 className="mt-8 font-display font-extrabold tracking-[-0.045em] leading-[0.92] text-[clamp(2.6rem,5.6vw,5.2rem)]">
              <MaskLine on={seen}>500 problems.</MaskLine>
              <MaskLine on={seen} delay={120}>
                <span className="text-[#0E0E0F]/30">One square at a time.</span>
              </MaskLine>
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-3">
              <div className="font-display font-extrabold tracking-[-0.06em] leading-none text-[clamp(5rem,10vw,9rem)] tabular-nums">{count}</div>
              <div className="mt-2 font-mono-label text-[11px] tracking-[0.2em] text-[#80807C]">PROBLEMS SOLVED{desktop && filled < CELLS ? ` · ${day.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase()}` : ''}</div>
              <dl className="mt-8 space-y-2 font-mono-label text-[12px]">
                <div className="flex justify-between border-b border-[#0E0E0F]/12 pb-2"><dt className="text-[#80807C]">LeetCode</dt><dd className="font-semibold">350+</dd></div>
                <div className="flex justify-between border-b border-[#0E0E0F]/12 pb-2"><dt className="text-[#80807C]">Codeforces · CodeChef · AtCoder</dt><dd className="font-semibold">150+</dd></div>
                <div className="flex justify-between"><dt className="text-[#80807C]">ICPC Asia West</dt><dd className="font-semibold">Onsite</dd></div>
              </dl>
            </div>

            <div className="lg:col-span-9 overflow-x-auto pb-2">
              <div className="w-max">
                <div className="mb-2 flex justify-between font-mono-label text-[10px] text-[#80807C]">
                  {MONTHS.map((m) => (
                    <span key={m}>{m}</span>
                  ))}
                </div>
                <div className="grid grid-flow-col grid-rows-7 gap-[3px]" aria-label={`${count} problems solved`}>
                  {levels.map((lv, i) => {
                    const on = i < filled;
                    const head = i === filled - 1 && desktop && filled < CELLS;
                    return (
                      <span
                        key={i}
                        className="h-[11px] w-[11px] sm:h-[13px] sm:w-[13px] rounded-[3px]"
                        style={{
                          background: on ? SHADE[lv] : 'rgba(14,14,15,0.035)',
                          transition: 'background .25s',
                          boxShadow: head ? '0 0 0 2px #0E0E0F' : undefined,
                        }}
                      />
                    );
                  })}
                </div>
                <div className="mt-3 flex items-center justify-between gap-6 font-mono-label text-[10px] text-[#80807C]">
                  <span>Nobody gets good at hard problems by accident. I kept showing up.</span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    less {SHADE.map((c) => <span key={c} className="h-[10px] w-[10px] rounded-[2px]" style={{ background: c }} />)} more
                  </span>
                </div>
                <p className="mt-2 font-mono-label text-[9.5px] tracking-[0.12em] text-[#80807C]/70">DAILY PATTERN ILLUSTRATIVE · TOTALS REAL</p>
                <a {...link('/arena')} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0E0E0F] px-5 py-2.5 text-sm font-semibold text-[#EDEDEA] hover:bg-[#E82C20] transition-colors">
                  Enter the arena: beat my time →
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
