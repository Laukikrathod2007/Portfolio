import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUpRight } from 'lucide-react';
import type { Project } from '../projects';
import { link, navigate } from '../router';
import type { FlightEngine } from './engine';
import { ROSTER, type El } from './roster';
import { announceRider } from '../sky';

interface Props {
  projects: Project[];
  /** Scroll target for "See every system". */
  onSkip: () => void;
}

/** Full-screen entrance to the build room: fly through a ring to meet a project. */
export const Flight: React.FC<Props> = ({ projects, onSkip }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const engine = useRef<FlightEngine | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<'ring' | 'bird' | null>(null);
  const [got, setGot] = useState<{ p: Project; n: number } | null>(null);
  const [holding, setHolding] = useState(false);
  const seen = useRef(new Set<string>());
  const [count, setCount] = useState(0);
  const [rider, setRider] = useState<El>(() => (localStorage.getItem('flight-rider') as El) || 'ice');
  const riderRef = useRef(rider);

  useEffect(() => {
    const el = canvas.current;
    const lab = labels.current;
    if (!el || !lab) return;
    let e: FlightEngine | null = null;
    let gone = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 700;

    // three.js loads as its own chunk, only on this page
    import('./engine').then(({ FlightEngine }) => {
      if (gone) return;
      e = new FlightEngine(el, {
        projects,
        rider: riderRef.current,
        reduced,
        mobile,
        labels: lab,
        onCapture: (p) => {
          seen.current.add(p.slug);
          setCount(seen.current.size);
          setGot((g) => ({ p, n: (g?.n ?? 0) + 1 }));
        },
        onOpen: (p) => navigate(`/work/${p.slug}`),
        onIntroDone: () => setReady(true),
        onHover: setHover,
        onFail: () => {
          setFailed(true);
          setReady(true);
        },
      });
      engine.current = e;
    });

    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      if (!e || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'))) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < 80 || r.top > window.innerHeight - 80) return;
      const map: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (map[ev.key]) {
        ev.preventDefault();
        e.nudge(...map[ev.key]);
      } else if (ev.key === ' ') {
        ev.preventDefault();
        if (!ev.repeat) {
          e.setHold(true);
          setHolding(true);
        }
      } else if (ev.key.toLowerCase() === 'n') e.next();
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === ' ' && e) {
        e.setHold(false);
        setHolding(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      gone = true;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      e?.destroy();
      engine.current = null;
    };
  }, [projects]);

  // hide the capture card after a few seconds
  useEffect(() => {
    if (!got) return;
    const id = window.setTimeout(() => setGot(null), 5200);
    return () => window.clearTimeout(id);
  }, [got]);

  const pos = (ev: React.PointerEvent) => {
    const r = ev.currentTarget.getBoundingClientRect();
    return [ev.clientX - r.left, ev.clientY - r.top] as const;
  };
  const hold = (on: boolean) => {
    engine.current?.setHold(on);
    setHolding(on);
  };
  const choose = (el: El) => {
    if (el === rider) return;
    setRider(el);
    riderRef.current = el;
    announceRider(el);
    engine.current?.setRider(el);
  };
  const me = ROSTER.find((r) => r.el === rider) ?? ROSTER[0];

  return (
    <section className="flight relative h-[100svh] min-h-[560px] w-full overflow-hidden bg-[#9FB7D6] select-none" aria-label="The flight: fly through a ring to open a project">
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full touch-none"
        style={{ cursor: hover ? 'pointer' : 'default', opacity: ready || !failed ? 1 : 0 }}
        onPointerMove={(ev) => engine.current?.setPointer(...pos(ev))}
        onPointerDown={(ev) => {
          ev.currentTarget.setPointerCapture(ev.pointerId);
          engine.current?.setPointer(...pos(ev));
          engine.current?.press(...pos(ev));
        }}
        onPointerUp={(ev) => engine.current?.release(...pos(ev))}
        onPointerCancel={() => engine.current?.leave()}
        onPointerLeave={() => engine.current?.leave()}
      />
      {/* paper grain over everything, like the printed page in the reference */}
      <div className="flight-grain pointer-events-none absolute inset-0" />
      <div ref={labels} className="pointer-events-none absolute inset-0" />

      {failed && (
        <div className="absolute inset-0 grid place-items-center p-8 text-center text-[#16140F]">
          <div>
            <p className="font-display text-3xl font-extrabold">Your browser can’t draw the flight.</p>
            <button type="button" onClick={onSkip} className="mt-5 rounded-full bg-[#16140F] px-5 py-2.5 text-sm text-[#F2ECE0] cursor-pointer">See every system</button>
          </div>
        </div>
      )}

      {/* NEXT tab hanging from the top, like the reference */}
      <div className="absolute left-1/2 top-0 -translate-x-1/2 flex flex-col items-center" style={{ opacity: ready ? 1 : 0, transition: 'opacity .8s' }}>
        <span className="block h-6 w-px bg-[#F3EEE2]/70" />
        <button type="button" onClick={() => engine.current?.next()} className="flight-next cursor-pointer">
          NEXT
        </button>
      </div>

      <a {...link('/')} className="absolute left-4 top-4 sm:left-6 sm:top-5 inline-flex items-center gap-2 rounded-full bg-[#F3EEE2]/90 px-4 py-2 text-[13px] font-semibold text-[#2B2E45] shadow-sm hover:bg-white">
        <ArrowLeft className="h-4 w-4" /> Laukik
      </a>
      <span className="hidden md:block absolute right-6 top-[68px] font-mono-label text-[10.5px] tracking-[0.24em] text-[#F3EEE2]" style={{ textShadow: '0 1px 8px rgba(0,0,0,.5)' }}>
        工房 · {count}/{projects.length} FOUND
      </span>

      {/* title, fades once you start */}
      <div
        className="pointer-events-none absolute left-5 sm:left-8 top-20 sm:top-24 max-w-[440px] text-[#F3EEE2]"
        style={{ opacity: ready && !got && count === 0 ? 1 : 0, transform: `translateY(${ready ? 0 : 16}px)`, transition: 'opacity .7s, transform .7s', textShadow: '0 2px 18px rgba(20,30,60,.45)' }}
      >
        <p className="font-mono-label text-[11px] tracking-[0.26em]">THE BUILD ROOM</p>
        <h1 className="mt-2 font-display font-extrabold tracking-[-0.04em] leading-[0.95] text-[clamp(2rem,4.2vw,3.6rem)]">Every ring is a system I built.</h1>
        <p className="mt-3 text-[15px] opacity-85">Steer with your mouse. Fly through a ring, or click it.</p>
      </div>

      {/* captured project */}
      <div
        className="absolute left-4 right-4 sm:left-auto sm:right-8 bottom-28 sm:bottom-auto sm:top-28 sm:w-[340px] rounded-2xl bg-[#F3EEE2] p-5 text-[#20233A] shadow-[0_18px_50px_rgba(20,30,60,.35)]"
        style={{
          opacity: got ? 1 : 0,
          transform: got ? 'translateY(0)' : 'translateY(14px)',
          pointerEvents: got ? 'auto' : 'none',
          transition: 'opacity .35s, transform .35s',
          borderTop: `4px solid ${got?.p.accent ?? '#C8372D'}`,
        }}
        aria-live="polite"
      >
        {got && (
          <>
            <p className="font-mono-label text-[11px] tracking-[0.2em]" style={{ color: got.p.accent }}>
              {got.p.code} · {got.p.kind.toUpperCase()}
            </p>
            <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.03em]">{got.p.name}</p>
            <p className="mt-1 text-sm text-[#20233A]/70">{got.p.oneLine}</p>
            {got.p.after.v !== '—' && (
              <p className="mt-3 font-mono-label text-[12px]">
                <span className="text-[#20233A]/45">{got.p.before.v}</span> → <span style={{ color: got.p.accent }}>{got.p.after.v}</span>
              </p>
            )}
            <a {...link(`/work/${got.p.slug}`)} className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#20233A] px-4 py-2 text-sm font-semibold text-[#F3EEE2] hover:bg-black">
              Open {got.p.name} <ArrowUpRight className="h-4 w-4" />
            </a>
          </>
        )}
      </div>

      {/* Hold + bird choice */}
      <div className="absolute inset-x-0 bottom-5 sm:bottom-7 flex items-end justify-between px-4 sm:px-7" style={{ opacity: ready ? 1 : 0, transition: 'opacity .6s .2s' }}>
        <div className="flight-roster" role="radiogroup" aria-label="Choose your bird">
          <p className="hidden sm:block font-mono-label text-[10px] tracking-[0.22em] text-[#F3EEE2]/80 mb-2">CHOOSE YOUR BIRD</p>
          <div className="flex gap-2">
            {ROSTER.map((r) => (
              <button
                key={r.el}
                type="button"
                role="radio"
                aria-checked={r.el === rider}
                aria-label={`${r.name}, ${r.role}`}
                onClick={() => choose(r.el)}
                className="flight-pick cursor-pointer"
                data-on={r.el === rider || undefined}
                style={{ ['--c' as string]: r.color, ['--g' as string]: r.glow }}
              >
                <span className="font-jp text-[20px] leading-none">{r.kanji}</span>
                <span className="hidden sm:block text-left">
                  <span className="block text-[13px] font-bold leading-tight">{r.name}</span>
                  <span className="block text-[11px] opacity-70 leading-tight">{r.role}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="hidden sm:block mt-2 max-w-[360px] text-[12.5px] text-[#F3EEE2]/85" style={{ textShadow: '0 1px 8px rgba(0,0,0,.45)' }}>
            {me.line} <span className="opacity-70">· {me.world}</span>
          </p>
        </div>
        <div className="flex items-end gap-4">
          <button
            type="button"
            aria-label="Hold to fly faster"
            onPointerDown={(ev) => {
              ev.currentTarget.setPointerCapture(ev.pointerId);
              hold(true);
            }}
            onPointerUp={() => hold(false)}
            onPointerCancel={() => hold(false)}
            onContextMenu={(ev) => ev.preventDefault()}
            className="flight-hold cursor-pointer touch-none"
            data-on={holding || undefined}
          >
            Hold
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={onSkip}
        className="absolute right-4 top-4 sm:right-6 sm:top-5 inline-flex items-center gap-2 rounded-full bg-[#F3EEE2]/90 px-4 py-2 text-[13px] font-semibold text-[#2B2E45] shadow-sm hover:bg-white cursor-pointer"
        style={{ opacity: ready ? 1 : 0, transition: 'opacity .6s .3s' }}
      >
        All systems <ArrowDown className="h-4 w-4" />
      </button>
    </section>
  );
};
