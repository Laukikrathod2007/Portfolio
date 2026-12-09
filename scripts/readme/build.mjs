// Builds the GitHub profile README (profile/README.md + profile/assets/*.svg)
// from the same data files the portfolio uses, so the two never drift.
//
//   node scripts/readme/build.mjs
//
// Each SVG embeds a subset of the site's fonts (Bricolage Grotesque,
// JetBrains Mono, Noto Serif JP), because GitHub blocks external resources
// inside images. Fonts are fetched once from Google Fonts and cached in
// scripts/readme/.cache. Animations are CSS + SMIL only.

import { build } from 'esbuild';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'profile');
const ASSETS = path.join(OUT, 'assets');
const CACHE = path.join(ROOT, 'scripts/readme/.cache');

async function load(rel) {
  const r = await build({
    entryPoints: [path.join(ROOT, rel)], bundle: true, format: 'esm',
    write: false, platform: 'neutral', logLevel: 'silent',
  });
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
}

const { PORTFOLIO_CONTENT: C } = await load('src/content.ts');
const { PROJECTS, STATUS_LABEL } = await load('src/work/projects.ts');
const { EVENTS, RANK, RESULT_STYLE } = await load('src/hackathons/events.ts');

const GH_USER = 'Laukikrathod2007';
const GH = `https://github.com/${GH_USER}`;
const RAW = 'assets'; // relative to the README

/* ---------- design tokens (same as the site) ---------- */
// graphite + signal red, the same palette as the site
const P = '#EDEDEA', INK = '#0E0E0F', RED = '#E82C20', MUTED = '#6E6E6A';
const LINE = 'rgba(22,20,15,.13)', SHADE = '#D9CFBb', PLATE = '#E8E0CF';

/* ---------- text + fonts ---------- */
const FONTS = {
  d: { name: 'LR-D', weight: 800, css: 'Bricolage+Grotesque:opsz,wght@96,800' },
  b: { name: 'LR-B', weight: 500, css: 'Bricolage+Grotesque:opsz,wght@14,500' },
  m: { name: 'LR-M', weight: 500, css: 'JetBrains+Mono:wght@500' },
  j: { name: 'LR-J', weight: 700, css: 'Noto+Serif+JP:wght@700' },
};
const fresh = () => ({ d: new Set(' '), b: new Set(' '), m: new Set(' '), j: new Set(' ') });
let used = fresh();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const t = (f, s) => { for (const ch of String(s)) used[f].add(ch); return esc(s); };
const tx = (f, x, y, size, s, a = '') => `<text class="${f}" x="${r1(x)}" y="${r1(y)}" font-size="${size}" ${a}>${t(f, s)}</text>`;
const ts = (f, s, a = '') => `<tspan class="${f}" ${a}>${t(f, s)}</tspan>`;
const r1 = (n) => Math.round(n * 10) / 10;
const delay = (s) => `style="animation-delay:${r1(s)}s"`;

function wrap(s, n) {
  const out = []; let cur = '';
  for (const w of String(s).split(' ')) {
    if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) out.push(cur);
  return out;
}
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
function darken(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - k)));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

const BASE_CSS = `
.d{font-family:'LR-D',system-ui,sans-serif;font-weight:800}
.b{font-family:'LR-B',system-ui,sans-serif;font-weight:500}
.m{font-family:'LR-M',ui-monospace,Menlo,monospace;font-weight:500}
.j{font-family:'LR-J','Yu Mincho',serif;font-weight:700}
@media (prefers-reduced-motion:no-preference){
.rise{animation:rise 1s cubic-bezier(.2,.8,.2,1) both}
.fade{animation:fade 1.2s ease both}
.pop{transform-box:fill-box;transform-origin:center;animation:pop .6s cubic-bezier(.3,1.5,.5,1) both}
.grow{transform-box:fill-box;transform-origin:left center;animation:grow 1.3s cubic-bezier(.7,0,.2,1) both}
.draw{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 2.6s cubic-bezier(.6,0,.2,1) forwards}
.blink{animation:blink 2.2s ease-in-out infinite}
.sweep{animation:sweep 7s ease-in-out infinite}
.press{animation:press 4.5s ease-in-out infinite}
.sun{transform-box:fill-box;transform-origin:center;animation:sun 1.8s cubic-bezier(.2,.8,.2,1) both}
}
@keyframes rise{from{opacity:0;transform:translateY(24px)}}
@keyframes fade{from{opacity:0}}
@keyframes pop{from{opacity:0;transform:scale(.2)}}
@keyframes grow{from{transform:scaleX(0)}}
@keyframes draw{to{stroke-dashoffset:0}}
@keyframes blink{50%{opacity:.15}}
@keyframes sweep{0%,62%{transform:translateX(-320px)}100%{transform:translateX(1500px)}}
@keyframes press{0%,88%,100%{transform:none}93%{transform:translateY(6px)}}
@keyframes sun{from{opacity:0;transform:translateY(90px) scale(.85)}}
`;

