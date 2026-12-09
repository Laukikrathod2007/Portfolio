import React, { useMemo, useRef, useState } from 'react';
import { Kicker, MaskLine, fnv, seg, useMediaQuery, usePinProgress, useSeen } from './motion';

interface Block {
  date: string;
  title: string;
  body: string;
  proof: string;
  future?: boolean;
}

const BLOCKS: Block[] = [
  { date: 'AUG 2024', title: 'Joined B.Tech IT at JSPM RSCOE', body: 'Planned to be a doctor. Started with zero code. Now CGPA 8.58.', proof: 'Enrolment' },
  { date: '2025', title: 'Started solving every day', body: '500+ DSA problems across LeetCode, Codeforces, CodeChef and AtCoder. 350+ on LeetCode.', proof: 'Public profiles' },
  { date: 'OCT 2025', title: 'Hacktoberfest Super Contributor', body: 'My first pull requests went to strangers. Later, Campus Lead for Open Source Connect.', proof: 'GitHub' },
  { date: '2025 – 26', title: '8+ national wins as team lead', body: 'Data Axle National AI/ML Hackathon, Kurukshetra 2.0, LogicLoop 2026, Abhudaya Coding Competition.', proof: 'Certificates' },
  { date: '2026', title: 'Google Gemini Student Ambassador', body: 'Ran 5+ workshops for 100+ students. 5,500+ people follow what I write on LinkedIn.', proof: 'LinkedIn' },
  { date: 'MAY 2026', title: 'AI/ML Intern, VLED Lab, IIT Ropar', body: 'Shipped CertifyPro: 500+ certificates generated, 95% less manual work, used at real events.', proof: 'Offer letter' },
  { date: '2026', title: 'ICPC Asia West onsite qualifier', body: 'Team lead of Team Midnight Ciphers. Rank 175 in the India preliminaries.', proof: 'ICPC' },
  { date: 'NOV 2026', title: 'Published NavCore', body: 'Offline multilingual hospital navigation. 76% accuracy vs a 39% keyword baseline.', proof: 'Article' },
  { date: 'NEXT', title: 'The next team', body: 'Remote or on-site, any country. Wherever the hardest problem is. This block is still being mined.', proof: 'Pending', future: true },
];

/** Builds the hash chain. Each block's hash covers its text and the previous hash. */
function chain(blocks: Block[], edits: Record<number, string>) {
  let prev = '00000000';
  return blocks.map((b, i) => {
    const title = edits[i] ?? b.title;
    const hash = fnv(`${prev}|${b.date}|${title}|${b.body}`);
    const row = { ...b, title, prev, hash };
    prev = hash;
    return row;
  });
}

/**
 * Section 02. The journey as a signed, hash-chained ledger (the same idea as SENTINEL).
 * Scroll mines the blocks one by one. Click "tamper" on any block to see the chain break.
 */
