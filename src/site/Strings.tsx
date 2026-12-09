import React, { useEffect, useRef, useState } from 'react';
import { Kicker, MaskLine, useSeen } from './motion';
import { link } from '../work/router';

export const STRINGS = [
  { n: 'E', f: 329.63, w: 1.1 },
  { n: 'B', f: 246.94, w: 1.4 },
  { n: 'G', f: 196.0, w: 1.8 },
  { n: 'D', f: 146.83, w: 2.3 },
  { n: 'A', f: 110.0, w: 2.8 },
  { n: 'E', f: 82.41, w: 3.4 },
];

// Frets per string, high E first. -1 = muted.
export const CHORDS: Record<string, number[]> = {
  G: [3, 0, 0, 0, 2, 3],
  C: [0, 1, 0, 2, 3, -1],
  D: [2, 3, 2, 0, -1, -1],
  Em: [0, 0, 0, 2, 2, 0],
  Am: [0, 1, 2, 2, 0, -1],
};

let ac: AudioContext | null = null;
function audio() {
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ac ??= new Ctor();
  if (ac.state === 'suspended') void ac.resume();
  return ac;
}

/** Karplus-Strong plucked string. */
export function pluck(freq: number, vol = 0.3) {
  const a = audio();
  if (!a) return;
  const sr = a.sampleRate;
  const buf = a.createBuffer(1, Math.floor(sr * 2.4), sr);
  const out = buf.getChannelData(0);
  const period = Math.max(2, Math.round(sr / freq));
  const ring = new Float32Array(period);
  for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0;
  for (let i = 0; i < out.length; i++) {
    const nx = (idx + 1) % period;
    out[i] = ring[idx];
    ring[idx] = 0.996 * 0.5 * (ring[idx] + ring[nx]);
    idx = nx;
  }
  const src = a.createBufferSource();
  src.buffer = buf;
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = Math.min(8000, freq * 12);
  const g = a.createGain();
  g.gain.value = vol;
  src.connect(lp).connect(g).connect(a.destination);
  src.start();
}

const SONGS = [
  { t: 'Practice', d: 'Every day, a little. Same rule I use for problem solving.' },
  { t: 'Timing', d: 'A band that is a beat late sounds wrong. So does a demo.' },
  { t: 'Stage', d: 'Playing for people taught me to pitch to judges without shaking.' },
];

