import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Kicker, MaskLine, prefersReduced, useSeen } from './motion';

/* ---------- a tiny hospital ---------- */

interface Node { id: string; x: number; y: number; room?: string; label?: string }

const NODES: Node[] = [
  { id: 'E', x: 40, y: 200, label: 'You are here' },
  { id: 'C1', x: 150, y: 200 },
  { id: 'C2', x: 300, y: 200 },
  { id: 'C3', x: 450, y: 200 },
  { id: 'C4', x: 600, y: 200 },
  { id: 'REC', x: 150, y: 110, room: 'Reception' },
  { id: 'CAR', x: 300, y: 110, room: 'Cardiology OPD' },
  { id: 'XR', x: 450, y: 110, room: 'X-Ray' },
  { id: 'PH', x: 600, y: 110, room: 'Pharmacy' },
  { id: 'EM', x: 150, y: 290, room: 'Emergency' },
  { id: 'CH', x: 300, y: 290, room: 'Children’s Ward' },
  { id: 'LAB', x: 450, y: 290, room: 'Blood Test Lab' },
  { id: 'OR', x: 600, y: 290, room: 'Orthopaedics' },
];
const EDGES: [string, string][] = [
  ['E', 'C1'], ['C1', 'C2'], ['C2', 'C3'], ['C3', 'C4'],
  ['C1', 'REC'], ['C2', 'CAR'], ['C3', 'XR'], ['C4', 'PH'],
  ['C1', 'EM'], ['C2', 'CH'], ['C3', 'LAB'], ['C4', 'OR'],
];
const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));

/** Multilingual aliases. This is the idea behind NavCore's alias vectors, in miniature. */
const ALIASES: Record<string, string[]> = {
  CAR: ['cardiology', 'heart', 'heart doctor', 'cardiac', 'dil', 'dil ke doctor', 'dil ka doctor', 'हृदय', 'दिल', 'हृदयरोग', 'हृदयरोग तज्ञ', 'हृदय विभाग'],
  PH: ['pharmacy', 'medicine', 'medicines', 'chemist', 'dawai', 'dawa', 'dawai ki dukaan', 'दवाई', 'दवा', 'औषध', 'औषधालय', 'medical store'],
  XR: ['x-ray', 'xray', 'x ray', 'scan', 'radiology', 'एक्स-रे', 'एक्सरे', 'क्ष-किरण'],
  LAB: ['lab', 'blood test', 'blood', 'khoon', 'khoon ki jaanch', 'jaanch', 'test', 'रक्त', 'रक्त तपासणी', 'खून', 'जांच', 'लॅब'],
  EM: ['emergency', 'casualty', 'accident', 'urgent', 'emergency room', 'आपातकालीन', 'आपत्कालीन', 'इमर्जन्सी', 'अपघात'],
  CH: ['children', 'child', 'kids', 'baby', 'paediatric', 'pediatric', 'bachche', 'bachchon', 'बच्चे', 'बच्चों', 'मुले', 'बालरोग', 'लहान मुले'],
  OR: ['orthopaedics', 'orthopedic', 'ortho', 'bone', 'bones', 'fracture', 'haddi', 'haddi ka doctor', 'हड्डी', 'हाड', 'अस्थिरोग'],
  REC: ['reception', 'help desk', 'enquiry', 'inquiry', 'registration', 'counter', 'पूछताछ', 'चौकशी', 'नोंदणी'],
};

const HINDI_WORDS = ['कहाँ', 'कहां', 'है', 'मुझे', 'जाना', 'कैसे', 'का', 'की', 'के'];
const MARATHI_WORDS = ['कुठे', 'आहे', 'मला', 'जायचे', 'कसे', 'चा', 'ची', 'चे', 'तपासणी'];
const HINGLISH_WORDS = ['kahan', 'kaha', 'hai', 'mujhe', 'jana', 'kaise', 'ke', 'ka', 'ki', 'dil', 'dawai', 'khoon', 'haddi', 'bachche'];

function detectLanguage(q: string): string {
  if (/[\u0900-\u097F]/.test(q)) {
    if (MARATHI_WORDS.some((w) => q.includes(w)) || /[ळॅ]/.test(q)) return 'Marathi';
    if (HINDI_WORDS.some((w) => q.includes(w))) return 'Hindi';
    return 'Hindi / Marathi';
  }
  const words = q.toLowerCase().split(/[^a-z]+/);
  if (words.some((w) => HINGLISH_WORDS.includes(w))) return 'Hindi-English';
  return 'English';
}

