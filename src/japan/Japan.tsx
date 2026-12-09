import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, RotateCcw, Volume2 } from 'lucide-react';
import { link } from '../work/router';
import { MaskLine, useSeen } from '../site/motion';

/* /japan: why Japan, a small katakana trainer that ends with my name,
   and the phrases I'm learning first. Speech uses the browser's own
   Japanese voice, only when the visitor presses play. */

const RED = '#E82C20';

// Katakana, in the order my name and words like "AI" need them.
const KANA: { k: string; r: string }[] = [
  { k: 'ラ', r: 'ra' }, { k: 'ウ', r: 'u' }, { k: 'キ', r: 'ki' }, { k: 'ッ', r: '(pause)' }, { k: 'ク', r: 'ku' },
  { k: 'ア', r: 'a' }, { k: 'イ', r: 'i' }, { k: 'エ', r: 'e' }, { k: 'オ', r: 'o' }, { k: 'カ', r: 'ka' },
  { k: 'コ', r: 'ko' }, { k: 'サ', r: 'sa' }, { k: 'ト', r: 'to' }, { k: 'ン', r: 'n' }, { k: 'ド', r: 'do' },
];
const QUIZ = ['ラ', 'ウ', 'キ', 'ク', 'ア', 'イ', 'カ', 'コ', 'サ', 'ト', 'ン', 'エ'];

const PHRASES = [
  { jp: 'はじめまして。', ro: 'Hajimemashite.', en: 'Nice to meet you.' },
  { jp: 'ラウキックです。', ro: 'Raukikku desu.', en: 'I’m Laukik.' },
  { jp: 'エンジニアです。', ro: 'Enjinia desu.', en: 'I’m an engineer.' },
  { jp: 'AIを作っています。', ro: 'Ēai o tsukutte imasu.', en: 'I build AI.' },
  { jp: '日本で働きたいです。', ro: 'Nihon de hatarakitai desu.', en: 'I want to work in Japan.' },
  { jp: 'よろしくお願いします。', ro: 'Yoroshiku onegaishimasu.', en: 'I look forward to working with you.' },
];

const WHY = [
  { jp: '職人', ro: 'shokunin', t: 'Craft', d: 'Doing one thing carefully, every day, until it is right. It’s the same habit as 500 practice problems.' },
  { jp: '改善', ro: 'kaizen', t: 'Small improvements', d: 'Measure, fix one thing, measure again. That is how InBoxIQ went from hiding 57.6% of important mail to 0%.' },
  { jp: '物語', ro: 'monogatari', t: 'Stories', d: 'Black Clover and Blue Lock: the underdog who refuses to stop. I started coding in 2024 knowing nothing.' },
];

function speak(text: string) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = 0.85;
    const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('ja'));
    if (v) u.voice = v;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {
    /* no speech in this browser */
  }
}

