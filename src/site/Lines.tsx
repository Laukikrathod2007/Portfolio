import React, { useMemo, useState } from 'react';
import { Kicker, MaskLine, prefersReduced, useSeen } from './motion';
import { link } from '../work/router';

/* 07 · The lines. Experience as a metro map: four lines (learning, work,
   leadership, competition) that leave Pune in 2024 and all point outward. */

export type LineId = 'learn' | 'work' | 'lead' | 'comp';

export const LINES: { id: LineId; name: string; jp: string; color: string; path: [number, number][]; stops: string[] }[] = [
  { id: 'learn', name: 'Learning', jp: '学', color: '#3D7BE0', path: [[90, 290], [380, 290], [470, 200], [790, 200], [880, 290], [910, 290]], stops: ['pune', 'code', 'dsa', 'amazon', 'japanese', 'tokyo'] },
  { id: 'work', name: 'Work', jp: '仕', color: '#E08A2B', path: [[90, 290], [270, 470], [730, 470], [910, 290]], stops: ['pune', 'iit', 'infosys', 'tokyo'] },
  { id: 'lead', name: 'Leadership', jp: '導', color: '#2FA36B', path: [[90, 290], [270, 110], [790, 110], [910, 230], [910, 290]], stops: ['pune', 'oss', 'campus', 'gemini', 'audience', 'tokyo'] },
  { id: 'comp', name: 'Competition', jp: '競', color: '#FF3B2F', path: [[330, 290], [420, 380], [820, 380], [910, 290]], stops: ['dsa', 'wins', 'sih', 'icpc', 'tokyo'] },
];

export interface Stop {
  x: number;
  y: number;
  label: string;
  when: string;
  body: string;
  stat?: string;
  /** label position relative to the dot */
  at: 'up' | 'down';
}

export const STOPS: Record<string, Stop> = {
  pune: { x: 90, y: 290, label: 'Pune', when: '2024', at: 'down', body: 'Started B.Tech IT at JSPM RSCOE. The plan was to become a doctor, and in the first year I knew no code.' },
  code: { x: 210, y: 290, label: 'First line of code', when: '2024', at: 'up', body: 'Started from “what is a variable?”. Kept going because building things felt like the best kind of puzzle.' },
  dsa: { x: 330, y: 290, label: '500+ problems', when: '2024 – now', at: 'up', stat: '350+ on LeetCode', body: 'Daily problem solving across four judges. This is where the learning line meets the competition line.' },
  amazon: { x: 540, y: 200, label: 'Amazon ML School', when: 'Selected', at: 'up', body: 'Selected for Amazon’s machine learning summer school.' },
  japanese: { x: 720, y: 200, label: '???', when: 'Now', at: 'up', body: 'Learning Japanese because I love the culture and the idea of craft. The 日本へ section below has more.' },
  iit: { x: 450, y: 470, label: 'IIT Ropar · VLED Lab', when: 'May – Aug 2026', at: 'down', stat: '−95% manual effort', body: 'AI/ML intern. Built CertifyPro end to end with FastAPI, SQLAlchemy and pandas. It generated and emailed 500+ certificates, with a log and retry for every email.' },
  infosys: { x: 640, y: 470, label: 'Infosys Springboard', when: 'Aug 2026 – now', at: 'down', body: 'AI intern. Building a U-Net model in PyTorch to isolate coronary arteries and detect stenosis.' },
  oss: { x: 320, y: 110, label: 'Hacktoberfest', when: 'Oct 2025', at: 'up', stat: 'Super Contributor', body: 'My first pull requests went to strangers’ repositories. Finished as a Hacktoberfest 2025 Super Contributor.' },
  campus: { x: 460, y: 110, label: 'Campus Lead', when: '2026', at: 'up', body: 'Campus Lead for Open Source Connect, getting other students to their first contribution.' },
  gemini: { x: 610, y: 110, label: 'Gemini Ambassador', when: '2026', at: 'up', stat: '100+ students', body: 'Google Gemini Student Ambassador. Ran 5+ workshops on Google’s AI tools for 100+ students.' },
  audience: { x: 770, y: 110, label: '5,500+ readers', when: 'Now', at: 'up', body: 'I write on LinkedIn about what I build and what broke. 5,500+ people follow along.' },
  wins: { x: 480, y: 380, label: 'Hackathon wins', when: 'Aug 2025 – now', at: 'down', stat: 'Started: top 10 at Techneeti', body: 'Won Data Axle, DCN and Abhudaya with my team, and Model X and a poster presentation on my own. 2nd runner-up at Tech Manthan, regionalist at the OpenAI Buildathon.' },
  sih: { x: 630, y: 380, label: 'Smart India Hackathon', when: '2026', at: 'down', body: 'Led Team Midnight Ciphers on DrillWise, an offset-well memory for Oil India drilling engineers.' },
  icpc: { x: 780, y: 380, label: 'ICPC Asia West', when: '2026', at: 'down', stat: 'India prelims rank 175', body: 'Team lead of Midnight Ciphers. Qualified for the ICPC Asia West onsite regional.' },
  tokyo: { x: 910, y: 290, label: 'Anywhere next', when: 'Next', at: 'down', body: 'Every line leads out of Pune. Remote or on-site, any country, any time zone. Japan is on my list because I’m learning the language, not because it’s the only place I’d go.' },
};

