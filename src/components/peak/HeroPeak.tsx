import React, { useEffect, useRef, useState } from 'react';
import { prefersReduced } from '../../site/motion';
import type { Peak } from './engine';

/** The red sun and the live 3D peak beside the headline. three.js loads after the page is up. */
export const HeroPeak: React.FC<{ className?: string }> = ({ className = '' }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    let gone = false;
    let peak: Peak | null = null;
    const start = () =>
      import('./engine').then(({ mountPeak }) => {
        if (gone) return;
        peak = mountPeak(cv, { reduced: prefersReduced(), onReady: () => setReady(true) });
        if (!peak) setFailed(true);
      }, () => setFailed(true));
    // let the headline land first
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const id = w.requestIdleCallback ? w.requestIdleCallback(() => void start(), { timeout: 900 }) : window.setTimeout(() => void start(), 300);
    return () => {
      gone = true;
      if (!w.requestIdleCallback) window.clearTimeout(id);
      peak?.destroy();
    };
  }, []);

  return (
    <div className={`pointer-events-none select-none ${className || 'relative'}`} aria-hidden="true">
      {/* a thin orbit and a star, drawn once */}
      <svg viewBox="0 0 600 560" className="absolute inset-0 h-full w-full overflow-visible text-stone-400/50 dark:text-white/15">
        <path d="M40 420 C 60 160, 360 20, 580 120" fill="none" stroke="currentColor" strokeWidth="1" />
        <g transform="translate(520 64) scale(0.8)" className="text-[#0E0E0F] dark:text-[#EDEDEA]">
          <path d="M0 -16 L3 -3 L16 0 L3 3 L0 16 L-3 3 L-16 0 L-3 -3 Z" fill="currentColor" />
        </g>
      </svg>
      <div
        className="absolute right-[8%] top-[18%] h-[11px] w-[64px] opacity-50 dark:opacity-30"
        style={{ backgroundImage: 'radial-gradient(currentColor 1px, transparent 1.2px)', backgroundSize: '8px 8px', color: '#80807C' }}
      />
      {/* the sun is drawn inside the 3D scene; this flat one stands in only when WebGL is missing */}
      {failed && <div className="absolute left-[30%] top-[10%] aspect-square w-[44%] rounded-full bg-[#E82C20] dark:bg-[#FF3B2F]" />}
      {/* the foot and the sides of the peak dissolve into the page, whatever the page's texture */}
      <canvas
        ref={canvas}
        className="absolute inset-0 h-full w-full transition-opacity duration-1000"
        style={{
          opacity: ready ? 1 : 0,
          maskImage: 'linear-gradient(to bottom, #000 68%, transparent 97%), linear-gradient(to right, transparent, #000 14%, #000 86%, transparent)',
          WebkitMaskImage: 'linear-gradient(to bottom, #000 68%, transparent 97%), linear-gradient(to right, transparent, #000 14%, #000 86%, transparent)',
          maskComposite: 'intersect',
          WebkitMaskComposite: 'source-in',
        }}
      />
      <div className="peak-mist absolute bottom-[6%] left-[8%] h-[16%] w-[56%] rounded-full bg-[#F7F7F5]/60 blur-2xl dark:bg-white/5" />
      <div className="peak-mist peak-mist-b absolute bottom-[12%] right-[10%] h-[12%] w-[42%] rounded-full bg-[#F7F7F5]/50 blur-2xl dark:bg-white/5" />
    </div>
  );
};
