/* Painted world layers for the flight, drawn once per world into canvases.
   Anime background style: flat cel-shaded clouds and mountains with crisp
   light/shadow shapes, snow caps, rim light and atmospheric haze.

   backdrop  sky + horizon, hung far away in front of the camera
   ground    tileable top-down texture that scrolls under the flock
   deck      tileable top-down cloud layer (alpha) floating above the ground
   props     2×2 atlas of peaks / spires / mesas standing on the ground
   clouds    2×2 atlas of cumulus masks (R = light, A = cover) for sprites */

import type { El } from './roster';

type C = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
let seed = 1;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const rr = (a: number, b: number) => a + rand() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];

function canvas(w: number, h: number): [HTMLCanvasElement, C] {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  const c = cv.getContext('2d') as C;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  return [cv, c];
}
const a2h = (a: number) => Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0');

/* ---------------- clouds ---------------- */

/** Cel-shaded cumulus seen from the side, flat base at y. */
function cumulus(c: C, x: number, y: number, w: number, h: number, lit: string, shade: string, hi: string) {
  const W = w * 1.35;
  const H = h * 1.75;
  const ox = x - W / 2;
  const oy = y - H * 0.9;
  const [t, g] = canvas(W, H);
  const ly = y - oy;
  const puffs: [number, number, number][] = [];
  const n = Math.max(4, Math.round(w / (h * 0.42)));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const dome = Math.sin(u * Math.PI);
    const r = h * (0.2 + 0.26 * dome) * rr(0.85, 1.15);
    puffs.push([W / 2 + (u - 0.5) * w, ly - r * 0.55 - dome * h * 0.28, r]);
  }
  const m = Math.round(n * 0.8);
  for (let i = 0; i < m; i++) {
    const u = rr(0.18, 0.82);
    const dome = Math.sin(u * Math.PI);
    const r = h * rr(0.16, 0.3) * (0.7 + 0.5 * dome);
    puffs.push([W / 2 + (u - 0.5) * w, ly - h * (0.25 + 0.5 * dome) * rr(0.8, 1.05) - r * 0.4, r]);
  }
  g.fillStyle = shade;
  for (const [px, py, r] of puffs) {
    g.beginPath();
    g.arc(px, py, r, 0, TAU);
    g.fill();
  }
  g.clearRect(0, ly, W, H - ly);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = lit;
  for (const [px, py, r] of puffs) {
    g.beginPath();
    g.arc(px - r * 0.14, py - r * 0.2, r * 0.9, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 0.9;
  g.fillStyle = hi;
  for (const [px, py, r] of puffs) {
    g.beginPath();
    g.arc(px - r * 0.3, py - r * 0.4, r * 0.45, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  const gr = g.createLinearGradient(0, ly - h * 0.45, 0, ly);
  gr.addColorStop(0, shade + '00');
  gr.addColorStop(1, shade + 'ee');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  c.drawImage(t, ox, oy);
}

/** Cel-shaded cloud cluster seen from above, returned as its own canvas. */
function puffTop(r0: number, lit: string, shade: string, hi: string) {
  const S = r0 * 3.4;
  const [t, g] = canvas(S, S);
  const puffs: [number, number, number][] = [];
  const n = 7 + Math.floor(rand() * 8);
  for (let i = 0; i < n; i++) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand()) * r0 * 0.85;
    puffs.push([S / 2 + Math.cos(a) * d * 1.2, S / 2 + Math.sin(a) * d * 0.9, r0 * rr(0.32, 0.58) * (1 - (d / r0) * 0.35)]);
  }
  g.fillStyle = shade;
  for (const [x, y, r] of puffs) {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
  }
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = lit;
  for (const [x, y, r] of puffs) {
    g.beginPath();
    g.arc(x - r * 0.16, y - r * 0.18, r * 0.88, 0, TAU);
    g.fill();
  }
  g.fillStyle = hi;
  g.globalAlpha = 0.9;
  for (const [x, y, r] of puffs) {
    g.beginPath();
    g.arc(x - r * 0.34, y - r * 0.38, r * 0.4, 0, TAU);
    g.fill();
  }
  return t;
}

/* ---------------- mountains ---------------- */

interface Rock {
  lit: string;
  shade: string;
  snow?: string;
  snowShade?: string;
  rim?: string;
}

function jag(a: [number, number], b: [number, number], n: number, amp: number) {
  const pts: [number, number][] = [];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L;
  const ny = dx / L;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const j = rr(-1, 1) * amp;
    pts.push([a[0] + dx * t + nx * j, a[1] + dy * t + ny * j]);
  }
  return pts;
}

