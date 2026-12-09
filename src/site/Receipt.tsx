import React, { useMemo } from 'react';

export type RLine =
  | { t: 'head'; text: string }
  | { t: 'note'; text: string }
  | { t: 'sub'; text: string }
  | { t: 'item'; l: string; r: string }
  | { t: 'total'; l: string; r: string }
  | { t: 'rule' }
  | { t: 'gap' }
  | { t: 'barcode'; seed?: string };

interface ReceiptProps {
  lines: RLine[];
  /** 0..1: how far the receipt has printed out of the slot. */
  progress: number;
  stamp?: { jp: string; en: string };
  slot?: boolean;
  className?: string;
}

const Barcode: React.FC<{ seed: string }> = ({ seed }) => {
  const bars = useMemo(() => {
    const out: number[] = [];
    let s = 0;
    for (const c of seed) s = (s * 31 + c.charCodeAt(0)) % 233280;
    for (let i = 0; i < 54; i++) {
      s = (s * 9301 + 49297) % 233280;
      out.push(1 + Math.floor((s / 233280) * 3));
    }
    return out;
  }, [seed]);
  return (
    <div className="mt-4 flex h-10 items-stretch justify-center gap-[2px]" aria-hidden="true">
      {bars.map((w, i) => (
        <span key={i} className="bg-[#2A2721]" style={{ width: w, opacity: i % 9 === 4 ? 0 : 1 }} />
      ))}
    </div>
  );
};

/**
 * A thermal-paper receipt that slides out of a printer slot as `progress` grows.
 * Torn zigzag edges, dotted leaders, and a hanko seal that slams down at the end.
 */
export const Receipt: React.FC<ReceiptProps> = ({ lines, progress, stamp, slot = true, className = '' }) => {
  const p = Math.min(1, Math.max(0, progress));
  const stamped = p > 0.94;
  return (
    <div className={`relative ${className}`}>
      {slot && (
        <div className="relative z-10 mx-[-14px] h-6 rounded-full bg-[#1E1C18] shadow-[0_10px_24px_-8px_rgba(0,0,0,0.5),inset_0_2px_0_rgba(255,255,255,0.08)]">
          <span className="absolute left-4 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-[#7FD18B] shadow-[0_0_8px_#7FD18B] receipt-led" />
          <span className="absolute inset-x-10 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-black/70" />
        </div>
      )}
      <div className={`relative overflow-hidden ${slot ? '-mt-3 pt-3' : ''} pb-10`}>
        <div
          className="will-change-transform"
          style={{
            transform: `translateY(${-(1 - p) * 100}%) rotate(${(1 - p) * -0.6}deg)`,
            transition: 'transform .25s cubic-bezier(.2,.7,.2,1)',
            filter: 'drop-shadow(0 22px 26px rgba(60,40,10,0.16))',
          }}
        >
          <div className="receipt-paper relative px-6 sm:px-7 pt-9 pb-10 font-mono-label text-[12px] sm:text-[12.5px] leading-[1.65] text-[#2A2721]">
            {lines.map((ln, i) => {
              switch (ln.t) {
                case 'head':
                  return (
                    <p key={i} className="text-center text-[13px] font-semibold tracking-[0.22em]">
                      {ln.text}
                    </p>
                  );
                case 'note':
                  return (
                    <p key={i} className="text-center text-[11px] text-[#6B655A]">
                      {ln.text}
                    </p>
                  );
                case 'sub':
                  return (
                    <p key={i} className="mt-1 text-[10.5px] tracking-[0.2em] text-[#E82C20]">
                      {ln.text}
                    </p>
                  );
                case 'item':
                  return (
                    <div key={i} className="flex items-baseline gap-2">
                      <span className="min-w-0">{ln.l}</span>
                      <span className="mb-[0.3em] min-w-4 flex-1 border-b border-dotted border-[#2A2721]/40" />
                      <span className="shrink-0 font-semibold">{ln.r}</span>
                    </div>
                  );
                case 'total':
                  return (
                    <div key={i} className="mt-1 flex items-baseline justify-between gap-3 text-[15px] font-bold tracking-[0.08em]">
                      <span>{ln.l}</span>
                      <span>{ln.r}</span>
                    </div>
                  );
                case 'rule':
                  return <div key={i} className="my-3 border-t border-dashed border-[#2A2721]/35" />;
                case 'gap':
                  return <div key={i} className="h-3" />;
                case 'barcode':
                  return <Barcode key={i} seed={ln.seed ?? 'laukik'} />;
                default:
                  return null;
              }
            })}

            {stamp && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-5 bottom-20"
                style={{
                  opacity: stamped ? 0.92 : 0,
                  transform: `rotate(-13deg) scale(${stamped ? 1 : 1.9})`,
                  transition: stamped
                    ? 'transform .22s cubic-bezier(.3,1.7,.5,1), opacity .12s'
                    : 'transform .2s, opacity .2s',
                }}
              >
                <div
                  className="rounded-[12px] border-[3px] border-[#E82C20] px-3 pt-2 pb-1.5 text-center text-[#E82C20] mix-blend-multiply"
                  style={{ filter: 'url(#ink)', boxShadow: 'inset 0 0 0 2px rgba(232,44,32,0.25)' }}
                >
                  <div className="font-jp text-[26px] font-bold leading-none">{stamp.jp}</div>
                  <div className="mt-1 text-[8.5px] tracking-[0.28em]">{stamp.en}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/** Hidden SVG filter that gives the hanko stamp a rough, inked edge. Render once. */
export const InkFilter: React.FC = () => (
  <svg width="0" height="0" className="absolute" aria-hidden="true">
    <filter id="ink">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n" />
      <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="d" />
      <feComponentTransfer in="n" result="mask">
        <feFuncA type="discrete" tableValues="0 1 1 1 1 1 0.6 1" />
      </feComponentTransfer>
      <feComposite in="d" in2="mask" operator="in" />
    </filter>
  </svg>
);
