import { useEffect, useState } from 'react';
import { HANDLES } from './handles';

export interface LeetStats {
  solved: number;
  easy: number;
  medium: number;
  hard: number;
  ranking?: number;
}
export interface CfStats {
  rating?: number;
  maxRating?: number;
  rank?: string;
  maxRank?: string;
  solved: number;
  history: { t: number; r: number }[];
}
type State<T> = { status: 'off' | 'loading' | 'ok' | 'fail'; data?: T };

const TTL = 30 * 60 * 1000;
function cached<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const { at, v } = JSON.parse(raw);
    return Date.now() - at < TTL ? v : null;
  } catch {
    return null;
  }
}
function store(key: string, v: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), v }));
  } catch {
    /* ignore */
  }
}
async function getJSON(url: string, ms = 9000) {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally {
    clearTimeout(id);
  }
}

/** LeetCode has no official public API with CORS, so this uses a public stats mirror. */
async function leetcode(u: string): Promise<LeetStats> {
  const j = await getJSON(`https://leetcode-stats-api.herokuapp.com/${encodeURIComponent(u)}`);
  if (j.status !== 'success') throw new Error('leetcode');
  return { solved: j.totalSolved, easy: j.easySolved, medium: j.mediumSolved, hard: j.hardSolved, ranking: j.ranking };
}

/** Codeforces' official API allows browser requests. */
async function codeforces(u: string): Promise<CfStats> {
  const h = encodeURIComponent(u);
  const [info, rating, subs] = await Promise.all([
    getJSON(`https://codeforces.com/api/user.info?handles=${h}`),
    getJSON(`https://codeforces.com/api/user.rating?handle=${h}`),
    getJSON(`https://codeforces.com/api/user.status?handle=${h}&from=1&count=10000`, 15000),
  ]);
  const me = info.result?.[0] ?? {};
  const ok = new Set<string>();
  for (const s of subs.result ?? []) if (s.verdict === 'OK') ok.add(`${s.problem.contestId}-${s.problem.index}`);
  return {
    rating: me.rating,
    maxRating: me.maxRating,
    rank: me.rank,
    maxRank: me.maxRank,
    solved: ok.size,
    history: (rating.result ?? []).map((x: { ratingUpdateTimeSeconds: number; newRating: number }) => ({ t: x.ratingUpdateTimeSeconds * 1000, r: x.newRating })),
  };
}

function useOne<T>(name: string, handle: string, load: (u: string) => Promise<T>): State<T> {
  const key = `arena:${name}:${handle}`;
  const [s, setS] = useState<State<T>>(() => {
    if (!handle) return { status: 'off' };
    const c = cached<T>(key);
    return c ? { status: 'ok', data: c } : { status: 'loading' };
  });
  useEffect(() => {
    if (!handle || s.status === 'ok') return;
    let live = true;
    load(handle)
      .then((d) => {
        store(key, d);
        if (live) setS({ status: 'ok', data: d });
      })
      .catch(() => live && setS({ status: 'fail' }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle]);
  return s;
}

export function useStats() {
  const lc = useOne('lc', HANDLES.leetcode, leetcode);
  const cf = useOne('cf', HANDLES.codeforces, codeforces);
  return { lc, cf };
}
