import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { JP_TEXT, SPREADS, type Act } from '../story';
import { PH, PW, RING_LABEL_R, RING_PX, paintCover, paintDot, paintEdge, paintLeather, paintPage, paintRing, paintSpine, type Hit } from './paint';

/* =====================================================================
   THE GRIMOIRE · a book you can read (three.js)
   A leather book with a foil sigil floats in the dark. It opens, and each
   spread is one chapter of the story. Pages are typeset in code from
   story.ts, and the turning leaf bends like paper. Drag a page, click it,
   or use the keys. Behind it a thin dial turns to the current chapter.
   ===================================================================== */

const W = 1; // page width
const H = 1.4; // page height
const T = 0.11; // page block thickness
const C = 0.03; // board thickness
const E = 0.028; // board overhang
const GAP = 0.0016;
const SEG_X = 44;
const SEG_Y = 8;
const S = SPREADS.length;
const CACHE = 10;

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
/** A page flip: leaves the page at once, settles softly. */
const easeFlip = (t: number) => (t < 0.35 ? 0.5 * Math.pow(t / 0.35, 1.6) * 0.7 : 0.35 + 0.65 * (1 - Math.pow(1 - (t - 0.35) / 0.65, 2.6)));
const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));

export interface BookState {
  /** The spread on screen once nothing is moving. */
  spread: number;
  /** Where the book is heading (differs from `spread` while pages turn). */
  heading: number;
  open: boolean;
  /** Narrow screens show one page at a time: -1 left, 1 right. */
  focus: -1 | 1;
  narrow: boolean;
}

export interface BookOpts {
  reduced: boolean;
  mobile: boolean;
  /** Spread to open at, or -1 to show the closed cover first. */
  start: number;
  onState: (s: BookState) => void;
  onAct: (a: Act) => void;
  onHover: (kind: 'link' | 'page' | 'cover' | null) => void;
  onReady: () => void;
  onFail: () => void;
}

interface Turn {
  lo: number;
  dir: 1 | -1;
  u: number;
  u0: number;
  to: 0 | 1;
  t: number;
  dur: number;
  drag: boolean;
  ease: (t: number) => number;
}

type Std = THREE.MeshStandardMaterial;

export class BookEngine {
  private r!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  private book = new THREE.Group();
  private coverPivot = new THREE.Group();
  private cover!: THREE.Mesh;
  private coverFront!: Std;
  private coverInner!: Std;
  private spine!: THREE.Mesh;
  private spineMat!: Std;
  private stackL!: THREE.Mesh;
  private stackR!: THREE.Mesh;
  private pageL!: THREE.Mesh<THREE.PlaneGeometry, Std>;
  private pageR!: THREE.Mesh<THREE.PlaneGeometry, Std>;
  private leafGeo!: THREE.PlaneGeometry;
  private leafF!: THREE.Mesh<THREE.BufferGeometry, Std>;
  private leafB!: THREE.Mesh<THREE.BufferGeometry, Std>;
  private ring!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private marker!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private halo!: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private dust!: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private dustSeed!: Float32Array;
  private key!: THREE.DirectionalLight;
  private glow!: THREE.PointLight;
  private disposables: { dispose: () => void }[] = [];
  private cache = new Map<string, { tex: THREE.CanvasTexture; hits: Hit[]; used: number }>();
  private boundL = '';
  private boundR = '';

  // story state
  private s = 0;
  private heading = 0;
  private queue: (1 | -1)[] = [];
  private turn: Turn | null = null;
  private coverU = 0;
  private coverFrom = 0;
  private coverTo = 0;
  private coverT = 1;
  private focus: -1 | 1 = -1;
  private focusX = -1;
  private lastSig = '';

  // view
  private Wpx = 1;
  private Hpx = 1;
  private insetTop = 0;
  private insetBottom = 0;
  private dpr = 1;
  private qual = 1;
  private perfAcc = 0;
  private perfN = 0;
  private camX = 0;
  private camD = 6;
  private camY = 0;
  private ringA = 0;

  // pointer
  private ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  private down: { x: number; y: number; id: number; drag: boolean; lx: number; lt: number; vx: number } | null = null;
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private hoverKind: 'link' | 'page' | 'cover' | null = null;

  // loop
  private t = 0;
  private intro = 0;
  private autoOpenAt: number;
  private raf = 0;
  private last = 0;
  private dead = false;
  private ready = false;
  private ro: ResizeObserver;

  constructor(private canvas: HTMLCanvasElement, private opts: BookOpts) {
    THREE.ColorManagement.enabled = true;
    this.autoOpenAt = opts.reduced ? 0 : opts.start < 0 ? 2.4 : 0.35;
    this.ro = new ResizeObserver(() => this.resize());
    try {
      this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      this.dead = true;
      opts.onFail();
      return;
    }
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.toneMapping = THREE.NeutralToneMapping;
    this.r.toneMappingExposure = 1;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color('#0E0E0F');
    const pm = new THREE.PMREMGenerator(this.r);
    const room = new RoomEnvironment();
    const envTex = pm.fromScene(room, 0.04).texture;
    (room as unknown as { dispose?: () => void }).dispose?.();
    pm.dispose();
    this.track(envTex);
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.32;

    this.ro.observe(canvas);
    document.addEventListener('visibilitychange', this.kick);
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('pointermove', this.onMove);
    canvas.addEventListener('pointerup', this.onUp);
    canvas.addEventListener('pointercancel', this.onCancel);
    canvas.addEventListener('pointerleave', this.onLeave);
    if (import.meta.env.DEV) (window as unknown as { __book: unknown }).__book = this;
    void this.init();
  }

