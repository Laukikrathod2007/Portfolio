import React, { useRef } from 'react';
import { Kicker, MaskLine, seg, useMediaQuery, useSeen, useViewProgress } from './motion';
import { link } from '../work/router';

// Each column is one line, read top to bottom, right to left.
const LINES = [
  { jp: '私はラウキックです。', en: 'I am Laukik.' },
  { jp: '医者になるはずでした。', en: 'I was supposed to become a doctor.' },
  { jp: '今は、AIを作っています。', en: 'Now, I build AI.' },
  { jp: '次は、日本で。', en: 'Next, in Japan.' },
];
const ROWS = 12;

/** 07 · Japanese written on genkō yōshi (manuscript paper), stroke by stroke as you scroll. */
export const Genkou: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const p = useViewProgress(ref);
  const desktop = useMediaQuery('(min-width: 768px)');
  const [headRef, seen] = useSeen<HTMLDivElement>(0.3);
  const total = LINES.reduce((a, l) => a + l.jp.length, 0);
  const written = seg(p, 0.18, 0.62) * total;

  let k = 0;
  return (
    <section id="japan" className="relative bg-paper text-[#0E0E0F] py-28 sm:py-36 overflow-hidden">
      <div className="mx-auto max-w-[1240px] px-6 sm:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 items-center">
          <div ref={headRef} className="lg:col-span-5">
            <Kicker n="06">日本へ · TO JAPAN</Kicker>
            <h2 className="mt-8 font-display font-extrabold tracking-[-0.045em] leading-[0.92] text-[clamp(2.6rem,5.4vw,5rem)]">
              <MaskLine on={seen}>Learning to say it</MaskLine>
              <MaskLine on={seen} delay={120}>
                <span className="text-[#E82C20]">in Japanese.</span>
              </MaskLine>
            </h2>
            <p className="mt-8 max-w-[420px] text-[17px] leading-relaxed text-[#4A4A47]">
              I love Japanese culture, the craft, and yes, the anime. I am learning the language because I want to build there. Here is my story so far, in my
              own beginner Japanese.
            </p>
            <a {...link('/japan')} className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0E0E0F] px-5 py-2.5 text-sm font-semibold text-[#EDEDEA] hover:bg-[#E82C20] transition-colors">
              Learn to read my name in Japanese →
            </a>
            <ol className="mt-8 space-y-3">
              {LINES.map((l, i) => {
                const start = LINES.slice(0, i).reduce((a, x) => a + x.jp.length, 0);
                const on = written >= start + l.jp.length - 0.5;
                return (
                  <li key={i} className="flex gap-4 transition-opacity duration-500" style={{ opacity: on ? 1 : 0.25 }}>
                    <span className="font-mono-label text-[11px] text-[#E82C20] pt-1">{String(i + 1).padStart(2, '0')}</span>
                    <span>
                      <span className="block font-jp text-[17px]">{l.jp}</span>
                      <span className="block text-[14px] text-[#80807C]">{l.en}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div ref={ref} className="lg:col-span-7 flex justify-center">
            {desktop ? (
              <div className="relative rounded-sm bg-[#FBF8F1] p-6 shadow-[0_30px_60px_-30px_rgba(60,40,10,0.35)]">
                <div className="flex flex-row-reverse gap-[6px]">
                  {LINES.map((l, ci) => (
                    <div key={ci} className="flex flex-col gap-0 border border-[#E82C20]/35">
                      {Array.from({ length: ROWS }).map((_, ri) => {
                        const ch = l.jp[ri];
                        const idx = ch ? k++ : -1;
                        const t = ch ? Math.min(1, Math.max(0, written - idx)) : 0;
                        return (
                          <span
                            key={ri}
                            className="relative flex h-[46px] w-[46px] items-center justify-center border-b border-[#E82C20]/20 last:border-b-0 font-jp text-[27px] font-bold text-[#0E0E0F]"
                          >
                            {ch && (
                              <span
                                style={{
                                  clipPath: `inset(0 0 ${(1 - t) * 100}% 0)`,
                                  opacity: 0.2 + t * 0.8,
                                  // small-kana and punctuation sit to the top-right in vertical writing
                                  transform: /[。、ッャュョ]/.test(ch) ? 'translate(9px,-9px)' : undefined,
                                }}
                              >
                                {ch}
                              </span>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  ))}
                </div>
                <div
                  aria-hidden="true"
                  className="absolute -bottom-5 -left-5 flex h-20 w-20 items-center justify-center rounded-[14px] border-[3px] border-[#E82C20] font-jp text-[20px] font-bold leading-tight text-[#E82C20] mix-blend-multiply"
                  style={{
                    filter: 'url(#ink)',
                    opacity: written >= total - 0.5 ? 0.9 : 0,
                    transform: `rotate(-10deg) scale(${written >= total - 0.5 ? 1 : 1.8})`,
                    transition: 'transform .25s cubic-bezier(.3,1.7,.5,1), opacity .15s',
                  }}
                >
                  <span className="text-center">ラウ<br />キック</span>
                </div>
              </div>
            ) : (
              <p className="font-jp text-2xl leading-relaxed">{LINES.map((l) => l.jp).join('')}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
