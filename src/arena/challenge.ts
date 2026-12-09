/* "Beat my time": small problems a visitor solves in JavaScript, checked
   against hidden tests in a sandboxed Web Worker with a time limit. */

export interface Challenge {
  id: string;
  title: string;
  level: 'Easy' | 'Medium';
  story: string;
  signature: string;
  starter: string;
  examples: { in: string; out: string }[];
  tests: { args: unknown[]; want: unknown }[];
  /** Laukik's own time for this problem, in seconds. Empty until he records it. */
  myTime?: number;
}

export const CHALLENGES: Challenge[] = [
  {
    id: 'pairs',
    title: 'Two tickets',
    level: 'Easy',
    story: 'A hackathon sells tickets at different prices. Return the indices of the two tickets that add up exactly to the budget.',
    signature: 'solve(prices, budget)',
    starter: 'function solve(prices, budget) {\n  // return [i, j] with i < j\n  \n}',
    examples: [
      { in: 'prices = [2, 7, 11, 15], budget = 9', out: '[0, 1]' },
      { in: 'prices = [3, 2, 4], budget = 6', out: '[1, 2]' },
    ],
    tests: [
      { args: [[2, 7, 11, 15], 9], want: [0, 1] },
      { args: [[3, 2, 4], 6], want: [1, 2] },
      { args: [[3, 3], 6], want: [0, 1] },
      { args: [[1, 5, 9, 13, 2], 15], want: [3, 4] },
      // 200k prices: a double loop does ~2×10¹⁰ checks and hits the time limit, a hash map does 200k
      { args: [Array.from({ length: 200000 }, (_, i) => i * 2 + 1).concat([10000000, 10000001]), 20000001], want: [200000, 200001] },
    ],
  },
  {
    id: 'brackets',
    title: 'Balanced code',
    level: 'Easy',
    story: 'Before a submission compiles, check that every bracket closes in the right order. Brackets are ( ) [ ] { }.',
    signature: 'solve(s)',
    starter: 'function solve(s) {\n  // return true or false\n  \n}',
    examples: [
      { in: 's = "([]{})"', out: 'true' },
      { in: 's = "([)]"', out: 'false' },
    ],
    tests: [
      { args: ['([]{})'], want: true },
      { args: ['([)]'], want: false },
      { args: [''], want: true },
      { args: ['((('], want: false },
      { args: ['{[()()]}[]'], want: true },
      { args: [')('], want: false },
      { args: ['('.repeat(50000) + ')'.repeat(50000)], want: true },
    ],
  },
  {
    id: 'streak',
    title: 'Longest streak',
    level: 'Medium',
    story: 'You get the days (as numbers) on which someone solved a problem, in any order. Return the length of the longest run of consecutive days.',
    signature: 'solve(days)',
    starter: 'function solve(days) {\n  // aim for O(n)\n  \n}',
    examples: [
      { in: 'days = [100, 4, 200, 1, 3, 2]', out: '4' },
      { in: 'days = [0, 3, 7, 2, 5, 8, 4, 6, 0, 1]', out: '9' },
    ],
    tests: [
      { args: [[100, 4, 200, 1, 3, 2]], want: 4 },
      { args: [[0, 3, 7, 2, 5, 8, 4, 6, 0, 1]], want: 9 },
      { args: [[]], want: 0 },
      { args: [[5]], want: 1 },
      { args: [[1, 2, 2, 3]], want: 3 },
      { args: [Array.from({ length: 100000 }, (_, i) => (i * 7919) % 100000)], want: 100000 },
    ],
  },
];

export interface RunResult {
  ok: boolean;
  passed: number;
  total: number;
  ms: number;
  error?: string;
  failed?: { args: string; want: string; got: string };
}

const WORKER = `
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const short = (v) => { const s = JSON.stringify(v); return s && s.length > 80 ? s.slice(0, 77) + '...' : String(s); };
self.onmessage = (e) => {
  const { code, tests } = e.data;
  let solve;
  try { solve = new Function(code + '\\n;return typeof solve === "function" ? solve : undefined;')(); }
  catch (err) { self.postMessage({ ok: false, passed: 0, total: tests.length, ms: 0, error: String(err.message || err) }); return; }
  if (typeof solve !== 'function') { self.postMessage({ ok: false, passed: 0, total: tests.length, ms: 0, error: 'Define a function called solve.' }); return; }
  let passed = 0; const t0 = performance.now();
  for (const t of tests) {
    let got;
    try { got = solve(...JSON.parse(JSON.stringify(t.args))); }
    catch (err) { self.postMessage({ ok: false, passed, total: tests.length, ms: performance.now() - t0, error: String(err.message || err) }); return; }
    if (!eq(got, t.want)) { self.postMessage({ ok: false, passed, total: tests.length, ms: performance.now() - t0, failed: { args: t.args.map(short).join(', '), want: short(t.want), got: short(got) } }); return; }
    passed++;
  }
  self.postMessage({ ok: true, passed, total: tests.length, ms: performance.now() - t0 });
};`;

/** Run the visitor's code off the main thread, killed after 2 seconds. */
export function run(code: string, c: Challenge): Promise<RunResult> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
    const w = new Worker(url);
    const kill = setTimeout(() => {
      w.terminate();
      URL.revokeObjectURL(url);
      resolve({ ok: false, passed: 0, total: c.tests.length, ms: 2000, error: 'Time limit exceeded (2 s). Look for a faster approach.' });
    }, 2000);
    w.onmessage = (e) => {
      clearTimeout(kill);
      w.terminate();
      URL.revokeObjectURL(url);
      resolve(e.data as RunResult);
    };
    w.onerror = (e) => {
      clearTimeout(kill);
      w.terminate();
      URL.revokeObjectURL(url);
      resolve({ ok: false, passed: 0, total: c.tests.length, ms: 0, error: e.message || 'Your code threw an error.' });
    };
    w.postMessage({ code, tests: c.tests });
  });
}