/** One cel-shaded mountain: lit face, shadow face split by a jagged ridge, snow cap, rim light. */
function peak(g: C, x: number, base: number, h: number, w: number, col: Rock) {
  const ax = x + rr(-0.12, 0.12) * w;
  const ay = base - h;
  const L: [number, number] = [x - w, base];
  const R: [number, number] = [x + w, base];
  const A: [number, number] = [ax, ay];
  const left = jag(L, A, 8, h * 0.035);
  const right = jag(A, R, 8, h * 0.035);
  const sil = new Path2D();
  sil.moveTo(...L);
  for (const p of left) sil.lineTo(...p);
  sil.lineTo(...A);
  for (const p of right) sil.lineTo(...p);
  sil.lineTo(...R);
  sil.closePath();
  g.fillStyle = col.lit;
  g.fill(sil);

  // shadow face: from the apex down the right slope, back up a jagged ridge
  const foot = x + rr(0.0, 0.35) * w;
  const ridge = jag([foot, base], A, 9, w * 0.07);
  const sh = new Path2D();
  sh.moveTo(...A);
  for (const p of right) sh.lineTo(...p);
  sh.lineTo(...R);
  sh.lineTo(foot, base);
  for (const p of ridge) sh.lineTo(...p);
  sh.closePath();
  g.fillStyle = col.shade;
  g.fill(sh);

  // gullies on the lit face
  g.save();
  g.clip(sil);
  g.strokeStyle = col.shade;
  g.globalAlpha = 0.45;
  g.lineWidth = Math.max(1.5, h * 0.008);
  for (let k = 0; k < 3; k++) {
    const sx = lerp(ax, x - w, rr(0.15, 0.6));
    const sy = lerp(ay, base, rr(0.15, 0.5));
    g.beginPath();
    g.moveTo(sx, sy);
    let px = sx;
    let py = sy;
    for (let i = 0; i < 5; i++) {
      px += rr(-0.06, 0.02) * w;
      py += rr(0.06, 0.12) * h;
      g.lineTo(px, py);
    }
    g.stroke();
  }
  g.globalAlpha = 1;

  if (col.snow) {
    const sy = base - h * rr(0.42, 0.6);
    const snow = new Path2D();
    snow.moveTo(x - w - 10, ay - 10);
    snow.lineTo(x + w + 10, ay - 10);
    snow.lineTo(x + w + 10, sy);
    const steps = 14;
    for (let i = steps; i >= 0; i--) {
      const px = x - w + (2 * w * i) / steps;
      const drip = i % 2 ? rr(0.04, 0.2) : rr(-0.05, 0.02);
      snow.lineTo(px, sy + drip * h);
    }
    snow.closePath();
    g.fillStyle = col.snow;
    g.fill(snow);
    g.save();
    g.clip(sh);
    g.fillStyle = col.snowShade ?? col.shade;
    g.fill(snow);
    g.restore();
  }
  g.restore();

  if (col.rim) {
    g.strokeStyle = col.rim;
    g.globalAlpha = 0.9;
    g.lineWidth = Math.max(2, h * 0.012);
    g.beginPath();
    g.moveTo(...L);
    for (const p of left) g.lineTo(...p);
    g.lineTo(...A);
    g.stroke();
    g.globalAlpha = 1;
  }
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A range of peaks with haze that thickens toward the base. */
function range(c: C, W: number, base: number, hMin: number, hMax: number, count: number, col: Rock, haze: string, hazeAmt: number, narrow = 1) {
  const [t, g] = canvas(W, base + 4);
  const peaks: { x: number; h: number }[] = [];
  for (let i = 0; i < count; i++) peaks.push({ x: ((i + rr(0.1, 0.9)) / count) * W * 1.1 - W * 0.05, h: rr(hMin, hMax) });
  peaks.sort((a, b) => b.h - a.h);
  for (const p of peaks) peak(g, p.x, base, p.h, (p.h * rr(0.85, 1.4)) / narrow, col);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = haze;
  g.globalAlpha = hazeAmt;
  g.fillRect(0, 0, W, base + 4);
  g.globalAlpha = 1;
  const gr = g.createLinearGradient(0, base - hMax * 0.55, 0, base);
  gr.addColorStop(0, haze + '00');
  gr.addColorStop(1, haze + 'ff');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, base + 4);
  c.drawImage(t, 0, 0);
}

