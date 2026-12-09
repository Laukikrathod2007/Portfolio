// Run a JS expression on a page in headless Chrome and print the result.
//   node scripts/probe.mjs /path "expression"        (desktop)
//   node scripts/probe.mjs /path "expression" --mobile
// The expression may be async. Needs the dev server on :3000.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import net from 'node:net';

const [route = '/', expr = 'document.title'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const mobile = process.argv.includes('--mobile');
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
const profile = mkdtempSync(join(tmpdir(), 'probe-'));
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
  if (wait.has(d.id)) {
    wait.get(d.id)(d);
    wait.delete(d.id);
  }
  if (d.method === 'Runtime.exceptionThrown') errs.push((d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).split('\n')[0]);
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').split('\n')[0]);
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile });
await send('Page.navigate', { url: 'http://localhost:3000' + route });
for (let i = 0; i < 60; i++) {
  await sleep(200);
  const r = await send('Runtime.evaluate', { expression: `document.readyState==='complete' && document.querySelectorAll('#root *').length>30`, returnByValue: true });
  if (r.result?.result?.value) break;
}
await sleep(1500);
const r = await send('Runtime.evaluate', { expression: `(async () => (${expr}))()`, awaitPromise: true, returnByValue: true });
const v = r.result?.result?.value;
console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 1) ?? r.result?.exceptionDetails?.exception?.description);
if (errs.length) console.log('errors:', [...new Set(errs)].join(' | '));
ws.close();
chrome.kill();
await sleep(400);
try {
  rmSync(profile, { recursive: true, force: true });
} catch {
  /* lock */
}
process.exit(0);
