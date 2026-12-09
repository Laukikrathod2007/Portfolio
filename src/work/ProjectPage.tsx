import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, ExternalLink, Maximize2, Play } from 'lucide-react';
import { PROJECTS, STATUS_LABEL, type Project } from './projects';
import { link } from './router';
import { useHealth } from './useHealth';
import { Receipt, type RLine } from '../site/Receipt';
import { useSeen } from '../site/motion';
import { NavKiosk } from '../site/NavKiosk';
import { DriftClouds, SkyHero, skyVars, useRider } from './sky';

const Chapter: React.FC<{ n: string; label: string; accent: string; children: React.ReactNode; id?: string }> = ({ n, label, accent, children, id }) => {
  const [ref, seen] = useSeen<HTMLElement>(0.12);
  return (
    <section
      ref={ref}
      id={id}
      className="relative mx-auto max-w-[1180px] px-5 sm:px-10 py-20 sm:py-28"
      style={{ opacity: seen ? 1 : 0, transform: seen ? 'none' : 'translateY(26px)', transition: 'opacity .9s cubic-bezier(.2,.7,.2,1), transform 1s cubic-bezier(.2,.7,.2,1)' }}
    >
      <p className="flex items-center gap-3 font-mono-label text-[11px] tracking-[0.26em] sky-faint">
        <span style={{ color: accent }}>{n}</span>
        <span className="h-px w-8 border-t sky-line" />
        {label}
      </p>
      <div className="mt-8">{children}</div>
    </section>
  );
};

