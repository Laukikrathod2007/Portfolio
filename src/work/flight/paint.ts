/* Hand-painted feather textures for the flight, drawn once into canvases at
   start-up. Every feather gets its own gradient, a lit edge, a shaded edge,
   barbs, a shaft and a soft drop shadow onto the feather below it. The 3D
   engine then bends these sheets as the wings flap. */

import type { El } from './roster';
export type { El };

type Kind = 'soft' | 'spike';
type C = CanvasRenderingContext2D;

interface Feathers {
  cov1: string; // lesser coverts, near the leading edge
  cov2: string; // median coverts
  cov3: string; // greater coverts
  fBase: string; // flight feathers, root
  fTip: string; // flight feathers, tip
  hi: string; // lit edge and shaft
  ink: string; // outline
  rim: string; // light on the leading edge
  kind: Kind;
}

const F: Record<El, Feathers> = {
  ice: { cov1: '#D8F3FC', cov2: '#B4E2F6', cov3: '#93CFEE', fBase: '#86C6EC', fTip: '#3F78C8', hi: '#F4FCFF', ink: '#24406E', rim: '#FFFFFF', kind: 'soft' },
  fire: { cov1: '#FFE48E', cov2: '#FFCE62', cov3: '#F9B241', fBase: '#F9A33A', fTip: '#D9411F', hi: '#FFF6C8', ink: '#6A2412', rim: '#FFF4C0', kind: 'soft' },
  thunder: { cov1: '#FBE36A', cov2: '#F7D441', cov3: '#F0C32D', fBase: '#F7D643', fTip: '#2B2731', hi: '#FFFBD8', ink: '#2A2418', rim: '#FFFFFF', kind: 'spike' },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

let seed = 7;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const rr = (a: number, b: number) => a + rand() * (b - a);

function canvas(w: number, h: number): [HTMLCanvasElement, C] {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d') as C;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  return [cv, c];
}

function featherPath(c: C, bx: number, by: number, a: number, len: number, w: number, kind: Kind) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const nx = -sa;
  const ny = ca;
  const tx = bx + ca * len;
  const ty = by + sa * len;
  c.beginPath();
  if (kind === 'spike') {
    const mx = bx + ca * len * 0.45;
    const my = by + sa * len * 0.45;
    c.moveTo(bx + nx * w, by + ny * w);
    c.quadraticCurveTo(mx + nx * w * 0.75, my + ny * w * 0.75, tx, ty);
    c.quadraticCurveTo(mx - nx * w * 0.6, my - ny * w * 0.6, bx - nx * w, by - ny * w);
  } else {
    const mx = bx + ca * len * 0.62;
    const my = by + sa * len * 0.62;
    c.moveTo(bx + nx * w, by + ny * w);
    c.quadraticCurveTo(mx + nx * w * 1.2, my + ny * w * 1.2, tx + nx * w * 0.18, ty + ny * w * 0.18);
    c.quadraticCurveTo(tx + ca * w * 0.3, ty + sa * w * 0.3, tx - nx * w * 0.22, ty - ny * w * 0.22);
    c.quadraticCurveTo(mx - nx * w * 1.0, my - ny * w * 1.0, bx - nx * w, by - ny * w);
  }
  c.closePath();
}