export const Ledger: React.FC = () => {
  const trackRef = useRef<HTMLElement>(null);
  const p = usePinProgress(trackRef);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [headRef, seen] = useSeen<HTMLDivElement>(0.3);
  const [tampered, setTampered] = useState<number | null>(null);

  const honest = useMemo(() => chain(BLOCKS, {}), []);
  const rows = useMemo(
    () => chain(BLOCKS, tampered === null ? {} : { [tampered]: BLOCKS[tampered].title + ' (edited)' }),
    [tampered]
  );

  const n = BLOCKS.length;
  const mined = desktop ? seg(p, 0.06, 0.9) * n : n;
  const shift = desktop ? Math.max(0, mined - 2.6) : 0; // keep the newest block in view

  return (
    <section ref={trackRef} id="journey" className="relative bg-ink text-[#EDEDEA]" style={{ height: desktop ? `${120 + n * 42}svh` : 'auto' }}>
      <div className={`${desktop ? 'sticky top-0 h-[100svh]' : ''} overflow-hidden`}>
        <div className="mx-auto grid h-full w-full max-w-[1240px] grid-cols-1 lg:grid-cols-12 gap-12 px-6 sm:px-10 py-24 lg:py-0">
          <div ref={headRef} className="lg:col-span-5 self-center">
            <Kicker n="03">THE LEDGER · SENTINEL</Kicker>
            <h2 className="mt-8 font-display font-extrabold tracking-[-0.045em] leading-[0.92] text-[clamp(2.6rem,5.4vw,5.2rem)]">
              <MaskLine on={seen}>My journey,</MaskLine>
              <MaskLine on={seen} delay={120}>
                <span className="text-[#E82C20]">hash-chained.</span>
              </MaskLine>
            </h2>
            <p className="mt-8 max-w-[420px] text-[17px] leading-relaxed text-[#EDEDEA]/70">
              I build tamper-evident audit logs, so here is my own. Every block’s hash depends on the one before it.
              Edit any line and everything after it stops verifying.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3 font-mono-label text-[11px] tracking-[0.16em]">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 ${
                  tampered === null ? 'border-[#7FD18B]/40 text-[#7FD18B]' : 'border-[#E82C20]/60 text-[#FF6B60]'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${tampered === null ? 'bg-[#7FD18B]' : 'bg-[#FF5A4A] receipt-led'}`} />
                {tampered === null ? `CHAIN VERIFIED · ${n} BLOCKS` : `CHAIN BROKEN AT BLOCK #${String(tampered + 1).padStart(2, '0')}`}
              </span>
              {tampered !== null && (
                <button
                  type="button"
                  onClick={() => setTampered(null)}
                  className="rounded-full bg-[#EDEDEA] px-3 py-1.5 text-[#0E0E0F] hover:bg-white cursor-pointer"
                >
                  RESTORE
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 relative lg:h-full lg:overflow-hidden">
            <div
              className="lg:absolute lg:inset-x-0 lg:top-[14svh] space-y-0"
              style={{ transform: desktop ? `translateY(${-shift * 196}px)` : undefined, transition: 'transform .35s cubic-bezier(.2,.7,.2,1)' }}
            >
              {rows.map((b, i) => {
                const on = desktop ? Math.min(1, Math.max(0, mined - i)) : 1;
                const broken = tampered !== null && i >= tampered;
                const linkBroken = tampered !== null && i > tampered;
                return (
                  <div key={i} className="relative" style={{ opacity: 0.08 + on * 0.92, transform: `translateX(${(1 - on) * 30}px)` }}>
                    {i > 0 && (
                      <div className="flex h-8 items-center pl-8">
                        <span className={`h-full w-px ${linkBroken || (tampered === i) ? 'bg-[#FF5A4A]' : 'bg-[#EDEDEA]/25'}`} />
                        <span className={`ml-3 font-mono-label text-[10px] ${broken ? 'text-[#FF6B60]' : 'text-[#EDEDEA]/35'}`}>
                          prev {b.prev} {broken ? '≠ ' + honest[i].prev : '✓'}
                        </span>
                      </div>
                    )}
                    <article
                      className={`rounded-2xl border px-5 py-4 transition-colors ${
                        broken ? 'border-[#FF5A4A]/60 bg-[#2A1512]' : b.future ? 'border-dashed border-[#EDEDEA]/25 bg-transparent' : 'border-[#EDEDEA]/12 bg-[#1F1C17]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 font-mono-label text-[10.5px] tracking-[0.12em]">
                        <span className="text-[#EDEDEA]/45">
                          #{String(i + 1).padStart(2, '0')} · {b.date}
                        </span>
                        <span className={broken ? 'text-[#FF6B60]' : 'text-[#7FD18B]'}>
                          {b.future ? 'MINING…' : broken ? 'INVALID' : 'SIGNED'} · {b.hash}
                        </span>
                      </div>
                      <h3 className="mt-2 font-display text-xl font-bold leading-snug">{b.title}</h3>
                      <p className="mt-1 text-[14.5px] leading-relaxed text-[#EDEDEA]/65">{b.body}</p>
                      <div className="mt-3 flex items-center justify-between font-mono-label text-[10px] tracking-[0.14em] text-[#EDEDEA]/40">
                        <span>PROOF · {b.proof.toUpperCase()}</span>
                        {!b.future && tampered === null && (
                          <button type="button" onClick={() => setTampered(i)} className="text-[#EDEDEA]/45 hover:text-[#FF6B60] cursor-pointer">
                            TAMPER WITH THIS →
                          </button>
                        )}
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
