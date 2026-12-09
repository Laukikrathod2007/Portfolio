import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Play, RotateCcw, Timer } from 'lucide-react';
import { link } from '../work/router';
import { Kicker, MaskLine, useSeen } from '../site/motion';
import { HANDLES, KNOWN } from './handles';
import { useStats } from './useStats';
import { CHALLENGES, run, type Challenge, type RunResult } from './challenge';

/* /arena: the competitive side. Live judge stats, the ICPC run, and a
   problem the visitor can solve right here against the clock. */

const RED = '#FF3B2F';

const Stat: React.FC<{ v: React.ReactNode; l: string; live?: boolean }> = ({ v, l, live }) => (
  <div className="border-t border-[#EDEDEA]/12 pt-4">
    <div className="font-display text-[clamp(2.2rem,4.5vw,3.6rem)] font-extrabold tracking-[-0.04em] leading-none tabular-nums">{v}</div>
    <div className="mt-2 flex items-center gap-2 font-mono-label text-[10.5px] tracking-[0.18em] text-[#EDEDEA]/50">
      {live && <span className="h-1.5 w-1.5 rounded-full bg-[#5BE08A] receipt-led" />}
      {l}
    </div>
  </div>
);

/** Codeforces rating over time, drawn as a line. */
const RatingLine: React.FC<{ h: { t: number; r: number }[] }> = ({ h }) => {
  if (h.length < 2) return null;
  const t0 = h[0].t;
  const t1 = h[h.length - 1].t;
  const lo = Math.min(...h.map((x) => x.r)) - 50;
  const hi = Math.max(...h.map((x) => x.r)) + 50;
  const pts = h.map((x) => `${((x.t - t0) / (t1 - t0 || 1)) * 100},${100 - ((x.r - lo) / (hi - lo)) * 100}`).join(' ');
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-28 w-full" aria-label="Codeforces rating history">
      <polyline points={pts} fill="none" stroke={RED} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
};