const files = {};
function svg(name, w, h, body, title, { defs = '', css = '', round = true, mask = '' } = {}) {
  files[name] = {
    used,
    src: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title><style>/*FONTS*/${BASE_CSS}${css}</style><defs>${round ? `<clipPath id="card"><rect width="${w}" height="${h}" rx="18"/></clipPath>` : ''}${defs}</defs><g ${round ? 'clip-path="url(#card)"' : ''} ${mask}>${body}</g></svg>`,
  };
  used = fresh();
}
const kicker = (x, y, s, fill = RED, a = '') => tx('m', x, y, 12, s.toUpperCase(), `fill="${fill}" letter-spacing="2.4" ${a}`);
const SWEEP_DEFS = `<linearGradient id="sh" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
const sweep = (h) => `<g class="sweep"><rect x="0" y="-40" width="140" height="${h + 80}" fill="url(#sh)" transform="skewX(-18)"/></g>`;

/* =========================================================================
   1. HERO: the name, a sun rising behind a Pune-to-Tokyo skyline
   ========================================================================= */
function hero() {
  const W = 1200, H = 640, BASE = 530;
  const rand = rng(7);
  let b = `<rect width="${W}" height="${H}" fill="${P}"/><rect width="${W}" height="${BASE}" fill="url(#dots)"/>`;

  // sun + plane route PNQ -> NRT
  b += `<g class="sun"><circle cx="935" cy="318" r="150" fill="${RED}"/></g>`;
  const route = 'M 640 486 C 760 380, 860 170, 1150 96';
  b += `<path d="${route}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="1 7" opacity=".55"/>`;
  b += `<g><path d="M-11 0 L9 -2.4 Q13 0 9 2.4 Z M-1 0 L-6 -9 L-2 -9 L5 0 L-2 9 L-6 9 Z M-10 0 L-13 -5 L-10 -5 L-7 0 L-10 5 L-13 5 Z" fill="${INK}"><animateMotion dur="9s" repeatCount="indefinite" rotate="auto" path="${route}" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .55 1"/></path></g>`;
  b += tx('m', 1150, 82, 11, 'NRT', `fill="${INK}" text-anchor="end" letter-spacing="2"`);

  // vertical "next: the world" (次は世界), open to anywhere, not Japan only
  [...'次は世界'].forEach((ch, i) => { b += `<g class="fade" ${delay(1.4 + i * 0.12)}>${tx('j', 1150, 150 + i * 32, 26, ch, `fill="${INK}" text-anchor="end"`)}</g>`; });

  // top bar
  b += tx('m', 60, 56, 12, `${C.profile.initials}  ·  ${C.profile.fullName.toUpperCase()}`, `fill="${INK}" letter-spacing="2.4"`);
  b += `<circle class="blink" cx="${r1(W - 60 - C.profile.availability.length * 7.8 - 12)}" cy="52" r="4" fill="${RED}"/>`;
  b += tx('m', W - 60, 56, 12, C.profile.availability, `fill="${INK}" text-anchor="end" letter-spacing="0.6"`);
  b += `<line x1="60" y1="76" x2="${W - 60}" y2="76" stroke="${LINE}"/>`;

  // name
  b += `<g class="rise" ${delay(0.1)}>${kicker(62, 122, C.profile.tagline)}</g>`;
  b += `<g class="rise" ${delay(0.2)}>${tx('d', 52, 236, 136, 'Laukik', `fill="${INK}" letter-spacing="-4.5"`)}</g>`;
  b += `<g class="rise" ${delay(0.35)}><text class="d" x="52" y="356" font-size="136" fill="${INK}" letter-spacing="-4.5">${t('d', 'Rathod')}${ts('d', '.', `fill="${RED}"`)}</text></g>`;

  // headline, split after "that ship,"
  const [a, acc1, c, acc2] = C.hero.headlineParts;
  const l2 = c.text.replace(/^,\s*/, '');
  b += `<g class="rise" ${delay(0.55)}><text class="b" x="60" y="402" font-size="28" fill="${INK}">${t('b', a.text)}${ts('b', acc1.text, `fill="${RED}"`)}${t('b', ',')}</text>`;
  b += `<text class="b" x="60" y="438" font-size="28" fill="${INK}">${t('b', l2)}${ts('b', acc2.text, `fill="${RED}"`)}</text></g>`;

  // ---- skyline (all original shapes) ----
  let s = '';
  // Pune: a fort wall with bastions and a gate
  s += `<rect x="0" y="${BASE - 26}" width="270" height="26"/>`;
  for (const bx of [8, 112, 196, 246]) {
    s += `<rect x="${bx}" y="${BASE - 46}" width="30" height="46" rx="3"/>`;
    for (let k = 0; k < 3; k++) s += `<rect x="${bx + 2 + k * 10}" y="${BASE - 53}" width="6" height="8"/>`;
  }
  for (let k = 0; k < 12; k++) s += `<rect x="${40 + k * 6}" y="${BASE - 31}" width="3" height="6"/>`;
  s += `<path d="M150 ${BASE} V${BASE - 22} Q169 ${BASE - 44} 188 ${BASE - 22} V${BASE} Z" fill="${P}"/>`;
  // temple spire
  s += `<path d="M300 ${BASE} V${BASE - 20} Q303 ${BASE - 46} 326 ${BASE - 62} Q349 ${BASE - 46} 352 ${BASE - 20} V${BASE} Z"/>`;
  s += `<rect x="290" y="${BASE - 22}" width="72" height="22"/><circle cx="326" cy="${BASE - 65}" r="3.5"/>`;
  s += `<path d="M326 ${BASE - 68} V${BASE - 82} L339 ${BASE - 77} L326 ${BASE - 73}" fill="${RED}" stroke="${INK}" stroke-width="1.5"/>`;
  // wada houses
  let hx = 378;
  while (hx < 600) {
    const w = 26 + rand() * 30, h = 18 + rand() * 34;
    s += `<path d="M${r1(hx)} ${BASE} V${r1(BASE - h)} L${r1(hx + w / 2)} ${r1(BASE - h - 12)} L${r1(hx + w)} ${r1(BASE - h)} V${BASE} Z"/>`;
    s += `<rect x="${r1(hx + w / 2 - 3)}" y="${r1(BASE - h + 6)}" width="6" height="7" fill="${P}" class="blink" ${delay(rand() * 3)}/>`;
    hx += w + 4;
  }
  // Tokyo: torii (red), pagoda, lattice tower, towers with lit windows
  const T = 640;
  const torii = `<g fill="${RED}"><rect x="${T}" y="${BASE - 86}" width="9" height="86"/><rect x="${T + 60}" y="${BASE - 86}" width="9" height="86"/>`
    + `<rect x="${T - 6}" y="${BASE - 74}" width="81" height="7"/>`
    + `<path d="M${T - 18} ${BASE - 98} Q${T + 34} ${BASE - 88} ${T + 87} ${BASE - 98} L${T + 84} ${BASE - 88} Q${T + 34} ${BASE - 80} ${T - 15} ${BASE - 88} Z"/></g>`;
  for (let i = 0; i < 5; i++) {
    const w = 86 - i * 13, y = BASE - 12 - i * 28, cx = 790;
    s += `<rect x="${cx - (w - 22) / 2}" y="${y}" width="${w - 22}" height="${i === 0 ? 12 : 16}"/>`;
    s += `<path d="M${cx - w / 2} ${y} Q${cx} ${y - 12} ${cx + w / 2} ${y} L${cx + w / 2 - 8} ${y - 8} L${cx - w / 2 + 8} ${y - 8} Z"/>`;
  }
  s += `<rect x="788" y="${BASE - 172}" width="4" height="34"/>`;
  let bx = 850;
  const wins = [];
  while (bx < W) {
    const w = 36 + rand() * 40, h = 70 + rand() * 120;
    if (bx + w > 968 && bx < 1052) { bx = 1052; continue; }
    s += `<rect x="${r1(bx)}" y="${r1(BASE - h)}" width="${r1(w)}" height="${r1(h)}"/>`;
    for (let wy = BASE - h + 12; wy < BASE - 12; wy += 14) {
      for (let wx = bx + 7; wx < bx + w - 9; wx += 11) {
        if (rand() < 0.16) wins.push(`<rect x="${r1(wx)}" y="${r1(wy)}" width="4" height="6" fill="${rand() < 0.3 ? RED : P}" class="blink" ${delay(rand() * 4)}/>`);
      }
    }
    bx += w + 3;
  }
  // lattice tower
  const tx0 = 1012, top = BASE - 226;
  let lat = `<path d="M${tx0 - 36} ${BASE} L${tx0 - 6} ${top + 40} L${tx0 - 3} ${top} L${tx0 + 3} ${top} L${tx0 + 6} ${top + 40} L${tx0 + 36} ${BASE} L${tx0 + 26} ${BASE} L${tx0} ${top + 120} L${tx0 - 26} ${BASE} Z"/>`;
  lat += `<rect x="${tx0 - 22}" y="${BASE - 88}" width="44" height="10"/><rect x="${tx0 - 12}" y="${top + 52}" width="24" height="8"/>`;
  lat += `<rect x="${tx0 - 1.5}" y="${top - 30}" width="3" height="30"/><circle cx="${tx0}" cy="${top - 32}" r="3.5" fill="${RED}" class="blink"/>`;
  b += `<g fill="${INK}" class="fade" ${delay(0.3)}>${s}${lat}</g>${torii}${wins.join('')}`;
  b += tx('m', 196, BASE - 62, 11, 'PNQ', `fill="${INK}" letter-spacing="2"`);

  // ---- impact strip (the site's own numbers) ----
  b += `<rect y="${BASE}" width="${W}" height="${H - BASE}" fill="${INK}"/>`;
  b += `<rect class="grow" y="${BASE}" width="${W}" height="4" fill="${RED}" ${delay(0.6)}/>`;
  C.hero.impactStrip.forEach((it, i) => {
    const x = 60 + i * 280;
    b += `<g class="rise" ${delay(0.8 + i * 0.12)}>${tx('d', x, BASE + 62, 44, it.value, `fill="${P}" letter-spacing="-1"`)}`;
    wrap(it.label.toUpperCase(), 34).slice(0, 2).forEach((ln, k) => { b += tx('m', x, BASE + 84 + k * 15, 10.5, ln, `fill="#A9A294" letter-spacing=".6"`); });
    b += '</g>';
  });
  svg('hero.svg', W, H, b, `${C.profile.fullName}: ${C.hero.headlineParts.map((p) => p.text).join('')}`, {
    round: false,
    defs: `<pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${INK}" opacity=".09"/></pattern>`,
  });
}

/* =========================================================================
   2. Section headers
   ========================================================================= */
function header(name, no, kick, title, sub) {
  const W = 1200, H = 176;
  let b = `<rect width="${W}" height="${H}" fill="${P}"/>`;
  b += `<g class="rise">${kicker(40, 40, `${no} / ${kick}`)}</g>`;
  b += `<rect class="grow" x="40" y="54" width="56" height="3" fill="${RED}" ${delay(0.2)}/>`;
  b += `<g class="rise" ${delay(0.1)}>${tx('d', 36, 110, 46, title[0], `fill="${INK}" letter-spacing="-1.2"`)}</g>`;
  if (title[1]) b += `<g class="rise" ${delay(0.22)}>${tx('d', 36, 158, 46, title[1], `fill="${RED}" letter-spacing="-1.2"`)}</g>`;
  wrap(sub, 46).slice(0, 3).forEach((ln, i) => { b += `<g class="fade" ${delay(0.5)}>${tx('b', 760, 104 + i * 24, 17, ln, `fill="${MUTED}"`)}</g>`; });
  svg(name, W, H, b, `${title.join(' ')} ${sub}`, { round: false });
}

/* =========================================================================
   3. STORY: the site's "How I got here" text with hand-drawn marks.
   Set in JetBrains Mono so every mark lines up exactly (0.6em per char).
   ========================================================================= */
function story() {
  const W = 1200, FS = 29, CW = FS * 0.6, LH = 50, X0 = 40, Y0 = 118, MAX = Math.floor((W - 80) / CW);
  const toks = [];
  C.story.segments.forEach((seg, si) => {
    seg.text.split(/(\s+)/).forEach((w) => { if (w && !/^\s+$/.test(w)) toks.push({ w, si }); else if (w) toks.push({ sp: true, si }); });
  });
  // greedy wrap by characters
  const lines = [[]]; let col = 0;
  for (const tk of toks) {
    if (tk.sp) { if (col > 0) { lines.at(-1).push({ sp: true, si: tk.si, c: col }); col += 1; } continue; }
    if (col + tk.w.length > MAX) {
      const L = lines.at(-1); if (L.at(-1)?.sp) { L.pop(); }
      lines.push([]); col = 0;
    }
    lines.at(-1).push({ ...tk, c: col }); col += tk.w.length;
  }
  let marks = '', text = '';
  let order = 0;
  lines.forEach((L, li) => {
    const y = Y0 + li * LH;
    text += `<text class="m" x="${X0}" y="${y}" font-size="${FS}" fill="${INK}" xml:space="preserve">${t('m', L.map((tk) => (tk.sp ? ' ' : tk.w)).join(''))}</text>`;
    // runs of the same marked segment
    let i = 0;
    while (i < L.length) {
      const seg = C.story.segments[L[i].si];
      if (!seg.mark || L[i].sp) { i++; continue; }
      let j = i; while (j + 1 < L.length && L[j + 1].si === L[i].si) j++;
      while (L[j].sp) j--;
      const x1 = X0 + L[i].c * CW - 4, x2 = X0 + (L[j].c + L[j].w.length) * CW + 4, d = 0.6 + order++ * 0.35;
      if (seg.mark === 'highlight') marks += `<rect class="grow" ${delay(d)} x="${r1(x1)}" y="${y - FS * 0.82}" width="${r1(x2 - x1)}" height="${FS * 1.08}" rx="4" fill="${seg.color}"/>`;
      if (seg.mark === 'strike') text += `<path class="draw" ${delay(d)} pathLength="1" d="M${r1(x1)} ${y - FS * 0.3} Q${r1((x1 + x2) / 2)} ${y - FS * 0.42} ${r1(x2)} ${y - FS * 0.28}" stroke="${RED}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      if (seg.mark === 'underline') {
        let p = `M${r1(x1)} ${y + 9}`; for (let x = x1; x < x2; x += 14) p += ` q7 -6 14 0`;
        text += `<path class="draw" ${delay(d)} pathLength="1" d="${p}" stroke="${seg.color || RED}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      }
      i = j + 1;
    }
  });
  const yEnd = Y0 + (lines.length - 1) * LH;
  let b = `<rect width="${W}" height="2000" fill="${P}"/>`;
  b += `<g class="rise">${kicker(X0, 52, '01 / ' + C.story.kicker)}</g><rect class="grow" x="${X0}" y="66" width="56" height="3" fill="${RED}"/>`;
  b += marks + text;
  // sticky notes
  const NY = yEnd + 56, NW = 352, NH = 132;
  C.story.notes.forEach((n, i) => {
    const x = X0 + 12 + i * (NW + 24);
    b += `<g class="pop" ${delay(2 + i * 0.2)}><g transform="rotate(${n.rot * 0.6} ${x + NW / 2} ${NY + NH / 2})">`;
    b += `<rect x="${x + 4}" y="${NY + 6}" width="${NW}" height="${NH}" fill="${INK}" opacity=".12" rx="3"/><rect x="${x}" y="${NY}" width="${NW}" height="${NH}" fill="${n.color}" rx="3"/>`;
    b += `<rect x="${x + NW / 2 - 34}" y="${NY - 10}" width="68" height="20" fill="#fff" opacity=".55" transform="rotate(-3 ${x + NW / 2} ${NY})"/>`;
    wrap(n.text, 30).slice(0, 2).forEach((ln, k) => { b += tx('d', x + 22, NY + 48 + k * 28, 22, ln, `fill="${INK}" letter-spacing="-.4"`); });
    b += tx('m', x + 22, NY + NH - 20, 10.5, n.sub, `fill="${INK}" opacity=".7" letter-spacing="1.6"`);
    b += '</g></g>';
  });
  const H = NY + NH + 40;
  svg('story.svg', W, H, b, C.story.segments.map((s) => s.text).join(''), { round: false });
}

/* =========================================================================
   4. JOURNEY: a path drawn through every stop on the site's journey map
   ========================================================================= */
const BADGE = { '🏆': '#1' };
function journey() {
  const W = 1200, H = 640;
  const stops = C.journey.stops;
  const step = (W - 340) / (stops.length - 1);
  const ps = stops.map((s, i) => [90 + i * step, 404 + (i % 2 ? 22 : -22)]);
  // Catmull-Rom to cubic Bezier
  let d = `M${r1(ps[0][0])} ${r1(ps[0][1])}`;
  for (let i = 0; i < ps.length - 1; i++) {
    const p0 = ps[i - 1] || ps[i], p1 = ps[i], p2 = ps[i + 1], p3 = ps[i + 2] || p2;
    d += ` C${r1(p1[0] + (p2[0] - p0[0]) / 6)} ${r1(p1[1] + (p2[1] - p0[1]) / 6)} ${r1(p2[0] - (p3[0] - p1[0]) / 6)} ${r1(p2[1] - (p3[1] - p1[1]) / 6)} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  let b = `<rect width="${W}" height="${H}" fill="${INK}"/><rect width="${W}" height="${H}" fill="url(#grid)"/>`;
  b += `<g class="rise">${kicker(40, 52, '02 / ' + C.journey.kicker, '#E0412F')}</g>`;
  b += `<g class="rise" ${delay(0.1)}><text class="d" x="36" y="100" font-size="38" fill="${P}" letter-spacing="-1">${t('d', C.journey.title[0] + ' ')}${ts('d', C.journey.title[1], `fill="#E0412F"`)}</text></g>`;
  b += `<path d="${d}" fill="none" stroke="${P}" stroke-opacity=".18" stroke-width="2" stroke-dasharray="2 8" stroke-linecap="round"/>`;
  b += `<path class="draw" d="${d}" pathLength="1" fill="none" stroke="#E0412F" stroke-width="3" stroke-linecap="round" style="animation-duration:4.2s"/>`;
  stops.forEach((s, i) => {
    const [x, y] = ps[i], dl = 0.3 + (i / (stops.length - 1)) * 3.9;
    const badge = BADGE[s.badge] || s.badge, f = /[\u3040-\u9fff]/.test(badge) ? 'j' : 'm';
    b += `<g class="pop" ${delay(dl)}>`;
    if (s.future) b += `<circle cx="${r1(x)}" cy="${r1(y)}" r="30" fill="none" stroke="${s.color}" stroke-width="2" stroke-dasharray="4 4" class="blink"/>`;
    b += `<circle cx="${r1(x)}" cy="${r1(y)}" r="22" fill="${s.color}" stroke="${INK}" stroke-width="4"/>`;
    b += tx(f, x, y + (f === 'j' ? 7 : 4.5), badge.length > 2 ? 10 : 14, badge, `fill="${INK}" text-anchor="middle"`);
    b += '</g>';
    // labels alternate above / below the line, so each gets two columns of room
    const up = i % 2 === 0;
    const head = wrap(s.headline, 30).slice(0, 2);
    const lx = Math.min(Math.max(x - 22, 24), W - 250);
    const blockH = 44 + head.length * 17 + (s.stats ? 18 : 0);
    const ly = up ? y - 44 - blockH : y + 52;
    b += `<line x1="${r1(x)}" y1="${r1(up ? y - 26 : y + 26)}" x2="${r1(x)}" y2="${r1(up ? y - 40 : y + 40)}" stroke="${s.color}" stroke-width="2" class="fade" ${delay(dl)}/>`;
    b += `<g class="fade" ${delay(dl + 0.2)}>`;
    b += tx('m', lx, ly, 10, clip(`${s.when} · ${s.place}`.toUpperCase(), 33), `fill="${s.color}" letter-spacing="1"`);
    b += tx('d', lx, ly + 24, 19, s.title, `fill="${P}" letter-spacing="-.3"`);
    head.forEach((ln, k) => { b += tx('b', lx, ly + 44 + k * 17, 13.5, ln, `fill="#B8B1A3"`); });
    (s.stats || []).slice(0, 1).forEach((st) => { b += tx('m', lx, ly + 52 + head.length * 17, 11, `${st.v} ${st.l}`.toUpperCase(), `fill="${P}" letter-spacing=".6"`); });
    b += '</g>';
  });
  svg('journey.svg', W, H, b, `${C.journey.title.join(' ')} ${stops.map((s) => `${s.title}: ${s.headline}`).join(' ')}`, {
    round: false,
    defs: `<pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${P}" stroke-opacity=".05"/></pattern>`,
  });
}

/* =========================================================================
   5. PROJECT TICKETS: one per shipped project, from src/work/projects.ts
   ========================================================================= */
function ticket(p, i) {
  const W = 1200, H = 470, S = 318;
  const ink2 = darken(p.accent, 0.35);
  let b = `<rect width="${W}" height="${H}" fill="${P}"/>`;
  // stub
  b += `<rect width="${S}" height="${H}" fill="${p.accent}"/><rect width="${S}" height="${H}" fill="url(#hatch)"/>`;
  b += `<g class="rise">${tx('d', 30, 150, 148, p.code, `fill="${P}" letter-spacing="-8" opacity=".95"`)}</g>`;
  wrap(p.name, 14).slice(0, 2).forEach((ln, k) => { b += `<g class="rise" ${delay(0.12)}>${tx('d', 32, 212 + k * 40, 38, ln, `fill="${INK}" letter-spacing="-1"`)}</g>`; });
  const sy = 212 + Math.min(wrap(p.name, 14).length, 2) * 40;
  b += tx('m', 32, sy, 11, p.role.toUpperCase().slice(0, 34), `fill="${INK}" letter-spacing="1.2"`);
  if (p.team && p.team !== p.role && p.team !== 'Solo') wrap(p.team.toUpperCase(), 34).slice(0, 2).forEach((ln, k) => { b += tx('m', 32, sy + 18 + k * 16, 11, ln, `fill="${INK}" opacity=".7" letter-spacing="1.2"`); });
  else if (p.team === 'Solo' && !/solo/i.test(p.role)) b += tx('m', 32, sy + 18, 11, 'SOLO BUILD', `fill="${INK}" opacity=".7" letter-spacing="1.2"`);
  // status chip
  const st = STATUS_LABEL[p.status], cw = st.length * 7.4 + 40;
  b += `<rect x="30" y="${H - 74}" width="${cw}" height="30" rx="15" fill="${INK}"/><circle class="${p.status === 'live' ? 'blink' : ''}" cx="48" cy="${H - 59}" r="4.5" fill="${p.status === 'live' ? '#5CD08B' : p.status === 'sleeps' ? '#F2C14E' : P}"/>`;
  b += tx('m', 60, H - 55, 11.5, st, `fill="${P}" letter-spacing="1.2"`);
  b += tx('m', 32, H - 24, 10.5, p.host.toUpperCase().slice(0, 38), `fill="${INK}" opacity=".65" letter-spacing="1"`);
  // perforation
  b += `<line x1="${S}" y1="0" x2="${S}" y2="${H}" stroke="${P}" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`;
  b += `<circle cx="${S}" cy="0" r="16" fill="${P}"/><circle cx="${S}" cy="${H}" r="16" fill="${P}"/>`;

  // body
  const X = S + 44, BW = W - X - 44;
  b += `<g class="rise" ${delay(0.15)}>${tx('m', X, 54, 11.5, `${p.kind} · ${p.year}`.toUpperCase().slice(0, 96), `fill="${ink2}" letter-spacing="1.6"`)}</g>`;
  const one = wrap(p.oneLine, 44).slice(0, 2);
  one.forEach((ln, k) => { b += `<g class="rise" ${delay(0.22 + k * 0.06)}>${tx('d', X, 100 + k * 40, 36, ln, `fill="${INK}" letter-spacing="-1"`)}</g>`; });
  let y = 100 + (one.length - 1) * 40 + 36;
  if (p.voice) {
    wrap(p.voice, 92).slice(0, 2).forEach((ln, k) => { b += `<g class="fade" ${delay(0.4)}>${tx('b', X, y + k * 21, 16, ln, `fill="${MUTED}" font-style="italic"`)}</g>`; });
    y += Math.min(wrap(p.voice, 92).length, 2) * 21;
  }
  // before -> after
  y += 26;
  const BX = X, AX = X + 380;
  b += `<rect x="${BX}" y="${y}" width="340" height="104" rx="10" fill="${PLATE}"/>`;
  b += tx('m', BX + 18, y + 24, 10.5, 'BEFORE', `fill="${MUTED}" letter-spacing="2"`);
  b += tx('d', BX + 18, y + 64, 34, p.before.v, `fill="${MUTED}" letter-spacing="-.8"`);
  const bw = Math.min(p.before.v.length * 19 + 6, 300);
  b += `<path class="draw" ${delay(1.2)} pathLength="1" d="M${BX + 14} ${y + 54} L${BX + 18 + bw} ${y + 50}" stroke="${RED}" stroke-width="3.5" stroke-linecap="round"/>`;
  wrap(p.before.l, 46).slice(0, 1).forEach((ln) => { b += tx('b', BX + 18, y + 88, 13.5, ln, `fill="${MUTED}"`); });
  b += `<g class="fade" ${delay(1.5)}><path d="M${BX + 350} ${y + 52} h16 m-7 -8 l8 8 l-8 8" stroke="${INK}" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  b += `<g class="pop" ${delay(1.6)}><rect x="${AX}" y="${y}" width="${BW - 380}" height="104" rx="10" fill="${INK}"/>`;
  b += tx('m', AX + 18, y + 24, 10.5, 'AFTER', `fill="#E0412F" letter-spacing="2"`);
  b += tx('d', AX + 18, y + 64, 34, p.after.v, `fill="${P}" letter-spacing="-.8"`);
  wrap(p.after.l, 56).slice(0, 1).forEach((ln) => { b += tx('b', AX + 18, y + 88, 13.5, ln, `fill="#B8B1A3"`); });
  b += `</g>`;
  // numbers
  y += 140;
  const nums = p.numbers.slice(0, 4), nw = BW / 4;
  nums.forEach((n, k) => {
    const nx = X + k * nw;
    if (k) b += `<line x1="${nx - 14}" y1="${y - 26}" x2="${nx - 14}" y2="${y + 30}" stroke="${LINE}"/>`;
    b += `<g class="rise" ${delay(1.8 + k * 0.1)}>${tx('d', nx, y, 26, n.v, `fill="${k === 0 ? RED : INK}" letter-spacing="-.5"`)}`;
    wrap(n.l.toUpperCase(), 27).slice(0, 2).forEach((ln, q) => { b += tx('m', nx, y + 20 + q * 14, 9.5, ln, `fill="${MUTED}" letter-spacing=".4"`); });
    b += '</g>';
  });
  // stack + limit
  b += `<line x1="${X}" y1="${H - 62}" x2="${W - 44}" y2="${H - 62}" stroke="${LINE}"/>`;
  b += tx('m', X, H - 36, 11.5, clip(p.stack.join('  ·  '), 100), `fill="${INK}" letter-spacing=".3"`);
  if (p.limits[0]) b += `<text class="m" x="${X}" y="${H - 16}" font-size="10.5" fill="${MUTED}">${ts('m', 'KNOWN LIMIT  ', `fill="${RED}" letter-spacing="1.4"`)}${t('m', clip(p.limits[0], 98))}</text>`;
  b += sweep(H);
  svg(`project-${p.slug}.svg`, W, H, b, `${p.name}: ${p.oneLine}. Before: ${p.before.v} ${p.before.l}. After: ${p.after.v} ${p.after.l}.`, {
    defs: SWEEP_DEFS + `<pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="10" stroke="${INK}" stroke-opacity=".07" stroke-width="4"/></pattern>`,
  });
}

/* =========================================================================
   6. METHOD: "How I work" as six keycaps on a strip
   ========================================================================= */
function method() {
  const W = 1200, H = 350, KW = 176, G = 12;
  let b = `<rect width="${W}" height="${H}" fill="${P}"/>`;
  b += `<g class="rise">${kicker(40, 46, '05 / ' + C.method.kicker)}</g><rect class="grow" x="40" y="60" width="56" height="3" fill="${RED}"/>`;
  b += `<g class="rise" ${delay(0.1)}>${tx('d', 36, 106, 34, C.method.title[0], `fill="${INK}" letter-spacing="-.8"`)}</g>`;
  b += `<g class="rise" ${delay(0.2)}>${tx('d', 36, 144, 34, C.method.title[1], `fill="${RED}" letter-spacing="-.8"`)}</g>`;
  C.method.steps.forEach((s, i) => {
    const x = 40 + i * (KW + G), y = 176, last = i === C.method.steps.length - 1;
    b += `<g class="rise" ${delay(0.3 + i * 0.1)}><g class="press" style="animation-delay:${r1(i * 0.75)}s">`;
    b += `<rect x="${x}" y="${y + 8}" width="${KW}" height="146" rx="14" fill="${last ? darken(RED, 0.3) : SHADE}"/>`;
    b += `<rect x="${x}" y="${y}" width="${KW}" height="146" rx="14" fill="${last ? RED : '#FBF7EE'}" stroke="${INK}" stroke-opacity=".1"/>`;
    b += tx('m', x + 16, y + 28, 11, String(i + 1).padStart(2, '0'), `fill="${last ? P : RED}" letter-spacing="1.5"`);
    wrap(s.t, 16).slice(0, 2).forEach((ln, k) => { b += tx('d', x + 16, y + 56 + k * 21, 18.5, ln, `fill="${last ? P : INK}" letter-spacing="-.3"`); });
    const dy = y + 56 + Math.min(wrap(s.t, 16).length, 2) * 21 + 2;
    wrap(s.d, 24).slice(0, 3).forEach((ln, k) => { b += tx('b', x + 16, dy + k * 15, 11.5, ln, `fill="${last ? '#F7D9D3' : MUTED}"`); });
    b += '</g></g>';
  });
  svg('method.svg', W, H, b, `${C.method.title.join(' ')} ${C.method.steps.map((s) => `${s.t}: ${s.d}`).join(' ')}`, { round: false });
}

/* =========================================================================
   7. ARENA: competitive stats + every event as a step on a staircase
   ========================================================================= */
function arena() {
  const W = 1200, H = 700;
  let b = `<rect width="${W}" height="${H}" fill="${INK}"/><rect width="${W}" height="${H}" fill="url(#grid2)"/>`;
  b += `<g class="rise">${kicker(40, 52, '06 / ' + C.arena.kicker, '#E0412F')}</g>`;
  b += `<g class="rise" ${delay(0.1)}>${tx('d', 36, 104, 44, C.arena.title[0], `fill="${P}" letter-spacing="-1.2"`)}</g>`;
  b += `<g class="rise" ${delay(0.2)}>${tx('d', 36, 152, 44, C.arena.title[1], `fill="#E0412F" letter-spacing="-1.2"`)}</g>`;
  C.arena.stats.forEach((s, i) => {
    const x = 560 + i * 160;
    b += `<g class="rise" ${delay(0.3 + i * 0.1)}>${tx('d', x, 112, 44, `${s.v}${s.suffix}`, `fill="${P}" letter-spacing="-1"`)}`;
    wrap(s.l.toUpperCase(), 18).forEach((ln, k) => { b += tx('m', x, 136 + k * 14, 9.5, ln, `fill="#A9A294" letter-spacing=".6"`); });
    b += '</g>';
  });
  // staircase: one column per event, height = how close to the top
  const ev = EVENTS, n = ev.length, X0 = 40, CW = (W - 80) / n, FLOOR = 560, STEP = 74;
  b += `<line x1="${X0}" y1="${FLOOR}" x2="${W - 40}" y2="${FLOOR}" stroke="${P}" stroke-opacity=".25"/>`;
  for (let r = 1; r <= 4; r++) b += `<line x1="${X0}" y1="${FLOOR - r * STEP}" x2="${W - 40}" y2="${FLOOR - r * STEP}" stroke="${P}" stroke-opacity=".06"/>`;
  ev.forEach((e, i) => {
    const h = RANK[e.result] * STEP, x = X0 + i * CW, c = RESULT_STYLE[e.result].c, dl = 0.5 + i * 0.12;
    b += `<g class="rise" ${delay(dl)}>`;
    b += `<rect x="${r1(x + 4)}" y="${FLOOR - h}" width="${r1(CW - 8)}" height="${h}" rx="6" fill="${c}" fill-opacity="${e.result === 'winner' ? 1 : 0.85}"/>`;
    b += `<rect x="${r1(x + 4)}" y="${FLOOR - h}" width="${r1(CW - 8)}" height="5" rx="2" fill="#fff" opacity=".35"/>`;
    if (e.result === 'winner') b += `<g transform="translate(${r1(x + CW / 2)} ${FLOOR - h - 26})"><path d="M-11 -9 h22 v6 a11 11 0 0 1 -22 0 Z M-4 8 h8 v4 h-8 Z M-8 12 h16 v4 h-16 Z M-1.5 3 h3 v6 h-3 Z" fill="${c}"/></g>`;
    // vertical label inside the bar
    // label: inside the bar if it fits, otherwise above it
    const fits = e.name.length * 8.4 < h - 24;
    if (fits) b += `<text class="d" transform="translate(${r1(x + CW / 2 + 6)} ${FLOOR - 12}) rotate(-90)" font-size="15" fill="${INK}" letter-spacing="-.2">${t('d', e.name)}</text>`;
    else b += `<text class="d" transform="translate(${r1(x + CW / 2 + 6)} ${FLOOR - h - 10}) rotate(-90)" font-size="15" fill="${c}" letter-spacing="-.2">${t('d', e.name)}</text>`;
    b += '</g>';
    b += `<g class="fade" ${delay(dl + 0.3)}>`;
    wrap(e.label.toUpperCase() + (e.solo ? ' · SOLO' : ''), 12).slice(0, 3).forEach((ln, k) => { b += tx('m', x + CW / 2, FLOOR + 22 + k * 13, 9, ln, `fill="${c}" text-anchor="middle" letter-spacing=".4"`); });
    if (e.when) b += tx('m', x + CW / 2, FLOOR + 70, 9, e.when.toUpperCase(), `fill="${P}" opacity=".4" text-anchor="middle"`);
    b += '</g>';
  });
  b += tx('m', 40, H - 22, 10, 'IN THE ORDER THEY HAPPENED  ·  DATES SHOWN WHERE I HAVE THEM', `fill="${P}" opacity=".35" letter-spacing="1.4"`);
  svg('arena.svg', W, H, b, `${C.arena.title.join(' ')} ${C.arena.stats.map((s) => `${s.v}${s.suffix} ${s.l}`).join(', ')}. ${ev.map((e) => `${e.name}: ${e.label}`).join('. ')}.`, {
    round: false,
    defs: `<pattern id="grid2" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${P}" stroke-opacity=".05"/></pattern>`,
  });
}

