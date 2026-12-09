import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { NEEDS, PROJECTS, STATUS_LABEL, type Project } from './projects';
import { link, navigate } from './router';
import { useHealth, type Ping } from './useHealth';
import { Flight } from './flight/Flight';
import { ROSTER } from './flight/roster';
import { DriftClouds, skyVars, useRider } from './sky';
import { useSeen } from '../site/motion';
import { scrollToTarget } from '../site/fx/engine';

// Rings in the flight: only projects with a real write-up.
const FLIGHT_PROJECTS = PROJECTS.filter((p) => p.voice);

const Status: React.FC<{ p?: Ping; status: Project['status'] }> = ({ p, status }) => {
  const s = p?.state;
  const color = s === 'up' ? 'var(--ok)' : s === 'waking' || s === 'checking' ? 'var(--warn)' : s === 'down' ? '#E5484D' : 'var(--faint)';
  const label = s === 'up' ? `Live · ${p?.ms} ms` : s === 'waking' ? 'Waking up…' : s === 'checking' ? 'Checking…' : s === 'down' ? 'No answer' : STATUS_LABEL[status].toLowerCase().replace(/^./, (c) => c.toUpperCase());
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium" style={{ color }}>
      <span className={`h-1.5 w-1.5 rounded-full ${s === 'checking' || s === 'waking' ? 'receipt-led' : ''}`} style={{ background: color }} />
      {label}
    </span>
  );
};

/** Keyword hits against each need's vocabulary. */
function matchNeed(q: string) {
  const t = q.toLowerCase();
  let best = NEEDS[0];
  let score = 0;
  NEEDS.forEach((n) => {
    const s = n.words.reduce((a, w) => a + (t.includes(w) ? 1 : 0), 0);
    if (s > score) {
      score = s;
      best = n;
    }
  });
  return score > 0 ? best : null;
}