  /* ---------------- setup ---------------- */

  private track<T extends { dispose: () => void }>(o: T) {
    this.disposables.push(o);
    return o;
  }

  private tex(cv: HTMLCanvasElement, srgb = true, repeat = false) {
    const t = this.track(new THREE.CanvasTexture(cv));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  private async init() {
    // type needs its fonts before it is painted into textures
    const fonts = [
      '800 80px "Bricolage Grotesque"',
      '700 50px "Bricolage Grotesque"',
      '400 30px "DM Sans"',
      '600 30px "DM Sans"',
      '500 20px "JetBrains Mono"',
      '600 20px "JetBrains Mono"',
    ].map((f) => document.fonts.load(f));
    fonts.push(document.fonts.load('700 40px "Noto Serif JP"', JP_TEXT));
    await Promise.race([Promise.allSettled(fonts), new Promise((r) => setTimeout(r, 2500))]);
    if (this.dead) return;
    this.build();
    this.resize();
    this.paintScale = this.wantScale();
    if (this.opts.start >= 0) {
      this.s = 0;
      this.heading = 0;
    }
    this.bind();
    this.precompile();
    this.emit();
    this.kick();
  }

  /** Draw once, hidden, with every mesh on, so no shader compiles during the first page turn. */
  private precompile() {
    const leaf = [this.leafF, this.leafB];
    leaf.forEach((m) => (m.visible = true));
    this.leafF.material.map = this.pageR.material.map;
    this.leafB.material.map = this.pageR.material.map;
    this.pageL.visible = true;
    this.stackL.visible = true;
    this.deform(0.5, 1, T * 0.5);
    this.book.updateMatrixWorld(true);
    this.r.compile(this.scene, this.cam);
    this.r.shadowMap.needsUpdate = true;
    this.r.render(this.scene, this.cam);
    leaf.forEach((m) => (m.visible = false));
    this.bind();
  }

  private build() {
    const paper = (map?: THREE.Texture) => this.track(new THREE.MeshStandardMaterial({ color: '#ffffff', map: map ?? null, roughness: 0.92, metalness: 0 }));
    const plain = this.track(new THREE.MeshStandardMaterial({ color: '#E3E3DF', roughness: 0.95 }));

    // leather and foil
    const lea = paintLeather();
    const leather = this.track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', map: this.tex(lea.color, true, true), bumpMap: this.tex(lea.bump, false, true), bumpScale: 1.4, roughness: 0.62, metalness: 0 }),
    );
    const cv = paintCover();
    this.coverFront = this.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map: this.tex(cv.color),
        bumpMap: this.tex(cv.bump, false),
        bumpScale: 2.2,
        roughnessMap: this.tex(cv.rm, false),
        metalnessMap: this.tex(cv.rm, false),
        roughness: 1,
        metalness: 1,
        emissiveMap: this.tex(cv.emissive),
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0,
      }),
    );
    this.coverInner = paper();
    const sp = paintSpine();
    this.spineMat = this.track(
      new THREE.MeshStandardMaterial({ color: '#ffffff', map: this.tex(sp.color), roughness: 0.6, emissiveMap: this.tex(sp.emissive), emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0 }),
    );

    // boards: [+x, -x, +y, -y, +z, -z]
    const board = this.track(new THREE.BoxGeometry(W + E, H + 2 * E, C).translate((W + E) / 2, 0, C / 2));
    this.cover = new THREE.Mesh(board, [leather, leather, leather, leather, this.coverFront, this.coverInner]);
    this.cover.castShadow = true;
    this.coverPivot.add(this.cover);
    this.book.add(this.coverPivot);
    const back = new THREE.Mesh(this.track(board.clone().translate(0, 0, -C)), [leather, leather, leather, leather, plain, leather]);
    back.receiveShadow = true;
    this.book.add(back);
    this.spine = new THREE.Mesh(this.track(new THREE.BoxGeometry(C, H + 2 * E, 1).translate(-C / 2, 0, 0.5)), [leather, this.spineMat, leather, leather, leather, leather]);
    this.book.add(this.spine);

    // page blocks with red sprayed edges
    const edgeX = this.track(new THREE.MeshStandardMaterial({ map: this.tex(paintEdge(true), true), roughness: 0.8 }));
    const edgeY = this.track(new THREE.MeshStandardMaterial({ map: this.tex(paintEdge(false), true), roughness: 0.8 }));
    const block = (side: 1 | -1) => {
      const g = this.track(new THREE.BoxGeometry(W, H, 1).translate((side * W) / 2, 0, 0.5));
      const m = new THREE.Mesh(g, side > 0 ? [edgeX, plain, edgeY, edgeY, plain, plain] : [plain, edgeX, edgeY, edgeY, plain, plain]);
      m.receiveShadow = true;
      this.book.add(m);
      return m;
    };
    this.stackR = block(1);
    this.stackL = block(-1);

    // the two pages you read
    this.pageR = new THREE.Mesh(this.track(new THREE.PlaneGeometry(W, H).translate(W / 2, 0, 0)), paper());
    this.pageL = new THREE.Mesh(this.track(new THREE.PlaneGeometry(W, H).translate(-W / 2, 0, 0)), paper());
    this.pageR.receiveShadow = this.pageL.receiveShadow = true;
    this.book.add(this.pageR, this.pageL);

    // the turning leaf: one deforming sheet, a front and a back that share it
    this.leafGeo = this.track(new THREE.PlaneGeometry(W, H, SEG_X, SEG_Y).translate(W / 2, 0, 0));
    this.leafGeo.computeVertexNormals();
    const backGeo = this.track(new THREE.BufferGeometry());
    backGeo.setIndex(this.leafGeo.index);
    backGeo.setAttribute('position', this.leafGeo.attributes.position);
    backGeo.setAttribute('normal', this.leafGeo.attributes.normal);
    const uv = (this.leafGeo.attributes.uv.array as Float32Array).slice();
    for (let i = 0; i < uv.length; i += 2) uv[i] = 1 - uv[i];
    backGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.leafF = new THREE.Mesh(this.leafGeo, paper());
    const bm = paper();
    bm.side = THREE.BackSide;
    this.leafB = new THREE.Mesh(backGeo, bm);
    for (const m of [this.leafF, this.leafB]) {
      m.castShadow = true;
      m.frustumCulled = false;
      m.visible = false;
      this.book.add(m);
    }
    this.scene.add(this.book);

    // a dial behind the book that turns to the current chapter
    const labels = SPREADS.map((s) => (s.num ? `${s.num} · ${s.title}` : '00 · CONTENTS').toUpperCase());
    const size = 3.1;
    this.ring = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(size, size)),
      this.track(new THREE.MeshBasicMaterial({ map: this.tex(paintRing(labels)), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })),
    );
    this.ring.position.z = -1.1;
    this.scene.add(this.ring);
    const px = size / RING_PX;
    this.marker = new THREE.Mesh(this.track(new THREE.PlaneGeometry(0.012, 70 * px)), this.track(new THREE.MeshBasicMaterial({ color: '#FF3B2F', transparent: true, opacity: 0, toneMapped: false })));
    this.marker.position.set(0, (RING_LABEL_R + 60) * px, -1.09);
    this.scene.add(this.marker);

    const dot = this.tex(paintDot());
    this.halo = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(6, 6)),
      this.track(new THREE.MeshBasicMaterial({ map: dot, color: '#3a1512', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })),
    );
    this.halo.position.z = -1.6;
    this.scene.add(this.halo);

    // dust in the light
    const n = this.opts.mobile ? 140 : 260;
    const pos = new Float32Array(n * 3);
    this.dustSeed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 5;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 3.4;
      pos[i * 3 + 2] = -1 + Math.random() * 2.2;
      this.dustSeed[i] = Math.random();
    }
    const dg = this.track(new THREE.BufferGeometry());
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(
      dg,
      this.track(new THREE.PointsMaterial({ map: dot, color: '#EDEDEA', size: 0.016, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })),
    );
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);

    // light: a cool key from the upper left, a red rim from behind, a glow from the sigil
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#141414', 0.5));
    this.key = new THREE.DirectionalLight('#ffffff', 0);
    this.key.position.set(-1.7, 2.3, 3.6);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(this.opts.mobile ? 1024 : 1536, this.opts.mobile ? 1024 : 1536);
    const sc = this.key.shadow.camera;
    sc.left = -1.7;
    sc.right = 1.7;
    sc.top = 1.5;
    sc.bottom = -1.5;
    sc.near = 1;
    sc.far = 9;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.012;
    this.key.shadow.radius = 4;
    // the key light rides with the book, so its shadows only change when a page or the cover moves
    this.book.add(this.key, this.key.target);
    this.r.shadowMap.autoUpdate = false;
    const rim = new THREE.DirectionalLight('#FF3B2F', 1.1);
    rim.position.set(2.6, 1.4, -2.4);
    this.scene.add(rim);
    this.glow = new THREE.PointLight('#FF3B2F', 0, 2.4, 2);
    this.glow.position.set(0, 0, 0.6);
    this.scene.add(this.glow);
  }

  /* ---------------- textures ---------------- */

  /* Pages are painted at the size they appear on screen (times a little
     headroom), with no mipmaps. Text stays sharp because the GPU never
     has to blend it down from a much bigger image. */
  private paintScale = 1;
  private flushTimer = 0;
  private warmId = 0;

  private page(spread: number, side: 'L' | 'R') {
    const k = `${spread}${side}`;
    let e = this.cache.get(k);
    if (!e) {
      const p = paintPage(spread, side, this.paintScale);
      const t = new THREE.CanvasTexture(p.canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.LinearFilter;
      e = { tex: t, hits: p.hits, used: 0 };
      this.cache.set(k, e);
    }
    e.used = performance.now();
    return { key: k, ...e };
  }

  /** Pages the next turn either way will need. */
  private neighbours() {
    const s = this.s;
    const out: [number, 'L' | 'R'][] = [];
    if (s + 1 < S) out.push([s + 1, 'L'], [s + 1, 'R']);
    if (s - 1 >= 0) out.push([s - 1, 'R'], [s - 1, 'L']);
    return out;
  }

  /** Paint and upload the neighbouring pages while nothing is moving, one per idle slot. */
  private warm = () => {
    this.warmId = 0;
    if (this.dead || !this.pageL) return;
    if (this.turn || this.queue.length || this.coverT < 1) return this.scheduleWarm(300);
    const todo = this.neighbours().find(([sp, sd]) => !this.cache.has(`${sp}${sd}`));
    if (!todo) return;
    const p = this.page(todo[0], todo[1]);
    this.r.initTexture(p.tex);
    this.scheduleWarm(60);
  };

  private scheduleWarm(delay = 120) {
    if (this.warmId || this.dead) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    this.warmId = window.setTimeout(() => {
      if (w.requestIdleCallback) w.requestIdleCallback(this.warm, { timeout: 500 });
      else this.warm();
    }, delay);
  }

  private evict(keep: Set<string>) {
    for (const [sp, sd] of this.neighbours()) keep.add(`${sp}${sd}`);
    const max = this.opts.mobile ? 8 : CACHE;
    if (this.cache.size <= max) return;
    const old = [...this.cache.entries()].filter(([k]) => !keep.has(k)).sort((a, b) => a[1].used - b[1].used);
    while (this.cache.size > max && old.length) {
      const [k, e] = old.shift()!;
      e.tex.dispose();
      this.cache.delete(k);
    }
  }

  /** How many canvas pixels per page unit a page needs to look sharp right now. */
  private wantScale() {
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
    const visW = 2 * this.openDist(this.wantTop, this.wantBottom) * tanH * this.cam.aspect;
    const dpr = Math.min(window.devicePixelRatio || 1, this.opts.mobile ? 2.5 : 2);
    const px = (W / visW) * this.Wpx * dpr * 1.2;
    return clamp(Math.ceil((px / PW) * 8) / 8, 0.625, this.opts.mobile ? 1.375 : 2);
  }

  /** Repaint every page when the needed sharpness changes a lot (resize, rotate). */
  private rescale(now = false) {
    const want = this.wantScale();
    if (Math.abs(want - this.paintScale) / this.paintScale < 0.12) return;
    window.clearTimeout(this.flushTimer);
    const go = () => {
      this.paintScale = want;
      for (const e of this.cache.values()) e.tex.dispose();
      this.cache.clear();
      this.bind();
      this.kick();
    };
    if (now) go();
    else this.flushTimer = window.setTimeout(go, 280);
  }

  /** Put the right page images on the right meshes for the current state. */
  private bind() {
    if (!this.pageL) return;
    const tr = this.turn;
    const lo = tr ? tr.lo : this.s;
    const L = this.page(lo, 'L');
    const R = this.page(tr ? lo + 1 : lo, 'R');
    const inner = this.page(0, 'L');
    this.pageL.material.map = L.tex;
    this.pageR.material.map = R.tex;
    this.coverInner.map = inner.tex;
    this.boundL = L.key;
    this.boundR = R.key;
    const keep = new Set([L.key, R.key, inner.key]);
    if (tr) {
      const f = this.page(lo, 'R');
      const b = this.page(lo + 1, 'L');
      this.leafF.material.map = f.tex;
      this.leafB.material.map = b.tex;
      keep.add(f.key).add(b.key);
    }
    for (const m of [this.pageL, this.pageR, this.leafF, this.leafB]) m.material.needsUpdate = true;
    this.coverInner.needsUpdate = true;
    this.leafF.visible = this.leafB.visible = !!tr;
    // the flyleaf is pasted inside the cover, so the left page only exists after it
    this.pageL.visible = lo > 0;
    this.evict(keep);
    this.shadowDirty = 2;
    if (!tr) this.scheduleWarm();
  }

  private shadowDirty = 2;

  /* ---------------- story controls ---------------- */

  private get narrow() {
    return this.Wpx / Math.max(1, this.Hpx - this.insetTop - this.insetBottom) < 1.05;
  }

  /** Camera distance that fits a w × h box into the space between the insets. */
  private fit(w: number, h: number, top: number, bottom: number) {
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2));
    const usable = Math.max(0.3, (this.Hpx - top - bottom) / this.Hpx);
    return Math.max(h / 2 / (tanH * usable), w / 2 / (tanH * this.cam.aspect));
  }

  /** Open: the whole spread, or one page on a narrow screen. Tight, so the type is as big as it can be. */
  private openDist(top: number, bottom: number) {
    return this.narrow ? this.fit(W * 1.08, H * 1.03, top, bottom) : this.fit(2 * W * 1.05, H * 1.07, top, bottom);
  }

  get isOpen() {
    return this.coverTo === 1;
  }

  open() {
    if (this.dead || this.coverTo === 1) return;
    this.autoOpenAt = Infinity;
    this.coverFrom = this.coverU;
    this.coverTo = 1;
    this.coverT = 0;
    this.focus = -1;
    this.emit();
    this.kick();
  }

  close() {
    if (this.dead || this.coverTo === 0 || this.turn || this.s !== 0) return;
    this.coverFrom = this.coverU;
    this.coverTo = 0;
    this.coverT = 0;
    this.emit();
    this.kick();
  }

  next() {
    if (this.dead) return;
    if (!this.isOpen) return this.open();
    if (this.narrow && this.focus < 0 && !this.turn && !this.queue.length) {
      this.focus = 1;
    } else if (this.heading < S - 1) {
      this.heading++;
      this.queue.push(1);
      this.focus = -1;
    }
    this.emit();
    this.kick();
  }

  prev() {
    if (this.dead) return;
    if (!this.isOpen) return;
    if (this.narrow && this.focus > 0 && !this.turn && !this.queue.length) {
      this.focus = -1;
    } else if (this.heading > 0) {
      this.heading--;
      this.queue.push(-1);
      this.focus = 1;
    } else if (!this.turn && !this.queue.length) {
      this.close();
    }
    this.emit();
    this.kick();
  }

  goTo(n: number) {
    if (this.dead) return;
    n = clamp(Math.round(n), 0, S - 1);
    this.autoOpenAt = Infinity;
    if (!this.isOpen) this.open();
    const base = this.turn ? (this.turn.to === 1 ? this.turn.lo + 1 : this.turn.lo) : this.s;
    this.queue = [];
    for (let i = base; i !== n; i += n > base ? 1 : -1) this.queue.push(n > base ? 1 : -1);
    this.heading = n;
    this.focus = -1;
    this.emit();
    this.kick();
  }

  /** Room taken by the page's own UI at the top and bottom; the book eases into what's left. */
  setInsets(top: number, bottom: number) {
    const first = !this.wantTop && !this.wantBottom;
    this.wantTop = top;
    this.wantBottom = bottom;
    if (first || this.opts.reduced) {
      this.insetTop = top;
      this.insetBottom = bottom;
      this.resize();
    } else if (this.pageL) this.rescale();
    this.kick();
  }

  private wantTop = 0;
  private wantBottom = 0;

  private startTurn(dir: 1 | -1, drag = false) {
    const fast = this.queue.length > 0;
    const lo = dir > 0 ? this.s : this.s - 1;
    this.turn = {
      lo,
      dir,
      u: dir > 0 ? 0 : 1,
      u0: dir > 0 ? 0 : 1,
      to: dir > 0 ? 1 : 0,
      t: 0,
      dur: fast ? 0.24 : 0.78,
      drag,
      ease: fast ? (x) => x : easeFlip,
    };
    this.bind();
  }

  private finishTurn() {
    const tr = this.turn!;
    this.s = tr.u >= 0.5 ? tr.lo + 1 : tr.lo;
    this.turn = null;
    this.bind();
    this.emit();
  }

  private emit() {
    const st: BookState = { spread: this.s, heading: this.heading, open: this.coverTo === 1, focus: this.focus, narrow: this.ready ? this.narrow : false };
    const sig = JSON.stringify(st);
    if (sig === this.lastSig) return;
    this.lastSig = sig;
    this.opts.onState(st);
  }

  /* ---------------- pointer ---------------- */

  private setNdc(e: PointerEvent) {
    const b = this.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.cam);
  }

  private pick(e: PointerEvent) {
    if (!this.pageL) return null;
    this.setNdc(e);
    const hit = this.ray.intersectObjects([this.leafF, this.leafB, this.pageR, this.pageL, this.cover, this.spine], false).find((h) => h.object.visible);
    if (!hit) return null;
    let act: Act | null = null;
    if (!this.turn && hit.uv && (hit.object === this.pageL || hit.object === this.pageR)) {
      const e2 = this.cache.get(hit.object === this.pageL ? this.boundL : this.boundR);
      const x = hit.uv.x * PW;
      const y = (1 - hit.uv.y) * PH;
      act = e2?.hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)?.act ?? null;
    }
    return { obj: hit.object, act };
  }

  /** Where the pointer is across the open spread, in page widths from the spine. */
  private localX(e: PointerEvent) {
    this.setNdc(e);
    const n = new THREE.Vector3(0, 0, 1).transformDirection(this.book.matrixWorld);
    const p = new THREE.Vector3(0, 0, T / 2).applyMatrix4(this.book.matrixWorld);
    const hit = this.ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, p), new THREE.Vector3());
    return hit ? this.book.worldToLocal(hit).x : 0;
  }

  private onDown = (e: PointerEvent) => {
    if (!e.isPrimary || !this.ready) return;
    this.down = { x: e.clientX, y: e.clientY, id: e.pointerId, drag: false, lx: 0, lt: performance.now(), vx: 0 };
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      /* not capturable */
    }
  };

  private onMove = (e: PointerEvent) => {
    const b = this.canvas.getBoundingClientRect();
    this.ptr.x = ((e.clientX - b.left) / b.width) * 2 - 1;
    this.ptr.y = ((e.clientY - b.top) / b.height) * 2 - 1;
    this.kick();
    const d = this.down;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.drag && !this.narrow && this.isOpen && this.coverU > 0.98 && !this.turn && !this.queue.length && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        const dir: 1 | -1 = dx < 0 ? 1 : -1;
        if ((dir > 0 && this.s < S - 1) || (dir < 0 && this.s > 0)) {
          d.drag = true;
          d.lx = this.localX(e);
          d.lt = performance.now();
          this.startTurn(dir, true);
          this.canvas.style.cursor = 'grabbing';
        }
      }
      if (d.drag && this.turn) {
        const x = this.localX(e);
        const now = performance.now();
        const dt = Math.max(1, now - d.lt) / 1000;
        d.vx = lerp(d.vx, (x - d.lx) / dt, 0.4);
        d.lx = x;
        d.lt = now;
        this.turn.u = clamp((W - x) / (2 * W), 0, 1);
      }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const p = this.pick(e);
    const kind = p ? (p.act ? 'link' : !this.isOpen ? 'cover' : 'page') : null;
    if (kind !== this.hoverKind) {
      this.hoverKind = kind;
      this.canvas.style.cursor = kind === 'link' || kind === 'cover' ? 'pointer' : kind === 'page' ? (this.narrow ? 'pointer' : 'grab') : 'default';
      this.opts.onHover(kind);
    }
  };

  private onUp = (e: PointerEvent) => {
    const d = this.down;
    if (!d || d.id !== e.pointerId) return;
    this.down = null;
    if (d.drag && this.turn) {
      const tr = this.turn;
      const fling = Math.abs(d.vx) > 1.4;
      const done = tr.dir > 0 ? (fling ? d.vx < 0 : tr.u > 0.45) : fling ? d.vx > 0 : tr.u < 0.55;
      tr.to = tr.dir > 0 ? (done ? 1 : 0) : done ? 0 : 1;
      tr.u0 = tr.u;
      tr.t = 0;
      tr.dur = 0.18 + 0.55 * Math.abs(tr.to - tr.u);
      tr.ease = easeOut;
      tr.drag = false;
      this.heading = tr.to === 1 ? tr.lo + 1 : tr.lo;
      this.canvas.style.cursor = 'grab';
      this.emit();
      this.kick();
      return;
    }
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) < 9) this.click(e);
    else if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) this.next();
      else this.prev();
    }
  };

  private onCancel = (e: PointerEvent) => {
    if (this.down?.drag && this.turn) this.onUp(e);
    this.down = null;
  };

  private onLeave = () => {
    this.ptr.x = this.ptr.y = 0;
    if (this.hoverKind) {
      this.hoverKind = null;
      this.opts.onHover(null);
    }
  };

  private click(e: PointerEvent) {
    if (!this.isOpen) {
      this.open();
      return;
    }
    const p = this.pick(e);
    if (p?.act) {
      if (p.act.k === 'go') this.goTo(p.act.spread);
      else this.opts.onAct(p.act);
      return;
    }
    const b = this.canvas.getBoundingClientRect();
    const right = this.narrow ? e.clientX - b.left > b.width * 0.35 : p ? p.obj === this.pageR || (p.obj === this.leafF && this.turn?.to === 1) : e.clientX - b.left > b.width / 2;
    if (right) this.next();
    else this.prev();
  }

  /* ---------------- loop ---------------- */

  private idle = 0;

  kick = () => {
    if (this.dead || !this.pageL) return;
    if (!this.raf && !document.hidden) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  };

  private loop = (now: number) => {
    this.raf = 0;
    if (document.hidden || this.dead) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const busy = this.update(dt);
    if (this.turn || this.coverT < 1 || this.shadowDirty > 0) {
      this.r.shadowMap.needsUpdate = true;
      if (this.shadowDirty > 0) this.shadowDirty--;
    }
    this.r.render(this.scene, this.cam);
    if (!this.ready) {
      this.ready = true;
      this.canvas.dataset.ready = '1';
      this.opts.onReady();
      this.emit();
    }
    this.adapt(dt);
    // An open book that has stopped moving is a still picture: stop drawing until
    // the pointer moves or something changes. The closed cover keeps breathing.
    this.idle = !busy && this.coverTo === 1 && !this.down ? this.idle + dt : 0;
    const keep = this.opts.reduced ? busy : this.idle < 0.6;
    if (keep && !this.raf) this.raf = requestAnimationFrame(this.loop);
    else if (!keep) this.idle = 0;
  };

  /* If frames stay slow, first give up a little resolution above 1×, then the
     shadows. Never go below one pixel per CSS pixel: that is what made text blurry.
     Single long frames (a page being painted) don't count. */
  private adapt(dt: number) {
    if (this.t < 3 || this.opts.reduced || dt > 0.08) return;
    this.perfAcc += dt;
    this.perfN++;
    if (this.perfAcc < 2) return;
    const avg = this.perfAcc / this.perfN;
    this.perfAcc = 0;
    this.perfN = 0;
    if (avg < 1 / 42) return;
    const base = Math.min(window.devicePixelRatio || 1, this.opts.mobile ? 2 : 2);
    if (base * this.qual > 1.01) {
      this.qual = Math.max(1 / base, this.qual - 0.2);
      this.resize();
    } else if (this.key.castShadow) {
      this.key.castShadow = false;
      this.shadowDirty = 2;
    }
  }

  /** Advance everything. Returns true while something is still moving. */
  private update(dt: number) {
    const R = this.opts.reduced;
    this.t += dt;
    this.intro = R ? 1 : Math.min(1, this.intro + dt / 1.8);
    const intro = easeOut(this.intro);
    if (this.t >= this.autoOpenAt) {
      this.autoOpenAt = Infinity;
      this.open();
      if (this.opts.start > 0) this.goTo(this.opts.start);
    }

    // cover
    if (this.coverT < 1) {
      this.coverT = R ? 1 : Math.min(1, this.coverT + dt / 1.5);
      this.coverU = lerp(this.coverFrom, this.coverTo, easeInOut(this.coverT));
    }
    const k = this.coverU;

    // pages
    if (!this.turn && this.queue.length && k > 0.85) {
      const dir = this.queue.shift()!;
      if ((dir > 0 && this.s < S - 1) || (dir < 0 && this.s > 0)) this.startTurn(dir);
    }
    const tr = this.turn;
    if (tr && !tr.drag) {
      tr.t = R ? 1 : Math.min(1, tr.t + dt / tr.dur);
      tr.u = lerp(tr.u0, tr.to, tr.ease(tr.t));
      if (tr.t >= 1) {
        tr.u = tr.to;
        this.finishTurn();
      }
    }
    const lo = this.turn ? this.turn.lo : this.s;
    const u = this.turn ? this.turn.u : 0;
    const p = (lo + u) / (S - 1);
    const thickR = T * (1 - p);
    const thickL = T * p;
    this.stackR.scale.z = Math.max(1e-4, thickR);
    this.stackL.scale.z = Math.max(1e-4, thickL);
    this.stackR.visible = thickR > 1e-3;
    this.stackL.visible = thickL > 1e-3;
    this.pageR.position.z = thickR + GAP;
    this.pageL.position.z = thickL + GAP;
    if (this.turn) {
      const z0 = lerp(T * (1 - lo / (S - 1)), T * ((lo + 1) / (S - 1)), u) + GAP * 2.5;
      this.deform(this.turn.u, this.turn.dir, z0);
    }

    // cover hinge: it swings over the spine and lands flat on the left
    const ck = k;
    this.coverPivot.position.z = lerp(T + GAP * 2, 0, ck);
    this.coverPivot.rotation.y = -Math.PI * k;
    this.spine.position.z = -C;
    // once open, the spine tucks fully under the boards: sharing a plane with the open cover made it flicker
    this.spine.scale.z = Math.max(1e-3, lerp(T + GAP * 2 + 2 * C, C * 0.6, ck));
    this.spine.visible = ck < 0.999;
    const breathe = 0.82 + 0.18 * Math.sin(this.t * 1.9);
    const awake = clamp((this.t - 0.5) / 1.2, 0, 1);
    this.coverFront.emissiveIntensity = lerp(0.95 * breathe * awake, 0.1, ck);
    this.spineMat.emissiveIntensity = lerp(0.6 * breathe * awake, 0.1, ck);
    this.glow.intensity = lerp(1.4 * breathe * awake, 0, ck);

    // pose: three quarters while closed, flat on a lectern when open
    const sx = (this.ptr.sx = damp(this.ptr.sx, this.ptr.x, 3, dt));
    const sy = (this.ptr.sy = damp(this.ptr.sy, this.ptr.y, 3, dt));
    const ry = lerp(0.52, 0, ck) + sx * lerp(0.12, 0.035, ck);
    const rx = lerp(0.16, -0.3, ck) + sy * lerp(0.08, 0.025, ck);
    this.book.rotation.set(rx, ry, lerp(-0.05, 0, ck));
    const float = R ? 0 : Math.sin(this.t * 0.8) * 0.03 * (1 - ck);
    this.book.position.set(lerp(-Math.cos(ry) * (W + E) * 0.5, 0, ck), float - (1 - intro) * 0.3, 0);

    // camera: fit the closed book, the whole spread, or one page on a phone
    if (Math.abs(this.insetTop - this.wantTop) + Math.abs(this.insetBottom - this.wantBottom) > 0.5) {
      this.insetTop = damp(this.insetTop, this.wantTop, 6, dt);
      this.insetBottom = damp(this.insetBottom, this.wantBottom, 6, dt);
      this.cam.setViewOffset(this.Wpx, this.Hpx, 0, (this.insetBottom - this.insetTop) / 2, this.Wpx, this.Hpx);
      this.cam.updateProjectionMatrix();
    }
    const narrow = this.narrow;
    this.focusX = R ? this.focus : damp(this.focusX, this.focus, 5, dt);
    const dClosed = this.fit(W * 1.75, H * 1.45, this.insetTop, this.insetBottom);
    const dOpen = this.openDist(this.insetTop, this.insetBottom);
    const want = lerp(dClosed, dOpen, ck);
    const kk = R ? 1 : 1 - Math.exp(-6 * dt);
    this.camD = this.t < 0.1 ? want : lerp(this.camD, want, kk);
    this.camX = lerp(this.camX, narrow ? this.focusX * (W / 2) * ck : 0, kk);
    this.camY = lerp(this.camY, lerp(0, 0.02, ck), kk);
    this.cam.position.set(this.camX, this.camY, this.camD);
    this.cam.lookAt(this.camX, this.camY, 0);

    // dial, halo and dust
    const target = (this.heading * Math.PI * 2) / S;
    this.ringA = R ? target : damp(this.ringA, target, 2.4, dt);
    this.ring.rotation.z = this.ringA;
    this.ring.material.opacity = 0.75 * intro * lerp(1, 0.45, ck);
    this.marker.material.opacity = intro;
    this.halo.material.opacity = 0.9 * intro;
    this.key.intensity = 2.7 * intro;
    const dm = this.dust.material;
    dm.opacity = 0.42 * intro;
    if (!R) {
      const pos = this.dust.geometry.attributes.position as THREE.BufferAttribute;
      const a = pos.array as Float32Array;
      for (let i = 0; i < this.dustSeed.length; i++) {
        const sd = this.dustSeed[i];
        a[i * 3 + 1] += dt * (0.02 + sd * 0.05);
        a[i * 3] += Math.sin(this.t * 0.3 + sd * 20) * dt * 0.02;
        if (a[i * 3 + 1] > 1.7) a[i * 3 + 1] = -1.7;
      }
      pos.needsUpdate = true;
    }

    const posed =
      Math.abs(this.ptr.sx - this.ptr.x) < 1e-3 &&
      Math.abs(this.ptr.sy - this.ptr.y) < 1e-3 &&
      Math.abs(this.camD - want) < 1e-4 &&
      Math.abs(this.focusX - this.focus) < 1e-3 &&
      Math.abs(this.insetTop - this.wantTop) + Math.abs(this.insetBottom - this.wantBottom) <= 0.5;
    return this.coverT < 1 || !!this.turn || this.queue.length > 0 || Math.abs(this.ringA - target) > 1e-3 || this.intro < 1 || !posed;
  }

  /** Bend the leaf like paper: it hinges at the spine and its free edge leads. */
  private deform(u: number, dir: number, z0: number) {
    const pos = this.leafGeo.attributes.position as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    const theta = u * Math.PI;
    const lift = Math.sin(Math.PI * u);
    const ds = W / SEG_X;
    for (let iy = 0; iy <= SEG_Y; iy++) {
      // the top corner leads a little more than the bottom: a natural twist
      const yn = 1 - iy / SEG_Y;
      const bend = 0.95 * lift * dir * (0.82 + 0.36 * yn);
      let x = 0;
      let z = 0;
      for (let ix = 0; ix <= SEG_X; ix++) {
        const i = (iy * (SEG_X + 1) + ix) * 3;
        if (ix > 0) {
          const s = (ix - 0.5) / SEG_X;
          const phi = clamp(theta + bend * Math.pow(s, 1.6), 0, Math.PI);
          x += Math.cos(phi) * ds;
          z += Math.sin(phi) * ds;
        }
        a[i] = x;
        a[i + 2] = z0 + z;
      }
    }
    pos.needsUpdate = true;
    this.leafGeo.computeVertexNormals();
  }

  private resize() {
    if (this.dead) return;
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.Wpx = w;
    this.Hpx = h;
    const native = window.devicePixelRatio || 1;
    this.dpr = Math.max(Math.min(1, native), Math.min(native, 2) * this.qual);
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.setViewOffset(w, h, 0, (this.insetBottom - this.insetTop) / 2, w, h);
    this.cam.updateProjectionMatrix();
    this.emit();
    if (this.pageL) this.rescale();
    this.kick();
  }

  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    window.clearTimeout(this.flushTimer);
    window.clearTimeout(this.warmId);
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this.kick);
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointercancel', this.onCancel);
    this.canvas.removeEventListener('pointerleave', this.onLeave);
    if (this.dead) return;
    this.dead = true;
    for (const e of this.cache.values()) e.tex.dispose();
    this.cache.clear();
    for (const d of this.disposables) d.dispose();
    this.r.dispose();
  }
}
