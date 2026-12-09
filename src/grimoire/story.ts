// The grimoire as a story: one spread per chapter, in the order it happened.
// Every line comes from data already on the site (content.ts, events.ts,
// projects.ts, pages.ts), so a fact changed there changes here too.
// Nothing is invented: if a fact isn't known, the page leaves it out.

import { PORTFOLIO_CONTENT } from '../content';
import { EVENTS } from '../hackathons/events';
import { PROJECTS } from '../work/projects';
import { PAGES } from './pages';

export type Act = { k: 'go'; spread: number } | { k: 'href'; href: string } | { k: 'ask' };

export type Block =
  | { t: 'kicker'; s: string; muted?: boolean }
  | { t: 'numeral'; s: string }
  | { t: 'title'; s: string; size?: number }
  | { t: 'jp'; s: string }
  | { t: 'meta'; s: string }
  | { t: 'text'; s: string; muted?: boolean; size?: number }
  | { t: 'quote'; s: string }
  | { t: 'stats'; items: { v: string; l: string }[] }
  | { t: 'rows'; items: { a: string; b?: string; sub?: string; act?: Act }[] }
  | { t: 'link'; label: string; act: Act }
  | { t: 'note'; s: string }
  | { t: 'rule' }
  | { t: 'space'; h: number }
  | { t: 'sigil'; r: number }
  /** Pinned to the foot of the page: what this chapter taught. */
  | { t: 'spell'; s: string };

export interface Spread {
  id: string;
  /** Roman numeral, empty for the opening spread. */
  num: string;
  jp: string;
  title: string;
  when: string;
  left: Block[];
  right: Block[];
}

const stops = Object.fromEntries(PORTFOLIO_CONTENT.journey.stops.map((s) => [s.id, s]));
const stop = (id: string) => stops[id];
const fact = (id: string) => PAGES.find((p) => p.id === id)?.text ?? '';
const project = (slug: string) => PROJECTS.find((p) => p.slug === slug);

const NUM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
const JP_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const go = (spread: number): Act => ({ k: 'go', spread });
const href = (h: string): Act => ({ k: 'href', href: h });

/** The opening page of a chapter: numeral, title, when and where. */
function opener(i: number, id: string, title: string, extra: Block[] = [], spell?: string): Block[] {
  const s = stop(id);
  const b: Block[] = [
    { t: 'numeral', s: NUM[i] },
    { t: 'kicker', s: `CHAPTER ${NUM[i]} · 第${JP_NUM[i]}章` },
    { t: 'title', s: title },
  ];
  if (s) b.push({ t: 'meta', s: `${s.when} · ${s.place}`.toUpperCase() });
  b.push(...extra);
  if (spell) b.push({ t: 'spell', s: spell });
  return b;
}

const stats = (id: string): Block[] => {
  const s = stop(id);
  return s?.stats?.length ? [{ t: 'stats', items: s.stats }] : [];
};

const CHAPTERS: { id: string; title: string; jp: string }[] = [
  { id: 'start', title: 'Born without magic', jp: '魔力なし' },
  { id: 'dsa', title: 'The grind', jp: '鍛錬' },
  { id: 'oss', title: 'Strangers’ code', jp: '開放' },
  { id: 'wins', title: 'First wins', jp: '初勝利' },
  { id: 'gemini', title: 'Teaching', jp: '教える' },
  { id: 'iit', title: 'IIT Ropar', jp: '実戦' },
  { id: 'spells', title: 'Spells I trust', jp: '呪文' },
  { id: 'icpc', title: 'ICPC', jp: '競技' },
  { id: 'japan', title: 'Unwritten', jp: '白紙' },
];

const spellRow = (slug: string, line?: string) => {
  const p = project(slug);
  return p ? { a: p.name, b: p.status === 'live' ? 'LIVE' : p.year, sub: line ?? p.oneLine, act: href(`/work/${slug}`) } : null;
};

const navcore = project('navcore');
const inbox = project('inboxiq');
const certify = project('certifypro');