/** 08 · A guitar you strum by moving across the strings. Sound plays only after you touch it. */
export const Strings: React.FC = () => {
  const [headRef, seen] = useSeen<HTMLDivElement>(0.3);
  const [vib, setVib] = useState<number[]>(() => STRINGS.map(() => 0));
  const [chord, setChord] = useState<string>('G');
  const [armed, setArmed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const lastY = useRef<number | null>(null);
  const raf = useRef(0);

  const hit = (i: number, vol = 0.3) => {
    const fret = CHORDS[chord][i];
    if (fret < 0) return;
    pluck(STRINGS[i].f * Math.pow(2, fret / 12), vol);
    setVib((v) => v.map((x, k) => (k === i ? 1 : x)));
  };

  // decay the visual vibration
  useEffect(() => {
    const tick = () => {
      setVib((v) => (v.some((x) => x > 0.01) ? v.map((x) => x * 0.9) : v));
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  const onMove = (e: React.PointerEvent) => {
    if (!armed) return;
    const box = boxRef.current;
    if (!box) return;
    const r = box.getBoundingClientRect();
    const y = e.clientY - r.top;
    const prev = lastY.current;
    lastY.current = y;
    if (prev === null) return;
    const gap = r.height / (STRINGS.length + 1);
    STRINGS.forEach((_, i) => {
      const sy = gap * (i + 1);
      if ((prev - sy) * (y - sy) < 0) hit(i, 0.22);
    });
  };

  const strum = () => {
    setArmed(true);
    [...STRINGS.keys()].reverse().forEach((i, k) => window.setTimeout(() => hit(i, 0.26), k * 38));
  };

  return (
    <section id="about" className="relative bg-ink text-[#EDEDEA] py-28 sm:py-36">
      <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
        <div ref={headRef} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-7">
            <Kicker n="07">AFTER HOURS</Kicker>
            <h2 className="mt-8 font-display font-extrabold tracking-[-0.045em] leading-[0.92] text-[clamp(2.6rem,5.6vw,5.2rem)]">
              <MaskLine on={seen}>When the laptop closes,</MaskLine>
              <MaskLine on={seen} delay={120}>
                <span className="text-[#EDEDEA]/30">the guitar opens.</span>
              </MaskLine>
            </h2>
          </div>
          <p className="lg:col-span-5 text-[16px] leading-relaxed text-[#EDEDEA]/60">I play guitar and sing. Pick a chord, then drag across the strings.</p>
        </div>

        <div className="mt-14 flex flex-wrap items-center gap-2">
          {Object.keys(CHORDS).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setChord(c);
                setArmed(true);
              }}
              className={`h-11 min-w-[56px] rounded-full px-4 font-display font-bold cursor-pointer transition-colors ${chord === c ? 'bg-[#FF3B2F] text-white' : 'border border-[#EDEDEA]/20 text-[#EDEDEA]/75 hover:border-[#EDEDEA]/50'}`}
            >
              {c}
            </button>
          ))}
          <button type="button" onClick={strum} className="ml-2 h-11 rounded-full bg-[#EDEDEA] px-5 font-semibold text-[#0E0E0F] hover:bg-white cursor-pointer">
            Strum ↓
          </button>
          {!armed && <span className="ml-2 font-mono-label text-[10.5px] tracking-[0.16em] text-[#EDEDEA]/40">SOUND STARTS WHEN YOU TAP</span>}
        </div>

        <div
          ref={boxRef}
          data-hint="Drag across the strings"
          onPointerDown={() => setArmed(true)}
          onPointerMove={onMove}
          onPointerLeave={() => (lastY.current = null)}
          className="relative mt-6 h-[300px] sm:h-[340px] cursor-crosshair touch-none select-none overflow-hidden rounded-[28px]"
          style={{ background: 'linear-gradient(90deg, #2A1A10 0%, #3A2414 40%, #2A1A10 100%)' }}
          aria-label="Guitar strings. Drag across them to strum."
          role="application"
        >
          {/* sound hole and frets */}
          <div aria-hidden="true" className="absolute right-[14%] top-1/2 h-[240px] w-[240px] -translate-y-1/2 rounded-full bg-[#0E0906]" style={{ boxShadow: '0 0 0 10px #4A2E1A, 0 0 0 14px #8C6A44, 0 0 0 20px #4A2E1A' }} />
          {[8, 18, 27, 35, 42].map((x) => (
            <div key={x} aria-hidden="true" className="absolute top-0 bottom-0 w-[3px] bg-[#C9B28A]/50" style={{ left: `${x}%` }} />
          ))}
          {STRINGS.map((s, i) => {
            const y = ((i + 1) / (STRINGS.length + 1)) * 100;
            const a = vib[i];
            const muted = CHORDS[chord][i] < 0;
            return (
              <svg key={i} aria-hidden="true" viewBox="0 0 1000 20" preserveAspectRatio="none" className="absolute left-0 h-5 w-full -translate-y-1/2" style={{ top: `${y}%` }}>
                <path
                  d={`M 0 10 Q 500 ${10 + Math.sin(performance.now() / 18 + i) * a * 8} 1000 10`}
                  fill="none"
                  stroke={a > 0.05 ? '#FFD9B8' : muted ? '#8C7A62' : '#D8C6A4'}
                  strokeWidth={s.w}
                  strokeOpacity={muted ? 0.45 : 1}
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            );
          })}
          {STRINGS.map((s, i) => (
            <span key={`l${i}`} aria-hidden="true" className="absolute left-3 -translate-y-1/2 font-mono-label text-[10px] text-[#EDEDEA]/40" style={{ top: `${((i + 1) / (STRINGS.length + 1)) * 100}%` }}>
              {s.n}
            </span>
          ))}
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 border-t border-[#EDEDEA]/12">
          {SONGS.map((s) => (
            <div key={s.t} className="border-b md:border-b-0 md:border-r last:border-r-0 border-[#EDEDEA]/12 py-8 md:pr-8 md:pl-0 md:[&:not(:first-child)]:pl-8">
              <h3 className="font-display text-xl font-bold">{s.t}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#EDEDEA]/60">{s.d}</p>
            </div>
          ))}
        </div>
        <a {...link('/me')} className="mt-12 inline-flex items-center gap-2 rounded-full border border-[#EDEDEA]/20 px-5 py-2.5 text-sm font-semibold hover:bg-[#EDEDEA] hover:text-[#0E0E0F] transition-colors">
          The rest of me: football, F1, anime, travel →
        </a>
      </div>
    </section>
  );
};
