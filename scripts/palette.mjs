// Swap the site palette in the source, reversibly.
//   node scripts/palette.mjs          apply "graphite + signal red"
//   node scripts/palette.mjs --undo   back to "warm paper + brick red"
// Only UI code is touched. Illustrated art (the street walker, the flight
// painters) keeps its own colours, so those folders are skipped.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MAP = [
  // hex, any case
  ['#F2ECE0', '#EDEDEA'], // paper
  ['#16140F', '#0E0E0F'], // ink
  ['#8A8275', '#80807C'], // muted ink
  ['#4A453C', '#4A4A47'], // body text on paper
  ['#C8372D', '#E82C20'], // red on paper
  ['#E0412F', '#FF3B2F'], // red on ink
  ['#A82C24', '#C4231A'], // red, pressed
  ['#FFF4EC', '#FFFFFF'], // text on red
  ['#FF8A7E', '#FF6B60'], // light red on ink
  ['#FAF7F0', '#F4F4F2'], // landing / header
  ['#F4F0E8', '#EDEDEA'], // cream text (dark mode)
  // rgb triplets inside rgba(...)
  ['242,236,224', '237,237,234'],
  ['242, 236, 224', '237, 237, 234'],
  ['22,20,15', '14,14,15'],
  ['22, 20, 15', '14, 14, 15'],
  ['224,65,47', '255,59,47'],
  ['224, 65, 47', '255, 59, 47'],
  ['200,55,45', '232,44,32'],
];

const undo = process.argv.includes('--undo');
const SKIP = [join('src', 'walker'), join('src', 'work', 'flight'), join('src', 'site', 'paintNight.ts')];
const files = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (SKIP.some((s) => p.startsWith(s))) continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|css)$/.test(n)) files.push(p);
  }
};
walk('src');

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let changed = 0;
let hits = 0;
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  let out = src;
  for (const [a, b] of MAP) {
    const [from, to] = undo ? [b, a] : [a, b];
    const re = new RegExp(esc(from), from.startsWith('#') ? 'gi' : 'g');
    out = out.replace(re, () => (hits++, to));
  }
  if (out !== src) {
    writeFileSync(f, out);
    changed++;
  }
}
console.log(`${undo ? 'undo' : 'apply'}: ${hits} colours in ${changed} files`);