/* =========================================================================
   8. NOW: what I'm doing, as a terminal
   ========================================================================= */
function now() {
  const W = 1200;
  const first = (s) => s.split(/(?<=\.)\s/)[0];
  const rows = [
    ...C.experience.items.filter((e) => !/— Aug 2026$/.test(e.period)).map((e) => ({ k: [e.role, e.organization], v: first(e.story) })),
    ...C.arena.research.map((r) => ({ k: ['Research', r.t], v: r.d.match(/^[^.?]*[.?]/)[0] })),
  ];
  const past = C.experience.items.filter((e) => /— Aug 2026$/.test(e.period)).map((e) => ({ k: [e.role, e.organization], v: `${e.period}. ${first(e.story)}` }));
  const KC = 30, VC = 80;
  const push = (r) => {
    const ks = r.k.flatMap((s, i) => wrap(i ? s : s.toUpperCase(), KC).map((x) => ({ x, hi: i === 0 })));
    const vs = wrap(r.v, VC);
    for (let i = 0; i < Math.max(ks.length, vs.length); i++) lines.push({ k: ks[i], s: vs[i] || '' });
    lines.push({ half: true });
  };
  let lines = [];
  lines.push({ p: true, s: 'laukik --now' });
  rows.forEach(push);
  lines.push({ half: true });
  lines.push({ p: true, s: 'laukik --before' });
  past.forEach(push);
  lines.push({ half: true });
  lines.push({ p: true, s: 'laukik --next', cursor: true });
  lines.push({ k: { x: '日本', j: true }, s: C.journey.stops.at(-1).story });
  const LH = 22, H = 92 + lines.reduce((a, l) => a + (l.half ? LH / 2 : LH), 0) + 30;
  let b = `<rect width="${W}" height="${H}" fill="#1D1B16"/>`;
  b += `<rect width="${W}" height="44" fill="${INK}"/>`;
  ['#E0412F', '#E0A43C', '#5CD08B'].forEach((c, i) => { b += `<circle cx="${26 + i * 20}" cy="22" r="6" fill="${c}"/>`; });
  b += tx('m', W / 2, 27, 11.5, '04 / RIGHT NOW  ·  ~/laukik', `fill="#8C8577" text-anchor="middle" letter-spacing="1.5"`);
  let y = 84;
  lines.forEach((l, i) => {
    const dl = 0.2 + i * 0.09;
    if (l.half) { y += LH / 2; return; }
    b += `<g class="fade" ${delay(dl)}>`;
    if (l.p) {
      b += `<text class="m" x="36" y="${y}" font-size="14.5">${ts('m', '❯ ', `fill="#E0412F"`)}${ts('m', l.s, `fill="${P}"`)}</text>`;
      if (l.cursor) b += `<rect class="blink" x="${36 + (l.s.length + 2) * 8.7 + 4}" y="${y - 13}" width="9" height="17" fill="#E0412F"/>`;
    } else {
      if (l.k) b += tx(l.k.j ? 'j' : 'm', 52, y, 13, l.k.x, `fill="${l.k.hi || l.k.j ? '#E0A43C' : '#8C8577'}"`);
      if (l.s) b += tx('m', 340, y, 13, l.s, `fill="#C9C2B3"`);
    }
    b += '</g>';
    y += LH;
  });
  svg('now.svg', W, H, b, `Right now: ${rows.map((r) => `${r.k}, ${r.v}`).join('. ')}`);
}

