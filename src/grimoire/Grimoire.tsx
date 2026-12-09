import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Send, X } from 'lucide-react';
import { link, navigate } from '../work/router';
import { prefersReduced } from '../site/motion';
import { SPELLS } from './pages';
import { search, type Hit } from './search';
import { CHAPTER_OF, SPREADS, label, spreadText, type Act } from './story';
import type { BookEngine, BookState } from './book/engine';

/* /grimoire: Laukik's story as a book you can read. A three.js grimoire
   opens to nine chapters, typeset from the same facts as the rest of the
   site. You can also ask it a question: it answers only by quoting a page
   I wrote, and turns to the chapter that page belongs to. */

const RED = '#FF3B2F';
const N = SPREADS.length;

interface Answer {
  q: string;
  hits: Hit[];
  typed: number;
  chapter?: number;
}

const isMobile = () => typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);

function startSpread() {
  const id = window.location.hash.slice(1);
  return id ? SPREADS.findIndex((s) => s.id === id) : -1;
}

export const Grimoire: React.FC = () => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const header = useRef<HTMLElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const eng = useRef<BookEngine | null>(null);
  const [st, setSt] = useState<BookState>({ spread: 0, heading: 0, open: false, focus: -1, narrow: false });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<'link' | 'page' | 'cover' | null>(null);
  const [turned, setTurned] = useState(false);
  const [q, setQ] = useState('');
  const [ans, setAns] = useState<Answer | null>(null);
  const reduced = prefersReduced();

  const headline = useRef<HTMLDivElement>(null);
  function insets() {
    // while closed, the headline sits above the book and takes its own room
    const h = headline.current ? headline.current.offsetTop + headline.current.offsetHeight + 12 : header.current?.offsetHeight ?? 0;
    eng.current?.setInsets(h, (bottom.current?.offsetHeight ?? 0) + 8);
  }

  const act = useCallback((a: Act) => {
    if (a.k === 'go') eng.current?.goTo(a.spread);
    else if (a.k === 'ask') input.current?.focus();
    else if (a.href.startsWith('/')) navigate(a.href);
    else if (a.href.startsWith('mailto:')) window.location.href = a.href;
    else window.open(a.href, '_blank', 'noopener,noreferrer');
  }, []);

  // the book itself
  useEffect(() => {
    document.title = 'Grimoire · Laukik Rathod';
    const cv = canvas.current;
    if (!cv) return;
    let gone = false;
    let e: BookEngine | null = null;
    import('./book/engine')
      .then(({ BookEngine }) => {
        if (gone) return;
        e = new BookEngine(cv, {
          reduced,
          mobile: isMobile(),
          start: startSpread(),
          onState: setSt,
          onAct: act,
          onHover: setHover,
          onReady: () => setReady(true),
          onFail: () => setFailed(true),
        });
        eng.current = e;
        insets();
      })
      .catch(() => setFailed(true));
    return () => {
      gone = true;
      e?.destroy();
      eng.current = null;
    };
  }, [reduced, act]);

  // keep the book clear of the header and the bottom controls
  useEffect(() => {
    const ro = new ResizeObserver(insets);
    if (header.current) ro.observe(header.current);
    if (bottom.current) ro.observe(bottom.current);
    return () => ro.disconnect();
  }, []);

  // keys and the wheel turn pages
  useEffect(() => {
    const typing = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
    };
    const key = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const b = eng.current;
      if (!b) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') b.next();
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') b.prev();
      else if (e.key === 'Home') b.goTo(0);
      else if (e.key === 'End') b.goTo(N - 1);
      else if ((e.key === 'Enter' || e.key === ' ') && !b.isOpen && (e.target as HTMLElement)?.tagName !== 'BUTTON') b.open();
      else return;
      e.preventDefault();
    };
    // One swipe or scroll gesture turns one page. A touchpad keeps sending wheel
    // events for a second or more after the fingers lift (momentum), so a new
    // gesture only starts after the wheel has been quiet for a moment.
    let acc = 0;
    let lastWheel = 0;
    let fired = false;
    const wheel = (e: WheelEvent) => {
      // let the answer card and the site map scroll normally
      if ((e.target as HTMLElement)?.closest?.('[data-scroll], nav')) return;
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheel > 260) {
        acc = 0;
        fired = false;
      }
      lastWheel = now;
      if (fired) return;
      acc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(acc) > 50) {
        if (acc > 0) eng.current?.next();
        else eng.current?.prev();
        fired = true;
      }
    };
    window.addEventListener('keydown', key);
    window.addEventListener('wheel', wheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('wheel', wheel);
    };
  }, []);

  // the headline comes and goes with the cover
  useEffect(insets, [st.open]);

  // the address follows the chapter, so a chapter can be shared
  useEffect(() => {
    if (!st.open || st.spread !== st.heading) return;
    const id = SPREADS[st.spread]?.id;
    if (id && window.location.hash.slice(1) !== id) history.replaceState(null, '', `${window.location.pathname}#${id}`);
    if (st.spread > 0) setTurned(true);
  }, [st.spread, st.heading, st.open]);

  // write the answer out like ink
  useEffect(() => {
    if (!ans) return;
    const full = ans.hits[0]?.page.text.length ?? 0;
    if (ans.typed >= full) return;
    if (reduced) return setAns({ ...ans, typed: full });
    const id = window.setTimeout(() => setAns((a) => (a ? { ...a, typed: Math.min(full, a.typed + 3) } : a)), 14);
    return () => window.clearTimeout(id);
  }, [ans, reduced]);

  const ask = (text: string) => {
    const t = text.trim();
    if (!t) return;
    const hits = search(t);
    const chapter = hits[0] ? CHAPTER_OF[hits[0].page.id] : undefined;
    setAns({ q: t, hits, typed: 0, chapter });
    setQ('');
    if (chapter !== undefined) eng.current?.goTo(chapter);
  };

  const sp = SPREADS[st.heading];
  const top = ans?.hits[0];
  const related = top ? ans!.hits.slice(1).filter((h) => h.score > top.score * 0.45) : [];

  if (failed) return <Fallback ask={ask} q={q} setQ={setQ} ans={ans} />;

  return (
    <div className="relative h-[100svh] overflow-hidden bg-[#0E0E0F] text-[#EDEDEA]" data-lenis-prevent>
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full touch-none outline-none transition-opacity duration-1000"
        style={{ opacity: ready ? 1 : 0 }}
        aria-hidden="true"
        data-hint={hover === 'link' ? 'Open' : hover === 'cover' ? 'Open the grimoire' : hover === 'page' && !st.narrow ? 'Drag to turn' : undefined}
      />

      {!ready && (
        <p className="absolute inset-0 grid place-items-center font-mono-label text-[11px] tracking-[0.3em] text-[#EDEDEA]/40">OPENING THE GRIMOIRE…</p>
      )}

      {/* everything on the pages, for screen readers */}
      <section className="sr-only" aria-live="polite">
        <h2>{label(st.open ? st.spread : -1)}</h2>
        {st.open && spreadText(SPREADS[st.spread]).map((t, i) => <p key={i}>{t}</p>)}
      </section>

      <header ref={header} className="absolute inset-x-0 top-0 z-30">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-5 sm:px-8 py-4">
          <a {...link('/')} className="inline-flex items-center gap-2 text-sm text-[#EDEDEA]/70 hover:text-[#EDEDEA]">
            <ArrowLeft className="h-4 w-4" /> Laukik Rathod
          </a>
          <span className="mr-14 font-mono-label text-[10.5px] tracking-[0.24em] text-[#EDEDEA]/45">
            <span className="hidden sm:inline">GRIMOIRE · </span>魔導書 · VOL. I
          </span>
        </div>
      </header>

      {/* closed: one clear way in */}
      {!st.open && (
        <div ref={headline} className="kiosk-step pointer-events-none absolute inset-x-0 top-[64px] z-20 px-5 text-center">
          <h1 className="font-display font-extrabold tracking-[-0.045em] leading-[0.95] text-[clamp(2rem,4.6vw,3.6rem)]">
            The story so far, <span style={{ color: RED }}>in nine chapters.</span>
          </h1>
        </div>
      )}

      <div ref={bottom} className="absolute inset-x-0 bottom-0 z-30 pointer-events-none">
        {/* answer */}
        {ans && (
          <div className="kiosk-step pointer-events-auto mx-auto mb-3 w-[min(680px,calc(100%-24px))] rounded-2xl bg-[#161617] p-5 ring-1 ring-white/10 shadow-[0_20px_60px_-20px_rgba(0,0,0,.8)]" aria-live="polite">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 truncate text-[13px] text-[#EDEDEA]/50">“{ans.q}”</p>
              <button type="button" onClick={() => setAns(null)} aria-label="Close the answer" className="-m-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[#EDEDEA]/50 hover:bg-white/10 hover:text-[#EDEDEA] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div data-scroll className="mt-2 max-h-[28svh] overflow-y-auto">
              {top ? (
                <>
                  <p className="font-mono-label text-[10.5px] tracking-[0.22em]" style={{ color: RED }}>
                    PAGE · {top.page.title.toUpperCase()}
                    {ans.chapter !== undefined && <span className="text-[#EDEDEA]/40"> · TURNED TO {ans.chapter === 0 ? 'CONTENTS' : `CHAPTER ${SPREADS[ans.chapter].num}`}</span>}
                  </p>
                  <p className="mt-2 text-[16px] leading-[1.55] sm:text-[17px]">
                    {top.page.text.slice(0, ans.typed)}
                    {ans.typed < top.page.text.length && <span className="ml-0.5 inline-block h-4 w-[2px] translate-y-0.5 animate-pulse" style={{ background: RED }} />}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px]">
                    <span className="text-[#EDEDEA]/40">Source: {top.page.source}</span>
                    {top.page.href && (
                      <a {...link(top.page.href)} className="inline-flex items-center gap-1 rounded-full bg-[#E82C20] px-3 py-1 font-semibold text-[#EDEDEA] hover:bg-[#FF3B2F]">
                        Open it <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {related.map((h) => (
                      <button key={h.page.id} type="button" onClick={() => ask(h.page.title)} className="rounded-full px-3 py-1 ring-1 ring-white/15 hover:bg-white/10 cursor-pointer">
                        {h.page.title}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <p className="font-mono-label text-[10.5px] tracking-[0.22em] text-[#EDEDEA]/45">NO PAGE FOR THAT</p>
                  <p className="mt-2 text-[16px] leading-[1.55]">The grimoire has no page about that, so it won’t guess. Try one of these, or email me and I’ll answer it myself.</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-[12.5px]">
                    {SPELLS.slice(0, 4).map((s) => (
                      <button key={s} type="button" onClick={() => ask(s)} className="rounded-full px-3 py-1 ring-1 ring-white/15 hover:bg-white/10 cursor-pointer">
                        {s}
                      </button>
                    ))}
                    <a href="mailto:rathodlaukik184@gmail.com" className="rounded-full bg-[#E82C20] px-3 py-1 font-semibold hover:bg-[#FF3B2F]">
                      Email me
                    </a>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* chapter rail */}
        <div className="pointer-events-auto mx-auto w-[min(760px,calc(100%-24px))] pb-2">
          <div className="flex items-center justify-between gap-3 px-1 pb-2 font-mono-label text-[10.5px] tracking-[0.22em]">
            <span className="truncate text-[#EDEDEA]/80">
              {!st.open ? (
                'CLOSED · NINE CHAPTERS'
              ) : sp?.num ? (
                <>
                  <span style={{ color: RED }}>{sp.num}</span>
                  <span className="text-[#EDEDEA]/35"> / IX · </span>
                  {sp.title.toUpperCase()}
                  {sp.when && <span className="text-[#EDEDEA]/35"> · {sp.when.toUpperCase()}</span>}
                </>
              ) : (
                'CONTENTS · 目次'
              )}
            </span>
            <span className="hidden shrink-0 text-[#EDEDEA]/35 sm:inline">
              {!ready ? '' : !st.open ? 'CLICK THE COVER' : !turned ? (st.narrow ? 'TAP OR SWIPE THE PAGE' : 'DRAG A PAGE · OR ← →') : 'ASK IT ANYTHING BELOW'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => eng.current?.prev()}
              disabled={!st.open}
              aria-label="Previous page"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full ring-1 ring-white/15 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="relative flex h-9 flex-1 items-center">
              <div className="absolute inset-x-[4.5%] top-1/2 h-px bg-white/15" />
              <div className="absolute left-[4.5%] top-1/2 h-px transition-[width] duration-700" style={{ background: RED, width: `${(st.open ? st.heading / (N - 1) : 0) * 91}%` }} />
              <ol className="relative flex w-full justify-between">
                {SPREADS.map((s, i) => {
                  const on = st.open && i === st.heading;
                  return (
                    <li key={s.id} className="flex w-[9%] justify-center">
                      <button
                        type="button"
                        onClick={() => eng.current?.goTo(i)}
                        aria-label={label(i)}
                        aria-current={on ? 'step' : undefined}
                        title={label(i)}
                        className="group grid h-9 w-full place-items-center cursor-pointer"
                      >
                        <span
                          className={`${on ? 'grid' : 'hidden sm:grid'} h-6 min-w-6 place-items-center rounded-full px-1 font-mono-label text-[9.5px] tracking-[0.06em] transition-colors`}
                          style={on ? { background: RED, color: '#0E0E0F' } : { background: '#0E0E0F', color: 'rgba(237,237,234,.55)', boxShadow: 'inset 0 0 0 1px rgba(237,237,234,.2)' }}
                        >
                          {s.num || '目'}
                        </span>
                        {!on && <span className="h-2 w-2 rounded-full bg-[#0E0E0F] ring-1 ring-[#EDEDEA]/40 group-hover:bg-[#EDEDEA]/60 sm:hidden" />}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
            <button
              type="button"
              onClick={() => eng.current?.next()}
              disabled={st.open && st.heading >= N - 1}
              aria-label={st.open ? 'Next page' : 'Open the grimoire'}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full ring-1 ring-white/15 hover:bg-white/10 disabled:opacity-30 cursor-pointer"
              style={!st.open && ready ? { background: '#E82C20', boxShadow: 'none' } : undefined}
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* ask */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(q);
          }}
          className="pointer-events-auto border-t border-white/10 bg-[#0E0E0F]"
        >
          <div className="mx-auto flex w-[min(760px,100%)] gap-2 px-3 py-3">
            <input
              ref={input}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ask the grimoire: projects, internships, hackathons, Japan…"
              aria-label="Ask the grimoire"
              maxLength={200}
              className="min-w-0 flex-1 rounded-xl bg-[#18181A] px-4 py-3 text-[16px] outline-none ring-1 ring-white/10 placeholder:text-[#EDEDEA]/30 focus:ring-[#FF3B2F]"
            />
            <button type="submit" aria-label="Ask" className="grid w-12 place-items-center rounded-xl bg-[#E82C20] text-[#EDEDEA] hover:bg-[#FF3B2F] cursor-pointer">
              <Send className="h-[18px] w-[18px]" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/** Without WebGL: the same chapters as plain pages, and the same question box. */
const Fallback: React.FC<{ ask: (q: string) => void; q: string; setQ: (s: string) => void; ans: Answer | null }> = ({ ask, q, setQ, ans }) => (
  <div className="min-h-screen bg-[#0E0E0F] text-[#EDEDEA]">
    <main className="mx-auto max-w-[760px] px-5 pt-16 pb-40">
      <a {...link('/')} className="inline-flex items-center gap-2 text-sm text-[#EDEDEA]/70 hover:text-[#EDEDEA]">
        <ArrowLeft className="h-4 w-4" /> Laukik Rathod
      </a>
      <h1 className="mt-10 font-display font-extrabold tracking-[-0.045em] leading-[0.95] text-[clamp(2.4rem,7vw,4.6rem)]">
        The story so far, <span style={{ color: RED }}>in nine chapters.</span>
      </h1>
      {SPREADS.slice(1).map((s) => (
        <article key={s.id} id={s.id} className="mt-12 border-t border-white/10 pt-6">
          <p className="font-mono-label text-[10.5px] tracking-[0.22em]" style={{ color: RED }}>
            CHAPTER {s.num} · {s.when.toUpperCase()}
          </p>
          <h2 className="mt-2 font-display text-[28px] font-extrabold tracking-[-0.03em]">{s.title}</h2>
          {spreadText(s)
            .filter((t) => !/^CHAPTER|^SPELL/.test(t))
            .map((t, i) => (
              <p key={i} className="mt-3 text-[16px] leading-relaxed text-[#EDEDEA]/75">
                {t}
              </p>
            ))}
        </article>
      ))}
      {ans && (
        <div className="mt-12 rounded-2xl bg-[#161617] p-5 ring-1 ring-white/10">
          <p className="text-[13px] text-[#EDEDEA]/50">“{ans.q}”</p>
          <p className="mt-2 text-[16px] leading-relaxed">{ans.hits[0]?.page.text ?? 'The grimoire has no page about that, so it won’t guess.'}</p>
        </div>
      )}
    </main>
    <form
      onSubmit={(e) => {
        e.preventDefault();
        ask(q);
      }}
      className="fixed inset-x-0 bottom-0 border-t border-white/10 bg-[#0E0E0F]/90"
    >
      <div className="mx-auto flex max-w-[760px] gap-2 px-3 py-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Ask the grimoire" maxLength={200} placeholder="Ask the grimoire…" className="min-w-0 flex-1 rounded-xl bg-[#18181A] px-4 py-3 outline-none ring-1 ring-white/10" />
        <button type="submit" aria-label="Ask" className="grid w-12 place-items-center rounded-xl bg-[#E82C20]">
          <Send className="h-[18px] w-[18px]" />
        </button>
      </div>
    </form>
  </div>
);