const d = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
export const linesAt = (id: string) => LINES.filter((l) => l.stops.includes(id));

export const Lines: React.FC = () => {
  const [ref, seen] = useSeen<HTMLDivElement>(0.25);
  const [line, setLine] = useState<LineId | null>(null);
  const [stop, setStop] = useState<string>('dsa');
  const s = STOPS[stop];
  const at = linesAt(stop);
  const reduced = prefersReduced();
  const active = line ? LINES.find((l) => l.id === line)! : null;
  const mobileStops = useMemo(() => (active ?? LINES[0]).stops, [active]);

  const choose = (id: string) => {
    setStop(id);
    // tapping a station that isn't on the chosen line shows every line again
    if (active && !active.stops.includes(id)) setLine(null);
  };

  return (
    <section id="experience" className="relative bg-ink text-[#EDEDEA] py-28 sm:py-36 overflow-hidden">
      <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
        <div ref={ref} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-7">
            <Kicker n="05">THE LINES · 路線図</Kicker>
            <h2 className="mt-8 font-display font-extrabold tracking-[-0.045em] leading-[0.92] text-[clamp(2.6rem,5.6vw,5.2rem)]">
              <MaskLine on={seen}>Four lines out of Pune.</MaskLine>
              <MaskLine on={seen} delay={120}>
                <span className="text-[#FF3B2F]">All of them point outward.</span>
              </MaskLine>
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-[17px] leading-relaxed text-[#EDEDEA]/65">
              My experience as a metro map. Pick a line to ride it, or tap any station. Where lines cross, one thing taught me two things.
            </p>
            <a {...link('/journey')} className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#EDEDEA]/20 px-5 py-2.5 text-sm font-semibold hover:bg-[#EDEDEA] hover:text-[#0E0E0F] transition-colors">
              Read the whole journey →
            </a>
          </div>
        </div>

        {/* line picker */}
        <div className="mt-12 flex flex-wrap gap-2" role="group" aria-label="Choose a line">
          {LINES.map((l) => {
            const on = line === l.id;
            return (
              <button
                key={l.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  setLine(on ? null : l.id);
                  if (!on) setStop(l.stops[1]);
                }}
                className="inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-[14px] font-semibold transition-all cursor-pointer"
                style={on ? { background: l.color, color: '#fff' } : { border: '1px solid rgba(237,237,234,.16)', color: 'rgba(237,237,234,.85)' }}
              >
                <span className="grid h-6 w-6 place-items-center rounded-full font-jp text-[12px]" style={{ background: on ? 'rgba(255,255,255,.22)' : l.color, color: '#fff' }}>
                  {l.jp}
                </span>
                {l.name}
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* the map (tablet and up) */}
          <div className="hidden md:block lg:col-span-8 rounded-3xl border border-[#EDEDEA]/10 bg-[#100F0C] p-4" style={{ backgroundImage: 'radial-gradient(rgba(237,237,234,0.06) 1px, transparent 1px)', backgroundSize: '24px 24px' }}>
            <svg viewBox="40 50 940 470" data-hint="Click a station" className="w-full h-auto" role="img" aria-label="Metro map of my experience">
              {LINES.map((l, i) => {
                const dim = active && active.id !== l.id;
                return (
                  <g key={l.id} style={{ opacity: dim ? 0.15 : 1, transition: 'opacity .35s' }}>
                    <path
                      id={`line-${l.id}`}
                      d={d(l.path)}
                      fill="none"
                      stroke={l.color}
                      strokeWidth={active?.id === l.id ? 11 : 8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pathLength={1}
                      strokeDasharray="1"
                      strokeDashoffset={seen ? 0 : 1}
                      style={{ transition: `stroke-dashoffset 1.6s ${0.2 + i * 0.18}s cubic-bezier(.3,.7,.2,1), stroke-width .3s` }}
                    />
                  </g>
                );
              })}

              {/* a train rides the chosen line */}
              {active && !reduced && (
                <g key={active.id}>
                  <circle r="9" fill="#EDEDEA" stroke={active.color} strokeWidth="4">
                    <animateMotion dur="7s" repeatCount="indefinite" rotate="auto">
                      <mpath href={`#line-${active.id}`} />
                    </animateMotion>
                  </circle>
                </g>
              )}

              {Object.entries(STOPS).map(([id, st], i) => {
                const ls = linesAt(id);
                const inter = ls.length > 1;
                const onLine = !active || ls.some((l) => l.id === active.id);
                const sel = id === stop;
                const end = id === 'pune' || id === 'tokyo';
                return (
                  <g
                    key={id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${st.label}, ${st.when}`}
                    onClick={() => choose(id)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), choose(id))}
                    className="cursor-pointer outline-none"
                    style={{ opacity: seen ? (onLine ? 1 : 0.25) : 0, transition: `opacity .5s ${seen && !active ? 0.9 + i * 0.05 : 0}s` }}
                  >
                    <circle cx={st.x} cy={st.y} r="26" fill="transparent" />
                    {sel && <circle cx={st.x} cy={st.y} r="20" fill="none" stroke="#EDEDEA" strokeOpacity=".35" strokeWidth="2" className="journey-pulse" />}
                    <circle
                      cx={st.x}
                      cy={st.y}
                      r={end ? 14 : inter ? 12 : 8}
                      fill={sel ? '#EDEDEA' : '#100F0C'}
                      stroke={inter || end ? '#EDEDEA' : ls[0]?.color}
                      strokeWidth={inter || end ? 5 : 4}
                    />
                    <text
                      x={st.x}
                      y={st.at === 'up' ? st.y - 24 : st.y + 36}
                      textAnchor={id === 'pune' ? 'start' : id === 'tokyo' ? 'end' : 'middle'}
                      dx={id === 'pune' ? -14 : id === 'tokyo' ? 14 : 0}
                      fill={sel ? '#FFFFFF' : 'rgba(237,237,234,.78)'}
                      style={{ font: `${sel ? 700 : 600} 15px "Bricolage Grotesque", system-ui, sans-serif` }}
                    >
                      {st.label}
                    </text>
                    {end && (
                      <text x={st.x} y={st.y + 56} textAnchor={id === 'pune' ? 'start' : 'end'} dx={id === 'pune' ? -14 : 14} fill="rgba(237,237,234,.45)" style={{ font: '600 11px "JetBrains Mono", monospace', letterSpacing: '.18em' }}>
                        {id === 'pune' ? 'PNQ · 2024' : '東京 · NRT'}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* phones: the chosen line as a vertical route */}
          <ol className="md:hidden relative pl-8">
            <span className="absolute left-[11px] top-2 bottom-2 w-[5px] rounded-full" style={{ background: (active ?? LINES[0]).color }} />
            {mobileStops.map((id) => {
              const st = STOPS[id];
              const sel = id === stop;
              return (
                <li key={id} className="relative pb-5 last:pb-0">
                  <button type="button" onClick={() => choose(id)} className="flex w-full items-start gap-3 text-left cursor-pointer">
                    <span className="absolute -left-[27px] top-1 h-4 w-4 rounded-full border-4" style={{ background: sel ? '#EDEDEA' : '#0E0E0F', borderColor: linesAt(id).length > 1 ? '#EDEDEA' : (active ?? LINES[0]).color }} />
                    <span>
                      <span className={`block font-display text-[17px] ${sel ? 'font-extrabold' : 'font-semibold text-[#EDEDEA]/80'}`}>{st.label}</span>
                      <span className="block font-mono-label text-[10.5px] tracking-[0.14em] text-[#EDEDEA]/45">{st.when.toUpperCase()}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          {/* station card */}
          <div className="lg:col-span-4">
            <div key={stop} className="kiosk-step rounded-3xl border border-[#EDEDEA]/10 bg-[#141210] p-7 lg:sticky lg:top-24">
              <div className="flex flex-wrap items-center gap-2">
                {at.map((l) => (
                  <span key={l.id} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white" style={{ background: l.color }}>
                    <span className="font-jp">{l.jp}</span> {l.name}
                  </span>
                ))}
                {at.length > 1 && <span className="font-mono-label text-[10px] tracking-[0.18em] text-[#EDEDEA]/45">INTERCHANGE</span>}
              </div>
              <p className="mt-5 font-mono-label text-[11px] tracking-[0.2em] text-[#EDEDEA]/45">{s.when.toUpperCase()}</p>
              <h3 className="mt-2 font-display text-[30px] font-extrabold tracking-[-0.03em] leading-tight">{s.label}</h3>
              {s.stat && (
                <p className="mt-3 inline-block rounded-lg px-3 py-1.5 font-mono-label text-[13px] font-semibold" style={{ background: `${at[0]?.color ?? '#FF3B2F'}26`, color: at[0]?.color ?? '#FF3B2F' }}>
                  {s.stat}
                </p>
              )}
              <p className="mt-4 text-[16px] leading-relaxed text-[#EDEDEA]/70">{s.body}</p>
              <NextStops id={stop} onGo={choose} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/** The next station on every line that runs through this one. */
const NextStops: React.FC<{ id: string; onGo: (id: string) => void }> = ({ id, onGo }) => {
  const next = linesAt(id)
    .map((l) => ({ l, to: l.stops[l.stops.indexOf(id) + 1] }))
    .filter((x) => x.to);
  if (!next.length) return null;
  return (
    <div className="mt-6 border-t border-[#EDEDEA]/10 pt-5">
      <p className="font-mono-label text-[10.5px] tracking-[0.2em] text-[#EDEDEA]/40">NEXT STOP · 次</p>
      <div className="mt-3 flex flex-col gap-2">
        {next.map(({ l, to }) => (
          <button key={l.id} type="button" onClick={() => onGo(to)} className="group flex items-center justify-between gap-3 rounded-xl border border-[#EDEDEA]/10 px-4 py-3 text-left hover:border-[#EDEDEA]/30 transition-colors cursor-pointer">
            <span className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.color }} />
              <span className="font-semibold">{STOPS[to].label}</span>
            </span>
            <span className="text-[#EDEDEA]/40 group-hover:translate-x-1 transition-transform">→</span>
          </button>
        ))}
      </div>
    </div>
  );
};