/** Character-trigram similarity: tolerant of typos like "cardiolgy". */
function trigrams(s: string) {
  const t = `  ${s.toLowerCase()} `;
  const out = new Set<string>();
  for (let i = 0; i < t.length - 2; i++) out.add(t.slice(i, i + 3));
  return out;
}
function sim(a: string, b: string) {
  const A = trigrams(a);
  const B = trigrams(b);
  let inter = 0;
  A.forEach((g) => B.has(g) && inter++);
  return inter / Math.max(1, Math.min(A.size, B.size));
}

function resolve(q: string): { id: string; score: number; alias: string } | null {
  const text = q.toLowerCase().trim();
  if (!text) return null;
  let best = { id: '', score: 0, alias: '' };
  for (const [id, list] of Object.entries(ALIASES)) {
    for (const alias of list) {
      let s = text.includes(alias.toLowerCase()) ? 1 + alias.length / 40 : 0;
      if (!s) {
        // compare the alias against every window of words in the query
        const words = text.split(/\s+/);
        const n = alias.split(/\s+/).length;
        for (let i = 0; i + n <= words.length; i++) s = Math.max(s, sim(words.slice(i, i + n).join(' '), alias));
      }
      if (s > best.score) best = { id, score: s, alias };
    }
  }
  return best.score >= 0.5 ? best : null;
}

/** Breadth-first search on the corridor graph (the real system uses NetworkX). */
function route(to: string): string[] {
  const adj: Record<string, string[]> = {};
  EDGES.forEach(([a, b]) => {
    (adj[a] ??= []).push(b);
    (adj[b] ??= []).push(a);
  });
  const prev: Record<string, string | null> = { E: null };
  const q = ['E'];
  while (q.length) {
    const c = q.shift()!;
    if (c === to) break;
    for (const n of adj[c] ?? []) if (!(n in prev)) { prev[n] = c; q.push(n); }
  }
  const path: string[] = [];
  for (let c: string | null = to; c; c = prev[c] ?? null) path.unshift(c);
  return path;
}

function directions(path: string[]): string[] {
  const dest = byId[path[path.length - 1]];
  // the walker faces east along the corridor, so rooms above it are on the left
  const doors = path.filter((id) => id.startsWith('C')).length;
  const side = dest.y < 200 ? 'left' : 'right';
  const walk = doors === 1 ? 'Walk to the first door' : `Walk straight about ${doors * 15} metres`;
  return [`${walk} along the main corridor.`, `${dest.room} is on your ${side}.`];
}

const EXAMPLES = ['dil ke doctor kahan hai', 'मला औषध कुठे मिळेल', 'खून की जांच कहाँ है', 'cardiolgy', 'haddi ka doctor'];

interface Result { lang: string; id: string; alias: string; score: number; path: string[]; ms: number; steps: string[] }

/** A working, in-browser mini NavCore. Type in your own language, get a route you can walk.
    Lives inside the NavCore project page; `embedded` drops the section frame and takes the page's colours. */
