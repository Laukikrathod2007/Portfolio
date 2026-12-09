// Make raw 3D models web-ready for the flight.
//   1. Put raw exports in models-raw/ named ice.glb, fire.glb, thunder.glb, rider.glb
//      (from V2FUN, Meshy, Tripo: pick GLB in their export menu).
//   2. node scripts/models.mjs              optimise every file in models-raw/
//      node scripts/models.mjs fire.glb     just one
//   3. The result lands in public/models/ and the flight picks it up on reload.
//
// What it does: weld + simplify to ~40k triangles, resize textures to 1024 px
// as WebP, compress geometry with meshopt. A 25 MB generator export usually
// ends up around 1–3 MB.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RAW = 'models-raw';
const OUT = 'public/models';
const TARGET_TRIS = 40_000;

if (!existsSync(RAW)) {
  mkdirSync(RAW);
  console.log(`Created ${RAW}/. Put your .glb exports there (ice.glb, fire.glb, thunder.glb, rider.glb) and run this again.`);
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });
const only = process.argv[2];
const files = readdirSync(RAW).filter((f) => f.endsWith('.glb') && (!only || f === only));
if (!files.length) {
  console.log(`No .glb files in ${RAW}/.`);
  process.exit(0);
}

// gltf-transform is fetched on demand, so it isn't a dependency of the site
const cli = (args) => spawnSync('npx', ['-y', '@gltf-transform/cli@4', ...args], { encoding: 'utf8', shell: true, maxBuffer: 64 * 1024 * 1024 });
const mb = (p) => (statSync(p).size / 1048576).toFixed(1) + ' MB';

/** Triangles, animation names and texture count, read with the library itself. */
async function stats(path) {
  const { NodeIO } = await import('@gltf-transform/core');
  const { EXTMeshoptCompression, KHRMeshQuantization, KHRDracoMeshCompression, EXTTextureWebP } = await import('@gltf-transform/extensions').catch(() => ({}));
  const io = new NodeIO();
  const exts = [EXTMeshoptCompression, KHRMeshQuantization, KHRDracoMeshCompression, EXTTextureWebP].filter(Boolean);
  if (exts.length) io.registerExtensions(exts);
  try {
    const { MeshoptDecoder } = await import('meshoptimizer');
    await MeshoptDecoder.ready;
    io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  } catch {
    /* meshopt files can't be read without it; counts become unknown */
  }
  try {
    const doc = await io.read(path);
    const root = doc.getRoot();
    let tris = 0;
    for (const mesh of root.listMeshes())
      for (const p of mesh.listPrimitives()) {
        const idx = p.getIndices();
        tris += (idx ? idx.getCount() : p.getAttribute('POSITION')?.getCount() ?? 0) / 3;
      }
    return { tris: Math.round(tris), anims: root.listAnimations().map((a) => a.getName() || 'unnamed'), textures: root.listTextures().length };
  } catch {
    return null;
  }
}

let ok = true;
try {
  await import('@gltf-transform/core');
} catch {
  ok = false;
}
if (!ok) {
  console.log('Installing the model tools (one time, not added to the site)…');
  spawnSync('npm', ['install', '--no-save', '--legacy-peer-deps', '@gltf-transform/core@4', '@gltf-transform/extensions@4', 'meshoptimizer'], { stdio: 'inherit', shell: true });
}

for (const f of files) {
  const src = join(RAW, f);
  const dst = join(OUT, f);
  const before = await stats(src);
  // keep the fraction of vertices that lands near the target; never upscale
  const ratio = before?.tris ? Math.min(1, Math.max(0.02, TARGET_TRIS / before.tris)) : 0.15;
  console.log(`\n${f}: ${mb(src)}${before ? `, ${before.tris.toLocaleString()} triangles, ${before.textures} texture(s)` : ''} → keeping ${(ratio * 100).toFixed(1)}%`);
  const r = cli([
    'optimize', src, dst,
    '--compress', 'meshopt',
    '--simplify', ratio < 1 ? 'true' : 'false', '--simplify-ratio', String(ratio), '--simplify-error', '0.002',
    '--texture-compress', 'webp', '--texture-size', '1024',
  ]);
  if (r.status !== 0) {
    console.log('  ✗ ' + (r.stderr || r.stdout).split('\n').filter(Boolean).slice(-8).join('\n    '));
    continue;
  }
  const after = await stats(dst);
  const anim = after?.anims.length ? `animations: ${after.anims.join(', ')}` : 'no animation (it will glide without flapping; add one with V2FUN’s Animation tab)';
  console.log(`  ✓ ${dst}: ${mb(dst)}${after ? `, ${after.tris.toLocaleString()} triangles` : ''}, ${anim}`);
}
console.log('\nReload /work to see them.');
