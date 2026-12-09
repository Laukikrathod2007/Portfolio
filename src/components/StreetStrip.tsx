import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PORTFOLIO_CONTENT, type CityTheme, type ProjectItem } from '../content';
import {
  createInitialWalkerState,
  stepWalker,
  type WalkerAction,
  type WalkerState,
} from '../walker/gait';
import { drawWalker } from '../walker/drawWalker';
import { CountUp } from '../site/fx/react';
import { computeWalkerLampProximity, drawStreetBackdrop } from '../walker/drawStreet';
import {
  buildStreetLandmarks,
  findNearestLandmarkIndex,
  hitTestLandmark,
  STREET_LOOP_WIDTH,
} from '../utils/street';
import { useStreetScrollParallax } from '../hooks/useStreetScrollParallax';
import type { StreetParallaxOffsets } from '../utils/streetParallax';

/** Where the walker stands on screen: in the open street just right of the project card, so you see him reach each landmark. */
const walkerX = (width: number) => (width >= 1024 ? width * 0.5 : width >= 640 ? width * 0.66 : width * 0.8);

/** NavCore → [Nav, Core]: the second half of a name is set in red. */
const splitName = (n: string): [string, string] => {
  const m = n.match(/^([A-Z][a-z]+)([A-Z].*)$/);
  return m && !/^[A-Z]+$/.test(m[2]) ? [m[1], m[2]] : [n, ''];
};

interface StreetStripProps {
  projects: ProjectItem[];
  activeProjectId: string;
  onSelectProject: (projectId: string) => void;
  cityTheme: CityTheme;
  onChangeCityTheme: (theme: CityTheme) => void;
  darkMode: boolean;
}

