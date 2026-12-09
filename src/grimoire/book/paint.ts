// Canvas painters for the 3D grimoire. Everything is typeset in code from
// story.ts: no image files, no copyrighted art. The cover sigil is an
// original mark (a dial with nine chapter ticks around an LR monogram).

import { SPREADS, type Act, type Block } from '../story';

export const PW = 1000;
export const PH = 1400;

const INK = '#0E0E0F';
const RED = '#E82C20';
const MUTED = '#6B6B66';
const BODY_MUTED = '#55554F';
const PAPER = '#ECECE8';

const DISPLAY = '"Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif';
const SANS = '"DM Sans", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';
const JP = '"Noto Serif JP", "Yu Mincho", serif';

export interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  act: Act;
}

type Ctx = CanvasRenderingContext2D;

const canvas = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

const ls = (ctx: Ctx, px: number) => {
  (ctx as Ctx & { letterSpacing?: string }).letterSpacing = `${px}px`;
};

/** Greedy word wrap that respects the current font and letter spacing. */
function wrap(ctx: Ctx, text: string, max: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      if (!word) continue;
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > max && line) {
        out.push(line);
        line = word;
      } else line = test;
    }
    out.push(line);
  }
  return out;
}

let noiseTile: HTMLCanvasElement | null = null;
function noise() {
  if (noiseTile) return noiseTile;
  const c = canvas(256, 256);
  const x = c.getContext('2d')!;
  const d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  noiseTile = c;
  return c;
}

/* ------------------------------------------------------------------ */
/* The sigil: an original mark drawn in one colour                     */
/* ------------------------------------------------------------------ */