function feather(c: C, bx: number, by: number, a: number, len: number, w: number, P: Feathers, base: string, tip: string, kind: Kind, shadow = true) {
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  const nx = -sa;
  const ny = ca;
  const tx = bx + ca * len;
  const ty = by + sa * len;

  c.save();
  featherPath(c, bx, by, a, len, w, kind);
  if (shadow) {
    c.shadowColor = 'rgba(14,18,46,0.34)';
    c.shadowBlur = 18;
    c.shadowOffsetX = 3;
    c.shadowOffsetY = 9;
  }
  const g = c.createLinearGradient(bx, by, tx, ty);
  g.addColorStop(0, base);
  g.addColorStop(0.45, base);
  g.addColorStop(1, tip);
  c.fillStyle = g;
  c.fill();
  c.shadowColor = 'transparent';
  c.clip();

  // lit side and shaded side
  c.lineWidth = w * 0.9;
  c.globalAlpha = 0.32;
  c.strokeStyle = P.hi;
  c.beginPath();
  c.moveTo(bx + nx * w * 0.62, by + ny * w * 0.62);
  c.lineTo(tx + nx * w * 0.3, ty + ny * w * 0.3);
  c.stroke();
  c.globalAlpha = 0.2;
  c.strokeStyle = P.ink;
  c.lineWidth = w * 0.7;
  c.beginPath();
  c.moveTo(bx - nx * w * 0.75, by - ny * w * 0.75);
  c.lineTo(tx - nx * w * 0.35, ty - ny * w * 0.35);
  c.stroke();

  // barbs, angled toward the tip
  c.globalAlpha = 0.17;
  c.lineWidth = 1.3;
  c.strokeStyle = P.ink;
  c.beginPath();
  const step = Math.max(4, len / 70);
  for (let d = len * 0.05; d < len * 0.96; d += step) {
    const px = bx + ca * d;
    const py = by + sa * d;
    for (const s of [-1, 1]) {
      const dx = ca * 0.55 + nx * s * 0.85;
      const dy = sa * 0.55 + ny * s * 0.85;
      c.moveTo(px, py);
      c.lineTo(px + dx * w * 1.3, py + dy * w * 1.3);
    }
  }
  c.stroke();

  // shaft
  c.globalAlpha = 0.6;
  c.strokeStyle = P.hi;
  c.lineWidth = Math.max(1.6, w * 0.07);
  c.beginPath();
  c.moveTo(bx, by);
  c.quadraticCurveTo(bx + ca * len * 0.5 + nx * w * 0.08, by + sa * len * 0.5 + ny * w * 0.08, bx + ca * len * 0.9, by + sa * len * 0.9);
  c.stroke();
  c.restore();

  // outline
  featherPath(c, bx, by, a, len, w, kind);
  c.globalAlpha = 0.8;
  c.strokeStyle = P.ink;
  c.lineWidth = 2.4;
  c.stroke();
  c.globalAlpha = 1;
}

/* The leading edge of the wing, as a cubic bezier over the 2048×1024 sheet. */
const LE = [
  [0, 64],
  [520, 18],
  [1150, 60],
  [1560, 210],
] as const;
function lePoint(t: number): [number, number, number] {
  const u = 1 - t;
  const x = u * u * u * LE[0][0] + 3 * u * u * t * LE[1][0] + 3 * u * t * t * LE[2][0] + t * t * t * LE[3][0];
  const y = u * u * u * LE[0][1] + 3 * u * u * t * LE[1][1] + 3 * u * t * t * LE[2][1] + t * t * t * LE[3][1];
  const dx = 3 * u * u * (LE[1][0] - LE[0][0]) + 6 * u * t * (LE[2][0] - LE[1][0]) + 3 * t * t * (LE[3][0] - LE[2][0]);
  const dy = 3 * u * u * (LE[1][1] - LE[0][1]) + 6 * u * t * (LE[2][1] - LE[1][1]) + 3 * t * t * (LE[3][1] - LE[2][1]);
  return [x, y, Math.atan2(dy, dx)];
}