export const SPREADS: Spread[] = [
  {
    id: 'cover',
    num: '',
    jp: '目次',
    title: 'Contents',
    when: '',
    left: [
      { t: 'space', h: 40 },
      { t: 'sigil', r: 150 },
      { t: 'space', h: 30 },
      { t: 'kicker', s: 'THIS GRIMOIRE BELONGS TO' },
      { t: 'title', s: PORTFOLIO_CONTENT.profile.fullName, size: 72 },
      { t: 'jp', s: 'ラウキック' },
      { t: 'meta', s: `${PORTFOLIO_CONTENT.profile.location} · ${PORTFOLIO_CONTENT.profile.university}`.toUpperCase() },
      { t: 'space', h: 10 },
      { t: 'text', s: 'Some people start with magic. I started in August 2024 not knowing what a variable was. Every page after this one was earned.' },
      { t: 'note', s: 'EVERY FACT IN THIS BOOK IS REAL AND HAS A SOURCE. WHAT ISN’T KNOWN STAYS BLANK.' },
    ],
    right: [
      { t: 'kicker', s: 'CONTENTS · 目次' },
      { t: 'title', s: 'Nine chapters, one rule: keep training.', size: 60 },
      { t: 'space', h: 8 },
      { t: 'rows', items: CHAPTERS.map((c, i) => ({ a: `${NUM[i + 1]}   ${c.title}`, b: `P. ${String((i + 1) * 2).padStart(2, '0')}`, act: go(i + 1) })) },
      { t: 'space', h: 18 },
      { t: 'note', s: 'TAP A CHAPTER · DRAG A PAGE · OR USE ← →' },
    ],
  },
  {
    id: 'start',
    num: NUM[1],
    jp: CHAPTERS[0].jp,
    title: CHAPTERS[0].title,
    when: stop('start')?.when ?? '',
    left: opener(1, 'start', CHAPTERS[0].title, [], 'Start from the first line.'),
    right: [
      { t: 'quote', s: `“${stop('start')?.headline ?? ''}”` },
      { t: 'text', s: stop('start')?.story ?? '' },
      { t: 'text', s: 'I kept going because building things felt like the best kind of puzzle.' },
      { t: 'rule' },
      { t: 'note', s: 'SOURCE · THE JOURNEY' },
      { t: 'link', label: 'Walk the journey', act: href('/journey') },
    ],
  },
  {
    id: 'dsa',
    num: NUM[2],
    jp: CHAPTERS[1].jp,
    title: CHAPTERS[1].title,
    when: stop('dsa')?.when ?? '',
    left: opener(2, 'dsa', stop('dsa')?.headline ?? CHAPTERS[1].title, [], 'Break it down before the keyboard.'),
    right: [
      ...stats('dsa'),
      { t: 'text', s: stop('dsa')?.story ?? '' },
      { t: 'text', s: fact('dsa').split('. On the Arena')[0] + '.', muted: true, size: 27 },
      { t: 'rule' },
      { t: 'link', label: 'Race my time in the Arena', act: href('/arena') },
    ],
  },
  {
    id: 'oss',
    num: NUM[3],
    jp: CHAPTERS[2].jp,
    title: CHAPTERS[2].title,
    when: stop('oss')?.when ?? '',
    left: opener(3, 'oss', stop('oss')?.headline ?? CHAPTERS[2].title, [], 'Ship it where strangers can read it.'),
    right: [
      ...stats('oss'),
      { t: 'text', s: stop('oss')?.story ?? '' },
      { t: 'rule' },
      { t: 'note', s: 'SOURCE · HACKTOBERFEST 2025' },
      { t: 'link', label: 'My GitHub', act: href(PORTFOLIO_CONTENT.profile.socials[0].url) },
    ],
  },
  {
    id: 'wins',
    num: NUM[4],
    jp: CHAPTERS[3].jp,
    title: CHAPTERS[3].title,
    when: stop('wins')?.when ?? '',
    left: opener(
      4,
      'wins',
      stop('wins')?.headline ?? CHAPTERS[3].title,
      [{ t: 'text', s: EVENTS[0].lesson ?? '', size: 28 }],
      'Scope it, split it, ship it, pitch it.',
    ),
    right: [
      { t: 'kicker', s: 'THE LEDGER · EVERY EVENT' },
      { t: 'rows', items: EVENTS.map((e) => ({ a: e.name, b: e.label.toUpperCase() })) },
      { t: 'space', h: 12 },
      { t: 'link', label: 'All hackathons', act: href('/hackathons') },
    ],
  },
  {
    id: 'gemini',
    num: NUM[5],
    jp: CHAPTERS[4].jp,
    title: CHAPTERS[4].title,
    when: stop('gemini')?.when ?? '',
    left: opener(5, 'gemini', stop('gemini')?.headline ?? CHAPTERS[4].title, [], 'Teach it to know it.'),
    right: [
      ...stats('gemini'),
      { t: 'text', s: stop('gemini')?.story ?? '' },
      { t: 'rule' },
      { t: 'text', s: fact('amazon'), muted: true, size: 27 },
      { t: 'text', s: fact('writing'), muted: true, size: 27 },
    ],
  },
  {
    id: 'iit',
    num: NUM[6],
    jp: CHAPTERS[5].jp,
    title: CHAPTERS[5].title,
    when: stop('iit')?.when ?? '',
    left: opener(6, 'iit', stop('iit')?.headline ?? CHAPTERS[5].title, [{ t: 'text', s: stop('iit')?.story ?? '', size: 28 }], 'Log it, retry it, never lose one.'),
    right: [
      ...stats('iit'),
      ...(certify ? [{ t: 'link', label: `Open ${certify.name}`, act: href('/work/certifypro') } as Block] : []),
      { t: 'rule' },
      { t: 'kicker', s: 'NOW · INFOSYS SPRINGBOARD' },
      { t: 'text', s: fact('infosys') },
    ],
  },
  {
    id: 'spells',
    num: NUM[7],
    jp: CHAPTERS[6].jp,
    title: CHAPTERS[6].title,
    when: '2026',
    left: [
      ...opener(7, 'none', 'The LLM never makes the final call.'),
      { t: 'meta', s: '2026 · THE BUILD ROOM' },
      { t: 'text', s: fact('trust'), size: 27 },
      ...(inbox ? [{ t: 'stats', items: [inbox.before, inbox.after] } as Block] : []),
      { t: 'spell', s: 'Measure first. Then fence the model.' },
    ],
    right: [
      { t: 'kicker', s: 'FOUR SPELLS · OPEN ANY' },
      {
        t: 'rows',
        items: [
          spellRow('drillwise'),
          spellRow('navcore', navcore ? `${navcore.after.v} destination accuracy vs ${navcore.before.v} keyword search` : undefined),
          spellRow('paykavach'),
          spellRow('inboxiq'),
        ].filter((r): r is NonNullable<typeof r> => !!r),
      },
      { t: 'space', h: 14 },
      { t: 'text', s: 'Each one publishes its known limits next to its results.', muted: true, size: 27 },
      { t: 'link', label: 'Enter the build room', act: href('/work') },
    ],
  },
  {
    id: 'icpc',
    num: NUM[8],
    jp: CHAPTERS[7].jp,
    title: CHAPTERS[7].title,
    when: stop('icpc')?.when ?? '',
    left: opener(8, 'icpc', stop('icpc')?.headline ?? CHAPTERS[7].title, [], 'Lead the team when the clock runs.'),
    right: [
      ...stats('icpc'),
      { t: 'text', s: fact('icpc') },
      { t: 'rule' },
      { t: 'kicker', s: 'ALSO AS TEAM MIDNIGHT CIPHERS' },
      { t: 'text', s: fact('best') },
      { t: 'link', label: 'Open DrillWise', act: href('/work/drillwise') },
    ],
  },
  {
    id: 'japan',
    num: NUM[9],
    jp: CHAPTERS[8].jp,
    title: CHAPTERS[8].title,
    when: stop('japan')?.when ?? 'Next',
    left: opener(9, 'japan', stop('japan')?.headline ?? CHAPTERS[8].title, [{ t: 'text', s: stop('japan')?.story ?? '', size: 28 }, { t: 'jp', s: '次の章へ' }, { t: 'link', label: 'Why Japan', act: href('/japan') }]),
    right: [
      { t: 'space', h: 300 },
      { t: 'kicker', s: 'THE REST OF THIS GRIMOIRE', muted: true },
      { t: 'title', s: 'is unwritten.', size: 84 },
      { t: 'space', h: 24 },
      { t: 'text', s: 'If you have a hard problem, this is where it goes.', muted: true },
      { t: 'space', h: 10 },
      { t: 'link', label: `Write it with me · ${PORTFOLIO_CONTENT.profile.email}`, act: href(`mailto:${PORTFOLIO_CONTENT.profile.email}`) },
      { t: 'link', label: 'Ask the grimoire a question', act: { k: 'ask' } },
    ],
  },
];

