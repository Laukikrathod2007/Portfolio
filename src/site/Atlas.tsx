import React, { useEffect, useState } from 'react';
import { BookOpen, Compass, X } from 'lucide-react';
import { link, usePath } from '../work/router';

/* The atlas: one floating button on every page that opens a map of the
   whole site (the main page plus every detailed page), and a shortcut to
   ask the grimoire. Press "/" anywhere to open it. */

const PLACES = [
  { href: '/', jp: '始', name: 'Home', d: 'The street, then the story' },
  { href: '/work', jp: '工', name: 'Build room', d: 'Fly to every project' },
  { href: '/journey', jp: '旅', name: 'Journey', d: 'Doctor plan to AI engineer' },
  { href: '/hackathons', jp: '大', name: 'Hackathons', d: 'The staircase of results' },
  { href: '/arena', jp: '闘', name: 'Arena', d: 'Beat my time on a problem' },
  { href: '/pitwall', jp: '速', name: 'Pit wall', d: 'Live timing of my apps' },
  { href: '/japan', jp: '日', name: 'Japan', d: 'Read my name in katakana' },
  { href: '/me', jp: '素', name: 'Me', d: 'Guitar, F1, football, anime' },
  { href: '/grimoire', jp: '魔', name: 'Grimoire', d: 'Ask anything about me' },
];

export const Atlas: React.FC = () => {
  const path = usePath().replace(/\/+$/, '') || '/';
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const here = (href: string) => (href === '/' ? path === '/' : path === href || path.startsWith(href + '/'));
  // the flight has its own bottom-left controls; sit on the right there
  const onFlight = path === '/work';
  // the grimoire fills the screen with the book and its controls; sit in its header
  const raised = path === '/grimoire';

  return (
    <>
      <div className={`fixed z-[60] flex flex-col gap-2 ${onFlight ? 'right-5 bottom-28 sm:bottom-32' : raised ? 'right-3 top-1.5' : 'right-5 bottom-5'}`}>
        {path !== '/grimoire' && (
          <a
            {...link('/grimoire')}
            aria-label="Ask the grimoire"
            title="Ask the grimoire"
            className="grid h-12 w-12 place-items-center rounded-full bg-[#E82C20] text-[#EDEDEA] shadow-[0_10px_30px_-8px_rgba(0,0,0,.5)] ring-1 ring-white/10 transition-[transform,background-color] hover:scale-105 hover:bg-[#FF3B2F]"
          >
            <BookOpen className="h-5 w-5" />
          </a>
        )}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={open ? 'Close the site map' : 'Open the site map'}
          title="Site map ( / )"
          className="grid h-12 w-12 place-items-center rounded-full bg-[#0E0E0F] text-[#EDEDEA] shadow-[0_10px_30px_-8px_rgba(0,0,0,.5)] ring-1 ring-white/10 transition-transform hover:scale-105 cursor-pointer"
        >
          {open ? <X className="h-5 w-5" /> : <Compass className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[55] bg-black/40 backdrop-blur-[2px]" onClick={() => setOpen(false)}>
          <nav
            aria-label="Site map"
            onClick={(e) => e.stopPropagation()}
            className="kiosk-step absolute right-5 w-[min(380px,calc(100vw-40px))] max-h-[70vh] overflow-y-auto rounded-3xl bg-[#0E0E0F] p-3 text-[#EDEDEA] shadow-2xl ring-1 ring-white/10"
            style={raised ? { top: 64 } : { bottom: onFlight ? 236 : 136 }}
          >
            <p className="px-3 pt-2 pb-3 font-mono-label text-[10px] tracking-[0.24em] text-[#EDEDEA]/45">THE ATLAS · 地図 · PRESS / ANYWHERE</p>
            {PLACES.map((p) => {
              const on = here(p.href);
              return (
                <a
                  key={p.href}
                  {...link(p.href)}
                  aria-current={on ? 'page' : undefined}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-white/[0.06]"
                  style={on ? { background: 'rgba(255,59,47,.16)' } : undefined}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl font-jp text-[15px]" style={{ background: on ? '#FF3B2F' : 'rgba(255,255,255,.06)' }}>
                    {p.jp}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-[16px] font-bold leading-tight">{p.name}</span>
                    <span className="block truncate text-[12.5px] text-[#EDEDEA]/50">{p.d}</span>
                  </span>
                </a>
              );
            })}
          </nav>
        </div>
      )}
    </>
  );
};
