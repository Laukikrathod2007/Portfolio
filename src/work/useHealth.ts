import { useEffect, useState } from 'react';

export type Ping = { state: 'idle' | 'checking' | 'up' | 'waking' | 'down'; ms?: number };

/**
 * Measures response time from the visitor's own browser.
 * Uses `no-cors`, so it works against any host without CORS changes:
 * we can't read the body, but a resolved request means the server answered.
 * Sleeping hosts (Render, Hugging Face, Railway free) are woken by this same call.
 */
export function useHealth(urls: Record<string, string | undefined>): Record<string, Ping> {
  const [state, setState] = useState<Record<string, Ping>>({});
  const key = JSON.stringify(urls);
  useEffect(() => {
    let alive = true;
    const entries = Object.entries(urls).filter(([, u]) => !!u) as [string, string][];
    setState(Object.fromEntries(entries.map(([k]) => [k, { state: 'checking' }])));
    entries.forEach(async ([k, url]) => {
      const t0 = performance.now();
      const slow = window.setTimeout(() => alive && setState((s) => ({ ...s, [k]: { state: 'waking' } })), 2500);
      try {
        const ctrl = new AbortController();
        const kill = window.setTimeout(() => ctrl.abort(), 60000);
        await fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal });
        window.clearTimeout(kill);
        if (alive) setState((s) => ({ ...s, [k]: { state: 'up', ms: Math.round(performance.now() - t0) } }));
      } catch {
        if (alive) setState((s) => ({ ...s, [k]: { state: 'down' } }));
      } finally {
        window.clearTimeout(slow);
      }
    });
    return () => {
      alive = false;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}
