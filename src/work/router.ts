import { useEffect, useState } from 'react';
import { resetScroll } from '../site/fx/engine';

/** Tiny client router: /, /work, /work/:slug. Uses the History API and View Transitions. */
export function usePath(): string {
  const [path, setPath] = useState(() => window.location.pathname);
  useEffect(() => {
    const on = () => setPath(window.location.pathname);
    window.addEventListener('popstate', on);
    window.addEventListener('app:navigate', on);
    return () => {
      window.removeEventListener('popstate', on);
      window.removeEventListener('app:navigate', on);
    };
  }, []);
  return path;
}

export function navigate(to: string) {
  if (to === window.location.pathname + window.location.hash) return;
  const go = () => {
    window.history.pushState({}, '', to);
    window.dispatchEvent(new Event('app:navigate'));
    if (!to.includes('#')) resetScroll();
  };
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(go);
  else go();
}

/** Props for an <a> that navigates client-side but still works with middle-click and copy-link. */
export function link(to: string) {
  return {
    href: to,
    onClick: (e: React.MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(to);
    },
  };
}