export const StreetStrip: React.FC<StreetStripProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  cityTheme,
  onChangeCityTheme,
  darkMode,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const landmarks = useMemo(() => buildStreetLandmarks(projects), [projects]);
  const [passingIndex, setPassingIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [pinned, setPinned] = useState(() => Math.max(0, projects.findIndex((p) => p.id === activeProjectId)));
  const [walkerAction, setWalkerAction] = useState<WalkerAction>('stride');
  const [isVisible, setIsVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  const parallaxOffsets = useStreetScrollParallax(containerRef, {
    reducedMotion,
    enabled: isVisible,
  });

  const walkerStateRef = useRef<WalkerState>(
    createInitialWalkerState(landmarks[0]?.centerX ?? 100)
  );
  const timeRef = useRef(0);
  const passingIndexRef = useRef(0);
  const hoveredIndexRef = useRef<number | null>(null);
  const walkerActionRef = useRef<WalkerAction>('stride');
  const forcedActionRef = useRef<{ action: WalkerAction; until: number } | null>(null);
  const themeRef = useRef(cityTheme);
  const darkRef = useRef(darkMode);
  const projectsRef = useRef(projects);
  const landmarksRef = useRef(landmarks);
  const parallaxRef = useRef<StreetParallaxOffsets>(parallaxOffsets);
  const pointerTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pointerSmoothRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  themeRef.current = cityTheme;
  darkRef.current = darkMode;
  projectsRef.current = projects;
  landmarksRef.current = landmarks;
  hoveredIndexRef.current = hoveredIndex;
  parallaxRef.current = parallaxOffsets;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setIsVisible(entries[0]?.isIntersecting ?? true);
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    let lastTs = performance.now();

    const renderFrame = (dt: number, animate: boolean) => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width));
      const height = 276;
      // 1.5x-2x supersampling keeps vector edges razor-sharp at stable 60fps
      const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2);

      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (animate) {
        timeRef.current += dt;
      }

      const forced =
        forcedActionRef.current && timeRef.current < forcedActionRef.current.until
          ? forcedActionRef.current.action
          : null;
      if (forcedActionRef.current && timeRef.current >= forcedActionRef.current.until) {
        forcedActionRef.current = null;
      }

      const { state: nextState, pose } = stepWalker(
        walkerStateRef.current,
        animate ? dt : 0,
        0.86,
        forced
      );
      walkerStateRef.current = nextState;

      if (pose.action !== walkerActionRef.current) {
        walkerActionRef.current = pose.action;
        setWalkerAction(pose.action);
      }

      const pTarget = reducedMotion ? { x: 0, y: 0 } : pointerTargetRef.current;
      const lerp = animate ? Math.min(1, dt * 6) : 1;
      pointerSmoothRef.current.x += (pTarget.x - pointerSmoothRef.current.x) * lerp;
      pointerSmoothRef.current.y += (pTarget.y - pointerSmoothRef.current.y) * lerp;
      const px = pointerSmoothRef.current.x;
      const py = pointerSmoothRef.current.y;

      const baseP = parallaxRef.current;
      const sceneParallax: StreetParallaxOffsets = {
        starsMoon: { x: baseP.starsMoon.x + px * 1.4, y: baseP.starsMoon.y + py * 0.8 },
        clouds: { x: baseP.clouds.x + px * 2.4, y: baseP.clouds.y + py * 1.1 },
        farHills: { x: baseP.farHills.x + px * 3.5, y: baseP.farHills.y + py * 1.4 },
        ridesBalloons: { x: baseP.ridesBalloons.x + px * 4.8, y: baseP.ridesBalloons.y + py * 1.8 },
        skyline: { x: baseP.skyline.x + px * 6.2, y: baseP.skyline.y + py * 2.1 },
        midground: { x: baseP.midground.x + px * 8.4, y: baseP.midground.y + py * 2.6 },
        foreground: { x: baseP.foreground.x + px * 11.0, y: baseP.foreground.y + py * 3.0 },
      };

      const walkerScreenX = walkerX(width);
      const walkCameraLeft = pose.bodyWorldX - walkerScreenX;
      const effectiveWalkerScreenX = walkerScreenX - sceneParallax.foreground.x;

      const nearestIdx = findNearestLandmarkIndex(
        pose.bodyWorldX,
        landmarksRef.current,
        STREET_LOOP_WIDTH
      );
      if (nearestIdx !== passingIndexRef.current) {
        passingIndexRef.current = nearestIdx;
        setPassingIndex(nearestIdx);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const isPune = themeRef.current === 'pune';
      const groundY = isPune ? height - 22 : height - 26;
      drawStreetBackdrop(
        ctx,
        width,
        height,
        groundY,
        walkCameraLeft,
        timeRef.current,
        landmarksRef.current,
        projectsRef.current,
        nearestIdx,
        hoveredIndexRef.current,
        themeRef.current,
        darkRef.current,
        sceneParallax
      );

      const lampLight = computeWalkerLampProximity(
        walkCameraLeft,
        effectiveWalkerScreenX,
        sceneParallax,
        themeRef.current
      );

      drawWalker(
        ctx,
        pose,
        effectiveWalkerScreenX,
        groundY,
        isPune ? 1.48 : 1.34,
        PORTFOLIO_CONTENT.walkerPalette,
        darkRef.current,
        lampLight.glow,
        lampLight.offsetX
      );

      ctx.restore();
    };

    renderFrame(0, false);

    let lastObservedW = Math.floor(canvas.getBoundingClientRect().width);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && containerRef.current
        ? new ResizeObserver(() => {
            const nextW = Math.floor(canvas.getBoundingClientRect().width);
            if (nextW !== lastObservedW) {
              lastObservedW = nextW;
              renderFrame(0, false);
            }
          })
        : null;
    if (resizeObserver && containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    if (reducedMotion || !isVisible) {
      return () => {
        resizeObserver?.disconnect();
      };
    }

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      renderFrame(dt, true);
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
    };
  }, [isVisible, reducedMotion, cityTheme, darkMode]);

  const passingProject = projects[passingIndex] ?? projects[0];
  const hoveredProject = hoveredIndex !== null ? projects[hoveredIndex] : null;
  // the card holds one project; it changes only when you hover a building or use the arrows
  const pinnedProject = projects[pinned] ?? projects[0];
  const displayProject = hoveredProject ?? pinnedProject;
  const step = (d: number) => setPinned((i) => (i + d + projects.length) % projects.length);
  const landmarkLabel =
    cityTheme === 'pune'
      ? displayProject.landmarkNamePune
      : displayProject.landmarkNameTokyo;

  const getHitFromClientX = (clientX: number): number | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const width = rect.width;
    const walkerScreenX = walkerX(width);
    const effectiveWalkerScreenX = walkerScreenX - parallaxRef.current.foreground.x;
    const cameraLeft = walkerStateRef.current.bodyWorldX - effectiveWalkerScreenX;
    return hitTestLandmark(x, cameraLeft, landmarks, STREET_LOOP_WIDTH);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const walkerScreenX = walkerX(rect.width);
      const effectiveWalkerScreenX = walkerScreenX - parallaxRef.current.foreground.x;
      if (Math.abs(x - effectiveWalkerScreenX) < 28) {
        const actions: WalkerAction[] = ['landmark-wave', 'headphone-tap', 'adjust-strap'];
        const currentIdx = actions.indexOf(walkerActionRef.current);
        const nextAct = actions[(currentIdx + 1) % actions.length];
        forcedActionRef.current = { action: nextAct, until: timeRef.current + 1.8 };
        setWalkerAction(nextAct);
        return;
      }
    }

    const hitIdx = getHitFromClientX(e.clientX);
    const chosen = hitIdx !== null ? projects[hitIdx] : passingProject;
    if (chosen) onSelectProject(chosen.id);
  };

  return (
    <section
      ref={containerRef}
      aria-label="Illustrated project street"
      className="mx-auto w-full max-w-[1160px] px-4 sm:px-8 pt-3 pb-4"
    >
      {/* The street is the featured-project card: the panel on the left shows
          whichever project the walker is passing (or the one under the pointer). */}
      <div className="relative overflow-hidden rounded-2xl bg-[#E9E3D7] dark:bg-[#11101A] ring-1 ring-stone-300/70 dark:ring-white/10">
        <canvas
          ref={canvasRef}
          data-testid="street-canvas"
          data-active-project={activeProjectId}
          data-passing-project={passingProject.id}
          data-walker-action={walkerAction}
          data-parallax-skyline-x={parallaxOffsets.skyline.x.toFixed(2)}
          data-parallax-foreground-x={parallaxOffsets.foreground.x.toFixed(2)}
          onClick={handleCanvasClick}
          onMouseMove={(e) => {
            setHoveredIndex(getHitFromClientX(e.clientX));
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
            const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
            pointerTargetRef.current = { x: nx, y: ny };
          }}
          onMouseLeave={() => {
            setHoveredIndex(null);
            pointerTargetRef.current = { x: 0, y: 0 };
          }}
          tabIndex={0}
          role="img"
          aria-label={`Animated street scene in ${cityTheme} theme. Currently passing ${passingProject.name}. Click to open project in workspace.`}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectProject(passingProject.id);
            }
          }}
          className="block w-full h-[300px] sm:h-[276px] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF3B2F]"
        />

        {/* featured project panel */}
        {/* solid ink behind the text, then the street fades in, so lamps and buildings never cross the words */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-[80%] sm:w-[66%] lg:w-[46%] bg-[linear-gradient(to_right,#0E0E0F_0%,#0E0E0F_80%,rgba(14,14,15,0))]" />
        <div className="absolute inset-y-0 left-0 flex w-[68%] sm:w-[54%] lg:w-[36%] flex-col justify-between p-5 sm:p-7 text-[#EDEDEA]" aria-live="polite">
          <div>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex min-w-0 items-center gap-1.5 truncate rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF3B2F]" />
                {displayProject.code} · {landmarkLabel}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Previous project"
                  className="grid h-7 w-7 place-items-center rounded-full border border-white/25 text-[#EDEDEA]/80 transition-colors hover:border-white hover:text-white cursor-pointer"
                >
                  <span aria-hidden="true" className="text-[13px] leading-none">←</span>
                </button>
                <span className="w-8 text-center font-mono-label text-[10.5px] tabular-nums text-[#EDEDEA]/60">
                  {pinned + 1}/{projects.length}
                </span>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Next project"
                  className="grid h-7 w-7 place-items-center rounded-full border border-white/25 text-[#EDEDEA]/80 transition-colors hover:border-white hover:text-white cursor-pointer"
                >
                  <span aria-hidden="true" className="text-[13px] leading-none">→</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectProject(displayProject.id)}
                  aria-label={`Open ${displayProject.name}`}
                  className="ml-1 grid h-7 w-7 place-items-center rounded-full bg-[#FF3B2F] text-white transition-colors hover:bg-[#E82C20] cursor-pointer"
                >
                  <span aria-hidden="true" className="text-[13px] leading-none">↗</span>
                </button>
              </div>
            </div>
            <p className="mt-3 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] font-bold leading-none tracking-[-0.035em]">
              {splitName(displayProject.name)[0]}
              <span className="text-[#FF3B2F]">{splitName(displayProject.name)[1]}</span>
            </p>
            <p className="mt-2 max-w-[40ch] text-[13px] leading-snug text-[#EDEDEA]/75 line-clamp-2">{displayProject.summary}</p>
            <div className="mt-3 hidden sm:flex flex-wrap gap-1.5">
              {displayProject.stack.slice(0, 4).map((s) => (
                <span key={s} className="rounded-full border border-white/20 px-2.5 py-0.5 text-[11px] text-[#EDEDEA]/85">
                  {s}
                </span>
              ))}
            </div>
          </div>
          <dl className="flex gap-5 sm:gap-7 border-t border-white/10 pt-3">
            {displayProject.metrics.slice(0, 3).map((m) => (
              <div key={m.label} className="min-w-0">
                <dd className="font-display text-[17px] sm:text-[19px] font-bold leading-none tabular-nums whitespace-nowrap">{m.value}</dd>
                <dt className="mt-1 text-[10.5px] leading-tight whitespace-nowrap text-[#EDEDEA]/60">{m.label}</dt>
              </div>
            ))}
          </dl>
        </div>

        {/* city switch, top right inside the card */}
        <div
          role="group"
          aria-label="Street city theme"
          className="absolute right-3 top-3 inline-flex items-center rounded-md bg-[#0E0E0F]/70 p-0.5 text-[11px] font-medium text-[#EDEDEA]"
        >
          {(['tokyo', 'pune'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onChangeCityTheme(t)}
              aria-pressed={cityTheme === t}
              className={`rounded-sm px-2.5 py-1 transition-colors cursor-pointer ${cityTheme === t ? 'bg-[#EDEDEA] text-[#0E0E0F]' : 'hover:text-white'}`}
            >
              {t === 'tokyo' ? '東京 Tokyo' : 'पुणे Pune'}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 flex items-center justify-center gap-2 text-[11.5px] text-stone-500 dark:text-[#8E899E]">
        <span aria-hidden="true" className="relative inline-block h-[18px] w-[11px] rounded-full border border-current">
          <span className="scroll-dot absolute left-1/2 top-[3px] h-[4px] w-[2px] -translate-x-1/2 rounded-full bg-current" />
        </span>
        {hoveredProject ? `Click to open ${hoveredProject.name}` : 'Scroll to explore · click a building to open its project'}
      </p>
      {/* Impact in Numbers Strip directly below the street (matching screenshots 2 & 3) */}
      <div className="mt-10 grid grid-cols-2 md:grid-cols-4 border-y border-stone-200 dark:border-white/10">
        {PORTFOLIO_CONTENT.hero.impactStrip.map((stat, idx) => (
          <div
            key={stat.label}
            className={`py-6 px-3 sm:px-5 md:first:pl-0 ${
              idx >= 2 ? 'border-t md:border-t-0 border-stone-200 dark:border-white/10' : ''
            } ${
              idx % 2 === 1
                ? 'border-l border-stone-200 dark:border-white/10'
                : 'md:border-l md:first:border-l-0 border-stone-200 dark:border-white/10'
            }`}
          >
            <div className="font-display font-mono-label text-2xl sm:text-3xl font-bold text-stone-900 dark:text-[#EDEDEA]">
              <CountUp value={stat.value} />
            </div>
            <div className="text-xs text-stone-500 dark:text-[#9D98AC] mt-1">{stat.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
};