/** Which chapter a grimoire answer lives in, so the book can turn to it. */
export const CHAPTER_OF: Record<string, number> = {
  who: 0,
  origin: 1,
  dsa: 2,
  oss: 3,
  hackathons: 4,
  lead: 4,
  writing: 5,
  amazon: 5,
  iit: 6,
  infosys: 6,
  skills: 7,
  trust: 7,
  measure: 7,
  navcore: 7,
  research: 7,
  best: 8,
  icpc: 8,
  japan: 9,
  hire: 9,
};

/** Short label for the HUD and screen readers. */
export const label = (s: number) => {
  if (s < 0) return 'Closed';
  const sp = SPREADS[s];
  return sp.num ? `${sp.num} · ${sp.title}` : 'Contents';
};

/** Every word on a spread, for screen readers and the no-WebGL version. */
export function spreadText(sp: Spread): string[] {
  const out: string[] = [];
  for (const b of [...sp.left, ...sp.right]) {
    if (b.t === 'title' || b.t === 'text' || b.t === 'quote' || b.t === 'meta' || b.t === 'kicker' || b.t === 'note' || b.t === 'spell') out.push(b.s);
    else if (b.t === 'stats') out.push(b.items.map((i) => `${i.v} ${i.l}`).join(' · '));
    else if (b.t === 'rows') out.push(...b.items.map((i) => [i.a.replace(/\s+/g, ' '), i.b, i.sub].filter(Boolean).join(' · ')));
  }
  return out.filter(Boolean);
}

/** Every Japanese string the painter needs, so the font can load them first. */
export const JP_TEXT = 'ラウキック魔導書目次次の章へ第一二三四五六七八九章習得' + CHAPTERS.map((c) => c.jp).join('');
