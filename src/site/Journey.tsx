import React, { useMemo, useRef, useState } from 'react';
import { gsap, reducedMotion } from './fx/engine';
import { useGSAP } from './fx/react';
import { Kicker, useMediaQuery } from './motion';
import { LINES, STOPS, linesAt, type LineId } from './Lines';
import { link } from '../work/router';

/* 07 · The journey, as a camera flight along the route (after jameschugh.com's
   journey map, done sharp: a dark vector map, thin lines, mono labels).
   The section pins; scroll flies the camera from stop to stop in the order
   things happened, a card on the left tells each stop, and a progress rail
   along the bottom shows where you are. At the end it pulls back to the whole map.
   Every word and number is the same data as the metro map (Lines.tsx). */

// The order the camera visits stops: roughly by date, Pune first, Tokyo last.
// Stops whose label is still a placeholder ("???") are skipped, not shown.
const ROUTE = ['pune', 'code', 'dsa', 'oss', 'wins', 'amazon', 'campus', 'iit', 'gemini', 'sih', 'icpc', 'infosys', 'audience', 'japanese', 'tokyo'].filter(
  (id) => STOPS[id] && !STOPS[id].label.includes('?')
);

// One restrained palette: the lines are muted tones, red is reserved for "you are here".
const TONE: Record<LineId, string> = { learn: '#7A93B8', work: '#B79A6A', lead: '#7FA58E', comp: '#FF3B2F' };
const RED = '#FF3B2F';

// Map frame (the metro map's own coordinates) and how close the camera gets.
const VB = { x: 40, y: 50, w: 940, h: 470 };
const ZOOM = 1.8;
// The card covers the left third, so the camera aims at a point 64% across.
const AIM = { x: VB.x + VB.w * 0.64, y: VB.y + VB.h * 0.54 };
// Overview: the whole route (x 90–910, y 110–470), scaled to fit right of the card.
const OVERVIEW = { x: 500, y: 290, z: 0.68 };

const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');

