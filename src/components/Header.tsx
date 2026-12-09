import React, { useEffect, useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { PORTFOLIO_CONTENT } from '../content';

interface HeaderProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenResume?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  darkMode,
  onToggleDarkMode,
  onOpenResume,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // nothing is highlighted on the landing; a link lights up once its section is in view
  const [activeHref, setActiveHref] = useState<string>('');
  // Once the dark story begins, the bottom dock takes over navigation.
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const story = document.getElementById('story');
      setHidden(!!story && story.getBoundingClientRect().top < 60);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', on, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
    };
  }, []);

  const primaryNav = PORTFOLIO_CONTENT.nav.filter((item) => item.href !== '#faq');
  const hasExternalPdf =
    Boolean(PORTFOLIO_CONTENT.profile.resumeUrl) &&
    !PORTFOLIO_CONTENT.profile.resumeUrl.startsWith('#');

  useEffect(() => {
    // The active link is the last nav section whose top has passed 40% of the screen.
    // Sections without a nav link (like The Grind) keep the one before them lit.
    const ids = PORTFOLIO_CONTENT.nav.map((n) => n.href.slice(1));
    let raf = 0;
    const read = () => {
      raf = 0;
      const line = window.innerHeight * 0.4;
      let hit = '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) hit = `#${id}`;
      }
      setActiveHref(hit);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, []);

  return (
    <header
      style={{ transform: hidden ? 'translateY(-110%)' : 'none', transition: 'transform .45s cubic-bezier(.2,.7,.2,1)' }}
      className="sticky top-0 z-40 border-b border-stone-200/80 dark:border-white/8 bg-[#F4F4F2]/88 dark:bg-[#0B0B15]/88 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1160px] items-center justify-between gap-8 px-4 sm:px-8 py-3">
        {/* Zone 1: Clean single-line brand wordmark */}
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 font-display text-sm sm:text-base font-bold tracking-tight text-stone-900 dark:text-[#EDEDEA] hover:text-[#E82C20] dark:hover:text-[#FF3B2F] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF3B2F] rounded-sm"
        >
          {/* the mark: a peak, with the red sun as its summit */}
          <svg aria-hidden="true" viewBox="0 0 28 24" className="h-6 w-7 text-[#0E0E0F] dark:text-[#EDEDEA]">
            <path d="M1 23 L11 4 L16 13 L19 8 L27 23 Z" fill="currentColor" />
            <path d="M8.2 9.6 L11 4 L13.6 9 L11.6 8 Z" fill="#EDEDEA" className="dark:fill-[#090A14]" />
            <circle cx="22" cy="4" r="2.6" fill="#E82C20" />
          </svg>
          {PORTFOLIO_CONTENT.profile.wordmark}
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-7 text-[13px] font-medium text-stone-600 dark:text-[#A4A0B2]"
        >
          {primaryNav.map((item) => {
            const isActive = activeHref === item.href;
            return (
              <a
                key={item.href}
                href={item.href}
                aria-current={isActive ? 'location' : undefined}
                className={`transition-colors whitespace-nowrap shrink-0 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[#FF3B2F] rounded-sm ${
                  isActive
                    ? 'text-[#E82C20] dark:text-[#FF3B2F] font-semibold underline'
                    : 'hover:text-stone-900 dark:hover:text-[#EDEDEA]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Theme switch & primary Résumé CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-stone-300/90 dark:border-white/14 text-stone-700 dark:text-[#C5C0D1] hover:bg-stone-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF3B2F]"
          >
            {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <a
            href={hasExternalPdf ? PORTFOLIO_CONTENT.profile.resumeUrl : '#contact'}
            download={hasExternalPdf ? true : undefined}
            onClick={(e) => {
              if (!hasExternalPdf && onOpenResume) {
                e.preventDefault();
                onOpenResume();
              }
            }}
            className="inline-flex items-center justify-center rounded-md bg-[#0E0E0F] hover:bg-[#E82C20] text-[#EDEDEA] font-semibold text-xs px-4 py-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF3B2F]"
          >
            {PORTFOLIO_CONTENT.profile.resumeLabel}
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md border border-stone-300/90 dark:border-white/14 text-stone-700 dark:text-[#C5C0D1] hover:bg-stone-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF3B2F]"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-stone-200 dark:border-white/10 bg-[#F4F4F2] dark:bg-[#0B0B15] px-4 py-3">
          <nav
            aria-label="Mobile"
            className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-stone-700 dark:text-[#C5C0D1]"
          >
            {PORTFOLIO_CONTENT.nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#FF3B2F]"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
};
