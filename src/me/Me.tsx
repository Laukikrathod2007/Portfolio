import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Moon } from 'lucide-react';
import { link } from '../work/router';
import { MaskLine, prefersReduced, useSeen } from '../site/motion';
import { CHORDS, STRINGS, pluck } from '../site/Strings';

/* /me: the person behind the work. One small interactive thing per
   interest. All art is drawn here: no club crests, anime or game art. */

const RED = '#FF3B2F';
const freq = (s: number, fret: number) => STRINGS[s].f * Math.pow(2, fret / 12);

const Tile: React.FC<{ n: string; jp: string; title: string; className?: string; style?: React.CSSProperties; children: React.ReactNode }> = ({ n, jp, title, className = '', style, children }) => {
  const [ref, seen] = useSeen<HTMLDivElement>(0.15);
  return (
    <div
      ref={ref}
      className={`relative overflow-hidden rounded-[28px] p-7 ${className}`}
      style={{ ...style, opacity: seen ? 1 : 0, transform: seen ? 'none' : 'translateY(26px)', transition: 'opacity .8s, transform .9s cubic-bezier(.2,.7,.2,1)' }}
    >
      <div className="flex items-center justify-between font-mono-label text-[10.5px] tracking-[0.22em] opacity-60">
        <span>
          {n} · {title.toUpperCase()}
        </span>
        <span className="font-jp text-[14px] tracking-normal">{jp}</span>
      </div>
      {children}
    </div>
  );
};

/** Pick a chord and strum it. */
const Guitar: React.FC = () => {
  const [chord, setChord] = useState('G');
  const [ring, setRing] = useState(-1);
  const strum = (name: string) => {
    setChord(name);
    const frets = CHORDS[name];
    // low string first, like a down-strum
    [...frets.keys()].reverse().forEach((s, k) => {
      if (frets[s] < 0) return;
      window.setTimeout(() => {
        pluck(freq(s, frets[s]), 0.22);
        setRing(s);
      }, k * 32);
    });
    window.setTimeout(() => setRing(-1), 400);
  };
  return (
    <>
      <p className="mt-6 font-display text-[28px] font-extrabold leading-tight tracking-[-0.03em]">Guitar and singing.</p>
      <p className="mt-2 text-[15px] opacity-70">I’ve sung many songs. Five chords cover most of them. Tap one.</p>
      <div className="mt-6 space-y-[9px]">
        {STRINGS.map((st, s) => (
          <div key={s} className="flex items-center gap-3">
            <span className="w-4 font-mono-label text-[10px] opacity-50">{st.n}</span>
            <span
              className="h-px flex-1 origin-center"
              style={{ borderTop: `${st.w * 0.6}px solid rgba(255,244,236,.7)`, transform: ring === s ? 'scaleY(2.4)' : 'none', transition: 'transform .3s' }}
            />
            <span className="w-5 text-right font-mono-label text-[11px]" style={{ color: CHORDS[chord][s] < 0 ? RED : undefined }}>
              {CHORDS[chord][s] < 0 ? '×' : CHORDS[chord][s]}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap gap-2">
        {Object.keys(CHORDS).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => strum(c)}
            className="h-12 min-w-12 rounded-2xl px-4 font-display text-lg font-extrabold transition-transform active:scale-95 cursor-pointer"
            style={c === chord ? { background: '#FFFFFF', color: '#2A1A40' } : { border: '1px solid rgba(255,244,236,.25)' }}
          >
            {c}
          </button>
        ))}
      </div>
    </>
  );
};