/* =========================================================================
   9. CONTACT: the site's keycaps, one SVG each so each can be a link
   ========================================================================= */
function key(k) {
  const W = 290, H = 150;
  let b = `<g class="press"><rect x="4" y="16" width="${W - 8}" height="${H - 22}" rx="22" fill="${darken(k.bg, 0.38)}"/>`;
  b += `<rect x="4" y="4" width="${W - 8}" height="${H - 24}" rx="22" fill="${k.bg}"/>`;
  b += `<rect x="16" y="12" width="${W - 32}" height="${H - 48}" rx="16" fill="#fff" opacity=".09"/>`;
  b += tx('d', 30, 72, 44, k.k, `fill="${P}"`);
  b += tx('d', 30, 106, 21, k.label, `fill="${P}" letter-spacing="-.3"`);
  b += tx('b', 30, 126, 12.5, k.hint, `fill="${P}" opacity=".75"`);
  b += `<path d="M${W - 52} 44 l12 -12 m-9 0 h9 v9" stroke="${P}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  svg(`key-${k.k.toLowerCase()}.svg`, W, H, b, `${k.label}: ${k.hint}`, { round: false });
}

/* =========================================================================
   10. FOOTER: boarding pass
   ========================================================================= */
function footer() {
  const W = 1200, H = 300, tk = C.about.ticket, S = 880;
  let b = `<rect width="${W}" height="${H}" fill="${INK}"/>`;
  b += `<rect x="40" y="40" width="${W - 80}" height="${H - 80}" rx="18" fill="${P}"/>`;
  b += `<rect x="40" y="40" width="${W - 80}" height="46" rx="18" fill="${RED}"/><rect x="40" y="66" width="${W - 80}" height="20" fill="${RED}"/>`;
  b += tx('m', 70, 69, 12, 'BOARDING PASS  ·  搭乗券', `fill="${P}" letter-spacing="2.4"`);
  b += tx('m', S - 30, 69, 12, 'NEXT CHAPTER', `fill="${P}" letter-spacing="2.4" text-anchor="end"`);
  b += tx('d', 70, 172, 72, tk.from, `fill="${INK}" letter-spacing="-2"`);
  b += tx('m', 72, 198, 12, tk.fromCity.toUpperCase(), `fill="${MUTED}" letter-spacing="2"`);
  b += tx('d', 560, 172, 72, tk.to, `fill="${INK}" letter-spacing="-2"`);
  b += tx('m', 562, 198, 12, tk.toCity.toUpperCase(), `fill="${MUTED}" letter-spacing="2"`);
  const route = 'M 250 146 Q 400 96 540 146';
  b += `<path d="${route}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-dasharray="1 6" stroke-linecap="round"/>`;
  b += `<path d="M-11 0 L9 -2.4 Q13 0 9 2.4 Z M-1 0 L-6 -9 L-2 -9 L5 0 L-2 9 L-6 9 Z M-10 0 L-13 -5 L-10 -5 L-7 0 L-10 5 L-13 5 Z" fill="${RED}"><animateMotion dur="5s" repeatCount="indefinite" rotate="auto" path="${route}"/></path>`;
  [['PASSENGER', tk.passenger.toUpperCase()], ['SEAT', tk.seat], ['CLASS', 'BUILDER']].forEach(([k, v], i) => {
    const x = 70 + [0, 300, 430][i];
    b += tx('m', x, 232, 10, k, `fill="${MUTED}" letter-spacing="1.6"`) + tx('m', x, 252, 14, v, `fill="${INK}" letter-spacing="1"`);
  });
  b += `<line x1="${S}" y1="96" x2="${S}" y2="${H - 50}" stroke="${INK}" stroke-opacity=".3" stroke-dasharray="3 6"/>`;
  b += `<circle cx="${S}" cy="40" r="12" fill="${INK}"/><circle cx="${S}" cy="${H - 40}" r="12" fill="${INK}"/>`;
  // barcode from the name
  const rand = rng(23); let bx = S + 36;
  while (bx < W - 76) { const w = 1 + Math.floor(rand() * 4); b += `<rect x="${bx}" y="104" width="${w}" height="56" fill="${INK}"/>`; bx += w + 2 + Math.floor(rand() * 3); }
  b += tx('m', S + 36, 186, 11, 'while (!shipped) {', `fill="${INK}"`);
  b += tx('m', S + 52, 203, 11, 'build(); measure();', `fill="${INK}"`);
  b += tx('m', S + 52, 220, 11, 'publish_limits();', `fill="${RED}"`);
  b += tx('m', S + 36, 237, 11, '}', `fill="${INK}"`);
  b += sweep(H);
  svg('footer.svg', W, H, b, `Boarding pass: ${tk.fromCity} to ${tk.toCity}, passenger ${tk.passenger}.`, { round: false, defs: SWEEP_DEFS });
}

