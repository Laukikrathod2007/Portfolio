// Open every route in headless Chrome and report console errors, crashes,
// sideways overflow and blank pages. Needs the dev server on :3000.
//   node scripts/smoke.mjs            desktop 1366×800
//   node scripts/smoke.mjs --mobile   phone 390×844
//   node scripts/smoke.mjs /arena /me only these routes
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

const BASE = process.env.BASE || 'http://localhost:3000';
const mobile = process.argv.includes('--mobile');
const only = process.argv.slice(2).filter((a) => a.startsWith('/'));
const ROUTES = only.length
  ? only
  : ['/', '/work', '/work/drillwise', '/work/byherside', '/journey', '/hackathons', '/arena', '/pitwall', '/japan', '/me', '/grimoire'];
const [W, H] = mobile ? [390, 844] : [1366, 800];

const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
if (!CHROME) throw new Error('Chrome not found. Set CHROME=path/to/chrome');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () =>
  new Promise((res) => {
    const s = net.createServer();
    s.listen(0, () => {
      const p = s.address().port;
      s.close(() => res(p));
    });
  });

try {
  await fetch(BASE, { signal: AbortSignal.timeout(5000) });
} catch {
  console.error(`✗ dev server not reachable at ${BASE}`);
  process.exit(2);
}

const port = await freePort();
const profile = mkdtempSync(join(tmpdir(), 'smoke-'));
// a real Chrome with a GPU stand-in, so three.js pages can render
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });

let target;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(250);
  try {
    target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
  } catch {
    /* not up yet */
  }
}
if (!target) {
  chrome.kill();
  console.error('✗ Chrome did not start');
  process.exit(2);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const wait = new Map();
let errs = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (wait.has(d.id)) {
    wait.get(d.id)(d);
    wait.delete(d.id);
  }
  if (d.method === 'Runtime.exceptionThrown') errs.push('exception: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).split('\n')[0]);
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push('console: ' + d.params.args.map((a) => a.value ?? a.description).join(' ').split('\n')[0].slice(0, 200));
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile });

let bad = 0;
console.log(`Smoke test · ${mobile ? 'phone' : 'desktop'} ${W}×${H} · ${ROUTES.length} routes\n`);
for (const r of ROUTES) {
  errs = [];
  const t0 = Date.now();
  await send('Page.navigate', { url: BASE + r });
  for (let i = 0; i < 60; i++) {
    await sleep(200);
    if (await ev(`document.readyState === 'complete' && document.querySelectorAll('#root *').length > 30`)) break;
  }
  await sleep(r === '/work' ? 5000 : 1500);
  // scroll through once so lazy sections mount
  await ev(`(async()=>{const h=document.documentElement.scrollHeight;for(let y=0;y<h;y+=innerHeight){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,60))}scrollTo({top:0,behavior:'instant'})})()`);
  await sleep(400);
  const s = await ev(`JSON.stringify({title: document.title, nodes: document.querySelectorAll('#root *').length, overflow: document.documentElement.scrollWidth - innerWidth, h1: (document.querySelector('h1')?.innerText || '').replace(/\\s+/g,' ').slice(0,50)})`);
  const info = JSON.parse(s || '{}');
  const problems = [...new Set(errs)];
  if (info.overflow > 1) problems.push(`sideways overflow ${info.overflow}px`);
  if (!info.nodes || info.nodes < 30) problems.push('page looks blank');
  const ok = problems.length === 0;
  if (!ok) bad++;
  console.log(`${ok ? '✓' : '✗'} ${r.padEnd(18)} ${((Date.now() - t0) / 1000).toFixed(1)}s  ${info.title || ''}`);
  for (const p of problems) console.log(`    ${p}`);
}

ws.close();
chrome.kill();
await sleep(500);
try {
  rmSync(profile, { recursive: true, force: true });
} catch {
  /* Chrome may still hold a lock for a moment */
}
console.log(`\n${bad ? `✗ ${bad} route(s) with problems` : '✓ all routes clean'}`);
process.exit(bad ? 1 : 0);
