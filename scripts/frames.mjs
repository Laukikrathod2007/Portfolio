// Shoot a scroll-driven scene frame by frame and lay the frames out on one contact sheet.
//   node scripts/frames.mjs "<selector>" [--design=flight] [--mobile] [--span=2.6] [--n=8] [--out=name]
// The selector is the scene (pinned or not). Frames run from just before it to the end of its pin.
// Writes .playwright-mcp/<out>-sheet.html plus one jpeg per frame. Needs the dev server on :3000.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

// never hang a terminal: give up after 2 minutes
setTimeout(() => {
  console.log('frames: timed out');
  process.exit(1);
}, 120000).unref();
const args = process.argv.slice(2);
const sel = args.find((a) => !a.startsWith('--')) || '.fly-in';
const opt = (k, d) => (args.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] ?? d;
const mobile = args.includes('--mobile');
const design = opt('design', 'flight');
const span = parseFloat(opt('span', mobile ? '2' : '2.6'));
const n = parseInt(opt('n', '8'), 10);
const out = opt('out', 'frames');
const [W, H] = mobile ? [390, 844] : [1366, 800];
const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = await new Promise((res) => {
  const s = net.createServer();
  s.listen(0, () => {
    const p = s.address().port;
    s.close(() => res(p));
  });
});
const profile = mkdtempSync(join(tmpdir(), 'frames-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(250);
  try {
    target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
  } catch {
    /* starting */
  }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const wait = new Map();
const errs = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (wait.has(d.id)) (wait.get(d.id)(d), wait.delete(d.id));
  if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description?.split('\n')[0]);
  if (d.method === 'Runtime.consoleAPICalled' && (d.params.type === 'error' || d.params.type === 'warning')) errs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').split('\n')[0]);
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: `(async () => (${e}))()`, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile });
await send('Page.navigate', { url: `http://localhost:3000/?design=${design}&lenis=off` });
for (let i = 0; i < 60; i++) {
  await sleep(200);
  if (await ev(`!!document.querySelector(${JSON.stringify(sel)})`)) break;
}
await sleep(3500);
const start = await ev(`(() => { const f = document.querySelector(${JSON.stringify(sel)}); return (f.closest('.pin-spacer') || f).getBoundingClientRect().top + scrollY; })()`);
const fr = Array.from({ length: n }, (_, k) => -0.12 + (k / (n - 1)) * 1.12);
mkdirSync('.playwright-mcp', { recursive: true });
const files = [];
// jump to just before the scene, so long pages don't crawl there frame by frame
let at = Math.max(0, start - span * H * 0.2);
await ev(`window.scrollTo(0, ${at})`);
await sleep(800);
for (const [k, f] of fr.entries()) {
  const y = start + f * span * H;
  for (let i = 1; i <= 8; i++) {
    await ev(`window.scrollTo(0, ${at + ((y - at) * i) / 8})`);
    await sleep(60);
  }
  at = y;
  await sleep(1500);
  console.log(`frame ${k}`);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 70 });
  const file = `${out}-${k}.jpeg`;
  writeFileSync(join('.playwright-mcp', file), Buffer.from(shot.result.data, 'base64'));
  files.push([file, f]);
}
const cols = mobile ? 4 : 2;
const cw = mobile ? 300 : 683;
writeFileSync(
  join('.playwright-mcp', `${out}-sheet.html`),
  `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${cols},${cw}px);gap:4px">${files
    .map(([f, p], i) => `<div style="position:relative"><img src="${f}?${Date.now()}" style="width:${cw}px;display:block"><b style="position:absolute;left:6px;top:6px;color:#fff;background:#C8372D;padding:2px 6px;font:11px monospace">${i} · ${p.toFixed(2)}</b></div>`)
    .join('')}</body>`
);
console.log(`sheet: .playwright-mcp/${out}-sheet.html (${files.length} frames, ${cols}×${cw}px)`);
if (errs.length) console.log('console:', [...new Set(errs)].slice(0, 6).join(' | '));
ws.close();
chrome.kill();
await sleep(400);
try {
  rmSync(profile, { recursive: true, force: true });
} catch {
  /* lock */
}
process.exit(0);