function skyGrad(c: C, W: number, HY: number, stops: [number, string][]) {
  const g = c.createLinearGradient(0, 0, 0, HY);
  for (const [o, col] of stops) g.addColorStop(o, col);
  c.fillStyle = g;
  c.fillRect(0, 0, W, HY + 2);
}

function glow(c: C, x: number, y: number, r: number, stops: [number, string][]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, col] of stops) g.addColorStop(o, col);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function streakCloud(c: C, x: number, y: number, w: number, h: number, color: string, alpha: number) {
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w / 2, h / 2, 0, 0, TAU);
  c.fill();
  c.globalAlpha = 1;
}

function paintedBolt(c: C, x: number, y0: number, y1: number, s: number) {
  const pts: [number, number][] = [[x, y0]];
  let px = x;
  const n = 14;
  for (let i = 1; i <= n; i++) {
    px += rr(-26, 26) * s;
    pts.push([px, lerp(y0, y1, i / n)]);
  }
  for (const [w, col, a] of [[16, '#BFD4FF', 0.3], [7, '#E6EEFF', 0.6], [2.5, '#FFFFFF', 1]] as const) {
    c.strokeStyle = col;
    c.globalAlpha = a;
    c.lineWidth = w * s;
    c.beginPath();
    c.moveTo(...pts[0]);
    for (const p of pts) c.lineTo(...p);
    c.stroke();
  }
  c.globalAlpha = 1;
}

/* ---------------- the backdrop (sky + horizon) ---------------- */