/** Blue Lock-style ego ranking card. The numbers are real; the card is the style. */
const EgoCard: React.FC<{ solved: number; on: boolean }> = ({ solved, on }) => (
  <div
    className="relative overflow-hidden rounded-[28px] p-7 sm:p-9"
    style={{
      background: 'linear-gradient(145deg, #13141B, #0A0A0E)',
      border: '1px solid rgba(237,237,234,.12)',
      boxShadow: on ? `0 40px 120px -40px ${RED}` : 'none',
      transform: on ? 'none' : 'translateY(30px) rotate(-2deg)',
      opacity: on ? 1 : 0,
      transition: 'all 1.1s cubic-bezier(.2,.8,.15,1)',
    }}
  >
    <div aria-hidden="true" className="absolute -right-6 -top-10 font-display text-[220px] font-extrabold leading-none text-[#EDEDEA]/[0.04]">
      EGO
    </div>
    <p className="font-mono-label text-[10.5px] tracking-[0.3em] text-[#EDEDEA]/50">EGO RANKING · エゴ</p>
    <div className="mt-6 flex items-end gap-4">
      <span className="font-display text-[110px] font-extrabold leading-[0.8] tracking-[-0.06em]" style={{ color: RED }}>
        175
      </span>
      <span className="pb-2 font-mono-label text-[11px] leading-relaxed tracking-[0.16em] text-[#EDEDEA]/60">
        ICPC INDIA
        <br />
        PRELIMS RANK
      </span>
    </div>
    <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#EDEDEA]/10 pt-6">
      {[
        ['ROLE', 'Team lead'],
        ['SOLVED', `${solved}+`],
        ['TEAM', 'Midnight Ciphers'],
      ].map(([k, v]) => (
        <div key={k}>
          <div className="font-mono-label text-[9.5px] tracking-[0.24em] text-[#EDEDEA]/40">{k}</div>
          <div className="mt-1 font-display text-[15px] font-bold leading-tight">{v}</div>
        </div>
      ))}
    </div>
    <p className="mt-6 text-[14px] leading-relaxed text-[#EDEDEA]/55">Team lead. Qualified for the ICPC Asia West onsite regional.</p>
  </div>
);

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Solve a problem here, against the clock. Code runs in a sandboxed worker. */
const BeatMyTime: React.FC = () => {
  const [ci, setCi] = useState(0);
  const c: Challenge = CHALLENGES[ci];
  const [code, setCode] = useState(c.starter);
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [res, setRes] = useState<RunResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [best, setBest] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem('arena-best') || '{}');
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (start === null || done !== null) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [start, done]);

  const pick = (i: number) => {
    setCi(i);
    setCode(CHALLENGES[i].starter);
    setStart(null);
    setRes(null);
    setDone(null);
  };
  const elapsed = done ?? (start ? (now - start) / 1000 : 0);

  const submit = async () => {
    setBusy(true);
    const r = await run(code, c);
    setBusy(false);
    setRes(r);
    if (r.ok && start !== null && done === null) {
      const t = (Date.now() - start) / 1000;
      setDone(t);
      if (!best[c.id] || t < best[c.id]) {
        const b = { ...best, [c.id]: t };
        setBest(b);
        try {
          localStorage.setItem('arena-best', JSON.stringify(b));
        } catch {
          /* ignore */
        }
      }
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5">
        <div className="flex flex-wrap gap-2">
          {CHALLENGES.map((x, i) => (
            <button
              key={x.id}
              type="button"
              onClick={() => pick(i)}
              className="rounded-full px-4 py-2 text-[13.5px] font-semibold transition-colors cursor-pointer"
              style={i === ci ? { background: '#EDEDEA', color: '#0C0B09' } : { border: '1px solid rgba(237,237,234,.16)', color: 'rgba(237,237,234,.8)' }}
            >
              {x.title}
              <span className="ml-2 font-mono-label text-[10px] opacity-60">{x.level.toUpperCase()}</span>
            </button>
          ))}
        </div>
        <h3 className="mt-7 font-display text-3xl font-extrabold tracking-[-0.03em]">{c.title}</h3>
        <p className="mt-3 text-[16px] leading-relaxed text-[#EDEDEA]/70">{c.story}</p>
        <div className="mt-5 space-y-2">
          {c.examples.map((e) => (
            <div key={e.in} className="rounded-xl bg-[#17150F] px-4 py-3 font-mono-label text-[12.5px] leading-relaxed">
              <div className="text-[#EDEDEA]/50">{e.in}</div>
              <div>→ {e.out}</div>
            </div>
          ))}
        </div>
        <p className="mt-4 font-mono-label text-[11px] text-[#EDEDEA]/40">Write {c.signature} in JavaScript. {c.tests.length} hidden tests, including a big one, 2 second limit.</p>

        <div className="mt-7 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-[#EDEDEA]/10 p-4">
            <div className="font-mono-label text-[10px] tracking-[0.2em] text-[#EDEDEA]/45">YOUR TIME</div>
            <div className="mt-1 flex items-center gap-2 font-display text-3xl font-extrabold tabular-nums" style={{ color: done ? '#5BE08A' : undefined }}>
              <Timer className="h-5 w-5 opacity-50" />
              {fmt(elapsed)}
            </div>
            {best[c.id] && <div className="mt-1 font-mono-label text-[10.5px] text-[#EDEDEA]/45">best {fmt(best[c.id])}</div>}
          </div>
          <div className="rounded-2xl border p-4" style={{ borderColor: `${RED}55`, background: `${RED}12` }}>
            <div className="font-mono-label text-[10px] tracking-[0.2em]" style={{ color: RED }}>MY TIME</div>
            <div className="mt-1 font-display text-3xl font-extrabold tabular-nums">{c.myTime ? fmt(c.myTime) : '—'}</div>
            <div className="mt-1 font-mono-label text-[10.5px] text-[#EDEDEA]/45">{c.myTime ? (done ? (done < c.myTime ? 'You beat me.' : 'I’m still ahead.') : 'beat it') : 'recording soon'}</div>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col overflow-hidden rounded-3xl border border-[#EDEDEA]/12 bg-[#100F0C]">
        <div className="flex items-center justify-between border-b border-[#EDEDEA]/10 px-4 py-3">
          <span className="font-mono-label text-[11px] text-[#EDEDEA]/50">solution.js</span>
          <button type="button" onClick={() => pick(ci)} className="inline-flex items-center gap-1.5 font-mono-label text-[11px] text-[#EDEDEA]/50 hover:text-[#EDEDEA] cursor-pointer">
            <RotateCcw className="h-3.5 w-3.5" /> reset
          </button>
        </div>
        <textarea
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (start === null) {
              setStart(Date.now());
              setNow(Date.now());
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              const t = e.currentTarget;
              const a = t.selectionStart;
              const v = code.slice(0, a) + '  ' + code.slice(t.selectionEnd);
              setCode(v);
              requestAnimationFrame(() => t.setSelectionRange(a + 2, a + 2));
            }
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              submit();
            }
          }}
          spellCheck={false}
          aria-label="Your solution"
          className="min-h-[320px] flex-1 resize-none bg-transparent p-5 font-mono-label text-[14px] leading-[1.7] text-[#EDEDEA] outline-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EDEDEA]/10 px-4 py-3">
          <div className="min-h-[20px] font-mono-label text-[12px]" aria-live="polite">
            {busy && <span className="text-[#EDEDEA]/50">Running {c.tests.length} tests…</span>}
            {!busy && res?.ok && (
              <span style={{ color: '#5BE08A' }}>
                ✓ {res.passed}/{res.total} passed · {res.ms.toFixed(1)} ms{done ? ` · solved in ${fmt(done)}` : ''}
              </span>
            )}
            {!busy && res && !res.ok && (
              <span style={{ color: '#FF7A6B' }}>
                ✗ {res.passed}/{res.total} · {res.error ?? `solve(${res.failed?.args}) returned ${res.failed?.got}, expected ${res.failed?.want}`}
              </span>
            )}
            {!busy && !res && <span className="text-[#EDEDEA]/40">The clock starts when you type. Ctrl + Enter to submit.</span>}
          </div>
          <button type="button" onClick={submit} disabled={busy} className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50 cursor-pointer" style={{ background: RED }}>
            <Play className="h-4 w-4" fill="currentColor" /> Submit
          </button>
        </div>
      </div>
    </div>
  );
};