export function drawSigil(ctx: Ctx, cx: number, cy: number, r: number, color: string, ringText = 'LAUKIK KISHOR RATHOD · PUNE · AUG 2024 · ') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'butt';

  const circle = (rr: number, w: number) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  };
  circle(r, r * 0.014);
  circle(r * 0.955, r * 0.006);

  // 72 ticks; every 8th is long: nine chapters
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2 - Math.PI / 2;
    const long = i % 8 === 0;
    const r0 = long ? r * 0.86 : r * 0.92;
    ctx.lineWidth = long ? r * 0.012 : r * 0.005;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r * 0.955, Math.sin(a) * r * 0.955);
    ctx.stroke();
  }

  // text running round the ring
  const fs = Math.max(8, r * 0.068);
  ctx.font = `600 ${fs}px ${MONO}`;
  ls(ctx, 0);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const rt = r * 0.78;
  const chars = [...ringText];
  const step = (Math.PI * 2) / chars.length;
  chars.forEach((ch, i) => {
    const a = i * step - Math.PI / 2;
    ctx.save();
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(ch, 0, -rt);
    ctx.restore();
  });
  circle(r * 0.7, r * 0.006);

  // two squares make an eight-point star
  ctx.lineWidth = r * 0.009;
  const sq = r * 0.47;
  for (const rot of [0, Math.PI / 4]) {
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeRect(-sq, -sq, sq * 2, sq * 2);
    ctx.restore();
  }
  circle(r * 0.42, r * 0.006);

  // nine dots, one per chapter
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7, r * 0.018, 0, Math.PI * 2);
    ctx.fill();
  }

  // monogram
  ctx.font = `800 ${r * 0.44}px ${DISPLAY}`;
  ls(ctx, -r * 0.02);
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText('LR');
  ctx.fillText('LR', 0, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  ctx.lineWidth = r * 0.01;
  ctx.beginPath();
  ctx.moveTo(-r * 0.3, r * 0.27);
  ctx.lineTo(r * 0.3, r * 0.27);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Pages                                                               */
/* ------------------------------------------------------------------ */

const pageCanvas = (scale: number) => {
  const c = canvas(Math.round(PW * scale), Math.round(PH * scale));
  const ctx = c.getContext('2d')!;
  ctx.scale(scale, scale);
  return { c, ctx };
};

function paper(ctx: Ctx, side: 'L' | 'R') {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, PW, PH);
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = ctx.createPattern(noise(), 'repeat')!;
  ctx.fillRect(0, 0, PW, PH);
  ctx.restore();
  // gutter shadow on the spine side, a faint darkening at the outer edge
  const spineX = side === 'L' ? PW : 0;
  const g = ctx.createLinearGradient(spineX, 0, side === 'L' ? PW - 150 : 150, 0);
  g.addColorStop(0, 'rgba(14,14,15,0.20)');
  g.addColorStop(0.35, 'rgba(14,14,15,0.06)');
  g.addColorStop(1, 'rgba(14,14,15,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PW, PH);
  const o = ctx.createLinearGradient(side === 'L' ? 0 : PW, 0, side === 'L' ? 40 : PW - 40, 0);
  o.addColorStop(0, 'rgba(14,14,15,0.06)');
  o.addColorStop(1, 'rgba(14,14,15,0)');
  ctx.fillStyle = o;
  ctx.fillRect(0, 0, PW, PH);
}

const M = { outer: 92, inner: 118, top: 150, bottom: 140 };

/** Paint one page of a spread. Returns the canvas and its clickable areas. */
export function paintPage(spread: number, side: 'L' | 'R', scale = 1): { canvas: HTMLCanvasElement; hits: Hit[] } {
  const sp = SPREADS[spread];
  const { c, ctx } = pageCanvas(scale);
  paper(ctx, side);
  const hits: Hit[] = [];
  const x0 = side === 'L' ? M.outer : M.inner;
  const cw = PW - M.outer - M.inner;
  const outerX = side === 'L' ? M.outer : PW - M.outer;

  // running head and folio
  ctx.font = `500 22px ${MONO}`;
  ls(ctx, 3);
  ctx.fillStyle = MUTED;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = side === 'L' ? 'left' : 'right';
  ctx.fillText(side === 'L' ? 'LAUKIK RATHOD · GRIMOIRE' : (sp.num ? `${sp.num} · ${sp.title}` : 'CONTENTS').toUpperCase(), outerX, 84);
  ctx.fillText(`P. ${String(spread * 2 + (side === 'R' ? 1 : 0)).padStart(2, '0')}`, outerX, PH - 70);
  ctx.textAlign = 'left';
  // a red registration tick at the outer top corner
  ctx.fillStyle = RED;
  ctx.fillRect(side === 'L' ? M.outer : PW - M.outer - 26, 100, 26, 3);

  const blocks = side === 'L' ? sp.left : sp.right;
  const spell = blocks.find((b): b is Extract<Block, { t: 'spell' }> => b.t === 'spell');
  let spellTop = PH - M.bottom;
  if (spell) {
    ctx.font = `700 34px ${DISPLAY}`;
    ls(ctx, -0.6);
    const lines = wrap(ctx, spell.s, cw - 56);
    const h = 26 + 18 + 22 + lines.length * 40 + 24;
    spellTop = PH - M.bottom - h;
    ctx.strokeStyle = RED;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x0, spellTop, cw, h);
    ctx.font = `600 21px ${MONO}`;
    ls(ctx, 2.6);
    ctx.fillStyle = RED;
    ctx.fillText('SPELL LEARNED · 習得', x0 + 28, spellTop + 26 + 14);
    ctx.font = `700 34px ${DISPLAY}`;
    ls(ctx, -0.6);
    ctx.fillStyle = INK;
    lines.forEach((l, i) => ctx.fillText(l, x0 + 28, spellTop + 26 + 18 + 22 + 30 + i * 40));
    spellTop -= 28;
  }

  let y = M.top;
  const hair = (yy: number, a = 0.16) => {
    ctx.fillStyle = `rgba(14,14,15,${a})`;
    ctx.fillRect(x0, yy, cw, 1.4);
  };

  for (const b of blocks) {
    switch (b.t) {
      case 'space':
        y += b.h;
        break;
      case 'numeral': {
        let fs = 300;
        ctx.font = `800 ${fs}px ${DISPLAY}`;
        ls(ctx, -8);
        while (ctx.measureText(b.s).width > cw && fs > 120) {
          fs -= 10;
          ctx.font = `800 ${fs}px ${DISPLAY}`;
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        y += fs * 0.74;
        ctx.strokeText(b.s, x0 - 6, y);
        y += 46;
        break;
      }
      case 'kicker':
        ctx.font = `600 24px ${MONO}`;
        ls(ctx, 4);
        ctx.fillStyle = b.muted ? MUTED : RED;
        y += 20;
        ctx.fillText(b.s, x0, y);
        y += 26;
        break;
      case 'title': {
        const fs = b.size ?? 88;
        ctx.font = `800 ${fs}px ${DISPLAY}`;
        ls(ctx, -fs * 0.04);
        ctx.fillStyle = INK;
        const lines = wrap(ctx, b.s, cw);
        for (const l of lines) {
          y += fs * 0.96;
          ctx.fillText(l, x0 - 3, y);
        }
        y += 26;
        break;
      }
      case 'jp':
        ctx.font = `700 42px ${JP}`;
        ls(ctx, 4);
        ctx.fillStyle = MUTED;
        y += 44;
        ctx.fillText(b.s, x0, y);
        y += 26;
        break;
      case 'meta': {
        ctx.font = `500 22px ${MONO}`;
        ls(ctx, 3);
        ctx.fillStyle = MUTED;
        for (const l of wrap(ctx, b.s, cw)) {
          y += 31;
          ctx.fillText(l, x0, y);
        }
        y += 24;
        break;
      }
      case 'text': {
        const fs = Math.round((b.size ?? 31) * 1.1);
        ctx.font = `400 ${fs}px ${SANS}`;
        ls(ctx, 0);
        ctx.fillStyle = b.muted ? BODY_MUTED : INK;
        for (const l of wrap(ctx, b.s, cw)) {
          y += fs * 1.48;
          ctx.fillText(l, x0, y);
        }
        y += 24;
        break;
      }
      case 'quote': {
        ctx.font = `700 50px ${DISPLAY}`;
        ls(ctx, -1.6);
        ctx.fillStyle = INK;
        const top = y;
        for (const l of wrap(ctx, b.s, cw - 34)) {
          y += 56;
          ctx.fillText(l, x0 + 34, y);
        }
        ctx.fillStyle = RED;
        ctx.fillRect(x0, top + 8, 6, y - top + 6);
        y += 40;
        break;
      }
      case 'stats': {
        hair(y);
        y += 22;
        const n = b.items.length;
        const colW = cw / n;
        let maxH = 0;
        b.items.forEach((it, i) => {
          const cx = x0 + i * colW;
          let fs = 92;
          ctx.font = `800 ${fs}px ${DISPLAY}`;
          ls(ctx, -3);
          while (ctx.measureText(it.v).width > colW - 24 && fs > 44) {
            fs -= 4;
            ctx.font = `800 ${fs}px ${DISPLAY}`;
          }
          ctx.fillStyle = i === 0 ? RED : INK;
          ctx.fillText(it.v, cx - 2, y + 82);
          ctx.font = `500 21px ${MONO}`;
          ls(ctx, 2);
          ctx.fillStyle = MUTED;
          const lines = wrap(ctx, it.l.toUpperCase(), colW - 24);
          lines.forEach((l, j) => ctx.fillText(l, cx, y + 82 + 38 + j * 27));
          maxH = Math.max(maxH, 82 + 38 + (lines.length - 1) * 27);
        });
        y += maxH + 40;
        break;
      }
      case 'rows': {
        const dense = b.items.length > 9;
        for (const it of b.items) {
          hair(y, 0.14);
          const top = y;
          y += dense ? 44 : 50;
          ctx.font = `600 ${dense ? 28 : 32}px ${SANS}`;
          ls(ctx, 0);
          ctx.fillStyle = INK;
          ctx.fillText(it.a, x0, y);
          const right = x0 + cw - (it.act ? 40 : 0);
          if (it.b) {
            ctx.font = `600 20px ${MONO}`;
            ls(ctx, 1.6);
            ctx.textAlign = 'right';
            ctx.fillStyle = /WINNER|LIVE/.test(it.b) ? RED : MUTED;
            ctx.fillText(it.b, right, y - 4);
            ctx.textAlign = 'left';
          }
          if (it.act) {
            ctx.font = `600 26px ${SANS}`;
            ctx.fillStyle = RED;
            ctx.textAlign = 'right';
            ctx.fillText('→', x0 + cw, y - 1);
            ctx.textAlign = 'left';
          }
          if (it.sub) {
            ctx.font = `400 26px ${SANS}`;
            ls(ctx, 0);
            ctx.fillStyle = BODY_MUTED;
            for (const l of wrap(ctx, it.sub, cw - 60)) {
              y += 35;
              ctx.fillText(l, x0, y);
            }
          }
          y += dense ? 16 : 22;
          if (it.act) hits.push({ x: x0 - 10, y: top, w: cw + 20, h: y - top, act: it.act });
        }
        hair(y, 0.14);
        y += 24;
        break;
      }
      case 'link': {
        ctx.font = `600 23px ${MONO}`;
        ls(ctx, 3);
        ctx.fillStyle = RED;
        const ext = b.act.k === 'href' && !b.act.href.startsWith('/');
        const s = `${b.label.toUpperCase()} ${ext ? '↗' : '→'}`;
        const w = Math.min(cw, ctx.measureText(s).width);
        y += 34;
        ctx.fillText(s, x0, y, cw);
        ctx.fillRect(x0, y + 10, w, 2);
        hits.push({ x: x0 - 12, y: y - 34, w: w + 24, h: 56, act: b.act });
        y += 26;
        break;
      }
      case 'note': {
        ctx.font = `500 21px ${MONO}`;
        ls(ctx, 2);
        ctx.fillStyle = MUTED;
        y += 8;
        for (const l of wrap(ctx, b.s, cw)) {
          y += 30;
          ctx.fillText(l, x0, y);
        }
        y += 18;
        break;
      }
      case 'rule':
        y += 8;
        hair(y);
        y += 30;
        break;
      case 'sigil':
        drawSigil(ctx, x0 + cw / 2, y + b.r, b.r, INK);
        y += b.r * 2;
        break;
      case 'spell':
        break;
    }
  }
  if (import.meta.env.DEV && y > spellTop + 20) console.warn(`grimoire: page ${spread}${side} overflows by ${Math.round(y - spellTop)}px`);
  // pages are painted at `scale`; hits are in page units
  return { canvas: c, hits };
}

/* ------------------------------------------------------------------ */
/* Cover, leather, page edges                                          */
/* ------------------------------------------------------------------ */

const CW = 1024;
const CH = 1434;

function grain(ctx: Ctx, w: number, h: number, base: number, amp: number) {
  // soft pebbles: a small random field scaled up, plus fine per-pixel grain
  const s = canvas(Math.round(w / 5), Math.round(h / 5));
  const sx = s.getContext('2d')!;
  const d = sx.createImageData(s.width, s.height);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = base + (Math.random() - 0.5) * amp * 2;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  sx.putImageData(d, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(s, 0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(noise(), 'repeat')!;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** The foil-stamped artwork of the front cover, in one colour. */
function coverArt(ctx: Ctx, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(58, 58, CW - 116, CH - 116);
  ctx.lineWidth = 1.4;
  ctx.strokeRect(76, 76, CW - 152, CH - 152);
  // corner squares and ticks
  for (const [x, y] of [[76, 76], [CW - 76, 76], [76, CH - 76], [CW - 76, CH - 76]]) {
    ctx.fillRect(x - 9, y - 9, 18, 18);
  }
  for (const y of [400, CH - 400]) {
    ctx.fillRect(58, y, 40, 2);
    ctx.fillRect(CW - 98, y, 40, 2);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 46px ${MONO}`;
  ls(ctx, 24);
  ctx.fillText('GRIMOIRE', CW / 2 + 12, 236);
  ctx.font = `700 60px ${JP}`;
  ls(ctx, 18);
  ctx.fillText('魔導書', CW / 2 + 9, 328);
  ctx.fillRect(CW / 2 - 60, 368, 120, 2);

  drawSigil(ctx, CW / 2, 770, 280, color);

  ctx.fillRect(CW / 2 - 60, 1132, 120, 2);
  ctx.font = `600 28px ${MONO}`;
  ls(ctx, 9);
  ctx.fillText('LAUKIK KISHOR RATHOD', CW / 2 + 4, 1200);
  ctx.font = `500 20px ${MONO}`;
  ls(ctx, 8);
  ctx.fillText('VOL. I · PUNE · 2024 —', CW / 2 + 4, 1250);
  ctx.font = `700 34px ${JP}`;
  ls(ctx, 10);
  ctx.fillText('ラウキック', CW / 2 + 5, 1310);
  ctx.restore();
}

export function paintCover() {
  const color = canvas(CW, CH);
  const c = color.getContext('2d')!;
  grain(c, CW, CH, 22, 6);
  coverArt(c, '#C42419');

  const emissive = canvas(CW, CH);
  const e = emissive.getContext('2d')!;
  e.fillStyle = '#000';
  e.fillRect(0, 0, CW, CH);
  coverArt(e, '#FF3B2F');

  const bump = canvas(CW, CH);
  const b = bump.getContext('2d')!;
  grain(b, CW, CH, 150, 40);
  coverArt(b, '#3a3a3a');

  // roughness in green, metalness in blue (three.js reads those channels)
  const rm = canvas(CW, CH);
  const r = rm.getContext('2d')!;
  r.fillStyle = 'rgb(0,170,0)';
  r.fillRect(0, 0, CW, CH);
  coverArt(r, 'rgb(0,70,255)');
  return { color, emissive, bump, rm };
}

export function paintLeather() {
  const color = canvas(512, 512);
  grain(color.getContext('2d')!, 512, 512, 22, 6);
  const bump = canvas(512, 512);
  grain(bump.getContext('2d')!, 512, 512, 150, 40);
  return { color, bump };
}

/** Red sprayed page edges with fine page lines. `vertical` lines run along v. */
export function paintEdge(vertical: boolean) {
  const c = canvas(vertical ? 512 : 16, vertical ? 16 : 512);
  const x = c.getContext('2d')!;
  x.fillStyle = '#B01E16';
  x.fillRect(0, 0, c.width, c.height);
  const n = 140;
  for (let i = 0; i < n; i++) {
    x.fillStyle = `rgba(0,0,0,${0.12 + Math.random() * 0.22})`;
    const t = (i / n) * 512;
    if (vertical) x.fillRect(t, 0, 1.2, c.height);
    else x.fillRect(0, t, c.width, 1.2);
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* The HUD ring behind the book                                         */
/* ------------------------------------------------------------------ */

export const RING_PX = 2048;
export const RING_LABEL_R = 880;

export function paintRing(labels: string[]) {
  const c = canvas(RING_PX, RING_PX);
  const x = c.getContext('2d')!;
  const R = RING_PX / 2;
  x.translate(R, R);
  x.strokeStyle = '#EDEDEA';
  x.fillStyle = '#EDEDEA';
  const ring = (r: number, w: number, a: number, dash?: number[]) => {
    x.globalAlpha = a;
    x.lineWidth = w;
    x.setLineDash(dash ?? []);
    x.beginPath();
    x.arc(0, 0, r, 0, Math.PI * 2);
    x.stroke();
  };
  ring(1000, 2, 0.5);
  ring(968, 1, 0.3);
  ring(800, 1, 0.22, [4, 10]);
  ring(640, 1, 0.12);
  x.setLineDash([]);
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2 - Math.PI / 2;
    const long = i % (180 / labels.length) === 0;
    x.globalAlpha = long ? 0.7 : 0.3;
    x.lineWidth = long ? 2.4 : 1.2;
    const r0 = long ? 920 : 948;
    x.beginPath();
    x.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    x.lineTo(Math.cos(a) * 968, Math.sin(a) * 968);
    x.stroke();
  }
  x.font = `500 30px ${MONO}`;
  ls(x, 8);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.globalAlpha = 0.62;
  labels.forEach((l, i) => {
    const a = (i / labels.length) * Math.PI * 2;
    x.save();
    x.rotate(a);
    x.fillText(l, 0, -RING_LABEL_R);
    x.restore();
  });
  return c;
}

export function paintDot() {
  const c = canvas(64, 64);
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return c;
}

/** The spine: leather with the title stamped down its length. */
export function paintSpine() {
  const w = 160;
  const h = CH;
  const art = (ctx: Ctx, color: string) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(18, 90, w - 36, 3);
    ctx.fillRect(18, h - 93, w - 36, 3);
    ctx.translate(w / 2, h / 2);
    ctx.rotate(Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 40px ${MONO}`;
    ls(ctx, 16);
    ctx.fillText('GRIMOIRE · LAUKIK RATHOD', 0, 0);
    ctx.restore();
  };
  const color = canvas(w, h);
  const c = color.getContext('2d')!;
  grain(c, w, h, 22, 6);
  art(c, '#C42419');
  const emissive = canvas(w, h);
  const e = emissive.getContext('2d')!;
  e.fillStyle = '#000';
  e.fillRect(0, 0, w, h);
  art(e, '#FF3B2F');
  return { color, emissive };
}
