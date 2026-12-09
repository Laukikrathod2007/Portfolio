import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, User, Users } from 'lucide-react';
import { link } from '../work/router';
import { MaskLine, useSeen } from '../site/motion';
import { EVENTS, RANK, RESULT_STYLE, type Event } from './events';

/* /hackathons: a staircase. Every event is a step, in the order it
   happened. The higher the result, the taller the step. */

const RED = '#FF3B2F';
type Filter = 'all' | 'won' | 'solo' | 'team';

const FILTERS: { id: Filter; label: string; test: (e: Event) => boolean }[] = [
  { id: 'all', label: 'Everything', test: () => true },
  { id: 'won', label: 'Wins and podiums', test: (e) => e.result === 'winner' || e.result === 'podium' },
  { id: 'team', label: 'With a team', test: (e) => !e.solo },
  { id: 'solo', label: 'Solo', test: (e) => !!e.solo },
];

export const Hackathons: React.FC = () => {
  const [heroRef, seen] = useSeen<HTMLDivElement>(0.2);
  const [stairRef, stairSeen] = useSeen<HTMLDivElement>(0.2);
  const [filter, setFilter] = useState<Filter>('all');
  const [sel, setSel] = useState(EVENTS.length - 1);
  const test = FILTERS.find((f) => f.id === filter)!.test;

  useEffect(() => {
    document.title = 'Hackathons · Laukik Rathod';
  }, []);

  const counts = useMemo(
    () => ({
      events: EVENTS.length,
      wins: EVENTS.filter((e) => e.result === 'winner').length,
      podium: EVENTS.filter((e) => e.result === 'podium').length,
      solo: EVENTS.filter((e) => e.solo && e.result === 'winner').length,
    }),
    []
  );
  const e = EVENTS[sel];
  const st = RESULT_STYLE[e.result];

  return (
    <div className="min-h-screen bg-ink text-[#EDEDEA]">
      <header className="sticky top-0 z-40 border-b border-[#EDEDEA]/10 bg-[#0E0E0F]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 sm:px-10 py-3.5">
          <a {...link('/#journey')} className="inline-flex items-center gap-2 text-sm text-[#EDEDEA]/70 hover:text-[#EDEDEA]">
            <ArrowLeft className="h-4 w-4" /> Laukik Rathod
          </a>
          <span className="font-mono-label text-[10.5px] tracking-[0.24em] text-[#EDEDEA]/45">HACKATHONS · 大会</span>
        </div>
      </header>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pt-20 sm:pt-28 pb-12">
        <div ref={heroRef}>
          <p className="font-mono-label text-[11px] tracking-[0.28em]" style={{ color: RED }}>
            THE STAIRCASE · AUG 2025 → NOW
          </p>
          <h1 className="mt-6 font-display font-extrabold tracking-[-0.05em] leading-[0.9] text-[clamp(3rem,8vw,7rem)]">
            <MaskLine on={seen}>Top 10 the first time.</MaskLine>
            <MaskLine on={seen} delay={120}>
              <span style={{ color: '#E0A43C' }}>Then I kept climbing.</span>
            </MaskLine>
          </h1>
          <p className="mt-8 max-w-[620px] text-[18px] leading-relaxed text-[#EDEDEA]/65">
            My first hackathon was Techneeti, in August 2025, in the first semester of my second year. Every step after it is below, in order. Tap a step to read it.
          </p>
        </div>

        <dl className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-8">
          {[
            [counts.events, 'events on the staircase'],
            [counts.wins, 'wins'],
            [counts.podium, 'podium finish'],
            [counts.solo, 'won on my own'],
          ].map(([v, l]) => (
            <div key={l as string} className="border-t border-[#EDEDEA]/12 pt-4">
              <dt className="sr-only">{l}</dt>
              <dd className="font-display text-[clamp(2.4rem,5vw,4rem)] font-extrabold leading-none tracking-[-0.04em] tabular-nums">{v}</dd>
              <p className="mt-2 font-mono-label text-[10.5px] tracking-[0.18em] text-[#EDEDEA]/50">{(l as string).toUpperCase()}</p>
            </div>
          ))}
        </dl>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pb-24">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
              className="rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors cursor-pointer"
              style={filter === f.id ? { background: '#EDEDEA', color: '#0E0E0F' } : { border: '1px solid rgba(237,237,234,.16)', color: 'rgba(237,237,234,.8)' }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* the staircase */}
          <div ref={stairRef} className="lg:col-span-8 overflow-x-auto rounded-3xl border border-[#EDEDEA]/10 bg-[#100F0C] p-5 sm:p-7">
            <div className="flex min-w-[640px] items-end gap-2 h-[340px]">
              {EVENTS.map((ev, i) => {
                const s = RESULT_STYLE[ev.result];
                const on = test(ev);
                const h = 22 + RANK[ev.result] * 17 + (i / (EVENTS.length - 1)) * 8;
                const active = i === sel;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSel(i)}
                    aria-pressed={active}
                    aria-label={`${ev.name}: ${ev.label}`}
                    className="group relative flex flex-1 flex-col items-center justify-end h-full cursor-pointer"
                    style={{ opacity: on ? 1 : 0.18, transition: 'opacity .35s' }}
                  >
                    <span className="mb-2 font-mono-label text-[9.5px] tracking-[0.1em] text-[#EDEDEA]/55 text-center leading-tight min-h-[2.4em]" style={{ color: active ? '#EDEDEA' : undefined }}>
                      {ev.name.replace(' Hackathon', '').replace(' 2025', '').replace(' 2026', '')}
                    </span>
                    <span
                      className="relative w-full rounded-t-xl"
                      style={{
                        height: stairSeen ? `${h}%` : '0%',
                        background: active ? s.c : `linear-gradient(${s.c}cc, ${s.c}44)`,
                        boxShadow: active ? `0 0 0 3px #EDEDEA, 0 20px 50px -20px ${s.c}` : 'none',
                        transition: `height .9s ${i * 0.07}s cubic-bezier(.2,.8,.2,1), box-shadow .25s`,
                      }}
                    >
                      <span className="absolute left-1/2 top-2 -translate-x-1/2">{ev.solo ? <User className="h-3.5 w-3.5 text-black/50" /> : <Users className="h-3.5 w-3.5 text-black/50" />}</span>
                      {ev.result === 'winner' && <span className="absolute -top-7 left-1/2 -translate-x-1/2 text-[18px]">🏆</span>}
                    </span>
                    <span className="mt-2 font-mono-label text-[10px] text-[#EDEDEA]/35">{String(i + 1).padStart(2, '0')}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-[#EDEDEA]/10 pt-4 font-mono-label text-[10.5px] text-[#EDEDEA]/55">
              {(['winner', 'podium', 'regional', 'qualified', 'top10'] as const).map((r) => (
                <span key={r} className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: RESULT_STYLE[r].c }} />
                  {RESULT_STYLE[r].name}
                </span>
              ))}
              <span className="inline-flex items-center gap-1.5"><Users className="h-3 w-3" /> team</span>
              <span className="inline-flex items-center gap-1.5"><User className="h-3 w-3" /> solo</span>
            </div>
          </div>

          {/* the selected step */}
          <div className="lg:col-span-4">
            <div key={e.id} className="kiosk-step rounded-3xl border border-[#EDEDEA]/10 bg-[#141210] p-7 lg:sticky lg:top-24" style={{ borderTop: `4px solid ${st.c}` }}>
              <p className="font-mono-label text-[10.5px] tracking-[0.2em] text-[#EDEDEA]/45">
                STEP {String(sel + 1).padStart(2, '0')}
                {e.when && ` · ${e.when.toUpperCase()}`}
              </p>
              <h2 className="mt-3 font-display text-[32px] font-extrabold leading-[1.02] tracking-[-0.03em]">{e.name}</h2>
              <p className="mt-3 inline-flex items-center gap-2 rounded-lg px-3 py-1.5 font-mono-label text-[13px] font-semibold" style={{ background: `${st.c}26`, color: st.c }}>
                {e.result === 'winner' && '🏆 '}
                {e.label}
              </p>
              <dl className="mt-5 space-y-2 text-[14px]">
                {(e.solo || e.team) && (
                  <div className="flex justify-between gap-4 border-b border-[#EDEDEA]/8 pb-2">
                    <dt className="text-[#EDEDEA]/45">Team</dt>
                    <dd className="text-right">{e.solo ? 'Solo' : e.team}</dd>
                  </div>
                )}
                {e.role && (
                  <div className="flex justify-between gap-4 border-b border-[#EDEDEA]/8 pb-2">
                    <dt className="text-[#EDEDEA]/45">My role</dt>
                    <dd className="text-right">{e.role}</dd>
                  </div>
                )}
              </dl>
              {e.built && <p className="mt-5 text-[15.5px] leading-relaxed text-[#EDEDEA]/75">{e.built}</p>}
              {e.lesson && <p className="mt-4 border-l-2 pl-4 text-[15px] italic leading-relaxed text-[#EDEDEA]/60" style={{ borderColor: st.c }}>{e.lesson}</p>}
              {e.project && (
                <a {...link(`/work/${e.project}`)} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#EDEDEA] px-5 py-2.5 text-sm font-semibold text-[#0E0E0F]">
                  See the project <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
              <div className="mt-6 flex gap-2">
                <button type="button" disabled={sel === 0} onClick={() => setSel((x) => x - 1)} className="flex-1 rounded-xl border border-[#EDEDEA]/12 py-2.5 text-sm disabled:opacity-30 cursor-pointer">
                  ← Earlier
                </button>
                <button type="button" disabled={sel === EVENTS.length - 1} onClick={() => setSel((x) => x + 1)} className="flex-1 rounded-xl border border-[#EDEDEA]/12 py-2.5 text-sm disabled:opacity-30 cursor-pointer">
                  Later →
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pb-24">
        <a {...link('/arena')} className="group flex items-center justify-between gap-6 rounded-3xl border border-[#EDEDEA]/10 p-8 hover:border-[#EDEDEA]/30 transition-colors">
          <div>
            <p className="font-mono-label text-[10.5px] tracking-[0.22em] text-[#EDEDEA]/45">NEXT · 次</p>
            <p className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">Competitive programming: the arena</p>
          </div>
          <ArrowUpRight className="h-8 w-8 text-[#EDEDEA]/40 group-hover:text-[#EDEDEA] group-hover:rotate-45 transition-all" />
        </a>
      </section>
    </div>
  );
};