export const Arena: React.FC = () => {
  const [heroRef, heroSeen] = useSeen<HTMLDivElement>(0.2);
  const [cardRef, cardSeen] = useSeen<HTMLDivElement>(0.3);
  const top = useRef<HTMLDivElement>(null);
  const { lc, cf } = useStats();

  useEffect(() => {
    document.title = 'Arena · Laukik Rathod';
  }, []);

  const lcSolved = lc.data?.solved;
  const cfSolved = cf.data?.solved;
  const total = lcSolved !== undefined || cfSolved !== undefined ? Math.max(KNOWN.total, (lcSolved ?? KNOWN.leetcode) + (cfSolved ?? 0) + (cfSolved !== undefined ? 0 : KNOWN.others)) : KNOWN.total;
  const anyHandle = HANDLES.leetcode || HANDLES.codeforces;

  return (
    <div ref={top} className="min-h-screen bg-[#0C0B09] text-[#EDEDEA]">
      <header className="sticky top-0 z-40 border-b border-[#EDEDEA]/10 bg-[#0C0B09]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 sm:px-10 py-3.5">
          <a {...link('/#grind')} className="inline-flex items-center gap-2 text-sm text-[#EDEDEA]/70 hover:text-[#EDEDEA]">
            <ArrowLeft className="h-4 w-4" /> Laukik Rathod
          </a>
          <span className="font-mono-label text-[10.5px] tracking-[0.24em] text-[#EDEDEA]/45">ARENA · 闘技場</span>
        </div>
      </header>

      {/* hero */}
      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pt-20 sm:pt-28 pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div ref={heroRef} className="lg:col-span-7">
            <p className="font-mono-label text-[11px] tracking-[0.28em]" style={{ color: RED }}>
              THE ARENA
            </p>
            <h1 className="mt-6 font-display font-extrabold tracking-[-0.05em] leading-[0.9] text-[clamp(3rem,8vw,7rem)]">
              <MaskLine on={heroSeen}>Healthy</MaskLine>
              <MaskLine on={heroSeen} delay={110}>
                competition.
              </MaskLine>
              <MaskLine on={heroSeen} delay={220}>
                <span className="text-[#EDEDEA]/30">Daily.</span>
              </MaskLine>
            </h1>
            <p className="mt-8 max-w-[560px] text-[18px] leading-relaxed text-[#EDEDEA]/65">
              {total}+ problems across four judges, an ICPC regional as team lead, and 8+ national hackathon wins. Below is a problem you can solve right now, against my time.
            </p>
            <a href="#beat" className="mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold text-white" style={{ background: RED }}>
              Beat my time <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
          <div ref={cardRef} className="lg:col-span-5">
            <EgoCard solved={total} on={cardSeen} />
          </div>
        </div>
      </section>

      {/* numbers */}
      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 py-16 border-t border-[#EDEDEA]/8">
        <Kicker n="01">THE NUMBERS</Kicker>
        <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
          <Stat v={`${total}+`} l="PROBLEMS SOLVED" />
          <Stat v={lcSolved !== undefined ? lcSolved : `${KNOWN.leetcode}+`} l="LEETCODE" live={lc.status === 'ok'} />
          <Stat v={cf.data?.rating ?? (cfSolved !== undefined ? cfSolved : `${KNOWN.others}+`)} l={cf.data?.rating ? `CODEFORCES · ${(cf.data.rank ?? '').toUpperCase()}` : 'CODEFORCES · CODECHEF · ATCODER'} live={cf.status === 'ok'} />
          <Stat v={`#${KNOWN.icpcPrelimsRank}`} l="ICPC INDIA PRELIMS" />
        </div>
        {lc.data && (
          <div className="mt-10 max-w-[620px]">
            <p className="font-mono-label text-[10.5px] tracking-[0.2em] text-[#EDEDEA]/45">LEETCODE BY DIFFICULTY</p>
            <div className="mt-3 flex h-3 overflow-hidden rounded-full">
              {[
                [lc.data.easy, '#2FA36B'],
                [lc.data.medium, '#E0A22B'],
                [lc.data.hard, RED],
              ].map(([n, c]) => (
                <span key={c as string} style={{ width: `${((n as number) / lc.data!.solved) * 100}%`, background: c as string }} />
              ))}
            </div>
            <p className="mt-2 font-mono-label text-[11px] text-[#EDEDEA]/55">
              {lc.data.easy} easy · {lc.data.medium} medium · {lc.data.hard} hard
            </p>
          </div>
        )}
        {cf.data && cf.data.history.length > 1 && (
          <div className="mt-10">
            <p className="font-mono-label text-[10.5px] tracking-[0.2em] text-[#EDEDEA]/45">CODEFORCES RATING · PEAK {cf.data.maxRating}</p>
            <RatingLine h={cf.data.history} />
          </div>
        )}
        <p className="mt-8 font-mono-label text-[10.5px] tracking-[0.12em] text-[#EDEDEA]/35">
          {anyHandle ? 'Live numbers are fetched from the judges by your browser. If a judge is slow, verified totals are shown.' : 'Verified totals. Live judge numbers switch on once my handles are added.'}
        </p>
      </section>

      {/* ICPC */}
      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 py-20 border-t border-[#EDEDEA]/8">
        <Kicker n="02">ICPC · MIDNIGHT CIPHERS</Kicker>
        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            ['Prelims', 'India rank 175', 'ICPC is three people on one computer for five hours. I led Team Midnight Ciphers.'],
            ['Qualified', 'Asia West onsite', 'Made the cut for the ICPC Asia West onsite regional, 2026.'],
            ['The habit', '500+ problems', '350+ on LeetCode, the rest on Codeforces, CodeChef and AtCoder.'],
          ].map(([k, v, d], i) => (
            <div key={k} className="rounded-3xl border border-[#EDEDEA]/10 p-7" style={i === 1 ? { borderColor: `${RED}66`, background: `${RED}10` } : undefined}>
              <p className="font-mono-label text-[10.5px] tracking-[0.22em]" style={{ color: i === 1 ? RED : 'rgba(237,237,234,.45)' }}>
                {k.toUpperCase()}
              </p>
              <p className="mt-3 font-display text-3xl font-extrabold tracking-[-0.03em]">{v}</p>
              <p className="mt-3 text-[15px] leading-relaxed text-[#EDEDEA]/60">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* beat my time */}
      <section id="beat" className="mx-auto max-w-[1240px] px-5 sm:px-10 py-20 border-t border-[#EDEDEA]/8">
        <Kicker n="03">BEAT MY TIME</Kicker>
        <h2 className="mt-6 font-display font-extrabold tracking-[-0.04em] leading-[0.95] text-[clamp(2.2rem,5vw,4rem)]">Your turn.</h2>
        <p className="mt-4 max-w-[620px] text-[16px] leading-relaxed text-[#EDEDEA]/60">Pick a problem and write a solution in JavaScript. It runs in your browser against hidden tests, with a time limit, like a real judge.</p>
        <div className="mt-10">
          <BeatMyTime />
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pb-24">
        <a {...link('/work')} className="group flex items-center justify-between gap-6 rounded-3xl border border-[#EDEDEA]/10 p-8 hover:border-[#EDEDEA]/30 transition-colors">
          <div>
            <p className="font-mono-label text-[10.5px] tracking-[0.22em] text-[#EDEDEA]/45">NEXT · 次</p>
            <p className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">See what I build with it</p>
          </div>
          <ArrowUpRight className="h-8 w-8 text-[#EDEDEA]/40 group-hover:text-[#EDEDEA] group-hover:rotate-45 transition-all" />
        </a>
      </section>
    </div>
  );
};