/** Horizon sits at 62.5% of the height. Everything below is the fog colour. */
export const HORIZON_V = 0.375; // horizon height from the bottom, in UV
export function paintBackdrop(el: El, W = 2048): HTMLCanvasElement {
  const H = W / 2;
  const s = W / 2048;
  const HY = Math.round(H * (1 - HORIZON_V));
  const [cv, c] = canvas(W, H);

  if (el === 'ice') {
    seed = 41;
    skyGrad(c, W, HY, [[0, '#1A4FB8'], [0.5, '#3477D3'], [0.8, '#86B8EA'], [1, '#D6EAFA']]);
    glow(c, 360 * s, 150 * s, 560 * s, [[0, 'rgba(255,255,255,0.95)'], [0.12, 'rgba(255,255,255,0.55)'], [0.45, 'rgba(220,240,255,0.15)'], [1, 'rgba(255,255,255,0)']]);
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 3 * s;
    for (let i = 0; i < 7; i++) {
      const a = 0.25 + i * 0.32;
      c.beginPath();
      c.moveTo(360 * s, 150 * s);
      c.lineTo(360 * s + Math.cos(a) * 900 * s, 150 * s + Math.sin(a) * 900 * s);
      c.stroke();
    }
    for (let i = 0; i < 9; i++) streakCloud(c, rr(0, W), rr(70, 250) * s, rr(260, 700) * s, rr(8, 18) * s, '#FFFFFF', 0.28);
    for (const [x, y, w, h] of [[900, 330, 420, 150], [1500, 300, 560, 190], [230, 420, 380, 120], [1240, 470, 300, 100], [1860, 450, 360, 130], [620, 500, 520, 160]])
      cumulus(c, x * s, y * s, w * s, h * s, '#FFFFFF', '#AFC4E6', '#FFFFFF');
    range(c, W, HY + 10 * s, 140 * s, 270 * s, 13, { lit: '#BFD2EC', shade: '#93ABD6', snow: '#EEF5FC', snowShade: '#B8CBE8' }, '#D6EAFA', 0.5);
    range(c, W, HY + 28 * s, 200 * s, 390 * s, 8, { lit: '#7D93C2', shade: '#53679A', snow: '#FFFFFF', snowShade: '#A2B8E0', rim: '#FFFFFF' }, '#CFE3F5', 0.16);
    for (let i = 0; i < 9; i++) cumulus(c, ((i + 0.5) / 9) * W + rr(-60, 60) * s, HY + 26 * s, rr(320, 560) * s, rr(70, 120) * s, '#FFFFFF', '#C2D4EE', '#FFFFFF');
    c.fillStyle = '#CFE3F5';
  } else if (el === 'fire') {
    seed = 57;
    skyGrad(c, W, HY, [[0, '#22183F'], [0.3, '#4A2A66'], [0.55, '#9A4677'], [0.78, '#E8775A'], [0.92, '#FFAE6A'], [1, '#FFD08A']]);
    const sx = 1300 * s;
    const sy = HY - 40 * s;
    glow(c, sx, sy, 760 * s, [[0, 'rgba(255,214,140,0.95)'], [0.18, 'rgba(255,160,96,0.55)'], [0.5, 'rgba(255,120,90,0.18)'], [1, 'rgba(255,120,90,0)']]);
    c.fillStyle = '#FFF4D0';
    c.beginPath();
    c.arc(sx, sy, 50 * s, 0, TAU);
    c.fill();
    for (let i = 0; i < 14; i++) streakCloud(c, rr(0, W), HY - rr(40, 200) * s, rr(300, 900) * s, rr(10, 24) * s, pick(['#FFB27A', '#FF9A6A', '#FFC890']), rr(0.5, 0.8));
    for (let i = 0; i < 8; i++) streakCloud(c, rr(0, W), HY - rr(150, 260) * s, rr(400, 1000) * s, rr(14, 30) * s, '#6E3E6E', 0.6);
    for (const [x, y, w, h] of [[380, 330, 720, 250], [1720, 270, 620, 230], [1020, 190, 440, 150], [140, 520, 380, 120], [1980, 500, 300, 110]])
      cumulus(c, x * s, y * s, w * s, h * s, '#FFB07A', '#6A3E78', '#FFE2B0');
    range(c, W, HY + 10 * s, 80 * s, 210 * s, 15, { lit: '#9A4E6E', shade: '#6A3058', rim: '#FFC080' }, '#FFA070', 0.5, 2.3);
    range(c, W, HY + 30 * s, 170 * s, 340 * s, 7, { lit: '#4E2A48', shade: '#2E1830', rim: '#FFB070' }, '#E9906A', 0.15, 2.7);
    c.fillStyle = '#E9906A';
  } else {
    seed = 73;
    skyGrad(c, W, HY, [[0, '#1E2830'], [0.45, '#36444E'], [0.8, '#6E8084'], [1, '#A6B4AE']]);
    glow(c, 520 * s, HY - 140 * s, 460 * s, [[0, 'rgba(236,244,244,0.7)'], [0.5, 'rgba(200,214,214,0.2)'], [1, 'rgba(200,214,214,0)']]);
    for (const [x, y, w, h] of [[700, 230, 950, 230], [1620, 170, 820, 210]]) cumulus(c, x * s, y * s, w * s, h * s, '#8E9AA0', '#323E46', '#B4BEC2');
    paintedBolt(c, 1380 * s, 300 * s, HY - 20 * s, s);
    paintedBolt(c, 260 * s, 380 * s, HY - 10 * s, s * 0.7);
    for (const [x, y, w, h] of [[300, 470, 820, 310], [1820, 440, 720, 290], [1100, 560, 1500, 400]]) cumulus(c, x * s, y * s, w * s, h * s, '#C9D0D2', '#4A5860', '#EEF1F1');
    range(c, W, HY + 10 * s, 150 * s, 300 * s, 11, { lit: '#E4E9EC', shade: '#9AA6AE', snow: '#F6F8F9', snowShade: '#BCC6CC' }, '#A6B4AE', 0.3);
    range(c, W, HY + 28 * s, 60 * s, 150 * s, 13, { lit: '#6E8A4C', shade: '#4A6236' }, '#A3B2AE', 0.25, 1.4);
    c.fillStyle = '#A3B2AE';
  }
  c.fillRect(0, HY + 4 * s, W, H);
  return cv;
}

/* ---------------- ground and cloud deck (tileable) ---------------- */