const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Pick the right reading for each katakana. After the quiz, the name assembles. */
const KanaTrainer: React.FC = () => {
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const done = i >= QUIZ.length;
  const k = QUIZ[Math.min(i, QUIZ.length - 1)];
  const answer = KANA.find((x) => x.k === k)!.r;
  const options = useMemo(() => {
    const pool = KANA.filter((x) => x.r !== answer && x.r !== '(pause)').map((x) => x.r);
    const pick: string[] = [];
    let s = i * 7 + 3;
    while (pick.length < 3) {
      s = (s * 9301 + 49297) % 233280;
      const c = pool[s % pool.length];
      if (!pick.includes(c)) pick.push(c);
    }
    const all = [...pick, answer];
    return all.sort((a, b) => ((a.charCodeAt(0) * 31 + i) % 7) - ((b.charCodeAt(0) * 31 + i) % 7));
  }, [i, answer]);

  const choose = (r: string) => {
    if (right) return;
    if (r === answer) {
      setRight(r);
      if (!wrong) setScore((x) => x + 1);
      window.setTimeout(() => {
        setRight(null);
        setWrong(null);
        setI((x) => x + 1);
      }, 550);
    } else setWrong(r);
  };
  const reset = () => {
    setI(0);
    setScore(0);
    setWrong(null);
    setRight(null);
  };

  if (done) {
    return (
      <div className="rounded-3xl bg-white/70 p-8 sm:p-10 text-center shadow-[0_20px_60px_-30px_rgba(60,40,10,.4)]">
        <p className="font-mono-label text-[11px] tracking-[0.24em]" style={{ color: RED }}>
          {score}/{QUIZ.length} FIRST TRY
        </p>
        <p className="mt-6 text-[15px] text-[#0E0E0F]/60">Now you can read my name:</p>
        <div className="mt-4 flex justify-center gap-2">
          {['ラ', 'ウ', 'キ', 'ッ', 'ク'].map((c, n) => (
            <span key={n} className="kiosk-step grid h-20 w-16 sm:h-24 sm:w-20 place-items-center rounded-2xl bg-[#0E0E0F] font-jp text-[40px] font-bold text-[#EDEDEA]" style={{ animationDelay: `${n * 120}ms` }}>
              {c}
            </span>
          ))}
        </div>
        <p className="mt-4 font-mono-label text-[13px]">ra · u · ki · (pause) · ku = Raukikku</p>
        <p className="mt-2 text-[14px] text-[#0E0E0F]/55">Japanese has no “l” sound, so Laukik becomes ラウキック. The small ッ doubles the next sound.</p>
        <div className="mt-6 flex justify-center gap-3">
          {canSpeak() && (
            <button type="button" onClick={() => speak('ラウキック')} className="inline-flex items-center gap-2 rounded-full bg-[#0E0E0F] px-5 py-2.5 text-sm font-semibold text-[#EDEDEA] cursor-pointer">
              <Volume2 className="h-4 w-4" /> Hear it
            </button>
          )}
          <button type="button" onClick={reset} className="inline-flex items-center gap-2 rounded-full border border-[#0E0E0F]/20 px-5 py-2.5 text-sm font-semibold cursor-pointer">
            <RotateCcw className="h-4 w-4" /> Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-white/70 p-8 sm:p-10 shadow-[0_20px_60px_-30px_rgba(60,40,10,.4)]">
      <div className="flex items-center justify-between font-mono-label text-[11px] tracking-[0.2em] text-[#80807C]">
        <span>
          {i + 1} / {QUIZ.length}
        </span>
        <span>SCORE {score}</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#0E0E0F]/8">
        <div className="h-full transition-all duration-500" style={{ width: `${(i / QUIZ.length) * 100}%`, background: RED }} />
      </div>
      <div className="mt-8 flex items-center justify-center gap-4">
        <span key={k} className="kiosk-step font-jp text-[120px] font-bold leading-none">
          {k}
        </span>
        {canSpeak() && (
          <button type="button" onClick={() => speak(k)} aria-label="Hear it" className="grid h-11 w-11 place-items-center rounded-full border border-[#0E0E0F]/15 hover:bg-[#0E0E0F] hover:text-[#EDEDEA] transition-colors cursor-pointer">
            <Volume2 className="h-4 w-4" />
          </button>
        )}
      </div>
      <p className="mt-3 text-center text-[14px] text-[#0E0E0F]/55">How do you read it?</p>
      <div className="mt-6 grid grid-cols-2 gap-3">
        {options.map((o) => {
          const isRight = right === o;
          const isWrong = wrong === o;
          return (
            <button
              key={o}
              type="button"
              onClick={() => choose(o)}
              className="rounded-2xl border px-4 py-4 font-mono-label text-[18px] font-semibold transition-all cursor-pointer"
              style={{
                borderColor: isRight ? '#2FA36B' : isWrong ? RED : 'rgba(14,14,15,.14)',
                background: isRight ? '#2FA36B' : isWrong ? `${RED}14` : 'transparent',
                color: isRight ? '#fff' : isWrong ? RED : undefined,
                transform: isWrong ? 'translateX(0)' : undefined,
                animation: isWrong ? 'kana-shake .3s' : undefined,
              }}
            >
              {o}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const Japan: React.FC = () => {
  const [heroRef, seen] = useSeen<HTMLDivElement>(0.2);
  const [flip, setFlip] = useState<number | null>(null);

  useEffect(() => {
    document.title = '日本へ · Laukik Rathod';
  }, []);

  return (
    <div className="min-h-screen bg-paper text-[#0E0E0F]">
      <style>{'@keyframes kana-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}'}</style>
      <header className="sticky top-0 z-40 border-b border-[#0E0E0F]/10 bg-[#EDEDEA]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-5 sm:px-10 py-3.5">
          <a {...link('/#japan')} className="inline-flex items-center gap-2 text-sm text-[#0E0E0F]/70 hover:text-[#0E0E0F]">
            <ArrowLeft className="h-4 w-4" /> Laukik Rathod
          </a>
          <span className="font-mono-label text-[10.5px] tracking-[0.24em] text-[#80807C]">日本へ · TO JAPAN</span>
        </div>
      </header>

      {/* hero with a big vertical line of text, like a hanging scroll */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute right-[6%] top-10 hidden md:block font-jp text-[clamp(5rem,10vw,9rem)] font-bold leading-[1.05] text-[#E82C20]/10" style={{ writingMode: 'vertical-rl' }}>
          次は日本で
        </div>
        <div ref={heroRef} className="relative mx-auto max-w-[1240px] px-5 sm:px-10 pt-20 sm:pt-28 pb-16">
          <p className="font-mono-label text-[11px] tracking-[0.28em]" style={{ color: RED }}>
            日本へ · THE NEXT CHAPTER
          </p>
          <h1 className="mt-6 max-w-[900px] font-display font-extrabold tracking-[-0.05em] leading-[0.9] text-[clamp(3rem,8vw,7rem)]">
            <MaskLine on={seen}>I want to build</MaskLine>
            <MaskLine on={seen} delay={120}>
              <span style={{ color: RED }}>in Japan.</span>
            </MaskLine>
          </h1>
          <p className="mt-8 max-w-[600px] text-[18px] leading-relaxed text-[#0E0E0F]/65">
            I’m learning Japanese, and Japan is one of the places I’d love to work, alongside remote teams anywhere. Here is why, what I’m learning first, and a two-minute lesson so you can read my name.
          </p>
        </div>
      </section>

      {/* why */}
      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 py-16 border-t border-[#0E0E0F]/10">
        <p className="font-mono-label text-[11px] tracking-[0.26em] text-[#80807C]">01 · WHY JAPAN · なぜ日本</p>
        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
          {WHY.map((w) => (
            <div key={w.ro} className="rounded-3xl bg-white/60 p-7">
              <div className="flex items-baseline gap-3">
                <span className="font-jp text-[48px] font-bold leading-none">{w.jp}</span>
                <span className="font-mono-label text-[11px] text-[#80807C]">{w.ro}</span>
              </div>
              <p className="mt-5 font-display text-xl font-extrabold">{w.t}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-[#0E0E0F]/65">{w.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* trainer */}
      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 py-16 border-t border-[#0E0E0F]/10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5">
            <p className="font-mono-label text-[11px] tracking-[0.26em] text-[#80807C]">02 · TRY IT · やってみて</p>
            <h2 className="mt-5 font-display font-extrabold tracking-[-0.04em] leading-[0.95] text-[clamp(2.2rem,4.8vw,3.8rem)]">Learn 12 katakana. Then read my name.</h2>
            <p className="mt-5 text-[16px] leading-relaxed text-[#0E0E0F]/65">
              Katakana is the alphabet Japanese uses for foreign words and names. This is where I started too. Pick the right reading for each character.
            </p>
          </div>
          <div className="lg:col-span-7">
            <KanaTrainer />
          </div>
        </div>
      </section>

      {/* phrases */}
      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 py-16 border-t border-[#0E0E0F]/10">
        <p className="font-mono-label text-[11px] tracking-[0.26em] text-[#80807C]">03 · WHAT I’M LEARNING FIRST · 自己紹介</p>
        <p className="mt-4 max-w-[560px] text-[16px] text-[#0E0E0F]/65">My self-introduction for an interview. Tap a card to see the English{canSpeak() ? ', or press play to hear it' : ''}.</p>
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PHRASES.map((ph, n) => {
            const on = flip === n;
            return (
              <div key={ph.jp} className="relative">
                <button
                  type="button"
                  onClick={() => setFlip(on ? null : n)}
                  aria-pressed={on}
                  className="block w-full rounded-3xl p-6 text-left transition-all cursor-pointer"
                  style={on ? { background: '#0E0E0F', color: '#EDEDEA' } : { background: 'rgba(255,255,255,.6)' }}
                >
                  <span className="font-mono-label text-[10.5px] tracking-[0.2em]" style={{ color: on ? '#FF3B2F' : '#80807C' }}>
                    {String(n + 1).padStart(2, '0')}
                  </span>
                  <span className="mt-3 block font-jp text-[26px] font-bold leading-snug">{ph.jp}</span>
                  <span className="mt-2 block font-mono-label text-[12px] opacity-60">{ph.ro}</span>
                  <span className="mt-3 block min-h-[1.5em] text-[15px]" style={{ opacity: on ? 1 : 0, transition: 'opacity .3s' }}>
                    {ph.en}
                  </span>
                </button>
                {canSpeak() && (
                  <button type="button" onClick={() => speak(ph.jp)} aria-label={`Hear: ${ph.en}`} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border border-current/20 opacity-60 hover:opacity-100 cursor-pointer" style={{ color: on ? '#EDEDEA' : '#0E0E0F' }}>
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-[1240px] px-5 sm:px-10 py-20">
        <div className="rounded-[32px] bg-ink p-8 sm:p-14 text-[#EDEDEA]">
          <p className="font-jp text-[clamp(2rem,5vw,3.6rem)] font-bold leading-tight">よろしくお願いします。</p>
          <p className="mt-3 text-[#EDEDEA]/60">Hiring, in Japan or anywhere else? I’d love to talk.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a {...link('/#contact')} className="inline-flex items-center gap-2 rounded-full bg-[#EDEDEA] px-6 py-3 font-semibold text-[#0E0E0F]">
              Get in touch <ArrowUpRight className="h-4 w-4" />
            </a>
            <a {...link('/journey')} className="inline-flex items-center gap-2 rounded-full border border-[#EDEDEA]/25 px-6 py-3 font-semibold">
              Read the journey <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
