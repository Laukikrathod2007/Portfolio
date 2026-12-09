// Recolour the live page in the browser to preview a palette, without touching
// the source. Used from Playwright: `const m = await import('/scripts/palette-preview.js'); m.apply(m.PALETTES.klein)`.
// It maps the site's colour roles (paper, ink, red, muted...) to new values and
// keeps each colour's alpha. Illustrated art keeps its own colours.

const ROLES = {
  paper: [237, 237, 234],
  light: [244, 244, 242],
  ink: [14, 14, 15],
  red: [232, 44, 32],
  redInk: [255, 59, 47],
  redPressed: [196, 35, 26],
  redLight: [255, 107, 96],
  muted: [128, 128, 124],
  body: [74, 74, 71],
};

export const PALETTES = {
  signal: { name: 'Signal white', paper: '#FFFFFF', light: '#FFFFFF', ink: '#050505', red: '#FF2A12', redInk: '#FF4A2E', redPressed: '#D91C08', redLight: '#FF7A66', muted: '#6B6B6B', body: '#262626', grain: false },
  klein: { name: 'Klein blue', paper: '#F7F7F4', light: '#FFFFFF', ink: '#07071A', red: '#1F2BFF', redInk: '#5B66FF', redPressed: '#1520D6', redLight: '#8C94FF', muted: '#6B6B78', body: '#2A2A38', grain: false },
  tangerine: { name: 'Tangerine', paper: '#FFF9F2', light: '#FFFFFF', ink: '#120C08', red: '#FF4F0F', redInk: '#FF6A2B', redPressed: '#DB3E00', redLight: '#FF9A6B', muted: '#7A6F66', body: '#33291F', grain: false },
  magenta: { name: 'Hot magenta', paper: '#FFFFFF', light: '#FFFFFF', ink: '#0B0710', red: '#F0145A', redInk: '#FF3D7A', redPressed: '#C70A45', redLight: '#FF7AA3', muted: '#6E6A72', body: '#2A2530', grain: false },
};

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const near = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 6;

function mapColor(str, pal) {
  return str.replace(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/g, (m, r, g, b, a) => {
    const c = [+r, +g, +b];
    for (const [role, v] of Object.entries(ROLES)) {
      if (near(c, v) && pal[role]) {
        const [R, G, B] = hex(pal[role]);
        return a !== undefined ? `rgba(${R}, ${G}, ${B}, ${a})` : `rgb(${R}, ${G}, ${B})`;
      }
    }
    return m;
  });
}

const PROPS = ['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'outline-color', 'fill', 'stroke', 'text-decoration-color', 'box-shadow', 'background-image'];

export function apply(pal) {
  reset();
  const skip = (el) => el.closest('canvas, [data-art], .street, #street');
  const all = [document.documentElement, document.body, ...document.querySelectorAll('body *')];
  const writes = [];
  for (const el of all) {
    if (skip(el)) continue;
    const cs = getComputedStyle(el);
    for (const p of PROPS) {
      const v = cs.getPropertyValue(p);
      if (!v || v === 'none') continue;
      if (p === 'background-image' && !/gradient/.test(v)) {
        if (pal.grain === false && /svg|data:image/.test(v) && /paper|ink/.test(el.className?.baseVal ?? el.className ?? '')) writes.push([el, p, 'none']);
        continue;
      }
      const n = mapColor(v, pal);
      if (n !== v) writes.push([el, p, n]);
    }
  }
  const undo = [];
  for (const [el, p, v] of writes) {
    undo.push([el, p, el.style.getPropertyValue(p), el.style.getPropertyPriority(p)]);
    el.style.setProperty(p, v, 'important');
  }
  window.__palUndo = undo;
  return writes.length;
}

/** Put every colour back the way the page had it. */
export function reset() {
  for (const [el, p, v, pr] of window.__palUndo ?? []) {
    if (v) el.style.setProperty(p, v, pr);
    else el.style.removeProperty(p);
  }
  window.__palUndo = [];
}
