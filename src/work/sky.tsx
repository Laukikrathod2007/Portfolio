import React, { useEffect, useRef, useState } from 'react';
import type { El } from './flight/roster';
import { WORLD } from './flight/worlds';
import { paintBackdrop, paintCloudSprite } from './flight/paintWorld';

/* The build room takes on the world of the bird you ride in the flight:
   clear snow-peak daylight, a sunset over the sea, or a storm. */

const KEY = 'flight-rider';
const EVENT = 'flight-rider';

function read(): El {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'fire' || v === 'thunder' ? v : 'ice';
  } catch {
    return 'ice';
  }
}

/** Tell every page that the rider changed. */
export function announceRider(el: El) {
  try {
    localStorage.setItem(KEY, el);
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new CustomEvent<El>(EVENT, { detail: el }));
}

export function useRider(): El {
  const [el, setEl] = useState<El>(read);
  useEffect(() => {
    const on = (e: Event) => setEl((e as CustomEvent<El>).detail);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return el;
}

const SKY: Record<El, Record<string, string>> = {
  ice: {
    '--sky-a': '#CFE3F5',
    '--sky-b': '#F2F7FC',
    '--ink': '#13213F',
    '--muted': 'rgba(19,33,63,.68)',
    '--faint': 'rgba(19,33,63,.45)',
    '--card': 'rgba(255,255,255,.62)',
    '--card-solid': '#FFFFFF',
    '--line': 'rgba(19,33,63,.12)',
    '--glow': '#3477D3',
    '--ok': '#14844A',
    '--warn': '#A66A12',
    '--hero': 'linear-gradient(#1A4FB8, #86B8EA 60%, #CFE3F5)',
  },
  fire: {
    '--sky-a': '#3A2350',
    '--sky-b': '#1C1530',
    '--ink': '#FFF1E4',
    '--muted': 'rgba(255,241,228,.72)',
    '--faint': 'rgba(255,241,228,.46)',
    '--card': 'rgba(255,255,255,.07)',
    '--card-solid': '#2A1D3E',
    '--line': 'rgba(255,241,228,.14)',
    '--glow': '#FF9A5A',
    '--ok': '#6BE597',
    '--warn': '#FFC46B',
    '--hero': 'linear-gradient(#22183F, #9A4677 55%, #FFAE6A)',
  },
  thunder: {
    '--sky-a': '#36444B',
    '--sky-b': '#1B2328',
    '--ink': '#EEF3F1',
    '--muted': 'rgba(238,243,241,.72)',
    '--faint': 'rgba(238,243,241,.46)',
    '--card': 'rgba(255,255,255,.07)',
    '--card-solid': '#26323A',
    '--line': 'rgba(238,243,241,.14)',
    '--glow': '#F4D23C',
    '--ok': '#6BE597',
    '--warn': '#F4D23C',
    '--hero': 'linear-gradient(#1E2830, #6E8084 60%, #A6B4AE)',
  },
};

export const skyVars = (el: El) => SKY[el] as React.CSSProperties;

/* ---------- painted art, made once per world and cached ---------- */

const cache = new Map<string, string>();
function useArt(key: string, make: () => HTMLCanvasElement, type = 'image/png') {
  const [url, setUrl] = useState(() => cache.get(key) ?? '');
  useEffect(() => {
    const hit = cache.get(key);
    if (hit) {
      setUrl(hit);
      return;
    }
    // paint after the first frame so the page shows up immediately
    const id = window.setTimeout(() => {
      const u = make().toDataURL(type, 0.86);
      cache.set(key, u);
      setUrl(u);
    }, 30);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return url;
}

export function useCloud(el: El, i: number) {
  const W = WORLD[el];
  return useArt(`cloud-${el}-${i}`, () => paintCloudSprite(W.cloudLit, W.cloudShade, W.cloudHi, i));
}

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const DRIFT = [
  { top: 4, w: 420, dur: 95, delay: 0, o: 0.9 },
  { top: 22, w: 280, dur: 120, delay: 40, o: 0.6 },
  { top: 48, w: 520, dur: 140, delay: 85, o: 0.75 },
  { top: 70, w: 340, dur: 110, delay: 20, o: 0.55 },
  { top: 86, w: 460, dur: 160, delay: 120, o: 0.7 },
];

const Drift: React.FC<{ el: El; i: number; d: (typeof DRIFT)[number] }> = ({ el, i, d }) => {
  const url = useCloud(el, i % 4);
  if (!url) return null;
  return (
    <img
      src={url}
      alt=""
      className="sky-cloud"
      style={{ top: `${d.top}%`, width: d.w, opacity: d.o, animationDuration: `${d.dur}s`, animationDelay: `-${d.delay}s` }}
    />
  );
};

/** Painted clouds drifting slowly behind a section. */
export const DriftClouds: React.FC<{ el: El; count?: number }> = ({ el, count = 5 }) => (
  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
    {DRIFT.slice(0, count).map((d, i) => (
      <Drift key={`${el}-${i}`} el={el} i={i} d={d} />
    ))}
  </div>
);

/** A hero over the painted sky of the current world. Layers shift with the pointer. */
export const SkyHero: React.FC<{ el: El; children: React.ReactNode; className?: string }> = ({ el, children, className = '' }) => {
  const ref = useRef<HTMLElement>(null);
  const back = useArt(`back-${el}`, () => paintBackdrop(el, 1600), 'image/jpeg');
  const c0 = useCloud(el, 0);
  const c1 = useCloud(el, 2);

  useEffect(() => {
    const node = ref.current;
    if (!node || reduced() || window.matchMedia('(pointer: coarse)').matches) return;
    let raf = 0;
    let x = 0;
    let y = 0;
    const on = (e: PointerEvent) => {
      x = e.clientX / window.innerWidth - 0.5;
      y = e.clientY / window.innerHeight - 0.5;
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          node.style.setProperty('--px', x.toFixed(3));
          node.style.setProperty('--py', y.toFixed(3));
        });
    };
    window.addEventListener('pointermove', on);
    return () => {
      window.removeEventListener('pointermove', on);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section ref={ref} className={`sky-hero relative overflow-hidden ${className}`}>
      <div className="absolute inset-0" style={{ background: 'var(--hero)' }} />
      {back && <div className="sky-layer absolute -inset-10 bg-cover" style={{ backgroundImage: `url(${back})`, backgroundPosition: 'center 64%', ['--d' as string]: '14px' }} />}
      {c0 && <img src={c0} alt="" className="sky-layer absolute -left-10 bottom-[8%] w-[46%] max-w-[620px]" style={{ ['--d' as string]: '40px' }} />}
      {c1 && <img src={c1} alt="" className="sky-layer absolute -right-16 bottom-[2%] w-[40%] max-w-[560px]" style={{ ['--d' as string]: '60px' }} />}
      <div className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, rgba(8,12,30,.35), rgba(8,12,30,0) 45%, var(--sky-a) 100%)' }} />
      <div className="relative">{children}</div>
    </section>
  );
};