/** The celebration. Press it. */
const Siuuu: React.FC = () => {
  const [n, setN] = useState(0);
  const [jump, setJump] = useState(false);
  const go = () => {
    setN((x) => x + 1);
    setJump(true);
    window.setTimeout(() => setJump(false), 900);
  };
  return (
    <>
      <p className="mt-6 font-display text-[28px] font-extrabold leading-tight tracking-[-0.03em]">Cristiano fan. ¡Hala Madrid!</p>
      <p className="mt-2 text-[15px] opacity-75">You know the celebration. Press the button.</p>
      <div className="relative mt-6 grid h-40 place-items-center">
        <span
          aria-hidden="true"
          className="font-display text-[64px] font-extrabold leading-none tracking-[-0.04em]"
          style={{
            transform: jump ? 'translateY(-28px) scale(1.25) rotate(-4deg)' : 'none',
            transition: jump ? 'transform .25s cubic-bezier(.3,1.6,.5,1)' : 'transform .5s',
            textShadow: jump ? '0 10px 40px rgba(255,255,255,.6)' : 'none',
          }}
        >
          SIUUU
        </span>
        {jump &&
          !prefersReduced() &&
          Array.from({ length: 14 }).map((_, i) => (
            <span
              key={`${n}-${i}`}
              aria-hidden="true"
              className="absolute h-2 w-2 rounded-full"
              style={{
                background: i % 2 ? '#FFFFFF' : '#F1C40F',
                left: '50%',
                top: '50%',
                animation: `me-burst .9s ${i * 0.01}s ease-out forwards`,
                ['--dx' as string]: `${Math.cos((i / 14) * Math.PI * 2) * 140}px`,
                ['--dy' as string]: `${Math.sin((i / 14) * Math.PI * 2) * 80}px`,
              }}
            />
          ))}
      </div>
      <button type="button" onClick={go} className="rounded-full bg-white px-6 py-3 font-semibold text-[#14213D] transition-transform active:scale-95 cursor-pointer">
        Celebrate {n > 0 && <span className="ml-1 font-mono-label text-[12px] opacity-60">×{n}</span>}
      </button>
    </>
  );
};

/** A tiny reaction test: lights go out, tap as fast as you can. */
const Lights: React.FC = () => {
  const [lit, setLit] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'arming' | 'go' | 'early' | 'done'>('idle');
  const [ms, setMs] = useState(0);
  const [best, setBest] = useState<number | null>(null);
  const t0 = useRef(0);
  const timers = useRef<number[]>([]);
  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);
  const start = () => {
    clear();
    setPhase('arming');
    setLit(0);
    for (let i = 1; i <= 5; i++) timers.current.push(window.setTimeout(() => setLit(i), i * 700));
    const out = 5 * 700 + 300 + Math.random() * 1800;
    timers.current.push(
      window.setTimeout(() => {
        setLit(0);
        setPhase('go');
        t0.current = performance.now();
      }, out)
    );
  };
  const tap = () => {
    if (phase === 'arming') {
      clear();
      setLit(0);
      setPhase('early');
    } else if (phase === 'go') {
      const r = Math.round(performance.now() - t0.current);
      setMs(r);
      setBest((b) => (b === null || r < b ? r : b));
      setPhase('done');
    } else start();
  };
  return (
    <>
      <p className="mt-6 font-display text-[28px] font-extrabold leading-tight tracking-[-0.03em]">F1 and MotoGP.</p>
      <div className="mt-3 flex flex-wrap gap-2 text-[12.5px] font-semibold">
        <span className="rounded-full px-3 py-1" style={{ background: '#1E2A6B' }}>F1 · Max Verstappen · Red Bull</span>
        <span className="rounded-full px-3 py-1" style={{ background: '#7A1C1C' }}>MotoGP · Marc Márquez</span>
      </div>
      <p className="mt-3 text-[15px] opacity-70">Five lights. When they go out, tap.</p>
      <button type="button" onClick={tap} className="mt-6 block w-full rounded-3xl bg-black/40 p-5 cursor-pointer" aria-label="Reaction test">
        <div className="flex justify-center gap-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className="grid h-12 w-12 place-items-center rounded-xl bg-[#0B0B0E]">
              <span className="h-8 w-8 rounded-full" style={{ background: i < lit ? '#FF2A1F' : '#2A2A30', boxShadow: i < lit ? '0 0 24px #FF2A1F' : 'none', transition: 'background .08s' }} />
            </span>
          ))}
        </div>
        <p className="mt-4 h-8 font-display text-2xl font-extrabold tabular-nums" aria-live="polite">
          {phase === 'idle' && <span className="text-[15px] font-semibold opacity-70">Tap to start</span>}
          {phase === 'arming' && <span className="text-[15px] font-semibold opacity-70">Wait for it…</span>}
          {phase === 'go' && <span style={{ color: '#5BE08A' }}>GO</span>}
          {phase === 'early' && <span style={{ color: RED }}>Jump start. Tap to retry.</span>}
          {phase === 'done' && <span>{ms} ms</span>}
        </p>
      </button>
      {best !== null && <p className="mt-3 font-mono-label text-[11px] opacity-60">Your best: {best} ms. Under 250 ms is very good.</p>}
    </>
  );
};

