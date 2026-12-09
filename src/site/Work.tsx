import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PROJECTS, STATUS_LABEL, type Project } from '../work/projects';
import { link } from '../work/router';
import { Receipt, type RLine } from './Receipt';
import { Kicker, MaskLine, prefersReduced, useSeen } from './motion';
import { Magnetic } from './fx/react';

// The glimpse: the strongest five. The build room has all of them.
const FEATURED = ['drillwise', 'paykavach', 'inboxiq', 'navcore', 'smartresource'];
const CASES = FEATURED.map((s) => PROJECTS.find((p) => p.slug === s)).filter(Boolean) as Project[];

function linesFor(p: Project): RLine[] {
  return [
    { t: 'head', text: p.name.toUpperCase() },
    { t: 'note', text: p.kind.toUpperCase() },
    { t: 'rule' },
    { t: 'sub', text: 'RESULTS' },
    ...p.numbers.slice(0, 4).map((n) => ({ t: 'item' as const, l: n.l, r: n.v })),
    { t: 'rule' },
    { t: 'sub', text: 'STACK' },
    { t: 'note', text: p.stack.slice(0, 6).join(' · ') },
    { t: 'rule' },
    { t: 'item', l: 'Before', r: p.before.v },
    { t: 'total', l: 'AFTER', r: p.after.v },
    { t: 'barcode', seed: p.slug },
  ];
}

/** 06 · The glimpse. Pick a project to print its receipt; the build room has the full story. */
export const Work: React.FC = () => {
  const [sel, setSel] = useState(0);
  const [print, setPrint] = useState(0);
  const [headRef, seen] = useSeen<HTMLDivElement>(0.3);
  const raf = useRef(0);
  const c = CASES[sel];

  useEffect(() => {
    if (!seen) return;
    cancelAnimationFrame(raf.current);
    if (prefersReduced()) {
      setPrint(1);
      return;
    }
    setPrint(0);
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1300);
      setPrint(1 - Math.pow(1 - t, 3));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [sel, seen]);

  return (
    <section id="work" className="relative bg-paper py-28 sm:py-36">
      <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
        <div ref={headRef} className="flex flex-wrap items-end justify-between gap-8">
          <div>
            <Kicker n="04">RECEIPTS</Kicker>
            <h2 className="mt-8 font-display font-extrabold tracking-[-0.045em] leading-[0.92] text-[#0E0E0F] text-[clamp(2.6rem,6vw,5.6rem)]">
              <MaskLine on={seen}>Things I shipped,</MaskLine>
              <MaskLine on={seen} delay={120}>
                <span className="text-[#0E0E0F]/30">with the receipts.</span>
              </MaskLine>
            </h2>
          </div>
          <Magnetic>
            <a
              {...link('/work')}
              className="group inline-flex items-center gap-3 rounded-full bg-[#0E0E0F] py-3 pl-6 pr-3 font-semibold text-[#EDEDEA] hover:bg-[#E82C20] transition-colors"
            >
              Enter the build room
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDEDEA] text-[#0E0E0F] group-hover:rotate-45 transition-transform">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </a>
          </Magnetic>
        </div>

        <div className="mt-16 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <ol className="lg:col-span-7 border-t border-[#0E0E0F]/15" role="tablist" aria-label="Projects" data-hint="Hover to print its receipt">
            {CASES.map((x, i) => {
              const on = i === sel;
              return (
                <li key={x.slug} className="border-b border-[#0E0E0F]/15">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => setSel(i)}
                    onMouseEnter={() => window.matchMedia('(hover: hover)').matches && setSel(i)}
                    className="group grid w-full grid-cols-[48px_1fr_auto] items-baseline gap-4 py-6 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E82C20]"
                  >
                    <span className={`font-mono-label text-[12px] ${on ? 'text-[#E82C20]' : 'text-[#80807C]'}`}>{x.code}</span>
                    <span>
                      <span
                        className={`block font-display font-extrabold tracking-[-0.03em] text-[clamp(1.7rem,3.2vw,2.8rem)] leading-none transition-all duration-500 ${
                          on ? 'text-[#0E0E0F] translate-x-2' : 'text-[#0E0E0F]/35 group-hover:text-[#0E0E0F]/70'
                        }`}
                      >
                        {x.name}
                      </span>
                      <span className="mt-2 block overflow-hidden text-[15px] text-[#4A4A47] transition-all duration-500" style={{ maxHeight: on ? 90 : 0, opacity: on ? 1 : 0 }}>
                        {x.oneLine}.{' '}
                        <a {...link(`/work/${x.slug}`)} className="font-semibold text-[#E82C20] underline-offset-4 hover:underline" onClickCapture={(e) => e.stopPropagation()}>
                          Full story →
                        </a>
                      </span>
                    </span>
                    <span className={`font-display text-2xl font-extrabold tabular-nums ${on ? 'text-[#E82C20]' : 'text-[#0E0E0F]/25'}`}>{x.after.v}</span>
                  </button>
                </li>
              );
            })}
            <li className="pt-6 text-[15px] text-[#80807C]">
              + {PROJECTS.length - CASES.length} more in the{' '}
              <a {...link('/work')} className="font-semibold text-[#0E0E0F] underline underline-offset-4">build room</a>, with live apps, demos and write-ups.
            </li>
          </ol>

          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="w-full max-w-[360px] lg:sticky lg:top-24 self-start">
              {/* Igloo-style instrument labels around the receipt. Real fields only. */}
              <div key={c.slug} className="hud relative">
                <div className="hud-row mb-4 flex items-center gap-3 font-mono-label text-[10px] tracking-[0.2em] text-[#0E0E0F]">
                  <span>
                    <span className="text-[#E82C20]">{c.name.toUpperCase().replace(/\s+/g, '_')}_{c.code}</span>
                    <span className="text-[#80807C]"> · {c.year}</span>
                  </span>
                  <span className="hud-line h-px flex-1 bg-[#0E0E0F]/35" />
                  <span className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.status === 'live' ? '#2F8F4E' : '#C99A2E' }} />
                    {STATUS_LABEL[c.status]}
                  </span>
                </div>
                <span aria-hidden="true" className="hud-corner -left-3 -top-3 border-l border-t" />
                <span aria-hidden="true" className="hud-corner -right-3 -top-3 border-r border-t" />
                <span aria-hidden="true" className="hud-corner -left-3 -bottom-3 border-l border-b" />
                <span aria-hidden="true" className="hud-corner -right-3 -bottom-3 border-r border-b" />
                <Receipt lines={linesFor(c)} progress={print} stamp={{ jp: '検証済', en: 'VERIFIED' }} />
                <div className="hud-row hud-row-2 mt-4 flex items-start gap-3 font-mono-label text-[10px] tracking-[0.2em] text-[#80807C]">
                  <span className="shrink-0">HOST</span>
                  <span className="hud-line mt-[6px] h-px w-8 shrink-0 bg-[#0E0E0F]/35" />
                  <span className="text-[#0E0E0F]">{c.host.toUpperCase()}</span>
                </div>
                <div className="hud-row hud-row-3 mt-1.5 flex items-start gap-3 font-mono-label text-[10px] tracking-[0.2em] text-[#80807C]">
                  <span className="shrink-0">ROLE</span>
                  <span className="hud-line mt-[6px] h-px w-8 shrink-0 bg-[#0E0E0F]/35" />
                  <span className="text-[#0E0E0F]">{c.role.toUpperCase()}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