/** Jagged thunder wing: big irregular spikes like a lightning bolt, black-tipped. */
function paintThunderWing(): HTMLCanvasElement {
  seed = 37;
  const P = F.thunder;
  const [cv, c] = canvas(2048, 1024);
  // spikes of uneven length radiating from the wing bone, longest at the tip
  const spikes: [number, number, number, number, number][] = [];
  const N = 15;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1);
    const bx = lerp(1500, 30, f);
    const by = lerp(180, 320, f);
    const a = lerp(-0.05, 1.5, Math.pow(f, 0.8)) + (rand() - 0.5) * 0.22;
    const big = i % 3 === 0;
    const len = lerp(620, 360, f) * (big ? rr(1.05, 1.25) : rr(0.6, 0.9));
    spikes.push([bx, by, a, len, lerp(70, 92, f) * (big ? 1.25 : 1)]);
  }
  // draw shortest first so the long ones sit on top
  spikes.sort((a, b) => a[3] - b[3]);
  for (const [bx, by, a, len, w] of spikes) {
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = -sa;
    const ny = ca;
    const tx = bx + ca * len;
    const ty = by + sa * len;
    // a zig-zag notch on one side, like a bolt
    const k1 = 0.45 + rand() * 0.15;
    const path = () => {
      c.beginPath();
      c.moveTo(bx + nx * w, by + ny * w);
      c.lineTo(bx + ca * len * k1 + nx * w * 0.55, by + sa * len * k1 + ny * w * 0.55);
      c.lineTo(bx + ca * len * (k1 - 0.08) + nx * w * 0.95, by + sa * len * (k1 - 0.08) + ny * w * 0.95);
      c.lineTo(tx, ty);
      c.lineTo(bx + ca * len * 0.5 - nx * w * 0.45, by + sa * len * 0.5 - ny * w * 0.45);
      c.lineTo(bx - nx * w, by - ny * w);
      c.closePath();
    };
    path();
    c.save();
    c.shadowColor = 'rgba(30,24,10,0.35)';
    c.shadowBlur = 16;
    c.shadowOffsetY = 8;
    const g = c.createLinearGradient(bx, by, tx, ty);
    g.addColorStop(0, P.cov2);
    g.addColorStop(0.62, P.fBase);
    g.addColorStop(0.7, '#2B2731');
    g.addColorStop(1, '#1A171E');
    c.fillStyle = g;
    c.fill();
    c.restore();
    // lit half
    c.save();
    path();
    c.clip();
    c.fillStyle = 'rgba(255,250,210,0.45)';
    c.beginPath();
    c.moveTo(bx + nx * w, by + ny * w);
    c.lineTo(tx, ty);
    c.lineTo(bx, by);
    c.closePath();
    c.fill();
    c.restore();
    path();
    c.strokeStyle = P.ink;
    c.lineWidth = 3;
    c.stroke();
  }
  // shoulder: a smooth band of small yellow coverts
  c.beginPath();
  c.moveTo(0, 60);
  c.bezierCurveTo(500, 10, 1100, 50, 1560, 200);
  c.lineTo(1500, 270);
  c.bezierCurveTo(1100, 230, 500, 280, 0, 330);
  c.closePath();
  const g = c.createLinearGradient(0, 0, 0, 330);
  g.addColorStop(0, P.hi);
  g.addColorStop(0.4, P.cov1);
  g.addColorStop(1, P.cov3);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = P.ink;
  c.lineWidth = 3.5;
  c.stroke();
  // a few short spikes breaking out of the shoulder band
  for (let i = 0; i < 9; i++) {
    const x = 120 + i * 160 + rr(-30, 30);
    const y = 250 + x * 0.02;
    c.beginPath();
    c.moveTo(x - 34, y - 10);
    c.lineTo(x + rr(10, 50), y + rr(90, 150));
    c.lineTo(x + 34, y - 6);
    c.closePath();
    c.fillStyle = P.cov3;
    c.fill();
    c.strokeStyle = P.ink;
    c.lineWidth = 2.5;
    c.stroke();
  }
  c.beginPath();
  c.moveTo(0, 68);
  c.bezierCurveTo(500, 18, 1100, 58, 1550, 208);
  c.strokeStyle = P.rim;
  c.lineWidth = 14;
  c.globalAlpha = 0.85;
  c.stroke();
  c.globalAlpha = 1;
  return cv;
}

