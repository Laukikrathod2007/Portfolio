import React, { useEffect, useRef, useState, type RefObject } from 'react';

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export const prefersReduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useMediaQuery(q: string): boolean {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}

/** 0 when a tall track's top hits the top of the screen, 1 when its bottom hits the bottom. */
export function usePinProgress(ref: RefObject<HTMLElement | null>): number {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      setP(span <= 1 ? (r.top <= 0 ? 1 : 0) : clamp01(-r.top / span));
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
  }, [ref]);
  return p;
}

/** 0 entering at the bottom of the screen, 1 leaving at the top. */
export function useViewProgress(ref: RefObject<HTMLElement | null>): number {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      setP(clamp01((vh - r.top) / (vh + r.height)));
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
  }, [ref]);
  return p;
}

/** True once the element has scrolled into view. */
export function useSeen<T extends HTMLElement>(threshold = 0.2): [RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (prefersReduced()) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold]);
  return [ref, seen];
}

export const Reveal: React.FC<{ children: React.ReactNode; delay?: number; className?: string }> = ({
  children,
  delay = 0,
  className = '',
}) => {
  const [ref, seen] = useSeen<HTMLDivElement>(0.15);
  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: seen ? 1 : 0,
        transform: seen ? 'none' : 'translateY(24px)',
        transition: `opacity .9s cubic-bezier(.2,.7,.2,1) ${delay}ms, transform 1s cubic-bezier(.2,.7,.2,1) ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
};

/** Split plain strings into words; other elements (like coloured spans) are split inside too. */
function words(node: React.ReactNode, at: { i: number }): React.ReactNode {
  if (typeof node === 'string') {
    return node.split(/(\s+)/).map((w, k) =>
      /^\s+$/.test(w) || !w ? (
        w
      ) : (
        <span key={k} className="mask-word inline-block will-change-transform" style={{ ['--i' as string]: at.i++ }}>
          {w}
        </span>
      )
    );
  }
  if (Array.isArray(node)) return node.map((n, k) => <React.Fragment key={k}>{words(n, at)}</React.Fragment>);
  if (React.isValidElement<{ children?: React.ReactNode }>(node) && node.props.children !== undefined)
    return React.cloneElement(node, undefined, words(node.props.children, at));
  return node;
}

/**
 * One line of a big headline. Each word rises out of a mask with a slight
 * tilt, one after another, the way premium editorial sites reveal type.
 */
export const MaskLine: React.FC<{ on: boolean; delay?: number; children: React.ReactNode; className?: string }> = ({
  on,
  delay = 0,
  children,
  className = '',
}) => (
  <span className={`mask-line block overflow-hidden pb-[0.08em] ${on ? 'is-on' : ''} ${className}`} style={{ ['--d' as string]: `${delay}ms` }}>
    <span className="block">{words(children, { i: 0 })}</span>
  </span>
);

export const Kicker: React.FC<{ n: string; children: React.ReactNode }> = ({ n, children }) => (
  <p className="flex items-center gap-3 font-mono-label text-[11px] tracking-[0.28em] text-[#80807C]">
    <span className="text-[#E82C20]">{n}</span>
    <span className="h-px w-8 bg-[#0E0E0F]/25" />
    <span>{children}</span>
  </p>
);

/** FNV-1a 32-bit, as 8 hex chars. Real hashes of the ledger text. */
export function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export const isPlaceholder = (s: string) => s.trim().startsWith('[');
