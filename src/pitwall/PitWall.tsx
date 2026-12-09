import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Pause, Play } from 'lucide-react';
import { PROJECTS, STATUS_LABEL, type Project } from '../work/projects';
import { link } from '../work/router';

/* /pitwall: live telemetry for my deployed systems, F1 timing-screen style.
   Every 15 s the visitor's browser pings each live app and records the
   response time as a "lap". Nothing is simulated: no URL, no lap. */

const LAP_MS = 15000;
const MAX_LAPS = 20;
const PURPLE = '#B04CFF'; // fastest lap overall
const GREEN = '#2BD96B'; // personal best
const YELLOW = '#F4D23C';

type Lap = { ms: number | null; at: number };

async function ping(url: string): Promise<number | null> {
  const t0 = performance.now();
  try {
    const ctl = new AbortController();
    const kill = window.setTimeout(() => ctl.abort(), 12000);
    await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctl.signal });
    window.clearTimeout(kill);
    return Math.round(performance.now() - t0);
  } catch {
    return null;
  }
}

const fmt = (ms: number | null | undefined) => (ms == null ? '—' : ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`);

const Spark: React.FC<{ laps: Lap[]; color: string }> = ({ laps, color }) => {
  const v = laps.map((l) => l.ms).filter((x): x is number => x != null);
  if (v.length < 2) return <div className="h-10" />;
  const hi = Math.max(...v) * 1.15;
  const pts = laps.map((l, i) => (l.ms == null ? null : `${(i / (MAX_LAPS - 1)) * 100},${100 - (l.ms / hi) * 100}`)).filter(Boolean).join(' ');
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-10 w-full" aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
};

export const PitWall: React.FC = () => {
  const live = PROJECTS.filter((p) => p.health);
  const garage = PROJECTS.filter((p) => !p.health);
  const [laps, setLaps] = useState<Record<string, Lap[]>>({});
  const [running, setRunning] = useState(true);
  const [next, setNext] = useState(0);
  const lapNo = useRef(0);

  useEffect(() => {
    document.title = 'Pit wall · Laukik Rathod';
  }, []);

  useEffect(() => {
    if (!running || !live.length) return;
    let stop = false;
    const lap = async () => {
      lapNo.current++;
      const res = await Promise.all(live.map(async (p) => [p.slug, await ping(p.health!)] as const));
      if (stop) return;
      setLaps((L) => {
        const out = { ...L };
        for (const [slug, ms] of res) out[slug] = [...(out[slug] ?? []), { ms, at: Date.now() }].slice(-MAX_LAPS);
        return out;
      });
      setNext(Date.now() + LAP_MS);
    };
    void lap();
    const id = window.setInterval(lap, LAP_MS);
    // pause while the tab is hidden so we don't ping for nobody
    const vis = () => document.hidden && setRunning(false);
    document.addEventListener('visibilitychange', vis);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((x) => x + 1), 500);
    return () => window.clearInterval(id);
  }, []);

  const best = (slug: string) => Math.min(...(laps[slug] ?? []).map((l) => l.ms ?? Infinity));
  const overall = Math.min(...live.map((p) => best(p.slug)));
  const order = [...live].sort((a, b) => (laps[a.slug]?.at(-1)?.ms ?? 1e9) - (laps[b.slug]?.at(-1)?.ms ?? 1e9));
  const secs = Math.max(0, Math.ceil((next - Date.now()) / 1000));

  const row = (p: Project, pos: number) => {
    const L = laps[p.slug] ?? [];
    const last = L.at(-1);
    const pb = best(p.slug);
    const ok = L.filter((l) => l.ms != null).length;
    const lastColor = last?.ms == null ? '#FF5A4A' : last.ms === overall ? PURPLE : last.ms === pb ? GREEN : YELLOW;
    return (
      <a
        key={p.slug}
        {...link(`/work/${p.slug}`)}
        className="grid grid-cols-[36px_1fr_auto] md:grid-cols-[44px_1.3fr_110px_110px_110px_1fr_90px] items-center gap-x-4 gap-y-2 border-b border-white/8 px-4 py-4 hover:bg-white/[0.03] transition-colors"
      >
        <span className="font-display text-2xl font-extrabold tabular-nums">{pos}</span>
        <span className="flex items-center gap-3 min-w-0">
          <span className="h-8 w-1.5 rounded-full shrink-0" style={{ background: p.accent }} />
          <span className="min-w-0">
            <span className="block font-display text-[18px] font-extrabold truncate">{p.name.toUpperCase()}</span>
            <span className="block font-mono-label text-[10.5px] text-white/45 truncate">{p.host}</span>
          </span>
        </span>
        <span className="font-mono-label text-[15px] font-semibold tabular-nums text-right md:text-left" style={{ color: last ? lastColor : 'rgba(255,255,255,.4)' }}>
          {last ? (last.ms == null ? 'NO ANSWER' : fmt(last.ms)) : 'OUT LAP…'}
        </span>
        <span className="hidden md:block font-mono-label text-[15px] tabular-nums" style={{ color: Number.isFinite(pb) ? (pb === overall ? PURPLE : GREEN) : undefined }}>
          {Number.isFinite(pb) ? fmt(pb) : '—'}
        </span>
        <span className="hidden md:block font-mono-label text-[15px] tabular-nums text-white/70">
          {ok}/{L.length}
        </span>
        <span className="hidden md:block">
          <Spark laps={L} color={p.accent} />
        </span>
        <span className="hidden md:inline-flex justify-start">
          <ArrowUpRight className="h-4 w-4 text-white/35" />
        </span>
      </a>
    );
  };

  return (
    <div className="min-h-screen bg-[#0B0C10] text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0C10]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 sm:px-10 py-3.5">
          <a {...link('/work')} className="inline-flex items-center gap-2 text-sm text-white/70 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> Build room
          </a>
          <span className="font-mono-label text-[10.5px] tracking-[0.24em] text-white/45">PIT WALL · ピット</span>
        </div>
      </header>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pt-16 sm:pt-24 pb-10">
        <p className="font-mono-label text-[11px] tracking-[0.28em]" style={{ color: '#FF1E3C' }}>
          LIVE TIMING · FROM YOUR BROWSER
        </p>
        <h1 className="mt-5 font-display font-extrabold tracking-[-0.05em] leading-[0.9] text-[clamp(2.8rem,7.5vw,6.5rem)]">
          Every system, on track.
        </h1>
        <p className="mt-6 max-w-[640px] text-[17px] leading-relaxed text-white/60">
          Every {LAP_MS / 1000} seconds your browser pings each live app and records how long it takes to answer. That’s a lap. Purple is the fastest lap of the session, green is a system’s own best.
          Sleeping hosts are slow on lap 1 and fast after, because this page just woke them.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold cursor-pointer"
            style={{ background: running ? 'rgba(255,255,255,.1)' : '#FF1E3C' }}
          >
            {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" fill="currentColor" />}
            {running ? 'Pause session' : 'Resume session'}
          </button>
          <span className="font-mono-label text-[12px] text-white/55" aria-live="polite">
            {running ? (next ? `LAP ${lapNo.current} · NEXT IN ${secs}s` : 'OUT LAP…') : 'SESSION PAUSED'}
          </span>
          <span className="ml-auto flex gap-4 font-mono-label text-[10.5px] text-white/55">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: PURPLE }} /> fastest</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: GREEN }} /> personal best</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: YELLOW }} /> slower</span>
          </span>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pb-12">
        <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#111319]">
          <div className="hidden md:grid grid-cols-[44px_1.3fr_110px_110px_110px_1fr_90px] gap-x-4 border-b border-white/10 px-4 py-3 font-mono-label text-[10px] tracking-[0.2em] text-white/40">
            <span>POS</span>
            <span>SYSTEM</span>
            <span>LAST LAP</span>
            <span>BEST</span>
            <span>ANSWERED</span>
            <span>LAP HISTORY</span>
            <span />
          </div>
          {order.length ? order.map((p, i) => row(p, i + 1)) : <p className="p-6 text-white/55">No live systems yet.</p>}
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pb-24">
        <p className="font-mono-label text-[11px] tracking-[0.24em] text-white/45">IN THE GARAGE · NOT ON TRACK RIGHT NOW</p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {garage.map((p) => (
            <a key={p.slug} {...link(`/work/${p.slug}`)} className="rounded-2xl border border-white/10 p-4 hover:border-white/30 transition-colors">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.accent }} />
                <span className="font-display font-extrabold">{p.name}</span>
              </span>
              <span className="mt-1 block font-mono-label text-[10.5px] text-white/45">{STATUS_LABEL[p.status]}</span>
            </a>
          ))}
        </div>
        <p className="mt-6 font-mono-label text-[10.5px] tracking-[0.12em] text-white/35">Times include your own network. A request that resolves means the server answered; the page content isn’t read.</p>
      </section>
    </div>
  );
};