export const Journey: React.FC = () => {
  const root = useRef<HTMLElement>(null);
  const cam = useRef<SVGGElement>(null);
  const [at, setAt] = useState(-1); // -1 = overview
  const desktop = useMediaQuery('(min-width: 1024px)');
  const still = reducedMotion();
  const stop = at >= 0 ? STOPS[ROUTE[at]] : null;
  const lines = at >= 0 ? linesAt(ROUTE[at]) : [];
  const visited = useMemo(() => new Set(ROUTE.slice(0, Math.max(0, at) + 1)), [at]);

  useGSAP(
    () => {
      if (!desktop || still || !cam.current) return;
      // The camera is a transform on the map group: scale by z around the map's origin,
      // then move so the stop lands on AIM. svgOrigin pins the origin to the SVG's own
      // (0,0); a plain transformOrigin would use the group's bounding box instead.
      const frame = (x: number, y: number, z: number) => ({ x: AIM.x - x * z, y: AIM.y - y * z, scale: z });
      const all = frame(OVERVIEW.x, OVERVIEW.y, OVERVIEW.z);
      gsap.set(cam.current, { svgOrigin: '0 0', ...all });

      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: root.current,
          start: 'top top',
          end: `+=${ROUTE.length * 55 + 120}%`,
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          // which stop owns this moment: the timeline has one label per stop
          onUpdate: (st) => {
            const t = st.progress * tl.duration();
            let k = -1;
            ROUTE.forEach((_, i) => {
              if (t >= tl.labels[`s${i}`] - 0.35) k = i;
            });
            if (t > tl.labels.out - 0.2) k = -1;
            setAt((p) => (p === k ? p : k));
          },
        },
      });
      // 1: fly from the overview to Pune
      tl.to({}, { duration: 0.5 });
      ROUTE.forEach((id, i) => {
        const s = STOPS[id];
        tl.to(cam.current, { ...frame(s.x, s.y, ZOOM), duration: 1 });
        tl.addLabel(`s${i}`);
        tl.to({}, { duration: 0.6 }); // hold on the stop so its card can be read
      });
      // pull back to the whole route
      tl.addLabel('out');
      tl.to(cam.current, { ...all, duration: 1.2 });
      tl.to({}, { duration: 0.6 });
    },
    { scope: root, dependencies: [desktop, still] }
  );

  // Phones and reduced motion: the same route as a plain list.
  if (!desktop || still) return <JourneyList />;

  return (
    <section ref={root} id="experience" className="journey relative h-[100svh] overflow-hidden bg-ink text-[#EDEDEA]">
      {/* the map, full bleed */}
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full" viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} preserveAspectRatio="xMidYMid meet">
        <defs>
          <pattern id="jgrid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" stroke="rgba(237,237,234,.05)" strokeWidth=".5" />
          </pattern>
          <pattern id="jgrid-big" width="100" height="100" patternUnits="userSpaceOnUse">
            <path d="M100 0H0V100" fill="none" stroke="rgba(237,237,234,.08)" strokeWidth=".6" />
          </pattern>
        </defs>
        <g ref={cam}>
          <rect x={-600} y={-600} width={2400} height={1800} fill="url(#jgrid)" />
          <rect x={-600} y={-600} width={2400} height={1800} fill="url(#jgrid-big)" />
          {/* lines: muted, thin; visited stretches of the route go solid */}
          {LINES.map((l) => (
            <path key={l.id} d={path(l.path)} fill="none" stroke={TONE[l.id]} strokeOpacity={0.55} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {/* stations */}
          {ROUTE.map((id, i) => {
            const s = STOPS[id];
            const here = i === at;
            const seen = visited.has(id) && at >= 0;
            const end = id === 'pune' || id === 'tokyo';
            return (
              <g key={id}>
                {here && <circle cx={s.x} cy={s.y} r={14} fill="none" stroke={RED} strokeWidth={1} className="journey-ping" />}
                <circle cx={s.x} cy={s.y} r={end ? 6 : 4.2} fill={here ? RED : seen ? '#EDEDEA' : '#0E0E0F'} stroke={here ? RED : '#EDEDEA'} strokeOpacity={seen || here ? 1 : 0.5} strokeWidth={1.4} />
                <text
                  x={s.x}
                  y={s.at === 'up' ? s.y - 12 : s.y + 20}
                  textAnchor={id === 'pune' ? 'start' : id === 'tokyo' ? 'end' : 'middle'}
                  dx={id === 'pune' ? -6 : id === 'tokyo' ? 6 : 0}
                  fill={here ? '#FFFFFF' : 'rgba(237,237,234,.55)'}
                  style={{ font: `500 ${here ? 8.5 : 7}px "JetBrains Mono", monospace`, letterSpacing: '.08em', transition: 'fill .3s' }}
                >
                  {s.label.toUpperCase()}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {/* the edges fade into ink, so the map reads as a lit table under the camera */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 70% at 62% 50%, transparent 40%, #0E0E0F 100%)' }} />
      {/* the title band stays clean: the map fades out under it, and under the progress rail */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-[230px]" style={{ background: 'linear-gradient(#0E0E0F 62%, rgba(14,14,15,0))' }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-[120px]" style={{ background: 'linear-gradient(rgba(14,14,15,0), #0E0E0F 70%)' }} />

      {/* header */}
      <div className="absolute inset-x-0 top-0 z-10 mx-auto flex max-w-[1240px] items-start justify-between px-10 pt-24">
        <div>
          <Kicker n="05">THE JOURNEY · 旅</Kicker>
          <h2 className="mt-5 font-display text-[clamp(2rem,3.4vw,3.2rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
            Pune to Tokyo<span className="text-[#EDEDEA]/30">, one stop at a time.</span>
          </h2>
        </div>
        <a {...link('/journey')} className="mt-2 rounded-full border border-[#EDEDEA]/20 px-4 py-2 font-mono-label text-[11px] tracking-[0.16em] hover:bg-[#EDEDEA] hover:text-[#0E0E0F] transition-colors">
          FULL STORY →
        </a>
      </div>

      {/* the card for the current stop */}
      <div className="absolute left-[max(2.5rem,calc((100vw-1240px)/2+2.5rem))] top-1/2 z-10 w-[min(380px,32vw)] -translate-y-[38%]">
        <div key={at} className="journey-card border border-[#EDEDEA]/12 bg-[#0E0E0F]/88 p-7 backdrop-blur-md" style={{ borderLeft: `2px solid ${at >= 0 ? RED : 'rgba(237,237,234,.12)'}` }}>
          {stop ? (
            <>
              <div className="flex items-center justify-between font-mono-label text-[10.5px] tracking-[0.2em]">
                <span className="text-[#EDEDEA]/50">
                  STOP <span className="text-[#EDEDEA]">{String(at + 1).padStart(2, '0')}</span> / {ROUTE.length}
                </span>
                <span className="text-[#EDEDEA]/50">{stop.when.toUpperCase()}</span>
              </div>
              <h3 className="mt-5 font-display text-[30px] font-extrabold leading-[1.02] tracking-[-0.035em]">{stop.label}</h3>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono-label text-[10px] tracking-[0.18em]">
                {lines.map((l) => (
                  <span key={l.id} className="flex items-center gap-1.5 text-[#EDEDEA]/60">
                    <span className="h-[2px] w-3" style={{ background: TONE[l.id] }} />
                    {l.name.toUpperCase()}
                  </span>
                ))}
              </div>
              {stop.stat && (
                <p className="mt-5 border-y border-[#EDEDEA]/10 py-3 font-display text-[22px] font-extrabold tracking-[-0.02em]" style={{ color: RED }}>
                  {stop.stat}
                </p>
              )}
              <p className="mt-4 text-[15px] leading-relaxed text-[#EDEDEA]/72">{stop.body}</p>
            </>
          ) : (
            <>
              <p className="font-mono-label text-[10.5px] tracking-[0.2em] text-[#EDEDEA]/50">{ROUTE.length} STOPS · 4 LINES · 2024 → NEXT</p>
              <h3 className="mt-5 font-display text-[30px] font-extrabold leading-[1.02] tracking-[-0.035em]">Every line points outward.</h3>
              <p className="mt-4 text-[15px] leading-relaxed text-[#EDEDEA]/72">Learning, work, leadership and competition. Scroll to ride the route in the order it happened.</p>
              <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 font-mono-label text-[10px] tracking-[0.18em] text-[#EDEDEA]/60">
                {LINES.map((l) => (
                  <span key={l.id} className="flex items-center gap-1.5">
                    <span className="h-[2px] w-3" style={{ background: TONE[l.id] }} />
                    {l.name.toUpperCase()}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* progress along the bottom: one tick per stop */}
      <div className="absolute inset-x-0 bottom-0 z-10 mx-auto max-w-[1240px] px-10 pb-8">
        <div className="flex items-center gap-1.5">
          {ROUTE.map((id, i) => (
            <span key={id} className="h-[3px] flex-1 transition-colors duration-300" style={{ background: i === at ? RED : i < at ? 'rgba(237,237,234,.55)' : 'rgba(237,237,234,.12)' }} />
          ))}
        </div>
        <div className="mt-3 flex justify-between font-mono-label text-[10px] tracking-[0.22em] text-[#EDEDEA]/45">
          <span>PNQ · 2024</span>
          <span className="text-[#EDEDEA]">{stop ? `${stop.label.toUpperCase()} · ${stop.when.toUpperCase()}` : 'OVERVIEW'}</span>
          <span>東京 · NEXT</span>
        </div>
      </div>
    </section>
  );
};

/** Phones and reduced motion: the route as a clean vertical timeline. */
const JourneyList: React.FC = () => (
  <section id="experience" className="relative bg-ink py-24 text-[#EDEDEA]">
    <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
      <Kicker n="05">THE JOURNEY · 旅</Kicker>
      <h2 className="mt-6 font-display text-[clamp(2.2rem,8vw,3.2rem)] font-extrabold leading-[0.95] tracking-[-0.04em]">
        Pune to Tokyo<span className="text-[#EDEDEA]/30">, one stop at a time.</span>
      </h2>
      <ol className="relative mt-12 border-l border-[#EDEDEA]/15 pl-6">
        {ROUTE.map((id, i) => {
          const s = STOPS[id];
          return (
            <li key={id} className="relative pb-9 last:pb-0">
              <span className="absolute -left-[29px] top-1.5 h-[9px] w-[9px] rounded-full border border-[#EDEDEA] bg-[#0E0E0F]" style={i === ROUTE.length - 1 ? { background: RED, borderColor: RED } : undefined} />
              <p className="font-mono-label text-[10px] tracking-[0.2em] text-[#EDEDEA]/50">
                {String(i + 1).padStart(2, '0')} · {s.when.toUpperCase()}
              </p>
              <h3 className="mt-1.5 font-display text-[22px] font-extrabold tracking-[-0.03em]">{s.label}</h3>
              {s.stat && <p className="mt-1.5 font-mono-label text-[13px] font-semibold" style={{ color: RED }}>{s.stat}</p>}
              <p className="mt-2 text-[15px] leading-relaxed text-[#EDEDEA]/70">{s.body}</p>
            </li>
          );
        })}
      </ol>
      <a {...link('/journey')} className="mt-10 inline-flex rounded-full border border-[#EDEDEA]/20 px-5 py-2.5 font-mono-label text-[11px] tracking-[0.16em]">
        FULL STORY →
      </a>
    </div>
  </section>
);