/** Right wing, seen from above. x = span (root → tip), y = chord (front → back). */
export function paintWing(el: El): HTMLCanvasElement {
  if (el === 'thunder') return paintThunderWing();
  seed = el === 'ice' ? 11 : el === 'fire' ? 23 : 37;
  const P = F[el];
  const k = P.kind;
  const [cv, c] = canvas(2048, 1024);

  // primaries, outermost first, fingered tips
  const NP = 11;
  for (let i = 0; i < NP; i++) {
    const f = i / (NP - 1);
    const len = lerp(540, 420, f) * (k === 'spike' ? 1.06 : 1) * (0.96 + rand() * 0.08);
    feather(c, lerp(1440, 990, f), lerp(245, 405, f), lerp(0.05, 1.18, f) + (rand() - 0.5) * 0.04, len, lerp(46, 58, f), P, P.fBase, P.fTip, k);
  }
  // secondaries, root first
  const NS = 13;
  for (let i = 0; i < NS; i++) {
    const f = i / (NS - 1);
    feather(c, lerp(30, 1040, f), lerp(430, 420, f), lerp(1.53, 1.3, f) + (rand() - 0.5) * 0.03, lerp(360, 400, f) * (0.96 + rand() * 0.08), 60, P, P.fBase, P.cov3, k);
  }

  // covert rows, back row first so each row overlaps the one behind it
  const rows = [
    { off: 300, len: 230, w: 54, n: 15, col: P.cov3, tip: P.fBase },
    { off: 210, len: 170, w: 44, n: 18, col: P.cov2, tip: P.cov3 },
    { off: 135, len: 120, w: 36, n: 23, col: P.cov2, tip: P.cov2 },
    { off: 70, len: 86, w: 29, n: 28, col: P.cov1, tip: P.cov2 },
  ];
  for (const r of rows) {
    for (let i = r.n - 1; i >= 0; i--) {
      const t = (i + 0.5 * rand()) / r.n;
      const [x, y, ang] = lePoint(Math.min(0.97, t));
      const shrink = 1 - 0.55 * t * t;
      const a = ang + lerp(1.42, 1.05, t) + (rand() - 0.5) * 0.06;
      feather(c, x, y + r.off * shrink * 0.55, a, r.len * shrink, r.w * (0.8 + 0.3 * shrink), P, r.col, r.tip, k === 'spike' && r.off > 200 ? 'spike' : 'soft');
    }
  }

  // marginal coverts: a smooth band along the leading edge
  c.beginPath();
  c.moveTo(LE[0][0], LE[0][1]);
  c.bezierCurveTo(LE[1][0], LE[1][1], LE[2][0], LE[2][1], LE[3][0], LE[3][1]);
  c.quadraticCurveTo(1620, 260, 1560, 290);
  for (let i = 40; i >= 0; i--) {
    const [x, y] = lePoint(i / 40);
    c.lineTo(x - 6, y + 58 * (1 - 0.6 * (i / 40)));
  }
  c.closePath();
  const g = c.createLinearGradient(0, 0, 0, 140);
  g.addColorStop(0, P.hi);
  g.addColorStop(1, P.cov1);
  c.fillStyle = g;
  c.shadowColor = 'rgba(14,18,46,0.28)';
  c.shadowBlur = 16;
  c.shadowOffsetY = 8;
  c.fill();
  c.shadowColor = 'transparent';
  // tiny scale marks on the band
  c.strokeStyle = P.ink;
  c.globalAlpha = 0.25;
  c.lineWidth = 1.6;
  c.beginPath();
  for (let i = 2; i < 38; i++) {
    const [x, y] = lePoint(i / 40);
    const yy = y + 30 * (1 - 0.5 * (i / 40));
    c.moveTo(x - 14, yy);
    c.quadraticCurveTo(x, yy + 12, x + 14, yy);
  }
  c.stroke();
  c.globalAlpha = 1;

  // rim light, then the ink line on the leading edge
  c.beginPath();
  c.moveTo(LE[0][0], LE[0][1] + 7);
  c.bezierCurveTo(LE[1][0], LE[1][1] + 7, LE[2][0], LE[2][1] + 7, LE[3][0] - 4, LE[3][1] + 8);
  c.strokeStyle = P.rim;
  c.lineWidth = 16;
  c.globalAlpha = 0.9;
  c.stroke();
  c.globalAlpha = 1;
  c.beginPath();
  c.moveTo(LE[0][0], LE[0][1]);
  c.bezierCurveTo(LE[1][0], LE[1][1], LE[2][0], LE[2][1], LE[3][0], LE[3][1]);
  c.quadraticCurveTo(1620, 260, 1560, 290);
  c.strokeStyle = P.ink;
  c.lineWidth = 3.5;
  c.stroke();
  return cv;
}

