import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { PORTFOLIO_CONTENT } from '../content';
import { Kicker, MaskLine, useSeen } from './motion';

/** 09 · Contact. A boarding pass to what's next, then the address. */
export const Contact: React.FC<{ onOpenResume: () => void }> = ({ onOpenResume }) => {
  const { profile } = PORTFOLIO_CONTENT;
  const [ref, seen] = useSeen<HTMLDivElement>(0.3);
  const [copied, setCopied] = useState(false);
  const socials = profile.socials.filter((s) => !s.handle.startsWith('['));

  return (
    <footer id="contact" className="relative bg-paper py-28 sm:py-40">
      <div ref={ref} className="mx-auto max-w-[1240px] px-6 sm:px-10">
        <Kicker n="08">CONTACT</Kicker>
        <h2 className="mt-8 font-display font-extrabold tracking-[-0.05em] leading-[0.9] text-[#0E0E0F] text-[clamp(3rem,8.5vw,8rem)]">
          <MaskLine on={seen}>Let’s build</MaskLine>
          <MaskLine on={seen} delay={120}>
            something <span className="text-[#E82C20]">real.</span>
          </MaskLine>
        </h2>
        <p className="mt-8 max-w-[520px] text-[17px] leading-relaxed text-[#4A4A47]">
          Open to AI / ML internships and research collaborations. Remote or on-site, any time zone. I reply fast.
        </p>

        <div className="mt-14 flex flex-col sm:flex-row overflow-hidden rounded-2xl bg-[#0E0E0F] text-[#EDEDEA]">
          <div className="flex-1 p-7 sm:p-9">
            <div className="flex justify-between font-mono-label text-[10.5px] tracking-[0.22em] text-[#EDEDEA]/45">
              <span className="text-[#FF3B2F]">NEXT STOP</span>
              <span>BOARDING PASS</span>
            </div>
            <div className="mt-6 flex items-end gap-6">
              <div>
                <div className="font-display text-6xl font-extrabold tracking-[-0.04em] leading-none">PNQ</div>
                <div className="mt-1 text-sm text-[#EDEDEA]/50">Pune</div>
              </div>
              <div className="mb-5 flex-1 border-t-2 border-dashed border-[#EDEDEA]/25" />
              <div className="text-right">
                <div className="font-display text-6xl font-extrabold tracking-[-0.04em] leading-none">NRT</div>
                <div className="mt-1 text-sm text-[#EDEDEA]/50">Tokyo</div>
              </div>
            </div>
          </div>
          <div className="sm:w-[30%] border-t-2 sm:border-t-0 sm:border-l-2 border-dotted border-[#EDEDEA]/20 p-7 sm:p-9 font-mono-label text-[11px] tracking-[0.14em]">
            <div className="text-[#EDEDEA]/45">PASSENGER</div>
            <div className="mt-1 font-semibold">{profile.wordmark.toUpperCase()}</div>
            <div className="mt-4 text-[#EDEDEA]/45">PURPOSE</div>
            <div className="mt-1 font-semibold">BUILD AI · 日本で働く</div>
          </div>
        </div>

        <div className="mt-14 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-10 border-t border-[#0E0E0F]/15 pt-10">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(profile.email);
              } catch {
                /* clipboard may be blocked; the address is still visible */
              }
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1800);
            }}
            data-hint={copied ? 'Copied' : 'Click to copy'}
            className="group text-left cursor-pointer"
          >
            <span className="block font-mono-label text-[11px] tracking-[0.22em] text-[#80807C]">{copied ? 'COPIED TO CLIPBOARD' : 'CLICK TO COPY'}</span>
            <span className="mt-2 flex items-center gap-3 font-display text-[clamp(1.4rem,3.4vw,2.6rem)] font-bold tracking-[-0.02em] text-[#0E0E0F] group-hover:text-[#E82C20] transition-colors">
              {profile.email}
              {copied ? <Check className="h-6 w-6 text-[#2F8F4E]" /> : <Copy className="h-5 w-5 opacity-40" />}
            </span>
          </button>
          <div className="flex flex-wrap gap-3">
            {socials.map((s) => (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#0E0E0F]/20 px-5 py-2.5 text-sm font-semibold text-[#0E0E0F] hover:bg-[#0E0E0F] hover:text-[#EDEDEA] transition-colors"
              >
                {s.label} <ArrowUpRight className="h-4 w-4" />
              </a>
            ))}
            <button type="button" onClick={onOpenResume} className="rounded-full bg-[#E82C20] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#C4231A] cursor-pointer">
              Résumé
            </button>
          </div>
        </div>

        <div className="mt-24 flex flex-wrap justify-between gap-4 font-mono-label text-[11px] tracking-[0.16em] text-[#80807C]">
          <span>© 2026 {profile.fullName.toUpperCase()}</span>
          <span>PUNE → TOKYO</span>
        </div>
      </div>
    </footer>
  );
};