/** Interactive architecture: hover or tap a node to read what it does. */
const Architecture: React.FC<{ p: Project }> = ({ p }) => {
  const [on, setOn] = useState<string | null>(null);
  const [ref, seen] = useSeen<HTMLDivElement>(0.3);
  const byId = Object.fromEntries(p.arch.nodes.map((n) => [n.id, n]));
  const focus = on ? byId[on] : null;
  return (
    <div ref={ref}>
      <div className="relative aspect-[16/7] min-h-[260px] w-full sky-card" style={{ backgroundImage: 'radial-gradient(var(--line) 1px, transparent 1px)', backgroundSize: '22px 22px' }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {p.arch.edges.map(([a, b], i) => {
            const A = byId[a];
            const B = byId[b];
            const hot = on === a || on === b;
            return (
              <line
                key={i}
                x1={A.x}
                y1={A.y}
                x2={B.x}
                y2={B.y}
                stroke={hot ? p.accent : 'currentColor'}
                strokeOpacity={hot ? 0.9 : 0.18}
                strokeWidth={hot ? 0.5 : 0.3}
                vectorEffect="non-scaling-stroke"
                strokeDasharray="1"
                pathLength={1}
                strokeDashoffset={seen ? 0 : 1}
                style={{ transition: `stroke-dashoffset 1.1s ${i * 0.14}s cubic-bezier(.2,.7,.2,1), stroke .2s` }}
              />
            );
          })}
        </svg>
        {p.arch.nodes.map((n, i) => (
          <button
            key={n.id}
            type="button"
            onMouseEnter={() => setOn(n.id)}
            onMouseLeave={() => setOn(null)}
            onFocus={() => setOn(n.id)}
            onClick={() => setOn(on === n.id ? null : n.id)}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border px-3 py-2 text-left transition-all cursor-pointer"
            style={{
              left: `${n.x}%`,
              top: `${n.y}%`,
              borderColor: on === n.id ? p.accent : 'var(--line)',
              background: on === n.id ? `${p.accent}33` : 'var(--card-solid)',
              opacity: seen ? 1 : 0,
              transform: `translate(-50%, -50%) scale(${seen ? 1 : 0.8})`,
              transitionDelay: seen ? `${0.2 + i * 0.12}s` : '0s',
            }}
          >
            <span className="block font-display text-[13px] sm:text-[15px] font-bold whitespace-nowrap">{n.label}</span>
            <span className="hidden sm:block font-mono-label text-[10px] sky-faint whitespace-nowrap">{n.sub}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 min-h-[1.5em] font-mono-label text-[12px] sky-muted">{focus ? `${focus.label}: ${focus.sub}` : 'Hover or tap a part of the system.'}</p>
    </div>
  );
};

/** Drag the handle (or use the arrow keys) to wipe from before to after. */
const BeforeAfter: React.FC<{ p: Project }> = ({ p }) => {
  const [v, setV] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const [ref, seen] = useSeen<HTMLDivElement>(0.4);
  const touched = useRef(false);
  // a gentle hint the first time it scrolls into view
  useEffect(() => {
    if (!seen || touched.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1600;
      if (touched.current || t >= 1) return setV(50);
      setV(50 + Math.sin(t * Math.PI * 2) * 22 * (1 - t));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen]);
  const at = (x: number) => {
    const r = box.current?.getBoundingClientRect();
    if (r) setV(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100)));
  };
  const Side = ({ which }: { which: 'before' | 'after' }) => {
    const d = which === 'before' ? p.before : p.after;
    return (
      <div className="absolute inset-0 flex flex-col justify-center p-8 sm:p-12" style={which === 'after' ? { background: `linear-gradient(120deg, ${p.accent}, color-mix(in srgb, ${p.accent} 55%, #000))`, color: '#fff' } : { background: 'var(--card-solid)' }}>
        <div className="font-mono-label text-[11px] tracking-[0.24em]" style={{ opacity: 0.7 }}>{which === 'before' ? 'BEFORE' : 'AFTER'}</div>
        <div className="mt-3 font-display font-extrabold tracking-[-0.05em] leading-none text-[clamp(3rem,8vw,6.5rem)]">{d.v}</div>
        <div className="mt-3 max-w-[420px] text-[16px]" style={{ opacity: 0.8 }}>{d.l}</div>
      </div>
    );
  };
  return (
    <div ref={ref}>
      <div
        ref={box}
        role="slider"
        tabIndex={0}
        aria-label="Before and after"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(v)}
        onPointerDown={(e) => {
          touched.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          at(e.clientX);
        }}
        onPointerMove={(e) => e.buttons && at(e.clientX)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            touched.current = true;
            setV((x) => Math.max(0, Math.min(100, x + (e.key === 'ArrowLeft' ? -8 : 8))));
          }
        }}
        className="relative h-[300px] sm:h-[340px] overflow-hidden rounded-3xl border sky-line select-none touch-pan-y cursor-ew-resize outline-none focus-visible:ring-4"
      >
        <Side which="after" />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - v}% 0 0)` }}>
          <Side which="before" />
        </div>
        <div className="absolute inset-y-0 w-px bg-white/90" style={{ left: `${v}%` }}>
          <span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-[#13213F] shadow-xl">
            <span className="flex items-center">
              <ArrowLeft className="h-4 w-4" />
              <ArrowRight className="h-4 w-4" />
            </span>
          </span>
        </div>
      </div>
      <p className="mt-3 font-mono-label text-[12px] sky-faint">Drag across to see what changed.</p>
    </div>
  );
};

/** Demo video slot. Shows the upload instructions until a video is set in projects.ts. */
const Video: React.FC<{ p: Project }> = ({ p }) => {
  const [play, setPlay] = useState(false);
  const v = p.video;
  if (v?.youtube) {
    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-3xl bg-black">
        {play ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${v.youtube}?autoplay=1&rel=0`}
            title={`${p.name} demo`}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="group absolute inset-0 cursor-pointer" aria-label={`Play ${p.name} demo`}>
            <img src={`https://i.ytimg.com/vi/${v.youtube}/maxresdefault.jpg`} alt="" className="h-full w-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
            <span className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-white" style={{ background: p.accent }}>
              <Play className="h-8 w-8 translate-x-0.5" fill="currentColor" />
            </span>
          </button>
        )}
      </div>
    );
  }
  if (v?.src) {
    return <video className="aspect-video w-full rounded-3xl bg-black" src={v.src} poster={v.poster} controls preload="metadata" playsInline />;
  }
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center sky-card border-dashed text-center px-6">
      <span className="flex h-16 w-16 items-center justify-center rounded-full border sky-line">
        <Play className="h-6 w-6 sky-faint" />
      </span>
      <p className="mt-5 font-display text-xl font-bold">Demo video coming soon</p>
      <p className="mt-2 max-w-md font-mono-label text-[11px] leading-relaxed sky-faint">
        In src/work/projects.ts, set video: {'{'} youtube: 'ID' {'}'} or video: {'{'} src: '/work/{p.slug}/demo.mp4' {'}'}
      </p>
    </div>
  );
};