/** Fan tail for fire and thunder, seen from above. The top of the canvas attaches to the body. */
export function paintTail(el: El): HTMLCanvasElement {
  seed = el === 'fire' ? 9 : 13;
  const P = F[el];
  const [cv, c] = canvas(1024, 1024);
  const N = 9;
  const order = Array.from({ length: N }, (_, i) => i).sort((a, b) => Math.abs(b - (N - 1) / 2) - Math.abs(a - (N - 1) / 2));
  for (const i of order) {
    const f = i / (N - 1) - 0.5;
    const a = Math.PI / 2 + f * (el === 'fire' ? 1.1 : 1.45);
    const len = (el === 'fire' ? 900 : 820) - Math.abs(f) * 330;
    feather(c, 512, 26, a, len, el === 'fire' ? 74 : 62, P, P.cov2, P.fTip, P.kind);
  }
  return cv;
}

/** Four cumulus clouds seen from above, in a 2×2 atlas. R = how lit, A = density. */
export function paintClouds(size = 1024): HTMLCanvasElement {
  seed = 101;
  const [cv, c] = canvas(size, size);
  const cell = size / 2;
  for (let v = 0; v < 4; v++) {
    const ox = (v % 2) * cell;
    const oy = Math.floor(v / 2) * cell;
    const cx = ox + cell / 2;
    const cy = oy + cell / 2;
    const puffs: [number, number, number][] = [];
    const n = 26 + Math.floor(rand() * 14);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * cell * 0.3;
      const r = cell * (0.07 + rand() * 0.11) * (1 - (d / (cell * 0.3)) * 0.45);
      puffs.push([cx + Math.cos(a) * d * 1.15, cy + Math.sin(a) * d * 0.8, r]);
    }
    c.save();
    c.beginPath();
    c.rect(ox, oy, cell, cell);
    c.clip();
    // body in shadow
    for (const [x, y, r] of puffs) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(60,60,60,1)');
      g.addColorStop(0.62, 'rgba(60,60,60,0.9)');
      g.addColorStop(1, 'rgba(60,60,60,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    // lit tops, offset toward the light (top-left), only where there is cloud
    c.globalCompositeOperation = 'source-atop';
    for (const [x, y, r] of puffs) {
      const lx = x - r * 0.28;
      const ly = y - r * 0.28;
      const g = c.createRadialGradient(lx, ly, 0, lx, ly, r * 0.85);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.55, 'rgba(235,235,235,0.75)');
      g.addColorStop(1, 'rgba(200,200,200,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(lx, ly, r * 0.85, 0, Math.PI * 2);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    c.restore();
  }
  return cv;
}

/** Soft round glow. */
export function paintGlow(size = 256): HTMLCanvasElement {
  const [cv, c] = canvas(size, size);
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return cv;
}

/** Tileable scalloped body feathers, used as a multiply map on the bodies and heads. */
export function paintScales(): HTMLCanvasElement {
  const [cv, c] = canvas(256, 256);
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 256, 256);
  const cols = 6;
  const rows = 6;
  const w = 256 / cols;
  const h = 256 / rows;
  for (let r = -1; r <= rows; r++)
    for (let i = -1; i <= cols; i++) {
      const x = i * w + (r % 2 ? w / 2 : 0);
      const y = r * h;
      const g = c.createLinearGradient(0, y, 0, y + h * 1.15);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.65, '#f3f3f6');
      g.addColorStop(1, '#c9cad8');
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + h * 0.5);
      c.quadraticCurveTo(x + w / 2, y + h * 1.25, x + w, y + h * 0.5);
      c.lineTo(x + w, y);
      c.closePath();
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = 'rgba(34,36,70,0.32)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, y + h * 0.5);
      c.quadraticCurveTo(x + w / 2, y + h * 1.25, x + w, y + h * 0.5);
      c.stroke();
    }
  return cv;
}