export const NavKiosk: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<Result | null>(null);
  const [miss, setMiss] = useState(false);
  const [draw, setDraw] = useState(0);
  const [headRef, seen] = useSeen<HTMLDivElement>(0.3);
  const raf = useRef(0);

  const run = (text: string) => {
    const t0 = performance.now();
    const hit = resolve(text);
    if (!hit) {
      setRes(null);
      setMiss(true);
      return;
    }
    const path = route(hit.id);
    const ms = performance.now() - t0;
    setMiss(false);
    setRes({ lang: detectLanguage(text), id: hit.id, alias: hit.alias, score: Math.min(1, hit.score), path, ms, steps: directions(path) });
  };

  // animate the route line each time a new result arrives
  useEffect(() => {
    cancelAnimationFrame(raf.current);
    if (!res) return;
    if (prefersReduced()) {
      setDraw(1);
      return;
    }
    setDraw(0);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setDraw(1 - Math.pow(1 - t, 3));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [res]);

  const pathD = useMemo(() => (res ? res.path.map((id, i) => `${i ? 'L' : 'M'} ${byId[id].x} ${byId[id].y}`).join(' ') : ''), [res]);

  const Outer = embedded ? 'div' : 'section';
  return (
    <Outer {...(embedded ? {} : { id: 'navcore' })} className={embedded ? 'relative' : 'relative bg-ink text-[#EDEDEA] py-28 sm:py-36'}>
      <div className={embedded ? '' : 'mx-auto max-w-[1240px] px-6 sm:px-10'}>
        <div ref={headRef} className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
          <div className="lg:col-span-7">
            {!embedded && <Kicker n="03">NAVCORE · TRY IT</Kicker>}
            <h2 className={`${embedded ? '' : 'mt-8 '}font-display font-extrabold tracking-[-0.045em] leading-[0.92] text-[clamp(2.4rem,5.2vw,4.8rem)]`}>
              <MaskLine on={seen}>Ask in your language.</MaskLine>
              <MaskLine on={seen} delay={120}>
                <span className="text-[#FF3B2F]">Walk to the right door.</span>
              </MaskLine>
            </h2>
          </div>
          <p className={`lg:col-span-5 text-[16px] leading-relaxed ${embedded ? 'sky-muted' : 'text-[#EDEDEA]/60'}`}>
            Hospital visitors don’t say “Cardiology OPD”. They say <i>dil ke doctor</i>. Keyword search got 39% of them right, and 0% in Marathi.
            NavCore gets 76%. This is a small version running in your browser. Try it.
          </p>
        </div>

        <div className="mt-14 overflow-hidden rounded-[28px] border border-[#EDEDEA]/12 bg-[#1C1A15] text-[#EDEDEA]">
          {/* kiosk top bar */}
          <div className="flex items-center justify-between border-b border-[#EDEDEA]/10 px-5 py-3 font-mono-label text-[10.5px] tracking-[0.18em] text-[#EDEDEA]/45">
            <span>NAVCORE KIOSK · GROUND FLOOR</span>
            <span className="flex items-center gap-2 text-[#7FD18B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7FD18B]" /> OFFLINE · ON-DEVICE
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* input + reasoning */}
            <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[#EDEDEA]/10 p-6 sm:p-8">
              <form
                data-hint="Type in any language"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(q);
                }}
              >
                <label htmlFor="nav-q" className="font-mono-label text-[10.5px] tracking-[0.2em] text-[#EDEDEA]/45">WHERE DO YOU WANT TO GO?</label>
                <div className="mt-3 flex gap-2">
                  <input
                    id="nav-q"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="e.g. dil ke doctor kahan hai"
                    autoComplete="off"
                    className="min-w-0 flex-1 rounded-xl border border-[#EDEDEA]/15 bg-[#0F0E0B] px-4 py-3 text-[16px] text-[#EDEDEA] placeholder:text-[#EDEDEA]/30 outline-none focus:border-[#FF3B2F]"
                  />
                  <button type="submit" className="rounded-xl bg-[#FF3B2F] px-5 font-semibold text-white hover:bg-[#E82C20] cursor-pointer">Go</button>
                </div>
              </form>
              <div className="mt-4 flex flex-wrap gap-2">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setQ(ex);
                      run(ex);
                    }}
                    className="rounded-full border border-[#EDEDEA]/15 px-3 py-1.5 text-[13px] text-[#EDEDEA]/75 hover:border-[#FF3B2F] hover:text-[#EDEDEA] cursor-pointer"
                  >
                    {ex}
                  </button>
                ))}
              </div>

              <div className="mt-8 min-h-[190px] font-mono-label text-[12px] leading-[1.9]" aria-live="polite">
                {res ? (
                  <ol className="space-y-1">
                    <li className="kiosk-step" style={{ animationDelay: '0ms' }}><span className="text-[#EDEDEA]/40">language</span> → <b className="text-[#EDEDEA]">{res.lang}</b></li>
                    <li className="kiosk-step" style={{ animationDelay: '120ms' }}><span className="text-[#EDEDEA]/40">matched</span> → “{res.alias}” <span className="text-[#EDEDEA]/40">({Math.round(res.score * 100)}%)</span></li>
                    <li className="kiosk-step" style={{ animationDelay: '240ms' }}><span className="text-[#EDEDEA]/40">destination</span> → <b className="text-[#FF3B2F]">{byId[res.id].room}</b></li>
                    <li className="kiosk-step" style={{ animationDelay: '360ms' }}><span className="text-[#EDEDEA]/40">route</span> → graph search, {res.path.length - 1} hops</li>
                    <li className="kiosk-step" style={{ animationDelay: '480ms' }}><span className="text-[#EDEDEA]/40">time</span> → {res.ms < 0.1 ? '<0.1' : res.ms.toFixed(1)} ms in your browser</li>
                    <li className="kiosk-step pt-3 font-sans text-[15px] leading-relaxed text-[#EDEDEA]" style={{ animationDelay: '600ms' }}>
                      {res.steps.join(' ')}
                    </li>
                  </ol>
                ) : miss ? (
                  <p className="text-[#EDEDEA]/60">
                    Not sure where that is. The real NavCore would ask you to rephrase or choose between options. That part is published as a known limit.
                  </p>
                ) : (
                  <p className="text-[#EDEDEA]/35">Type a place, or tap an example. Hindi, Marathi, English and mixed all work.</p>
                )}
              </div>
            </div>

            {/* floor plan */}
            <div className="lg:col-span-7 p-4 sm:p-8">
              <svg viewBox="0 0 690 380" className="h-auto w-full" role="img" aria-label={res ? `Route to ${byId[res.id].room}` : 'Hospital floor plan'}>
                <rect x="20" y="40" width="654" height="320" rx="18" fill="none" stroke="#EDEDEA" strokeOpacity="0.18" strokeWidth="2" />
                <rect x="90" y="182" width="584" height="36" fill="#EDEDEA" fillOpacity="0.04" />
                {NODES.filter((n) => n.room).map((n) => {
                  const on = res?.id === n.id;
                  const top = n.y < 200;
                  return (
                    <g key={n.id}>
                      <rect
                        x={n.x - 62}
                        y={top ? 52 : 228}
                        width="124"
                        height="120"
                        rx="10"
                        fill={on ? '#FF3B2F' : '#EDEDEA'}
                        fillOpacity={on ? 0.16 : 0.03}
                        stroke={on ? '#FF3B2F' : '#EDEDEA'}
                        strokeOpacity={on ? 0.9 : 0.14}
                        style={{ transition: 'all .4s' }}
                      />
                      <text x={n.x} y={top ? 82 : 336} textAnchor="middle" fontSize="12.5" fontFamily="var(--font-sans)" fill="#EDEDEA" fillOpacity={on ? 1 : 0.55}>
                        {n.room}
                      </text>
                      <rect x={n.x - 14} y={top ? 168 : 224} width="28" height="8" rx="2" fill="#1C1A15" />
                    </g>
                  );
                })}
                <path d={`M 40 200 L 674 200`} stroke="#EDEDEA" strokeOpacity="0.12" strokeWidth="2" strokeDasharray="4 8" />
                {res && (
                  <>
                    <path d={pathD} fill="none" stroke="#FF3B2F" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - draw} />
                    {draw >= 1 && (
                      <g transform={`translate(${byId[res.id].x} ${byId[res.id].y})`}>
                        <circle r="18" fill="#FF3B2F" opacity="0.2" className="journey-pulse" />
                        <circle r="7" fill="#FF3B2F" />
                      </g>
                    )}
                  </>
                )}
                <g transform="translate(40 200)">
                  <circle r="9" fill="#7FD18B" />
                  <text x="0" y="-18" textAnchor="middle" fontSize="11" fontFamily="var(--font-mono)" fill="#7FD18B">YOU</text>
                </g>
              </svg>
              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#EDEDEA]/10 pt-4 font-mono-label text-[11px]">
                <div><div className="text-[#EDEDEA]/40">REAL SYSTEM</div><div className="mt-1 text-[#EDEDEA]">76% accuracy</div></div>
                <div><div className="text-[#EDEDEA]/40">BASELINE</div><div className="mt-1 text-[#EDEDEA]">39% keyword</div></div>
                <div><div className="text-[#EDEDEA]/40">P50 ON CPU</div><div className="mt-1 text-[#EDEDEA]">16.6 ms</div></div>
              </div>
            </div>
          </div>
        </div>
        <p className={`mt-4 font-mono-label text-[10.5px] tracking-[0.12em] ${embedded ? 'sky-faint' : 'text-[#EDEDEA]/35'}`}>
          DEMO USES A SMALL ALIAS TABLE AND TRIGRAM MATCHING. THE REAL NAVCORE USES MULTILINGUAL-E5 VECTORS IN QDRANT, A NETWORKX GRAPH AND AN 8-NODE LANGGRAPH WORKFLOW.
        </p>
      </div>
    </Outer>
  );
};