/** Places, as stamps. Edit TRAVEL to add more. */
const TRAVEL = [
  { place: 'Pune', note: 'Home. Where it started.', code: 'PNQ', rot: -6 },
  { place: 'Goa', note: '', code: 'GOI', rot: 5 },
  { place: 'Konkan', note: '', code: 'KKN', rot: -3 },
  { place: 'Lonavala', note: '', code: 'LNV', rot: 7 },
  { place: 'Tokyo', note: 'Next. Not visited yet.', code: 'NRT', future: true, rot: 8 },
];

/** Stories that shape how I work. Names only, no art. */
const STORIES = [
  { name: 'Black Clover', jp: 'ブラッククローバー', d: 'Born with no magic, so he trains until it doesn’t matter. I started coding knowing nothing.' },
  { name: 'Blue Lock', jp: 'ブルーロック', d: 'Ego, ranking, and getting better every match. It is why I like healthy competition.' },
];

export const Me: React.FC = () => {
  const [heroRef, seen] = useSeen<HTMLDivElement>(0.2);
  const [story, setStory] = useState(0);
  const [asleep, setAsleep] = useState(false);

  useEffect(() => {
    document.title = 'Me · Laukik Rathod';
  }, []);

  return (
    <div className="min-h-screen bg-paper text-[#0E0E0F]" style={asleep ? { filter: 'brightness(.35) saturate(.6)', transition: 'filter 1.2s' } : { transition: 'filter .6s' }}>
      <style>{'@keyframes me-burst{to{transform:translate(var(--dx),var(--dy));opacity:0}}'}</style>
      <header className="sticky top-0 z-40 border-b border-[#0E0E0F]/10 bg-[#EDEDEA]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 sm:px-10 py-3.5">
          <a {...link('/#about')} className="inline-flex items-center gap-2 text-sm text-[#0E0E0F]/70 hover:text-[#0E0E0F]">
            <ArrowLeft className="h-4 w-4" /> Laukik Rathod
          </a>
          <span className="font-mono-label text-[10.5px] tracking-[0.24em] text-[#80807C]">AFTER HOURS · 素顔</span>
        </div>
      </header>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pt-20 sm:pt-28 pb-14">
        <div ref={heroRef}>
          <p className="font-mono-label text-[11px] tracking-[0.28em]" style={{ color: RED }}>
            WHEN THE LAPTOP CLOSES
          </p>
          <h1 className="mt-6 font-display font-extrabold tracking-[-0.05em] leading-[0.9] text-[clamp(3rem,8vw,7rem)]">
            <MaskLine on={seen}>The person</MaskLine>
            <MaskLine on={seen} delay={120}>
              <span className="text-[#0E0E0F]/30">behind the commits.</span>
            </MaskLine>
          </h1>
          <p className="mt-8 max-w-[600px] text-[18px] leading-relaxed text-[#0E0E0F]/65">
            Guitar and singing, football, racing, anime, history, travel. And sleep, which I take seriously. Each one has something you can play with.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 pb-24">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          <Tile n="01" jp="音楽" title="Music" className="lg:row-span-2 text-[#FFFFFF]" style={{ background: 'linear-gradient(160deg,#3B2459,#1E1430)' }}>
            <Guitar />
          </Tile>

          <Tile n="02" jp="サッカー" title="Football" className="text-white" style={{ background: 'linear-gradient(150deg,#1B2B57,#0E1733)' }}>
            <Siuuu />
          </Tile>

          <Tile n="03" jp="レース" title="Racing" className="text-white" style={{ background: 'linear-gradient(150deg,#26262C,#121216)' }}>
            <Lights />
          </Tile>

          <Tile n="04" jp="物語" title="Anime" className="md:col-span-2 bg-white/70">
            <div className="mt-6 flex flex-wrap gap-2">
              {STORIES.map((s, i) => (
                <button
                  key={s.name}
                  type="button"
                  onClick={() => setStory(i)}
                  aria-pressed={story === i}
                  className="rounded-full px-4 py-2 text-[14px] font-semibold transition-colors cursor-pointer"
                  style={story === i ? { background: '#0E0E0F', color: '#EDEDEA' } : { border: '1px solid rgba(14,14,15,.15)' }}
                >
                  {s.name}
                </button>
              ))}
            </div>
            <div key={story} className="kiosk-step mt-6">
              <p className="font-jp text-[clamp(2rem,5vw,3.4rem)] font-bold leading-tight">{STORIES[story].jp}</p>
              <p className="mt-3 max-w-[560px] text-[17px] leading-relaxed text-[#0E0E0F]/70">{STORIES[story].d}</p>
            </div>
          </Tile>

          <Tile n="05" jp="旅" title="Travel" className="bg-white/70">
            <p className="mt-6 font-display text-[28px] font-extrabold leading-tight tracking-[-0.03em]">I travel a lot.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {TRAVEL.map((t) => (
                <div
                  key={t.code}
                  className="grid h-28 w-28 place-items-center rounded-full border-[3px] border-dashed text-center"
                  style={{ borderColor: t.future ? RED : '#0E0E0F', color: t.future ? RED : '#0E0E0F', transform: `rotate(${t.rot}deg)`, opacity: t.future ? 0.75 : 1 }}
                >
                  <span>
                    <span className="block font-mono-label text-[11px] tracking-[0.2em]">{t.code}</span>
                    <span className="block font-display text-lg font-extrabold">{t.place}</span>
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-[14px] text-[#0E0E0F]/55">And many more. Tokyo is the next stamp.</p>
          </Tile>

          <Tile n="06" jp="歴史" title="History" className="bg-white/70">
            <p className="mt-6 font-display text-[28px] font-extrabold leading-tight tracking-[-0.03em]">I like knowing how things got this way.</p>
            <p className="mt-3 text-[15px] leading-relaxed text-[#0E0E0F]/65">History asks the same question as engineering: why does it work like this, and what happened before?</p>
          </Tile>

          <Tile n="07" jp="睡眠" title="Sleep" className="bg-ink text-[#EDEDEA]">
            <p className="mt-6 font-display text-[28px] font-extrabold leading-tight tracking-[-0.03em]">Sleep is part of the training.</p>
            <p className="mt-2 text-[15px] opacity-65">Even the site needs a nap.</p>
            <button
              type="button"
              onClick={() => {
                setAsleep(true);
                window.setTimeout(() => setAsleep(false), 2600);
              }}
              disabled={asleep}
              className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#EDEDEA]/25 px-5 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Moon className="h-4 w-4" /> {asleep ? 'Zzz…' : 'Put the site to sleep'}
            </button>
          </Tile>
        </div>

        <a {...link('/journey')} className="group mt-10 flex items-center justify-between gap-6 rounded-3xl border border-[#0E0E0F]/10 p-8 hover:border-[#0E0E0F]/30 transition-colors">
          <div>
            <p className="font-mono-label text-[10.5px] tracking-[0.22em] text-[#80807C]">NEXT · 次</p>
            <p className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">How it all started: the journey</p>
          </div>
          <ArrowUpRight className="h-8 w-8 text-[#0E0E0F]/40 group-hover:text-[#0E0E0F] group-hover:rotate-45 transition-all" />
        </a>
      </section>
    </div>
  );
};