/* =========================================================================
   Fonts: fetch a subset per SVG from Google Fonts (text= param), cache it
   ========================================================================= */
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
async function fontFace(key, chars) {
  const text = [...chars].sort().join('');
  const f = FONTS[key];
  const id = crypto.createHash('sha1').update(f.css + text).digest('hex').slice(0, 16);
  const file = path.join(CACHE, `${key}-${id}.woff2`);
  let buf;
  if (existsSync(file)) buf = await fs.readFile(file);
  else {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${f.css}&text=${encodeURIComponent(text)}`, { headers: { 'User-Agent': UA } })).text();
    const url = css.match(/url\((https:[^)]+)\)/)?.[1];
    if (!url) throw new Error(`No font URL for ${key}: ${css.slice(0, 200)}`);
    buf = Buffer.from(await (await fetch(url)).arrayBuffer());
    await fs.writeFile(file, buf);
  }
  return `@font-face{font-family:'${f.name}';font-weight:${f.weight};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`;
}

/* =========================================================================
   README
   ========================================================================= */
const img = (file, alt, width = '100%') => `<img src="${RAW}/${file}" width="${width}" alt="${esc(alt)}" />`;
const link = (url, inner) => (url && url.startsWith('http') ? `<a href="${url}">${inner}</a>` : inner);

const cell = (s) => String(s).replace(/\|/g, '\\|');
const PICK = ['drillwise', 'paykavach', 'inboxiq', 'navcore', 'certifypro', 'smartresource'];

// Shields badges in the site palette (hex without '#')
const hex = (c) => c.replace('#', '');
const badge = (label, url, logo, bg = INK) =>
  `<a href="${url}"><img src="https://img.shields.io/badge/${encodeURIComponent(label).replace(/-/g, '--')}-${hex(bg)}?style=for-the-badge${logo ? `&logo=${logo}&logoColor=${hex(P)}` : ''}" alt="${esc(label)}" /></a>`;

function readme() {
  // Each push is one block: its lines stay together, blocks are separated by a blank line.
  // (A blank line inside an HTML block would end it, so badges must not be split.)
  const B = [];
  const push = (...x) => B.push(x.filter((l) => l !== '').join('\n'));
  const L = { push: (...x) => B.push(x.filter((l) => l !== '').join('\n')) };
  const linkedin = C.profile.socials.find((s) => s.label === 'LinkedIn')?.url;
  push('<!-- Generated by scripts/readme/build.mjs from the portfolio data. Edit the data, then rebuild. -->');

  // 1. the hero card (the one image), then contact badges right under it
  push(img('hero.svg', `${C.profile.fullName}. ${C.hero.intro}`));
  push(
    '<p align="center">',
    `  ${badge('Email', `mailto:${C.profile.email}`, 'gmail', RED)}`,
    linkedin ? `  ${badge('LinkedIn', linkedin, 'linkedin')}` : '',
    `  ${badge('Codolio · Legend007', 'https://codolio.com/profile/Legend007', 'codeforces')}`,
    '</p>'
  );

  // 2. one line on what I do, then the open-to line
  push(`> ${C.hero.intro}`);
  push(`**Open to** AI / ML internships and research collaborations · remote or on-site · any time zone.`);

  // 3. numbers, as a single row
  const strip = C.hero.impactStrip;
  push(`| ${strip.map((s) => `**${cell(s.value)}**`).join(' | ')} |`, `|${strip.map(() => ':---:').join('|')}|`, `| ${strip.map((s) => `<sub>${cell(s.label)}</sub>`).join(' | ')} |`);

  // 4. selected work: name, what it does, the one number that matters
  push('### ◼ Selected work');
  const rows = PICK.map((slug, i) => {
    const p = PROJECTS.find((x) => x.slug === slug);
    if (!p) return '';
    const url = p.links.find((l) => l.url.startsWith('http'))?.url;
    const name = url ? `[**${p.name}**](${url})` : `**${p.name}**`;
    return `| \`${String(i + 1).padStart(2, '0')}\` | ${name} | ${cell(p.oneLine)} | **${cell(p.after.v)}** <sub>${cell(p.after.l)}</sub> |`;
  });
  push('| | Project | What it does | Result |', '|:-:|---|---|---|', ...rows);
  push('<sub>Every project ships with its benchmark and its known limits.</sub>');

  // 5. experience and wins, folded so the page stays short
  push('### ◼ Experience');
  push(...C.experience.items.map((e) => `- **${e.role}** · ${e.organization} · <sub>${e.period}</sub>`));

  const wins = C.arena.trophies.filter((x) => x.t.startsWith('Winner')).map((x) => x.d);
  const other = C.arena.trophies.filter((x) => !x.t.startsWith('Winner')).map((x) => `${x.d} <sub>(${x.t.toLowerCase()})</sub>`);
  // <details> needs a blank line after <summary> for the markdown inside to render
  B.push(
    [
      '<details>',
      `<summary><b>◼ Wins</b> · ${wins.length} won, ${other.length} more podiums and qualifiers</summary>`,
      '',
      `**Won** · ${wins.join(' · ')}`,
      '',
      `**Also** · ${other.join(' · ')}`,
      '',
      '</details>',
    ].join('\n')
  );

  // 6. stack as plain code chips, grouped
  push('### ◼ Stack');
  push(
    '`Python` `TypeScript` `C++`  \n`LangGraph` `LangChain` `PyTorch` `Ollama` `Qdrant`  \n`FastAPI` `PostgreSQL` `Redis` · `React` `Next.js` `three.js` · `Docker`'
  );

  push('<p align="center"><sub>Pune, India · building AI that ships and publishing where it breaks</sub></p>');
  return B.filter(Boolean).join('\n\n') + '\n';
}

/* =========================================================================
   Run
   ========================================================================= */
// Minimal README: only the hero is an image. The other drawers above are kept but unused.
hero();

await fs.mkdir(ASSETS, { recursive: true });
await fs.mkdir(CACHE, { recursive: true });
for (const old of await fs.readdir(ASSETS)) if (old.endsWith('.svg')) await fs.unlink(path.join(ASSETS, old));
let total = 0;
for (const [name, f] of Object.entries(files)) {
  const faces = [];
  for (const k of Object.keys(FONTS)) if (f.used[k].size > 1) faces.push(await fontFace(k, f.used[k]));
  const out = f.src.replace('/*FONTS*/', faces.join(''));
  await fs.writeFile(path.join(ASSETS, name), out);
  total += out.length;
  console.log(`  ${name.padEnd(28)} ${(out.length / 1024).toFixed(0).padStart(4)} KB`);
}
await fs.writeFile(path.join(OUT, 'README.md'), readme());
console.log(`README + ${Object.keys(files).length} SVGs, ${(total / 1024).toFixed(0)} KB total -> profile/`);