/** Call fn at the 9 wrap offsets so anything near an edge continues on the other side. */
function wrap(S: number, fn: (dx: number, dy: number) => void) {
  for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) fn(dx, dy);
}

export function paintGround(el: El, S = 1024): HTMLCanvasElement {
  const s = S / 1024;
  const [cv, c] = canvas(S, S);
  if (el === 'ice') {
    seed = 5;
    c.fillStyle = '#EEF4FB';
    c.fillRect(0, 0, S, S);
    const blobs = Array.from({ length: 34 }, () => [rr(0, S), rr(0, S), rr(40, 140) * s, rr(20, 70) * s, rand() * TAU]);
    wrap(S, (dx, dy) => {
      c.fillStyle = '#D3E0F2';
      c.globalAlpha = 0.75;
      for (const [x, y, a, b, r] of blobs) {
        c.beginPath();
        c.ellipse(x + dx, y + dy, a, b, r, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    });
    // ridges seen from above: a blue shadow side and a thin dark crest line
    const ridges: [number, number][][] = [];
    for (let i = 0; i < 130; i++) {
      let x = rr(0, S);
      let y = rr(0, S);
      let a = rand() * TAU;
      const pts: [number, number][] = [[x, y]];
      const n = 4 + Math.floor(rand() * 6);
      for (let k = 0; k < n; k++) {
        a += rr(-0.7, 0.7);
        const L = rr(14, 46) * s;
        x += Math.cos(a) * L;
        y += Math.sin(a) * L;
        pts.push([x, y]);
      }
      ridges.push(pts);
    }
    wrap(S, (dx, dy) => {
      for (const pts of ridges) {
        c.strokeStyle = '#ADC1E3';
        c.lineWidth = rr(5, 11) * s;
        c.beginPath();
        pts.forEach(([x, y], i) => (i ? c.lineTo(x + dx + 4 * s, y + dy + 4 * s) : c.moveTo(x + dx + 4 * s, y + dy + 4 * s)));
        c.stroke();
        c.strokeStyle = '#6F86B8';
        c.lineWidth = 1.6 * s;
        c.beginPath();
        pts.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
        c.stroke();
      }
    });
    const lakes = Array.from({ length: 3 }, () => [rr(0, S), rr(0, S), rr(40, 80) * s, rr(20, 40) * s, rand() * TAU]);
    wrap(S, (dx, dy) => {
      for (const [x, y, a, b, r] of lakes) {
        c.fillStyle = '#9FCDEA';
        c.strokeStyle = '#E8F7FF';
        c.lineWidth = 4 * s;
        c.beginPath();
        c.ellipse(x + dx, y + dy, a, b, r, 0, TAU);
        c.fill();
        c.stroke();
      }
    });
    const rocks = Array.from({ length: 500 }, () => [rr(0, S), rr(0, S), rr(1.5, 4.5) * s]);
    wrap(S, (dx, dy) => {
      c.fillStyle = '#5E6E92';
      for (const [x, y, r] of rocks) {
        c.beginPath();
        c.arc(x + dx, y + dy, r, 0, TAU);
        c.fill();
      }
    });
  } else if (el === 'fire') {
    seed = 9;
    c.fillStyle = '#4C3567';
    c.fillRect(0, 0, S, S);
    const blobs = Array.from({ length: 30 }, () => [rr(0, S), rr(0, S), rr(60, 180) * s, rr(30, 90) * s, pick(['#5A3F74', '#3E2B58', '#583A6A'])] as const);
    wrap(S, (dx, dy) => {
      c.globalAlpha = 0.55;
      for (const [x, y, a, b, col] of blobs) {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(x + dx, y + dy, a, b, 0, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
    });
    const waves = Array.from({ length: 2800 }, () => [rr(0, S), rr(0, S), rr(6, 22) * s, rr(1.4, 3) * s]);
    const glints = Array.from({ length: 1000 }, () => [rr(0, S), rr(0, S), rr(4, 12) * s, rr(0.3, 0.8)]);
    wrap(S, (dx, dy) => {
      c.strokeStyle = '#6F5089';
      for (const [x, y, L, w] of waves) {
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x + dx - L, y + dy);
        c.quadraticCurveTo(x + dx, y + dy - L * 0.25, x + dx + L, y + dy);
        c.stroke();
      }
      c.strokeStyle = '#FFBD84';
      c.lineWidth = 2 * s;
      for (const [x, y, L, a] of glints) {
        c.globalAlpha = a;
        c.beginPath();
        c.moveTo(x + dx - L, y + dy);
        c.lineTo(x + dx + L, y + dy);
        c.stroke();
      }
      c.globalAlpha = 1;
    });
  } else {
    seed = 13;
    c.fillStyle = '#5F7B3C';
    c.fillRect(0, 0, S, S);
    const fields = Array.from({ length: 80 }, () => [rr(0, S), rr(0, S), rr(40, 150) * s, rr(30, 110) * s, rand() * TAU, pick(['#6E8A46', '#7F9450', '#566F34', '#8C9A5A', '#6A7E3A'])] as const);
    wrap(S, (dx, dy) => {
      c.globalAlpha = 0.75;
      for (const [x, y, w, h, r, col] of fields) {
        c.save();
        c.translate(x + dx, y + dy);
        c.rotate(r);
        c.fillStyle = col;
        c.fillRect(-w / 2, -h / 2, w, h);
        c.restore();
      }
      c.globalAlpha = 1;
    });
    const trees = Array.from({ length: 1100 }, () => [rr(0, S), rr(0, S), rr(2, 5.5) * s]);
    wrap(S, (dx, dy) => {
      c.fillStyle = '#3D5226';
      for (const [x, y, r] of trees) {
        c.beginPath();
        c.arc(x + dx, y + dy, r, 0, TAU);
        c.fill();
      }
    });
    const mesas = Array.from({ length: 9 }, () => [rr(0, S), rr(0, S), rr(20, 50) * s]);
    wrap(S, (dx, dy) => {
      for (const [x, y, r] of mesas) {
        c.fillStyle = '#7A5434';
        c.beginPath();
        c.ellipse(x + dx + r * 0.25, y + dy + r * 0.25, r, r * 0.8, 0.3, 0, TAU);
        c.fill();
        c.fillStyle = '#B48A56';
        c.beginPath();
        c.ellipse(x + dx, y + dy, r * 0.85, r * 0.68, 0.3, 0, TAU);
        c.fill();
        c.fillStyle = '#6E8A46';
        c.beginPath();
        c.ellipse(x + dx - r * 0.1, y + dy - r * 0.1, r * 0.5, r * 0.4, 0.3, 0, TAU);
        c.fill();
      }
    });
    // a river that repeats seamlessly top to bottom
    for (const dx of [-S, 0, S]) {
      for (const [w, col] of [[34, '#C8B88A'], [20, '#5E9AAE'], [4, '#A4D0DA']] as const) {
        c.strokeStyle = col;
        c.lineWidth = w * s;
        c.beginPath();
        for (let y = -8; y <= S + 8; y += 4) {
          const x = S * 0.5 + Math.sin((y / S) * TAU) * S * 0.12 + Math.sin((y / S) * TAU * 2 + 1) * S * 0.04 + dx;
          if (y === -8) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
      }
    }
  }
  return cv;
}

const DECK: Record<El, { n: number; lit: string; shade: string; hi: string }> = {
  ice: { n: 22, lit: '#FFFFFF', shade: '#C3D3EC', hi: '#FFFFFF' },
  fire: { n: 11, lit: '#FFB98C', shade: '#7E4E86', hi: '#FFDAB2' },
  thunder: { n: 30, lit: '#B8C2C6', shade: '#55636A', hi: '#D6DCDE' },
};
export function paintDeck(el: El, S = 1024): HTMLCanvasElement {
  seed = el === 'ice' ? 17 : el === 'fire' ? 19 : 23;
  const s = S / 1024;
  const D = DECK[el];
  const [cv, c] = canvas(S, S);
  for (let i = 0; i < D.n; i++) {
    const t = puffTop(rr(45, 95) * s, D.lit, D.shade, D.hi);
    const x = rr(0, S) - t.width / 2;
    const y = rr(0, S) - t.height / 2;
    wrap(S, (dx, dy) => c.drawImage(t, x + dx, y + dy));
  }
  return cv;
}

/* ---------------- sprite atlases ---------------- */

/** Four cumulus masks: R is how lit, A is cover. Coloured per world in the shader. */
export function paintCloudAtlas(S = 1024): HTMLCanvasElement {
  seed = 101;
  const [cv, c] = canvas(S, S);
  const cell = S / 2;
  for (let i = 0; i < 4; i++) {
    const cx = (i % 2) * cell + cell / 2;
    const by = Math.floor(i / 2) * cell + cell * 0.86;
    cumulus(c, cx, by, cell * rr(0.68, 0.78), cell * rr(0.36, 0.46), '#CCCCCC', '#595959', '#FFFFFF');
  }
  return cv;
}

/** Four things standing on the ground, base at the bottom of each cell. */
export function paintProps(el: El, S = 1024): HTMLCanvasElement {
  seed = el === 'ice' ? 201 : el === 'fire' ? 203 : 207;
  const [cv, c] = canvas(S, S);
  const cell = S / 2;
  for (let i = 0; i < 4; i++) {
    const cx = (i % 2) * cell + cell / 2;
    const by = Math.floor(i / 2) * cell + cell - 2;
    c.save();
    c.beginPath();
    c.rect(cx - cell / 2, by - cell + 2, cell, cell);
    c.clip();
    if (el === 'ice') {
      const h = cell * rr(0.7, 0.92);
      peak(c, cx, by, h, h * rr(0.48, 0.6), { lit: '#8CA0CC', shade: '#566A9E', snow: '#FFFFFF', snowShade: '#A6BAE2', rim: '#FFFFFF' });
      if (i % 2) peak(c, cx + cell * 0.22, by, h * 0.55, h * 0.36, { lit: '#9AAED6', shade: '#62769F', snow: '#F7FBFF', snowShade: '#B0C2E4' });
    } else if (el === 'fire') {
      const h = cell * rr(0.78, 0.96);
      peak(c, cx, by, h, h * rr(0.17, 0.22), { lit: '#5C3252', shade: '#341A34', rim: '#FFB070' });
      peak(c, cx + cell * rr(-0.25, 0.25), by, h * rr(0.35, 0.55), h * 0.12, { lit: '#4C2844', shade: '#2C152C', rim: '#FF9A60' });
      // foam where the rock meets the sea
      c.fillStyle = 'rgba(255,220,200,0.8)';
      c.beginPath();
      c.ellipse(cx, by - 4, cell * 0.24, cell * 0.025, 0, 0, TAU);
      c.fill();
    } else {
      const h = cell * rr(0.42, 0.6);
      const wTop = cell * rr(0.3, 0.38);
      const wBot = wTop * 1.45;
      const top = by - h;
      c.fillStyle = '#B88A56';
      c.beginPath();
      c.moveTo(cx - wBot, by);
      c.lineTo(cx - wTop, top);
      c.lineTo(cx + wTop, top);
      c.lineTo(cx + wBot, by);
      c.closePath();
      c.fill();
      c.fillStyle = '#8A6038';
      c.beginPath();
      c.moveTo(cx + wTop * 0.2, top);
      c.lineTo(cx + wTop, top);
      c.lineTo(cx + wBot, by);
      c.lineTo(cx + wBot * 0.25, by);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(90,58,30,0.55)';
      c.lineWidth = 3;
      for (let k = 1; k < 6; k++) {
        const y = top + (h * k) / 6 + rr(-4, 4);
        const f = (y - top) / h;
        const half = lerp(wTop, wBot, f);
        c.beginPath();
        c.moveTo(cx - half, y);
        c.lineTo(cx + half, y + rr(-3, 3));
        c.stroke();
      }
      c.fillStyle = '#6E8A46';
      c.beginPath();
      c.ellipse(cx, top + 4, wTop * 1.02, h * 0.06, 0, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  return cv;
}

/** One cel-shaded cumulus on a transparent canvas, for page decoration. */
export function paintCloudSprite(lit: string, shade: string, hi: string, variant: number): HTMLCanvasElement {
  seed = 300 + variant * 7;
  const w = 520;
  const h = 170 * rr(0.85, 1.1);
  const [cv, c] = canvas(w * 1.4, h * 1.9);
  cumulus(c, cv.width / 2, cv.height * 0.92, w, h, lit, shade, hi);
  return cv;
}