/** Live app: a browser frame around the real deployment, loaded only on request. */
const LiveApp: React.FC<{ p: Project; ms?: number; state?: string }> = ({ p, ms, state }) => {
  const [open, setOpen] = useState(false);
  const primary = p.links.find((l) => !l.url.includes('github.com'));
  if (!p.embed) {
    return (
      <div className="sky-card p-8">
        <p className="text-[17px] sky-muted">
          {primary ? 'This host doesn’t allow embedding, so it opens in a new tab.' : `${STATUS_LABEL[p.status]}. The code and write-up are on GitHub.`}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {p.links.map((l) => (
            <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white" style={{ background: p.accent }}>
              {l.label} <ArrowUpRight className="h-4 w-4" />
            </a>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="overflow-hidden sky-card">
      <div className="flex items-center gap-3 border-b sky-line px-4 py-3">
        <span className="flex gap-1.5">
          <span className="h-3 w-3 rounded-full bg-[#FF5F57]" />
          <span className="h-3 w-3 rounded-full bg-[#FEBC2E]" />
          <span className="h-3 w-3 rounded-full bg-[#28C840]" />
        </span>
        <span className="min-w-0 flex-1 truncate rounded-md px-3 py-1.5 sky-input font-mono-label text-[11px] sky-muted">{p.embed}</span>
        <span className="hidden sm:inline font-mono-label text-[10.5px] tracking-[0.12em]" style={{ color: state === 'up' ? 'var(--ok)' : 'var(--warn)' }}>
          {state === 'up' ? `● LIVE · ${ms} ms` : '● CONNECTING'}
        </span>
        <a href={p.embed} target="_blank" rel="noreferrer" aria-label="Open in a new tab" className="sky-faint hover:opacity-100">
          <Maximize2 className="h-4 w-4" />
        </a>
      </div>
      <div className="relative aspect-[16/10] w-full bg-black">
        {open ? (
          <iframe src={p.embed} title={`${p.name}, live`} className="absolute inset-0 h-full w-full" loading="lazy" allow="fullscreen; autoplay" />
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="group absolute inset-0 cursor-pointer" aria-label={`Load the live ${p.name} app`}>
            {p.shots[0] && <img src={p.shots[0].src} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45 group-hover:opacity-60 transition-opacity" />}
            <span className="relative inline-flex items-center gap-2 rounded-full px-6 py-3 font-semibold text-white" style={{ background: p.accent }}>
              <Play className="h-4 w-4" fill="currentColor" /> Run the live app here
            </span>
          </button>
        )}
      </div>
    </div>
  );
};

function receiptLines(p: Project): RLine[] {
  return [
    { t: 'head', text: p.name.toUpperCase() },
    { t: 'note', text: p.kind.toUpperCase() },
    { t: 'rule' },
    { t: 'item', l: 'Role', r: p.role },
    { t: 'item', l: 'Team', r: p.team },
    { t: 'item', l: 'Year', r: p.year },
    { t: 'item', l: 'Host', r: p.host },
    { t: 'rule' },
    { t: 'sub', text: 'STACK' },
    { t: 'note', text: p.stack.join(' · ') },
    { t: 'rule' },
    { t: 'total', l: 'RESULT', r: p.after.v },
    { t: 'barcode', seed: p.slug },
  ];
}

/** /work/:slug, one full project experience. */
export const ProjectPage: React.FC<{ slug: string }> = ({ slug }) => {
  const idx = PROJECTS.findIndex((x) => x.slug === slug);
  const p = PROJECTS[idx];
  const next = PROJECTS[(idx + 1) % PROJECTS.length];
  const health = useHealth({ [slug]: p?.health });
  const [shot, setShot] = useState(0);
  const [receiptRef, receiptSeen] = useSeen<HTMLDivElement>(0.3);
  const heroRef = useRef<HTMLDivElement>(null);
  const rider = useRider();
  const [hero, setHero] = useState(false);

  // the spacer under the page (outside this component) takes the sky colour
  useEffect(() => {
    document.documentElement.style.setProperty('--tail', (skyVars(rider) as Record<string, string>)['--sky-b']);
    return () => {
      document.documentElement.style.removeProperty('--tail');
    };
  }, [rider]);

  useEffect(() => {
    if (p) document.title = `${p.name} · Laukik Rathod`;
    setShot(0);
    const t = window.setTimeout(() => setHero(true), 60);
    return () => window.clearTimeout(t);
  }, [p]);

  if (!p) {
    return (
      <div className="sky-page flex min-h-screen flex-col items-center justify-center" style={skyVars('ice')}>
        <p className="font-display text-3xl font-bold">No such system.</p>
        <a {...link('/work')} className="mt-6 underline">Back to the build room</a>
      </div>
    );
  }

  const h = health[slug];
  const thin = !p.numbers.length;

  return (
    <div className="sky-page min-h-screen" style={{ ...skyVars(rider), ['--accent' as string]: p.accent }}>
      <header className="sticky top-0 z-40 sky-header">
        <div className="mx-auto flex max-w-[1320px] items-center justify-between px-5 sm:px-10 py-3.5">
          <a {...link('/work')} className="inline-flex items-center gap-2 text-sm sky-muted hover:opacity-100">
            <ArrowLeft className="h-4 w-4" /> Build room
          </a>
          <span className="font-mono-label text-[10.5px] tracking-[0.2em]" style={{ color: p.accent }}>
            {p.code} · {p.name.toUpperCase()}
          </span>
        </div>
      </header>

      {/* hero, over the painted sky of the bird you ride */}
      <SkyHero el={rider}>
        <div ref={heroRef} className="relative mx-auto max-w-[1180px] px-5 sm:px-10 pt-24 sm:pt-36 pb-24 sm:pb-32 text-white" style={{ textShadow: '0 2px 24px rgba(8,12,30,.45)' }}>
          <p className="font-mono-label text-[11px] tracking-[0.24em] text-white/80" style={{ opacity: hero ? 1 : 0, transition: 'opacity .8s' }}>
            {p.kind.toUpperCase()} · {p.year}
          </p>
          <h1 className="mt-5 font-display font-extrabold tracking-[-0.055em] leading-[0.88] text-[clamp(3.4rem,11vw,10rem)]">
            <span className="block overflow-hidden pb-[0.06em]">
              <span className="block" style={{ transform: hero ? 'none' : 'translateY(110%)', transition: 'transform 1.1s cubic-bezier(.2,.8,.15,1)' }}>{p.name}</span>
            </span>
          </h1>
          <p className="mt-6 max-w-[720px] text-[clamp(1.2rem,2.2vw,1.7rem)] leading-snug text-white/90" style={{ opacity: hero ? 1 : 0, transition: 'opacity 1s .3s' }}>
            {p.tagline}
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 font-mono-label text-[11px] tracking-[0.14em] text-white/80">
            <span>ROLE · <b className="">{p.role.toUpperCase()}</b></span>
            <span>TEAM · <b className="">{p.team.toUpperCase()}</b></span>
            <span className="rounded-full bg-black/30 px-3 py-1 backdrop-blur" style={{ color: h?.state === 'up' ? '#7DF0A6' : '#FFD27A', textShadow: 'none' }}>
              ● {h?.state === 'up' ? `LIVE · ${h.ms} ms` : h?.state === 'waking' ? 'WAKING UP…' : STATUS_LABEL[p.status]}
            </span>
          </div>
        </div>
      </SkyHero>

      <div className="relative">
      <DriftClouds el={rider} count={3} />

      {/* 01 problem */}
      {p.voice && (
        <Chapter n="01" label="THE PROBLEM" accent={p.accent}>
          <blockquote className="font-display font-extrabold tracking-[-0.035em] leading-[1.02] text-[clamp(2rem,5vw,4.2rem)]" style={{ textWrap: 'balance' }}>
            {p.voice}
          </blockquote>
          <p className="mt-8 max-w-[720px] text-[18px] leading-relaxed sky-muted">{p.problem}</p>
        </Chapter>
      )}

      {/* 02 before → after */}
      {!thin && (
        <Chapter n="02" label="BEFORE → AFTER" accent={p.accent}>
          <BeforeAfter p={p} />
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border-t sky-line">
            {p.numbers.map((nb) => (
              <div key={nb.l} className="border-b lg:border-b-0 border-r sky-line last:border-r-0 py-7 pr-4 [&:nth-child(2)]:border-r-0 lg:[&:nth-child(2)]:border-r">
                <div className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em]">{nb.v}</div>
                <div className="mt-2 text-sm sky-faint">{nb.l}</div>
              </div>
            ))}
          </div>
        </Chapter>
      )}

      {/* 03 watch */}
      <Chapter n={thin ? '01' : '03'} label="WATCH IT WORK" accent={p.accent} id="video">
        <Video p={p} />
      </Chapter>

      {/* 04 try */}
      <Chapter n={thin ? '02' : '04'} label="TRY IT LIVE" accent={p.accent} id={p.slug === 'navcore' ? 'try' : undefined}>
        {/* NavCore has no public deployment, so a small working version runs right here */}
        {p.slug === 'navcore' && (
          <div className="mb-12">
            <NavKiosk embedded />
          </div>
        )}
        <LiveApp p={p} ms={h?.ms} state={h?.state} />
      </Chapter>

      {/* 05 how it works */}
      {p.arch.nodes.length > 0 && (
        <Chapter n="05" label="HOW IT WORKS" accent={p.accent}>
          <Architecture p={p} />
          {p.decisions.length > 0 && (
            <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-4">
              {p.decisions.map((d, i) => (
                <div key={d.t} className="sky-card p-6">
                  <div className="font-mono-label text-[11px]" style={{ color: p.accent }}>DECISION {String(i + 1).padStart(2, '0')}</div>
                  <h3 className="mt-3 font-display text-xl font-bold leading-snug">{d.t}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed sky-muted">{d.d}</p>
                </div>
              ))}
            </div>
          )}
        </Chapter>
      )}

      {/* 06 gallery */}
      {p.shots.length > 1 && (
        <Chapter n="06" label="INSIDE IT" accent={p.accent}>
          {/* KPR-style folder frames: a tab notched into the top edge, an accent line along it */}
          <figure className="folder-wrap" style={{ ['--accent' as string]: p.accent }}>
            <div className="folder-tab font-mono-label text-[10.5px] tracking-[0.2em]">
              <span style={{ color: p.accent }}>{String(shot + 1).padStart(2, '0')}</span>
              <span className="sky-faint"> / {String(p.shots.length).padStart(2, '0')}</span>
              <span className="ml-3">{p.name.toUpperCase()}</span>
            </div>
            <div className="folder-frame bg-black">
              <img key={p.shots[shot].src} src={p.shots[shot].src} alt={p.shots[shot].caption} className="folder-img block w-full" loading="lazy" />
            </div>
            <figcaption className="mt-4 flex items-start gap-3 text-sm sky-muted">
              <span className="mt-[9px] h-px w-8 shrink-0" style={{ background: p.accent }} />
              {p.shots[shot].caption}
            </figcaption>
          </figure>
          <div className="mt-6 flex gap-4 overflow-x-auto pb-2 pt-1">
            {p.shots.map((s, i) => (
              <button
                key={s.src}
                type="button"
                onClick={() => setShot(i)}
                aria-label={s.caption}
                aria-pressed={i === shot}
                className="folder-thumb shrink-0 cursor-pointer"
                style={{ ['--accent' as string]: p.accent, opacity: i === shot ? 1 : 0.55 }}
              >
                <span className="folder-frame folder-frame-sm block">
                  <img src={s.src} alt="" className="h-20 w-32 object-cover" loading="lazy" />
                </span>
              </button>
            ))}
          </div>
        </Chapter>
      )}

      {/* 07 limits */}
      {p.limits.length > 0 && (
        <Chapter n="07" label="KNOWN LIMITS · I PUBLISH THESE TOO" accent={p.accent}>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {p.limits.map((l) => (
              <li key={l} className="sky-card !rounded-2xl p-5 text-[15px] leading-relaxed sky-muted" style={{ borderLeft: '3px solid var(--warn)' }}>
                {l}
              </li>
            ))}
          </ul>
        </Chapter>
      )}

      {/* 08 write-up + receipt */}
      <Chapter n="08" label="THE WRITE-UP" accent={p.accent}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7">
            {p.writeup?.length ? (
              <article className="space-y-5 text-[18px] leading-[1.75] sky-muted">
                {p.writeup.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </article>
            ) : (
              <div className="sky-card p-8">
                <p className="font-display text-2xl font-bold">The full article is being written.</p>
                <p className="mt-3 sky-muted">Until then, the README has the architecture, numbers and decisions in detail.</p>
              </div>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              {p.article && (
                <a href={p.article} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full sky-btn px-5 py-2.5 text-sm font-semibold">
                  Read the article <ExternalLink className="h-4 w-4" />
                </a>
              )}
              {p.links.map((l) => (
                <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full sky-ghost px-5 py-2.5 text-sm font-semibold">
                  {l.label} <ArrowUpRight className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
          <div ref={receiptRef} className="lg:col-span-5 flex justify-center lg:justify-end">
            <Receipt className="w-full max-w-[340px]" lines={receiptLines(p)} progress={receiptSeen ? 1 : 0} stamp={{ jp: '検証済', en: 'VERIFIED' }} />
          </div>
        </div>
      </Chapter>

      </div>

      {/* next */}
      <a {...link(`/work/${next.slug}`)} className="group block border-t sky-line">
        <div className="mx-auto flex max-w-[1180px] items-end justify-between gap-6 px-5 sm:px-10 py-20">
          <div>
            <p className="font-mono-label text-[11px] tracking-[0.24em] sky-faint">NEXT STOP · 次</p>
            <p className="mt-3 font-display font-extrabold tracking-[-0.05em] leading-none text-[clamp(2.6rem,8vw,6.5rem)] transition-colors" style={{ color: 'inherit' }}>
              <span className="group-hover:text-[var(--next)]" style={{ ['--next' as string]: next.accent }}>{next.name}</span>
            </p>
            <p className="mt-3 sky-muted">{next.oneLine}</p>
          </div>
          <ArrowRight className="h-12 w-12 shrink-0 sky-faint group-hover:opacity-100 group-hover:translate-x-2 transition-all" />
        </div>
      </a>
    </div>
  );
};
