import { PAGES, type Page } from './pages';

/* Retrieval for the Grimoire, fully in the browser: BM25 over each page's
   title, text and tags, with light stemming and typo-tolerant matching.
   The answer is always a page quoted as written, so it can't invent facts. */

const STOP = new Set(
  'a an the is are am was were be been do does did you your yours i me my we our to of in on for at by with and or but what which who whom how why when where can could would should tell about please give show any some this that it its from as into have has had there'.split(' ')
);

function stem(w: string) {
  return w.replace(/(ings|ing|ies|ied|es|ed|ly|s)$/, (m) => (m === 'ies' || m === 'ied' ? 'y' : ''));
}
export function tokens(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/[\s-]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map(stem);
}

/** Edit distance, capped: small typos still match ("hackthon", "intrenship"). */
function close(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2 || a.length < 4) return false;
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n] <= (a.length > 6 ? 2 : 1);
}

interface Doc {
  page: Page;
  tf: Map<string, number>;
  len: number;
}
const docs: Doc[] = PAGES.map((page) => {
  // titles and tags count more than body text
  const all = [...tokens(page.title), ...tokens(page.title), ...tokens(page.tags), ...tokens(page.tags), ...tokens(page.text)];
  const tf = new Map<string, number>();
  for (const t of all) tf.set(t, (tf.get(t) ?? 0) + 1);
  return { page, tf, len: all.length };
});
const vocab = new Set(docs.flatMap((d) => [...d.tf.keys()]));
const avg = docs.reduce((a, d) => a + d.len, 0) / docs.length;
const df = new Map<string, number>();
for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
const idf = (t: string) => Math.log(1 + (docs.length - (df.get(t) ?? 0) + 0.5) / ((df.get(t) ?? 0) + 0.5));

export interface Hit {
  page: Page;
  score: number;
  /** Query words that matched, for highlighting. */
  matched: string[];
}

// Questions made only of small words ("who are you?") still mean something.
const INTENTS: [RegExp, string][] = [
  [/\bwho\s+(are|r)\s+(you|u)\b|\babout\s+(you|yourself)\b|\bintroduce\b/i, 'introduce'],
  [/\bwhat\s+(do|did)\s+(you|u)\s+do\b/i, 'skills'],
];

export function search(q: string, k = 3): Hit[] {
  const raw = tokens(q);
  for (const [re, word] of INTENTS) if (re.test(q)) raw.push(stem(word));
  // map typos onto known words
  const qs = raw.flatMap((w) => (vocab.has(w) ? [w] : [...vocab].filter((v) => close(w, v)).slice(0, 2)));
  if (!qs.length) return [];
  const K1 = 1.4;
  const B = 0.7;
  return docs
    .map((d) => {
      let s = 0;
      const matched: string[] = [];
      for (const t of qs) {
        const f = d.tf.get(t);
        if (!f) continue;
        matched.push(t);
        s += idf(t) * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.len) / avg)));
      }
      return { page: d.page, score: s, matched };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}
