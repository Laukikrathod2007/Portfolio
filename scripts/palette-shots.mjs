// Shoot the main page in several palettes at the same spots and put them on one
// contact sheet. Source files are not changed: colours are swapped in the browser
// by scripts/palette-preview.js. Needs the dev server on :3000.
//   node scripts/palette-shots.mjs [--ids=top,origin,work]
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import net from 'node:net';

const BASE = process.env.BASE || 'http://localhost:3000';
const OUT = resolve('.playwright-mcp/palettes');
mkdirSync(OUT, { recursive: true });
const ids = (process.argv.find((a) => a.startsWith('--ids='))?.slice(6) || 'top,origin,hackathons,work').split(',');
const PALS = ['current', 'signal', 'tangerine', 'klein', 'magenta'];
const [W, H] = [1440, 900];

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find((p) => p && existsSync(p));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });

const port = await freePort();
const profile = mkdtempSync(join(tmpdir(), 'pal-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(250);
  try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* starting */ }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const wait = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });

// one visit per spot; palettes are swapped in place, so every palette sees the same frame
for (const spot of ids) {
  await send('Page.navigate', { url: `${BASE}/?lenis=off` });
  for (let i = 0; i < 60; i++) { await sleep(200); if (await ev(`document.readyState==='complete' && document.querySelectorAll('#root *').length > 30`)) break; }
  await sleep(3500);
  // walk down so scroll-driven sections settle like a real visit
  await ev(`(async()=>{const el=document.getElementById('${spot}');const y=el?el.getBoundingClientRect().top+scrollY:0;for(let p=0;p<=y;p+=600){scrollTo({top:p,behavior:'instant'});await new Promise(r=>setTimeout(r,25))}scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,1500))})()`);
  await ev(`import('/scripts/palette-preview.js').then(m=>{window.__pal=m})`);
  for (const pal of PALS) {
    await ev(pal === 'current' ? `window.__pal.reset()` : `window.__pal.apply(window.__pal.PALETTES['${pal}'])`);
    await sleep(250);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    writeFileSync(join(OUT, `${pal}-${spot}.jpg`), Buffer.from(shot.result.data, 'base64'));
    console.log('✓', pal, spot);
  }
}

const cols = ids.length;
const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#111;color:#ddd;font:14px system-ui}h2{margin:18px 16px 6px;font-weight:600}.row{display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;padding:0 16px}img{width:100%;display:block;border-radius:4px}</style>${PALS.map((p) => `<h2>${p}</h2><div class="row">${ids.map((s) => `<img src="${p}-${s}.jpg">`).join('')}</div>`).join('')}`;
writeFileSync(join(OUT, 'sheet.html'), html);
await send('Emulation.setDeviceMetricsOverride', { width: 1800, height: 1500, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'file:///' + join(OUT, 'sheet.html').replace(/\\/g, '/') });
await sleep(1500);
const sheet = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85, captureBeyondViewport: true });
writeFileSync(join(OUT, 'sheet.jpg'), Buffer.from(sheet.result.data, 'base64'));
console.log('sheet →', join(OUT, 'sheet.jpg'));
ws.close();
chrome.kill();
await sleep(400);
try { rmSync(profile, { recursive: true, force: true }); } catch { /* locked */ }
