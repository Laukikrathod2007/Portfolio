import { lazy, Suspense, useEffect, type ComponentType, type LazyExoticComponent } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { usePath } from './work/router';
import { Atlas } from './site/Atlas';
import { ScrollProgress, useSmoothScroll } from './site/fx/react';
import { scrollToTarget } from './site/fx/engine';
import './index.css';

// Every detailed page loads in its own chunk, so the main page stays light.
const BuildRoom = lazy(() => import('./work/BuildRoom').then((m) => ({ default: m.BuildRoom })));
const ProjectPage = lazy(() => import('./work/ProjectPage').then((m) => ({ default: m.ProjectPage })));

const PAGES: Record<string, { C: LazyExoticComponent<ComponentType>; bg: string }> = {
  '/journey': { C: lazy(() => import('./journey/Journey').then((m) => ({ default: m.Journey }))), bg: 'bg-paper' },
  '/japan': { C: lazy(() => import('./japan/Japan').then((m) => ({ default: m.Japan }))), bg: 'bg-paper' },
  '/hackathons': { C: lazy(() => import('./hackathons/Hackathons').then((m) => ({ default: m.Hackathons }))), bg: 'bg-ink' },
  '/me': { C: lazy(() => import('./me/Me').then((m) => ({ default: m.Me }))), bg: 'bg-paper' },
  '/pitwall': { C: lazy(() => import('./pitwall/PitWall').then((m) => ({ default: m.PitWall }))), bg: 'bg-[#0B0C10]' },
  '/grimoire': { C: lazy(() => import('./grimoire/Grimoire').then((m) => ({ default: m.Grimoire }))), bg: 'bg-[#0E0C09]' },
  '/arena': { C: lazy(() => import('./arena/Arena').then((m) => ({ default: m.Arena }))), bg: 'bg-[#0C0B09]' },
};

function Page({ path }: { path: string }) {
  const page = PAGES[path];
  if (page) {
    return (
      <Suspense fallback={<div className={`min-h-screen ${page.bg}`} />}>
        <page.C />
      </Suspense>
    );
  }
  const work = path.match(/^\/work(?:\/([\w-]+))?$/);
  if (work) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#0C0B09]" />}>
        {work[1] ? <ProjectPage slug={work[1]} /> : <BuildRoom />}
      </Suspense>
    );
  }
  return <App />;
}

/** Background of the spacer under each page, matching that page. */
function tail(path: string) {
  if (PAGES[path]) return PAGES[path].bg;
  if (path.startsWith('/work/')) return 'bg-[var(--tail,#EDEDEA)]';
  return 'bg-paper';
}

function Root() {
  const path = usePath().replace(/\/+$/, '') || '/';
  useSmoothScroll();

  // in-page "#section" links glide with Lenis instead of jumping
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
      const id = a.getAttribute('href')!.slice(1);
      const el = id ? document.getElementById(id) : null;
      if (!el && id !== 'top') return;
      e.preventDefault();
      scrollToTarget(el ?? 0);
      history.replaceState(null, '', `#${id}`);
    };
    document.addEventListener('click', on);
    return () => document.removeEventListener('click', on);
  }, []);

  // Coming back to the main page with a #hash: scroll to that section once it renders.
  useEffect(() => {
    if (path !== '/') return;
    document.title = 'Laukik Rathod · AI Engineer, Builder, Team Lead';
    const id = window.location.hash.slice(1);
    if (id) window.setTimeout(() => {
      const el = document.getElementById(id);
      if (el) scrollToTarget(el);
    }, 60);
  }, [path]);

  return (
    <>
      {path === '/' && <ScrollProgress />}
      <Page path={path} />
      {/* room below the last thing on every page, so the floating atlas never covers it */}
      {path !== '/work' && path !== '/grimoire' && <div aria-hidden="true" className={`h-40 ${tail(path)}`} />}
      <Atlas />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
