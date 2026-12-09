import React, { useRef } from 'react';
import { PORTFOLIO_CONTENT } from '../content';
import { Kicker, seg, useMediaQuery, usePinProgress } from './motion';
import { link } from '../work/router';

const BEATS = [
  { at: 0.0, label: 'HOUR 00', t: 'Problem drops.', s: 'Read it twice. Find the real user. Cut the scope to what can ship.' },
  { at: 0.22, label: 'HOUR 06', t: 'Split the team.', s: 'Four people, four lanes. Everyone knows what “done” means tonight.' },
  { at: 0.48, label: 'HOUR 30', t: 'Something breaks.', s: 'It always does. Keep the demo path working, cut the rest.' },
  { at: 0.74, label: 'HOUR 47', t: 'Pitch the story.', s: 'Judges remember a problem and a number, not a feature list.' },
];

/** 05 · A 48-hour hackathon countdown driven by scroll, ending on the wins. */
export const FortyEight: React.FC = () => {
  const trackRef = useRef<HTMLElement>(null);
  const p = usePinProgress(trackRef);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const wins = PORTFOLIO_CONTENT.arena.trophies;

  const clock = desktop ? seg(p, 0.02, 0.72) : 1;
  const left = Math.round(48 * 3600 * (1 - clock));
  const hh = String(Math.floor(left / 3600)).padStart(2, '0');
  const mm = String(Math.floor((left % 3600) / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  const done = left === 0;
  const beat = [...BEATS].reverse().find((b) => clock >= b.at) ?? BEATS[0];
  const winsIn = desktop ? seg(p, 0.74, 0.96) : 1;

  return (
    <section ref={trackRef} id="hackathons" className="relative bg-[#E82C20] text-[#FFFFFF]" style={{ height: desktop ? '320svh' : 'auto' }}>
      <div className={`${desktop ? 'sticky top-0 h-[100svh]' : ''} overflow-hidden`}>
        <div className="mx-auto flex h-full max-w-[1240px] flex-col justify-center px-6 sm:px-10 py-24 lg:py-0">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-3 font-mono-label text-[11px] tracking-[0.28em] text-[#FFFFFF]/70">
              <span>05</span>
              <span className="h-px w-8 bg-[#FFFFFF]/40" />
              <span>48 HOURS · TEAM LEAD</span>
            </p>
            <span className="font-mono-label text-[11px] tracking-[0.2em] text-[#FFFFFF]/70">{done ? 'SUBMITTED ✓' : beat.label}</span>
          </div>

          <div
            className="mt-6 font-mono-label font-bold tracking-[-0.04em] leading-none tabular-nums text-[clamp(4.5rem,17vw,16rem)]"
            style={{ opacity: desktop ? 1 - winsIn * 0.85 : 1 }}
            aria-label={`${hh} hours ${mm} minutes ${ss} seconds left`}
          >
            {hh}:{mm}:<span className="text-[#FFFFFF]/55">{ss}</span>
          </div>

          <div className="relative mt-6 min-h-[160px]">
            {desktop ? (
              <div key={beat.label} className="heartbeat-in max-w-[620px]" style={{ opacity: 1 - winsIn }}>
                <h2 className="font-display font-extrabold tracking-[-0.04em] leading-[0.95] text-[clamp(2rem,4vw,3.6rem)]">{beat.t}</h2>
                <p className="mt-3 text-[17px] leading-relaxed text-[#FFFFFF]/80">{beat.s}</p>
              </div>
            ) : (
              <div className="space-y-6">
                {BEATS.map((b) => (
                  <div key={b.label}>
                    <div className="font-mono-label text-[11px] tracking-[0.2em] text-[#FFFFFF]/70">{b.label}</div>
                    <h2 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.03em]">{b.t}</h2>
                    <p className="mt-1 text-[#FFFFFF]/80">{b.s}</p>
                  </div>
                ))}
              </div>
            )}

            <div className={`${desktop ? 'absolute inset-0' : 'mt-14'} grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 content-start`} style={{ pointerEvents: winsIn > 0.5 || !desktop ? 'auto' : 'none' }}>
              <div className="sm:col-span-2 lg:col-span-4" style={{ opacity: winsIn }}>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <h2 className="font-display font-extrabold tracking-[-0.04em] leading-[0.95] text-[clamp(2rem,4vw,3.6rem)]">8+ times, the clock ran out on our side.</h2>
                  <a {...link('/hackathons')} className="inline-flex items-center gap-2 rounded-full bg-[#0E0E0F] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-black">
                    Climb the staircase →
                  </a>
                </div>
              </div>
              {wins.map((w, i) => {
                const on = Math.min(1, Math.max(0, winsIn * 1.6 - i * 0.08));
                return (
                  <div key={w.d} className="rounded-2xl bg-[#FFFFFF] p-4 text-[#0E0E0F]" style={{ opacity: on, transform: `translateY(${(1 - on) * 24}px) rotate(${(1 - on) * (i % 2 ? 4 : -4)}deg)` }}>
                    <div className="font-mono-label text-[10px] tracking-[0.18em] text-[#E82C20]">{w.t.toUpperCase()}</div>
                    <div className="mt-1.5 font-display font-bold leading-snug">{w.d}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export { Kicker };
