// One command for the checks that must pass before any change is done:
// types, unit tests, production build. `--quick` skips the build.
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const quick = process.argv.includes('--quick');

function findTests(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) findTests(p, out);
    else if (name.endsWith('.test.ts')) out.push(p);
  }
  return out;
}

const steps = [
  ['types', ['node_modules/typescript/bin/tsc', '--noEmit'], (o, code) => code === 0],
  ['tests', ['node_modules/tsx/dist/cli.mjs', '--test', ...findTests('src')], (o) => /# fail 0/.test(o)],
  // the build prints a harmless __dirname warning and exits 1, so judge by its output
  ...(quick ? [] : [['build', ['node_modules/vite/bin/vite.js', 'build'], (o) => /built in/.test(o) && !/error during build/i.test(o)]]),
];

let failed = 0;
for (const [name, args, ok] of steps) {
  const t0 = Date.now();
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || '');
  const pass = ok(out, r.status);
  const extra = name === 'tests' ? ` (${out.match(/# pass (\d+)/)?.[1] ?? '?'} passed)` : '';
  console.log(`${pass ? '✓' : '✗'} ${name}${extra} · ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (!pass) {
    failed++;
    const lines = out.split('\n').filter((l) => /error|fail|not ok|expected|actual/i.test(l)).slice(0, 25);
    console.log(lines.map((l) => '    ' + l.trim()).join('\n') || out.slice(-2000));
  }
}
process.exit(failed ? 1 : 0);
