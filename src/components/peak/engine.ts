import * as THREE from 'three';

/* The hero peak: one snow-capped mountain rendered in real 3D. The terrain is
   made from noise in the browser, so there is no image to download and no
   borrowed art. It turns a little toward the pointer and rests otherwise. */

function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
function noise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function ridged(x: number, y: number) {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  let prev = 1;
  for (let o = 0; o < 6; o++) {
    const n = 1 - Math.abs(noise(x * f, y * f) * 2 - 1);
    const r = n * n * prev;
    sum += r * amp;
    prev = n;
    f *= 2.03;
    amp *= 0.5;
  }
  return sum;
}
const smooth = (a: number, b: number, t: number) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

export interface Peak {
  destroy: () => void;
}

export function mountPeak(canvas: HTMLCanvasElement, opts: { reduced: boolean; onReady: () => void }): Peak | null {
  let r: THREE.WebGLRenderer;
  try {
    // the picture is still most of the time, so keep the last frame on screen
    r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: true });
  } catch {
    return null;
  }
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping;
  r.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  // a low camera looking up makes the peak feel tall
  const CAM_Y = 2.3;
  const LOOK_Y = 4.2;
  cam.position.set(0, CAM_Y, 14.5);
  cam.lookAt(0, LOOK_Y, 0);

  /* Terrain: a horn-shaped peak. Three ridge arms run down from the summit,
     the faces between them are carved by warped ridged noise at two scales,
     and a fine third scale gives the rock its crisp texture. */
  const N = 360;
  const geo = new THREE.PlaneGeometry(15, 15, N, N);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const H = 5.7;
  const hs = new Float32Array(pos.count);
  const streaks = new Float32Array(pos.count);
  const tx = -0.2;
  const tz = 0.2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const dx = x - tx;
    const dz = z - tz;
    const r0 = Math.hypot(dx, dz * 1.1);
    const ux = dx / (r0 + 0.35);
    const uz = dz / (r0 + 0.35);
    // three shoulders give the outline its asymmetry
    const arms = Math.pow(0.5 + 0.5 * (ux * Math.cos(0.9) - uz * Math.sin(0.9)) * 0.6 + 0.5 * Math.cos(3 * Math.atan2(dz, dx) + 0.9) * 0.4, 2);
    const rr = r0 / (6.3 * (0.84 + 0.24 * arms));
    // concave slopes, steep near the top and long at the foot
    const prof = Math.pow(Math.max(0, 1 - rr), 1.65);
    const wx = (noise(x * 0.4 + 11, z * 0.4) - 0.5) * 2.4;
    const wz = (noise(x * 0.4, z * 0.4 + 5) - 0.5) * 2.4;
    const big = ridged((x + wx) * 0.5 + 3.1, (z + wz) * 0.5 + 7.7);
    // gullies run straight down the flanks: noise read in the direction from the summit
    const gully = ridged(ux * 3.4 + r0 * 0.32 + 2.0, uz * 3.4 + r0 * 0.32 + 9.0);
    const fine = ridged(x * 2.6 + 1.3, z * 2.6 + 4.2);
    // away from the peak the ground falls off below the frame, so no edge of the terrain is ever seen
    const fall = Math.pow(Math.max(0, rr - 0.7), 1.5) * 6;
    const mid = prof * (1 - prof) * 4;
    const h = H * (prof * (0.8 + 0.36 * big) + gully * 0.16 * mid + fine * 0.045 * prof) - fall;
    pos.setY(i, h);
    hs[i] = h / H;
    streaks[i] = gully;
  }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const rockA = new THREE.Color('#0f0f11');
  const rockB = new THREE.Color('#36363a');
  const snow = new THREE.Color('#f7f7f5');
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const ny = nor.getY(i);
    const grain = noise(x * 3.3, z * 3.3);
    /* The snowcap has a clean edge that reaches down the gully ridges in
       long tongues; only the steepest rock inside it stays bare. */
    const line = 0.66 + (noise(x * 0.9 + 9, z * 0.9) - 0.5) * 0.14 - streaks[i] * 0.3;
    const s = smooth(line, line + 0.03, hs[i]) * smooth(0.34, 0.52, ny + (grain - 0.5) * 0.12);
    c.copy(rockA).lerp(rockB, grain * 0.5 + (1 - ny) * 0.2).lerp(snow, s);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  // one hard light from the upper left, so the right-hand faces fall into shadow
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.shadowMap.autoUpdate = false;
  r.shadowMap.needsUpdate = true;
  const sun = new THREE.DirectionalLight('#ffffff', 3.4);
  sun.position.set(-7, 7.5, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#ffffff', '#3a3a38', 0.3));
  const back = new THREE.DirectionalLight('#ffd2cc', 0.45);
  back.position.set(6, 3, -6);
  scene.add(back);

  /* The red sun lives in the scene, behind the peak, so the rock hides it
     exactly. A flat page sun would show through wherever the foot fades out. */
  const SUN = { light: '#E82C20', dark: '#FF3B2F' };
  const isDark = () => document.documentElement.classList.contains('dark');
  const sunMat = new THREE.MeshBasicMaterial({ color: isDark() ? SUN.dark : SUN.light, toneMapped: false });
  const sunGeo = new THREE.CircleGeometry(1, 96);
  const disc = new THREE.Mesh(sunGeo, sunMat);
  disc.position.set(0.5, 7.6, -9);
  disc.scale.setScalar(2.9);
  scene.add(disc);
  const theme = new MutationObserver(() => {
    sunMat.color.set(isDark() ? SUN.dark : SUN.light);
    kick();
  });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  let W = 1;
  let Hpx = 1;
  const resize = () => {
    W = canvas.clientWidth || 1;
    Hpx = canvas.clientHeight || 1;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setSize(W, Hpx, false);
    cam.aspect = W / Hpx;
    cam.updateProjectionMatrix();
    kick();
  };

  let raf = 0;
  let t = 0;
  let last = performance.now();
  let rise = opts.reduced ? 1 : 0;
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  let ready = false;
  let visible = true;

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    rise = Math.min(1, rise + dt / 1.8);
    const e = 1 - Math.pow(1 - rise, 3);
    const k = 1 - Math.exp(-4 * dt);
    ptr.sx += (ptr.x - ptr.sx) * k;
    ptr.sy += (ptr.y - ptr.sy) * k;
    mesh.rotation.y = -0.35 + ptr.sx * 0.22 + (1 - e) * 0.25;
    mesh.position.y = -(1 - e) * 1.2;
    cam.position.y = CAM_Y - ptr.sy * 0.35;
    cam.lookAt(0, LOOK_Y, 0);
    // frames only run while something moves, and the rock turns, so its shadows must follow
    r.shadowMap.needsUpdate = true;
    r.render(scene, cam);
    if (!ready) {
      ready = true;
      opts.onReady();
    }
    const moving = rise < 1 || Math.abs(ptr.x - ptr.sx) > 1e-3 || Math.abs(ptr.y - ptr.sy) > 1e-3;
    if (moving && visible && !opts.reduced) raf = requestAnimationFrame(frame);
  };
  function kick() {
    if (!raf && visible) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  const onMove = (e: PointerEvent) => {
    if (opts.reduced) return;
    ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
    ptr.y = (e.clientY / window.innerHeight) * 2 - 1;
    kick();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible) kick();
  });
  io.observe(canvas);
  window.addEventListener('pointermove', onMove, { passive: true });
  resize();
  if (import.meta.env.DEV) (window as unknown as { __peak: unknown }).__peak = { r, scene, cam, mesh };

  return {
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      theme.disconnect();
      window.removeEventListener('pointermove', onMove);
      geo.dispose();
      mat.dispose();
      sunGeo.dispose();
      sunMat.dispose();
      r.dispose();
    },
  };
}