/** A project tile that tilts toward the pointer and lights up where you hover. */
const Tile: React.FC<{ p: Project; ping?: Ping; dim: boolean; i: number; big?: boolean }> = ({ p, ping, dim, i, big }) => {
  const ref = useRef<HTMLAnchorElement>(null);
  const [seenRef, seen] = useSeen<HTMLDivElement>(0.15);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--gx', `${x * 100}%`);
    el.style.setProperty('--gy', `${y * 100}%`);
    el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 5}deg) rotateY(${(x - 0.5) * 7}deg) translateY(-3px)`;
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = '';
  };
  const shot = p.shots.find((s) => !s.src.endsWith('.svg') && !s.src.includes('logo'));
  return (
    <div ref={seenRef} className={big ? 'md:col-span-2' : ''} style={{ opacity: seen ? 1 : 0, transform: seen ? 'none' : 'translateY(24px)', transition: `opacity .7s ${i * 0.05}s, transform .8s ${i * 0.05}s cubic-bezier(.2,.7,.2,1)` }}>
      <a
        ref={ref}
        {...link(`/work/${p.slug}`)}
        onPointerMove={move}
        onPointerLeave={leave}
        className="sky-tile sky-card group flex h-full flex-col overflow-hidden"
        style={{ ['--a' as string]: p.accent, opacity: dim ? 0.32 : 1 }}
      >
        {shot && (
          <div className={`relative overflow-hidden ${big ? 'aspect-[21/9]' : 'aspect-[16/9]'}`}>
            <img src={shot.src} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
            <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, var(--card-solid), transparent 60%)', opacity: 0.55 }} />
          </div>
        )}
        <div className="flex flex-1 flex-col p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono-label text-[11px] tracking-[0.18em]" style={{ color: p.accent }}>
              {p.code}
            </span>
            <Status p={ping} status={p.status} />
          </div>
          <h3 className="mt-3 font-display text-[26px] font-extrabold tracking-[-0.03em] leading-tight">{p.name}</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed sky-muted">{p.oneLine}</p>
          <div className="mt-auto pt-5 flex items-end justify-between gap-3">
            {p.after.v !== '—' ? (
              <p className="font-mono-label text-[12px]">
                <span className="sky-faint">{p.before.v}</span> <span className="sky-faint">→</span> <b style={{ color: p.accent }}>{p.after.v}</b>
              </p>
            ) : (
              <span />
            )}
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full sky-ghost transition-transform group-hover:rotate-45">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>
        </div>
      </a>
    </div>
  );
};

/** /work: the flight, then every system in the sky of the bird you chose. */
export const BuildRoom: React.FC = () => {
  const rider = useRider();
  const me = ROSTER.find((r) => r.el === rider) ?? ROSTER[0];
  const [q, setQ] = useState('');
  const [need, setNeed] = useState<(typeof NEEDS)[number] | null>(null);
  const [miss, setMiss] = useState(false);
  const health = useHealth(Object.fromEntries(PROJECTS.map((p) => [p.slug, p.health])));
  const [headRef, headSeen] = useSeen<HTMLDivElement>(0.3);

  useEffect(() => {
    document.title = 'Build room · Laukik Rathod';
  }, []);

  const pick = (n: (typeof NEEDS)[number] | null) => {
    setMiss(false);
    setNeed(n);
  };
  const ask = () => {
    const n = matchNeed(q);
    if (n) pick(n);
    else {
      setNeed(null);
      setMiss(q.trim().length > 0);
    }
  };
  const fits = useMemo(() => (need ? new Set(PROJECTS.filter((p) => p.problems.some((x) => need.tags.includes(x))).map((p) => p.slug)) : null), [need]);
  const ordered = useMemo(() => (fits ? [...PROJECTS].sort((a, b) => Number(fits.has(b.slug)) - Number(fits.has(a.slug))) : PROJECTS), [fits]);
  const live = PROJECTS.filter((p) => health[p.slug]?.state === 'up').length;

  return (
    <div className="sky-page min-h-screen" style={skyVars(rider)}>
      <Flight projects={FLIGHT_PROJECTS} onSkip={() => scrollToTarget('#room')} />

      <section id="room" className="relative overflow-hidden">
        <DriftClouds el={rider} />
        <div ref={headRef} className="relative mx-auto max-w-[1240px] px-5 sm:px-10 pt-24 sm:pt-32 pb-10">
          <p className="font-mono-label text-[11px] tracking-[0.26em]" style={{ color: 'var(--glow)' }}>
            BUILD ROOM · 工房 · <span className="font-jp">{me.kanji}</span> {me.name.toUpperCase()}
          </p>
          <h2
            className="mt-4 max-w-[900px] font-display font-extrabold tracking-[-0.045em] leading-[0.95] text-[clamp(2.6rem,6.5vw,5.6rem)]"
            style={{ opacity: headSeen ? 1 : 0, transform: headSeen ? 'none' : 'translateY(20px)', transition: 'opacity .8s, transform .9s cubic-bezier(.2,.7,.2,1)' }}
          >
            Nine systems. Bring me a problem.
          </h2>
          <p className="mt-5 max-w-[620px] text-[17px] leading-relaxed sky-muted">
            Type what you need, or pick one below. The systems that fit come to the front. Status is checked from your browser right now: {live} live.{' '}
            <a {...link('/pitwall')} className="underline underline-offset-4 font-semibold" style={{ color: 'var(--ink)' }}>
              Watch live timing →
            </a>
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
            className="mt-9 flex max-w-[760px] gap-2"
          >
            <label className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 sky-faint" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. “our support emails pile up”"
                aria-label="Describe your problem"
                className="sky-input w-full rounded-2xl py-4 pl-13 pr-4 text-[16px]"
                style={{ paddingLeft: 52 }}
              />
            </label>
            <button type="submit" className="sky-btn rounded-2xl px-6 font-semibold cursor-pointer">
              Find
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            {NEEDS.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  if (need?.id === n.id) {
                    pick(null);
                    setQ('');
                  } else {
                    setQ(n.label);
                    pick(n);
                  }
                }}
                className="rounded-full px-4 py-2 text-[13.5px] transition-all cursor-pointer"
                style={need?.id === n.id ? { background: 'var(--ink)', color: 'var(--sky-b)' } : { border: '1px solid var(--line)', background: 'var(--card)' }}
              >
                {n.label}
              </button>
            ))}
          </div>

          <div className="mt-5 min-h-[28px] text-[14px]" aria-live="polite">
            {need && fits && (
              <span className="inline-flex items-center gap-2 sky-muted">
                <b style={{ color: 'var(--ink)' }}>{fits.size} systems</b> fit “{need.label.toLowerCase()}”.
                <button type="button" onClick={() => { pick(null); setQ(''); }} className="inline-flex items-center gap-1 underline underline-offset-4 cursor-pointer">
                  <X className="h-3.5 w-3.5" /> Clear
                </button>
              </span>
            )}
            {miss && <span className="sky-muted">I couldn’t match that. Try one of the options above, or browse everything below.</span>}
          </div>
        </div>

        <div className="relative mx-auto max-w-[1240px] px-5 sm:px-10 pb-24">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {ordered.map((p, i) => (
              <Tile key={p.slug} p={p} ping={health[p.slug]} i={i} dim={!!fits && !fits.has(p.slug)} big={!fits && i === 0} />
            ))}
          </div>

          <div className="mt-16 sky-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 p-7 sm:p-9">
            <div>
              <p className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em]">Need something built?</p>
              <p className="mt-1 sky-muted">I take a project from the problem to a live deployment.</p>
            </div>
            <button type="button" onClick={() => navigate('/#contact')} className="sky-btn inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold cursor-pointer">
              Let’s talk <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
