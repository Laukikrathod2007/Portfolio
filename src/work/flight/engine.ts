import * as THREE from 'three';
import type { Project } from '../projects';
import { paintScales, paintTail, paintWing } from './paint';
import { HORIZON_V, paintBackdrop, paintCloudAtlas, paintDeck, paintGround, paintProps } from './paintWorld';
import { BACK_F, BACK_V, DECK_F, GROUND_F, PLANE_V, PROP_F, PUFF_F, SPRITE_V } from './shadersWorld';
import { ELEMENTS, type El } from './roster';
import { MODELS, TRIANGLE_BUDGET, type ModelCfg } from './models';
import { BIRD, WORLD } from './worlds';
import {
  BOLT_F, BOLT_V, CARD_V, DUST_F, DUST_V, FEATHER_F, FLAMECARD_F, FLAME_F, FLAT_V,
  PART_F, PART_V, RIBBON_F, RIBBON_V, STREAK_F, STREAK_V, TOON_F, TOON_V, WING_V,
} from './shaders';

/* =====================================================================
   THE FLIGHT · entrance to the build room (three.js)
   A chase camera behind three elemental birds. You ride the middle one
   and choose which. Each bird has its own world below: snow peaks, a
   sunset sea, or a storm over green plains. Terrain, sky and clouds are
   generated on the GPU, so there are no image assets to download.
   Every project is a ring in the sky: fly through it or click it.
   ===================================================================== */

export type { El };

type V3 = [number, number, number];
const ALT = 42;
const OFFS = [
  { x: -11, y: -2.4, z: -6 },
  { x: 0, y: 0, z: 0 },
  { x: 13.5, y: 2.6, z: -14 },
];
const RING_R = 3;
const STREAK_R = 45;
const WALKER = { pants: '#1A1C26', shoe: '#14151C', sole: '#F1F3F8', backpack: '#22252F', accent: '#98A6BE', jacket: '#1E2130', skin: '#D69A72', hair: '#131318', phones: '#191B24', pad: '#8FA2C2', scarf: '#C8372D' };

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export interface FlightOpts {
  projects: Project[];
  rider: El;
  reduced: boolean;
  mobile: boolean;
  labels: HTMLElement;
  onCapture: (p: Project, i: number) => void;
  onOpen: (p: Project) => void;
  onIntroDone: () => void;
  onHover: (h: 'ring' | 'bird' | null) => void;
  onFail: () => void;
}

type U = { value: number };
interface WingU { uSpan: U; uChord: U; uRootX: U; uA1: U; uA2: U; uTwist: U; uSweep: U; uFlut: U; uExt: U }
interface Bird {
  el: El;
  slot: number;
  g: THREE.Group;
  u: WingU;
  tail: { uBoost: U; uExt: U };
  flameExt: U;
  /** The code-drawn bird, hidden when a real model is loaded. */
  drawn: THREE.Group;
  /** A loaded 3D model and its animation, if public/models has one. */
  model?: { root: THREE.Object3D; mixer?: THREE.AnimationMixer };
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  roll: number;
  phase: number;
  scale: number;
  barrel: number;
  emit: number;
  arcT: number;
}
interface Ring { idx: number; x: number; y: number; z: number; age: number; got: number; g: THREE.Group; disc: THREE.MeshBasicMaterial; label: HTMLDivElement; on: boolean }
interface Bolt { pts: THREE.Vector3[]; life: number; max: number; w: number }
interface PartOpts { ink?: string; rim?: number; spec?: number; emit?: number; thick?: number; outline?: boolean; map?: THREE.Texture; rep?: [number, number] }

const MAX_BOLT_SEG = 240;

export class FlightEngine {
  private r!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(42, 1, 0.5, 3200);
  private L = {
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uSunCol: { value: new THREE.Color() },
    uSkyAmb: { value: new THREE.Color() },
    uGroundAmb: { value: new THREE.Color() },
    uRimCol: { value: new THREE.Color() },
    uFlash: { value: 0 },
  };
  private Wu = {
    uWorld: { value: 0 },
    uScroll: { value: 0 },
    uTime: { value: 0 },
    uFogCol: { value: new THREE.Color() },
    uFogDen: { value: 1 / 600 },
    uZenith: { value: new THREE.Color() },
    uHorizon: { value: new THREE.Color() },
  };
  private streakMat!: THREE.ShaderMaterial;
  private streakGeo!: THREE.InstancedBufferGeometry;
  private streakN = 0;
  private dustMat!: THREE.ShaderMaterial;
  private dust!: THREE.Points;
  private pGeo!: THREE.BufferGeometry;
  private pMat!: THREE.ShaderMaterial;
  private pN = 0;
  private pHead = 0;
  private pv!: Float32Array;
  private boltGeo!: THREE.BufferGeometry;
  private bolts: Bolt[] = [];
  private stormT = 3;
  private flashes = false;
  private wingGeo!: THREE.BufferGeometry;
  private cardGeo!: THREE.PlaneGeometry;
  private scalesTex!: THREE.Texture;
  private byEl = {} as Record<El, Bird>;
  private order: Bird[] = [];
  private riderG = new THREE.Group();
  private scarf: { uBoost: U }[] = [];
  private rings: Ring[] = [];
  private ringNext = 0;
  private ringDist = 0;
  private disposables: { dispose: () => void }[] = [];

  private W = 1;
  private H = 1;
  private dpr = 1;
  private scroll = 0;
  private speed = 0;
  private boost = 0;
  private boostPulse = 0;
  private holding = false;
  private pressAt = -9;
  private pressX = 0;
  private pressY = 0;
  private target = { x: 0, y: 0 };
  private lastPointer = -99;
  private t = 0;
  private introT = 0;
  private introDone = false;
  private started = false;
  private qual = 1;
  private perfAcc = 0;
  private perfN = 0;
  private raf = 0;
  private last = 0;
  private visible = true;
  private dead = false;
  private hoverState: 'ring' | 'bird' | null = null;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private camPos = new THREE.Vector3(0, ALT + 70, 70);
  private camLook = new THREE.Vector3(0, ALT - 6, -30);
  private v3 = new THREE.Vector3();
  private v3b = new THREE.Vector3();
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private riderEl: El;

  constructor(private canvas: HTMLCanvasElement, private opts: FlightOpts) {
    this.riderEl = opts.rider;
    THREE.ColorManagement.enabled = false;
    try {
      this.r = new THREE.WebGLRenderer({ canvas, antialias: !opts.mobile, alpha: false, powerPreference: 'high-performance' });
    } catch {
      opts.onFail();
      this.ro = new ResizeObserver(() => {});
      this.io = new IntersectionObserver(() => {});
      this.dead = true;
      return;
    }
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;

    this.scalesTex = this.tex(paintScales(), true);
    this.buildWorld();
    this.buildStreaks(opts.mobile ? 160 : 320);
    this.buildDust(opts.mobile ? 260 : 600);
    this.buildParticles(opts.mobile ? 500 : 1100);
    this.buildBolts();
    this.buildWingGeo(opts.mobile ? 28 : 40, opts.mobile ? 8 : 12);
    this.cardGeo = this.track(new THREE.PlaneGeometry(1, 1, 1, 16));
    for (const el of ELEMENTS) this.byEl[el] = this.buildBird(el);
    this.buildRider();
    for (let i = 0; i < 4; i++) this.rings.push(this.buildRing());
    this.lights();
    // swap in real 3D models where public/models has them; the drawn birds stay until they arrive
    void this.loadModels();

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.kick();
    });
    this.io.observe(canvas);
    document.addEventListener('visibilitychange', this.kick);
    if (import.meta.env.DEV) (window as unknown as { __flight: unknown }).__flight = this;

    this.setRider(opts.rider, true);
    this.order.forEach((b) => {
      b.x = OFFS[b.slot].x;
      b.y = OFFS[b.slot].y - 4;
      b.z = 34 + b.slot * 5;
    });
    this.resize();

    if (opts.reduced) {
      this.introT = 1;
      this.introDone = true;
      this.order.forEach((b) => {
        b.x = OFFS[b.slot].x;
        b.y = OFFS[b.slot].y;
        b.z = OFFS[b.slot].z;
        b.phase = 1.2;
      });
      this.frame(performance.now(), true);
      opts.onIntroDone();
    } else this.kick();
  }

  /* ---------------- helpers ---------------- */

  private track<T extends { dispose: () => void }>(o: T) {
    this.disposables.push(o);
    return o;
  }

  private tex(cv: HTMLCanvasElement, repeat = false) {
    const t = this.track(new THREE.CanvasTexture(cv));
    t.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
    t.colorSpace = THREE.NoColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  private mat(vertexShader: string, fragmentShader: string, uniforms: Record<string, unknown>, extra: Partial<THREE.ShaderMaterialParameters> = {}) {
    return this.track(new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: uniforms as Record<string, THREE.IUniform>, ...extra }));
  }

  private sphere(sx: number, sy: number, sz: number, pos: V3, rot?: V3, seg = 28) {
    const g = new THREE.SphereGeometry(1, seg, Math.max(8, Math.round(seg * 0.7)));
    g.scale(sx, sy, sz);
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    g.translate(...pos);
    return this.track(g);
  }

  private cyl(a: V3, b: V3, r0: number, r1: number, seg = 12) {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const d = B.clone().sub(A);
    const g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
    return this.track(g);
  }

  /** Cone with its base at `base`, pointing along `dir`. */
  private cone(base: V3, dir: V3, len: number, r: number, seg = 10) {
    const g = new THREE.ConeGeometry(r, len, seg, 1);
    g.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...base), q, new THREE.Vector3(1, 1, 1)));
    return this.track(g);
  }

  /** Toon-shaded part with an ink outline (inverted hull). */
  private part(geo: THREE.BufferGeometry, color: string, parent: THREE.Object3D, o: PartOpts = {}) {
    const U: Record<string, unknown> = {
      ...this.L,
      uCol: { value: new THREE.Color(color) },
      uRimAmt: { value: o.rim ?? 1 },
      uSpec: { value: o.spec ?? 0.2 },
      uEmit: { value: o.emit ?? 0 },
      uThick: { value: o.thick ?? 0.035 },
    };
    const defines: Record<string, string> = {};
    if (o.map) {
      U.uMap = { value: o.map };
      U.uRep = { value: new THREE.Vector2(...(o.rep ?? [1, 1])) };
      defines.USE_MAP = '';
    }
    const main = new THREE.Mesh(geo, this.mat(TOON_V, TOON_F, U, { defines }));
    parent.add(main);
    if (o.outline !== false) {
      const line = new THREE.Mesh(geo, this.mat(TOON_V, TOON_F, { ...U, uCol: { value: new THREE.Color(o.ink ?? '#1D2140') } }, { defines: { OUTLINE: '' }, side: THREE.BackSide }));
      parent.add(line);
    }
    return main;
  }

  /* ---------------- world ---------------- */

  /* Painted world: a backdrop for the sky, a scrolling painted ground, a cloud
     deck below the flock, upright painted peaks and cumulus sprites. */
  private Fog = { uFogCol: { value: new THREE.Color() }, uFogNear: { value: 120 }, uFogFar: { value: 900 }, uFlash: this.L.uFlash };
  private backU = { uMap: { value: null as THREE.Texture | null }, uHorizon: { value: HORIZON_V }, uDrift: { value: 0 }, uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() } };
  private groundU = { uMap: { value: null as THREE.Texture | null }, uDeck: { value: null as THREE.Texture | null }, uTile: { value: 420 }, uDeckTile: { value: 300 }, uShadow: { value: 0.3 }, uTint: { value: new THREE.Color('#fff') }, uSea: { value: 0 }, uSunDir: this.L.uSun, uSunCol: this.L.uSunCol };
  private deckU = { uMap: { value: null as THREE.Texture | null }, uTile: { value: 300 }, uOpacity: { value: 1 } };
  private propU = { uMap: { value: null as THREE.Texture | null }, uZMin: { value: -1000 }, uZLen: { value: 1100 } };
  private puffU = { uMap: { value: null as THREE.Texture | null }, uZMin: { value: -1000 }, uZLen: { value: 1100 }, uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uHi: { value: new THREE.Color() }, uOpacity: { value: 1 } };
  private deck!: THREE.Mesh;
  private props!: THREE.Mesh;
  private propGeo!: THREE.InstancedBufferGeometry;
  private puffGeo!: THREE.InstancedBufferGeometry;
  private worldTex: Partial<Record<El, { back: THREE.Texture; ground: THREE.Texture; deck: THREE.Texture; props: THREE.Texture }>> = {};

  private buildWorld() {
    const big = !this.opts.mobile;
    // painted backdrop, drawn first as a full-screen pass
    const bq = new THREE.Mesh(this.track(new THREE.PlaneGeometry(2, 2)), this.mat(BACK_V, BACK_F, { ...this.backU, uFogCol: this.Fog.uFogCol, uFlash: this.L.uFlash }, { depthWrite: false, depthTest: false }));
    bq.frustumCulled = false;
    bq.renderOrder = -10;
    this.scene.add(bq);

    // painted ground
    const ground = new THREE.Mesh(this.track(new THREE.PlaneGeometry(3600, 1700).rotateX(-Math.PI / 2).translate(0, 0, -750)), this.mat(PLANE_V, GROUND_F, { ...this.groundU, ...this.Fog, uScroll: this.Wu.uScroll, uTime: this.Wu.uTime }, { depthWrite: false }));
    ground.frustumCulled = false;
    ground.renderOrder = -5;
    this.scene.add(ground);

    // cloud deck between the ground and the flock
    this.deck = new THREE.Mesh(this.track(new THREE.PlaneGeometry(3600, 1700).rotateX(-Math.PI / 2).translate(0, 18, -750)), this.mat(PLANE_V, DECK_F, { ...this.deckU, ...this.Fog, uScroll: this.Wu.uScroll }, { transparent: true, depthWrite: false }));
    this.deck.frustumCulled = false;
    this.deck.renderOrder = 4;
    this.scene.add(this.deck);

    const quad = () => {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      return this.track(g);
    };

    // upright painted peaks, kept off the flight corridor
    const np = big ? 46 : 26;
    this.propGeo = quad();
    {
      const P = new Float32Array(np * 4);
      const V = new Float32Array(np * 2);
      for (let i = 0; i < np; i++) {
        const side = i % 2 ? 1 : -1;
        const far = Math.random();
        P.set([side * rnd(70, 140 + far * 420), -2, rnd(-1000, 100), rnd(45, 95) * (1 + far * 0.8)], i * 4);
        V.set([Math.floor(Math.random() * 4), 1], i * 2);
      }
      this.propGeo.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
      this.propGeo.setAttribute('aV', new THREE.InstancedBufferAttribute(V, 2));
      this.propGeo.instanceCount = np;
    }
    this.props = new THREE.Mesh(this.propGeo, this.mat(SPRITE_V, PROP_F, { ...this.propU, ...this.Fog, uScroll: this.Wu.uScroll }));
    this.props.frustumCulled = false;
    this.props.renderOrder = -4;
    this.scene.add(this.props);

    // cumulus sprites at and above flight height, beside the corridor
    const nc = big ? 34 : 18;
    this.puffGeo = quad();
    {
      const P = new Float32Array(nc * 4);
      const V = new Float32Array(nc * 2);
      for (let i = 0; i < nc; i++) {
        const side = i % 2 ? 1 : -1;
        const high = i % 3 === 0;
        P.set([side * rnd(high ? 10 : 42, 260), high ? rnd(64, 92) : rnd(16, 40), rnd(-1000, 100), rnd(26, 58)], i * 4);
        V.set([Math.floor(Math.random() * 4), 1.8], i * 2);
      }
      this.puffGeo.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
      this.puffGeo.setAttribute('aV', new THREE.InstancedBufferAttribute(V, 2));
      this.puffGeo.instanceCount = nc;
    }
    this.puffU.uMap.value = this.tex(paintCloudAtlas(big ? 1024 : 512));
    const puffs = new THREE.Mesh(this.puffGeo, this.mat(SPRITE_V, PUFF_F, { ...this.puffU, ...this.Fog, uScroll: this.Wu.uScroll }, { transparent: true, depthWrite: false }));
    puffs.frustumCulled = false;
    puffs.renderOrder = 6;
    this.scene.add(puffs);
  }

  private worldTextures(el: El) {
    let w = this.worldTex[el];
    if (!w) {
      const big = !this.opts.mobile;
      const t = (cv: HTMLCanvasElement, rep: boolean) => {
        const x = this.tex(cv, rep);
        x.generateMipmaps = true;
        x.minFilter = THREE.LinearMipmapLinearFilter;
        return x;
      };
      const back = t(paintBackdrop(el, big ? 2048 : 1280), false);
      back.wrapS = THREE.RepeatWrapping;
      w = { back, ground: t(paintGround(el, big ? 1024 : 768), true), deck: t(paintDeck(el, big ? 1024 : 768), true), props: t(paintProps(el, big ? 1024 : 512), false) };
      this.worldTex[el] = w;
    }
    return w;
  }

  private buildStreaks(n: number) {
    const base = new THREE.InstancedBufferGeometry();
    base.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3));
    base.setIndex([0, 1, 2, 0, 2, 3]);
    const A = new Float32Array(n * 4);
    const B = new Float32Array(n * 3);
    const C = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = (Math.random() < 0.5 ? -1 : 1) * rnd(2, 26);
      A.set([x, rnd(-9, 9), rnd(-STREAK_R, STREAK_R), rnd(1.6, 2.6)], i * 4);
      B.set([rnd(2, 9), rnd(0.03, 0.09), rnd(0.25, 0.6)], i * 3);
      const w = rnd(0.85, 1);
      C.set([w, w, w], i * 3);
    }
    base.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
    base.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 3));
    base.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 3));
    base.instanceCount = n;
    this.streakN = n;
    this.streakGeo = this.track(base);
    this.streakMat = this.mat(STREAK_V, STREAK_F, { uS: { value: 0 }, uBoost: { value: 0 }, uR: { value: STREAK_R }, uTint: { value: new THREE.Color('#ffffff') } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(base, this.streakMat);
    m.frustumCulled = false;
    m.renderOrder = 8;
    m.position.y = ALT;
    this.scene.add(m);
  }

  private buildDust(n: number) {
    const g = new THREE.BufferGeometry();
    const P = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) P.set([rnd(-45, 45), rnd(-20, 20), rnd(-110, 30), Math.random()], i * 4);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aP', new THREE.BufferAttribute(P, 4));
    this.track(g);
    this.dustMat = this.mat(DUST_V, DUST_F, { uS: { value: 0 }, uTime: this.Wu.uTime, uPx: { value: 500 }, uSize: { value: 0.3 }, uRise: { value: 0 }, uCol: { value: new THREE.Color('#fff') } }, { transparent: true, depthWrite: false });
    this.dust = new THREE.Points(g, this.dustMat);
    this.dust.frustumCulled = false;
    this.dust.position.y = ALT;
    this.dust.renderOrder = 9;
    this.scene.add(this.dust);
  }

  private buildParticles(n: number) {
    this.pN = n;
    this.pv = new Float32Array(n * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSz', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAl', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    this.pGeo = this.track(g);
    this.pMat = this.mat(PART_V, PART_F, { uPx: { value: 500 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const p = new THREE.Points(g, this.pMat);
    p.frustumCulled = false;
    p.renderOrder = 10;
    this.scene.add(p);
  }

  private buildBolts() {
    const n = MAX_BOLT_SEG;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(n * 4), 1).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(n * 8);
    const idx: number[] = [];
    for (let i = 0; i < n; i++) {
      uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8);
      const a = i * 4;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.setDrawRange(0, 0);
    this.boltGeo = this.track(g);
    const m = new THREE.Mesh(g, this.mat(BOLT_V, BOLT_F, {}, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    m.renderOrder = 11;
    this.scene.add(m);
  }

  private buildWingGeo(S: number, Cn: number) {
    const pos: number[] = [];
    const sc: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= Cn; j++)
      for (let i = 0; i <= S; i++) {
        pos.push(i / S, 0, j / Cn);
        sc.push(i / S, j / Cn);
      }
    for (let j = 0; j < Cn; j++)
      for (let i = 0; i < S; i++) {
        const a = j * (S + 1) + i;
        idx.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('sc', new THREE.Float32BufferAttribute(sc, 2));
    g.setIndex(idx);
    this.wingGeo = this.track(g);
  }

  /* ---------------- birds ---------------- */

  private flameCard(parent: THREE.Object3D, pos: V3, rotX: number, rotY: number, sx: number, sy: number, seed: number) {
    const geo = this.track(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0));
    const m = this.mat(FLAT_V, FLAMECARD_F, { uTime: this.Wu.uTime, uSeed: { value: seed } }, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
    for (const k of [0, 1]) {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(...pos);
      mesh.rotation.set(rotX, rotY + k * (Math.PI / 2), 0, 'YXZ');
      mesh.scale.set(sx, sy, 1);
      mesh.renderOrder = 12;
      parent.add(mesh);
    }
  }

  private buildBird(el: El): Bird {
    const B = BIRD[el];
    // `g` holds the code-drawn bird. It sits inside `outer`, which is what flies,
    // so a real 3D model can replace `g` later without touching the motion.
    const g = new THREE.Group();
    g.name = 'drawn';
    const ink = B.ink;
    const sc = { map: this.scalesTex, ink };

    // body and chest, with painted scalloped feathers
    this.part(this.sphere(0.66, 0.56, 1.38, [0, 0, 0.1]), B.body, g, { ...sc, rep: [7, 5] });
    this.part(this.sphere(0.54, 0.46, 0.95, [0, -0.16, -0.38]), B.belly, g, { ...sc, rep: [6, 4], rim: 0.6 });
    // neck and head
    const nk: V3 = el === 'ice' ? [0, 0.5, -1.75] : el === 'fire' ? [0, 0.62, -1.9] : [0, 0.45, -1.7];
    this.part(this.cyl([0, 0.12, -0.9], nk, 0.42, 0.27, 16), B.body, g, { ...sc, rep: [5, 3] });
    if (el === 'ice') this.part(this.sphere(0.36, 0.34, 0.5, [0, 0.12, -1.25], [0.5, 0, 0]), B.belly, g, { ...sc, rep: [4, 3], rim: 0.6 });
    const hd: V3 = [nk[0], nk[1] + 0.08, nk[2] - 0.2];
    this.part(this.sphere(0.36, 0.33, 0.46, hd), B.head, g, { ...sc, rep: [4, 3] });

    // beak: upper and lower halves
    const bl = el === 'ice' ? 0.55 : el === 'fire' ? 1.05 : 0.95;
    const bb: V3 = [hd[0], hd[1] - 0.04, hd[2] - 0.36];
    this.part(this.cone(bb, [0, -0.12, -1], bl, 0.13, 12), B.beak, g, { ink, spec: 0.5 });
    this.part(this.cone([bb[0], bb[1] - 0.07, bb[2] + 0.02], [0, -0.3, -1], bl * 0.75, 0.09, 10), B.beakTip, g, { ink, spec: 0.3 });

    // eyes: dark iris, a glint and a fierce brow
    for (const s of [-1, 1]) {
      const e: V3 = [hd[0] + s * 0.27, hd[1] + 0.06, hd[2] - 0.2];
      this.part(this.sphere(0.075, 0.085, 0.1, e, undefined, 14), B.eye, g, { ink, outline: false, spec: 1.2, rim: 0 });
      this.part(this.sphere(0.028, 0.028, 0.028, [e[0] + s * 0.05, e[1] + 0.035, e[2] - 0.03], undefined, 8), '#FFFFFF', g, { outline: false, emit: 0.6, rim: 0 });
      this.part(this.sphere(0.09, 0.035, 0.2, [e[0] - s * 0.02, e[1] + 0.09, e[2] + 0.01], [0, 0, s * 0.35], 12), B.crest, g, { ink, thick: 0.015 });
    }

    // crests
    if (el === 'ice') {
      for (let i = 0; i < 4; i++) {
        const a = -0.35 + i * 0.23;
        const geo = this.cone([hd[0] + (i - 1.5) * 0.06, hd[1] + 0.22, hd[2] - 0.12], [Math.sin(a) * 0.5, 0.75, 0.9 - i * 0.1], 0.75 - Math.abs(i - 1.5) * 0.12, 0.1, 6);
        geo.scale(1, 1, 1);
        this.part(geo, B.crest, g, { ink, thick: 0.02, spec: 0.5 });
      }
    } else if (el === 'thunder') {
      for (let i = 0; i < 9; i++) {
        const a = -1.25 + i * (2.5 / 8);
        this.part(this.cone([hd[0] + Math.sin(a) * 0.2, hd[1] + 0.1 + Math.cos(a) * 0.12, hd[2] + 0.05], [Math.sin(a), Math.cos(a) * 0.7 + 0.2, 0.9], 0.9 - Math.abs(a) * 0.25, 0.09, 5), B.crest, g, { ink, thick: 0.02 });
      }
      // spiky ruff on the chest and back
      for (let i = 0; i < 14; i++) {
        const s = i % 2 ? 1 : -1;
        const f = Math.floor(i / 2) / 6;
        this.part(this.cone([s * 0.5, 0.05 + f * 0.25, -0.9 + f * 1.6], [s, 0.25, 0.9], 0.75 - f * 0.3, 0.1, 5), i % 4 < 2 ? B.crest : '#2B2731', g, { ink, thick: 0.02 });
      }
    } else {
      // head engulfed in flame: a crown of tongues sweeping back, plus flames down the neck
      const crown: [number, number, number, number, number][] = [
        [0, 0.28, 0.0, 1.05, 2.9], [-0.16, 0.22, 0.1, 1.2, 2.3], [0.16, 0.22, 0.1, 1.2, 2.3],
        [0, 0.18, 0.4, 1.3, 2.6], [-0.22, 0.05, 0.25, 1.45, 1.8], [0.22, 0.05, 0.25, 1.45, 1.8],
      ];
      crown.forEach(([x, y, z, rx, len], i) => this.flameCard(g, [hd[0] + x, hd[1] + y, hd[2] + z], rx, x * 1.2, 1.15, len, i * 1.7));
      for (let i = 0; i < 4; i++) this.flameCard(g, [0, 0.62 - i * 0.12, -1.55 + i * 0.32], 1.35, 0, 1.0, 1.7 - i * 0.2, 11 + i);
    }

    // trailing legs with toes
    for (const s of [-1, 1]) {
      this.part(this.cyl([s * 0.24, -0.3, 0.75], [s * 0.3, -0.5, 1.85], 0.12, 0.07), B.body, g, { ink });
      this.part(this.cyl([s * 0.3, -0.5, 1.85], [s * 0.32, -0.6, 2.55], 0.06, 0.05), B.legs, g, { ink, spec: 0.3 });
      for (const f of [-1, 0, 1]) this.part(this.cone([s * 0.32, -0.6, 2.55], [f * 0.35 + s * 0.1, -0.15, 1], 0.38, 0.035, 6), B.legs, g, { ink, thick: 0.015 });
    }

    // tail
    const tail = { uBoost: { value: 0 }, uExt: { value: 1 } };
    if (el === 'ice') {
      for (const [side, len] of [[-1, 7.5], [1, 8.2], [0.25, 5.5]] as const) {
        const geo = this.track(new THREE.PlaneGeometry(1, 1, 1, this.opts.mobile ? 40 : 64));
        const m = new THREE.Mesh(
          geo,
          this.mat(RIBBON_V, RIBBON_F, { ...this.L, uTime: this.Wu.uTime, uSide: { value: side }, uLen: { value: len }, uBoost: tail.uBoost, uA: { value: new THREE.Color(B.ribbonA) }, uB: { value: new THREE.Color(B.ribbonB) }, uInk: { value: new THREE.Color(B.ink) } }, { side: THREE.DoubleSide })
        );
        m.position.set(0, 0.05, 1.3);
        m.frustumCulled = false;
        g.add(m);
      }
    } else {
      const U = { ...this.L, uTime: this.Wu.uTime, uMap: { value: this.tex(paintTail(el)) }, uW: { value: el === 'fire' ? 2.6 : 2.8 }, uLen: { value: el === 'fire' ? 3.4 : 2.9 }, uAmp: { value: 1 }, uTilt: { value: -0.08 }, uExt: tail.uExt };
      const m = new THREE.Mesh(this.cardGeo, this.mat(CARD_V, FEATHER_F, U, { side: THREE.DoubleSide }));
      m.position.set(0, 0.1, 1.15);
      m.frustumCulled = false;
      g.add(m);
      if (el === 'fire') for (let i = 0; i < 7; i++) this.flameCard(g, [(i - 3) * 0.42, 0.05, 3.3 - Math.abs(i - 3) * 0.35], 1.45, (i - 3) * 0.22, 1.25, 3.4 - Math.abs(i - 3) * 0.35, i * 1.3);
    }

    // wings: painted sheets bent on the GPU
    const span = 4.9;
    const u: WingU = {
      uSpan: { value: span },
      uChord: { value: span / 2 },
      uRootX: { value: 0.42 },
      uA1: { value: 0 },
      uA2: { value: 0 },
      uTwist: { value: 0 },
      uSweep: { value: 0 },
      uFlut: { value: 0.03 },
      uExt: { value: 1 },
    };
    const map = this.tex(paintWing(el));
    const flameExt = { value: 1.8 };
    for (const mir of [1, -1]) {
      const U = { ...this.L, ...u, uTime: this.Wu.uTime, uMirror: { value: mir }, uMap: { value: map } };
      const w = new THREE.Mesh(this.wingGeo, this.mat(WING_V, FEATHER_F, U, { side: THREE.DoubleSide }));
      w.position.set(0, 0.3, -0.62);
      w.frustumCulled = false;
      g.add(w);
      if (el === 'fire') {
        // a second, longer sheet behind the wing carries the flames past the trailing edge
        const f = new THREE.Mesh(this.wingGeo, this.mat(WING_V, FLAME_F, { ...U, uExt: flameExt }, { side: THREE.DoubleSide, transparent: true, depthWrite: false }));
        f.position.copy(w.position);
        f.frustumCulled = false;
        f.renderOrder = 12;
        g.add(f);
      }
    }

    const outer = new THREE.Group();
    outer.add(g);
    this.scene.add(outer);
    return { el, slot: 0, g: outer, drawn: g, u, tail, flameExt, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, roll: 0, phase: Math.random() * 6, scale: 1, barrel: -1, emit: 0, arcT: 0.5 };
  }

  /* ---------------- real 3D models ---------------- */

  private hemi = new THREE.HemisphereLight('#ffffff', '#555555', 1.1);
  private sunLight = new THREE.DirectionalLight('#ffffff', 2.4);

  /** Lights for loaded models (the drawn birds light themselves in their shaders). */
  private lights() {
    this.sunLight.position.set(-30, 60, -40);
    this.scene.add(this.hemi, this.sunLight, this.sunLight.target);
  }

  private async loadModels() {
    const [{ GLTFLoader }, { MeshoptDecoder }, { DRACOLoader }] = await Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/libs/meshopt_decoder.module.js'),
      import('three/examples/jsm/loaders/DRACOLoader.js'),
    ]);
    const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(draco);
    const load = async (key: El | 'rider') => {
      const cfg = MODELS[key];
      try {
        // ask first so a missing file doesn't print a 404 parse error
        const head = await fetch(cfg.url, { method: 'HEAD' });
        if (!head.ok || !(head.headers.get('content-type') || '').match(/gltf|octet|model/)) return null;
        const gltf = await loader.loadAsync(cfg.url);
        if (this.dead) {
          if (import.meta.env.DEV) console.warn(`flight: engine gone before ${cfg.url} arrived`);
          return null;
        }
        return { gltf, cfg };
      } catch (e) {
        console.warn(`flight: couldn't load ${cfg.url}`, e);
        return null;
      }
    };
    const results = await Promise.all([...ELEMENTS.map((el) => load(el)), load('rider')]);
    ELEMENTS.forEach((el, i) => {
      const r = results[i];
      if (r) this.useModel(this.byEl[el], r.gltf, r.cfg);
    });
    const rider = results[ELEMENTS.length];
    if (rider) this.useRiderModel(rider.gltf, rider.cfg);
    draco.dispose();
    if (this.opts.reduced) this.frame(performance.now(), true);
  }

  /** Scale, centre and turn a loaded model so it fits the slot of the drawn one. */
  private fit(root: THREE.Object3D, cfg: ModelCfg) {
    const wrap = new THREE.Group();
    wrap.add(root);
    root.rotation.set(cfg.rotX ?? 0, cfg.rotY, 0);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const span = cfg.fitBy === 'x' ? size.x : size.y;
    const s = span > 0 ? cfg.size / span : 1;
    root.scale.setScalar(s);
    root.updateMatrixWorld(true);
    const b2 = new THREE.Box3().setFromObject(root);
    const c = b2.getCenter(new THREE.Vector3());
    // centre on x/z; for the rider, stand it on its feet
    root.position.set(-c.x, cfg.fitBy === 'y' ? -b2.min.y : -c.y, -c.z);
    if (cfg.offset) wrap.position.set(...cfg.offset);
    let tris = 0;
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.frustumCulled = false;
      m.castShadow = false;
      const g = m.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        const sm = mat as THREE.MeshStandardMaterial;
        if (sm.map) sm.map.anisotropy = Math.min(8, this.r.capabilities.getMaxAnisotropy());
        // generated models often come out too shiny or too metallic for feathers
        if ('metalness' in sm) sm.metalness = Math.min(sm.metalness, 0.15);
        if ('roughness' in sm) sm.roughness = Math.max(sm.roughness, 0.55);
        this.track(sm);
      }
      this.track(g);
    });
    if (tris > TRIANGLE_BUDGET) console.warn(`flight: ${cfg.url} has ${Math.round(tris).toLocaleString()} triangles (budget ${TRIANGLE_BUDGET.toLocaleString()}). Run: node scripts/models.mjs`);
    return wrap;
  }

  private mixerFor(root: THREE.Object3D, clips: THREE.AnimationClip[], want?: string) {
    if (!clips.length) return undefined;
    const clip = (want && clips.find((c) => c.name.toLowerCase().includes(want))) || clips[0];
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(clip).play();
    return mixer;
  }

  private useModel(b: Bird, gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }, cfg: ModelCfg) {
    const wrap = this.fit(gltf.scene, cfg);
    b.drawn.visible = false;
    b.g.add(wrap);
    b.model = { root: wrap, mixer: this.mixerFor(gltf.scene, gltf.animations, cfg.clip) };
  }

  private useRiderModel(gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }, cfg: ModelCfg) {
    const wrap = this.fit(gltf.scene, cfg);
    for (const c of [...this.riderG.children]) c.visible = false;
    this.riderG.add(wrap);
    this.riderMixer = this.mixerFor(gltf.scene, gltf.animations, cfg.clip);
  }

  private riderMixer?: THREE.AnimationMixer;

  /** You: same jacket, backpack, headphones and hair as the walker on the landing, leaning into the wind. */
  private buildRider() {
    const g = this.riderG;
    const W = WALKER;
    const o: PartOpts = { ink: '#07080C', thick: 0.022, rim: 1.2, spec: 0.15 };
    // legs straddling the bird, knees forward
    for (const s of [-1, 1]) {
      this.part(this.cyl([s * 0.15, 0.68, -0.1], [s * 0.5, 0.5, -0.45], 0.11, 0.095), W.pants, g, o);
      this.part(this.cyl([s * 0.5, 0.5, -0.45], [s * 0.6, 0.08, -0.15], 0.09, 0.075), W.pants, g, o);
      this.part(this.sphere(0.085, 0.08, 0.17, [s * 0.62, 0.02, -0.2], [0.4, 0, 0], 14), W.shoe, g, o);
      this.part(this.sphere(0.088, 0.035, 0.175, [s * 0.62, -0.04, -0.18], [0.4, 0, 0], 12), W.sole, g, { ...o, outline: false });
    }
    this.part(this.sphere(0.27, 0.17, 0.24, [0, 0.7, -0.08]), W.pants, g, o);
    // torso leaning forward, jacket with a zip line
    this.part(this.sphere(0.3, 0.38, 0.22, [0, 0.98, -0.36], [-0.75, 0, 0]), W.jacket, g, o);
    this.part(this.cyl([0, 0.86, -0.6], [0, 1.18, -0.73], 0.012, 0.012, 6), W.accent, g, { ...o, outline: false, emit: 0.2 });
    this.part(this.sphere(0.15, 0.07, 0.12, [0, 1.2, -0.62]), '#ECEEF3', g, o);
    // backpack with straps and a reflective stripe
    this.part(this.sphere(0.27, 0.32, 0.15, [0, 1.06, -0.17], [-0.75, 0, 0]), W.backpack, g, o);
    this.part(this.sphere(0.2, 0.1, 0.1, [0, 0.82, -0.04], [-0.75, 0, 0]), W.backpack, g, o);
    this.part(this.cyl([-0.18, 1.2, -0.22], [0.18, 1.2, -0.22], 0.02, 0.02, 6), W.accent, g, { ...o, outline: false, emit: 0.35 });
    for (const s of [-1, 1]) this.part(this.cyl([s * 0.17, 1.28, -0.4], [s * 0.2, 0.86, -0.22], 0.03, 0.03, 6), '#0E0F15', g, { ...o, outline: false });
    // arms reaching to the neck feathers
    for (const s of [-1, 1]) {
      this.part(this.cyl([s * 0.3, 1.16, -0.5], [s * 0.36, 0.92, -0.88], 0.085, 0.075), W.jacket, g, o);
      this.part(this.cyl([s * 0.36, 0.92, -0.88], [s * 0.2, 0.66, -1.2], 0.075, 0.06), W.jacket, g, o);
      this.part(this.sphere(0.075, 0.065, 0.09, [s * 0.18, 0.62, -1.26], undefined, 12), W.skin, g, o);
    }
    // head, hair blown back, headphones
    const h: V3 = [0, 1.36, -0.72];
    this.part(this.sphere(0.17, 0.19, 0.18, h), W.skin, g, o);
    this.part(this.sphere(0.185, 0.17, 0.2, [h[0], h[1] + 0.05, h[2] + 0.03]), W.hair, g, { ...o, rim: 0.8, spec: 0.5 });
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.32;
      this.part(this.cone([h[0] + Math.sin(a) * 0.12, h[1] + 0.1 + Math.cos(a) * 0.04, h[2] + 0.08], [Math.sin(a) * 0.4, 0.25, 1], 0.32 - Math.abs(i - 3) * 0.03, 0.07, 6), W.hair, g, { ...o, thick: 0.012, rim: 0.8 });
    }
    const band = this.track(new THREE.TorusGeometry(0.205, 0.024, 8, 24, Math.PI));
    band.translate(h[0], h[1] + 0.02, h[2] + 0.02);
    this.part(band, W.phones, g, o);
    for (const s of [-1, 1]) {
      this.part(this.cyl([h[0] + s * 0.17, h[1] + 0.0, h[2]], [h[0] + s * 0.23, h[1] + 0.0, h[2]], 0.08, 0.08, 16), W.phones, g, o);
      this.part(this.cyl([h[0] + s * 0.23, h[1], h[2]], [h[0] + s * 0.245, h[1], h[2]], 0.06, 0.06, 16), W.pad, g, { ...o, outline: false, emit: 0.15 });
    }
    // red scarf streaming behind you
    const geo = this.track(new THREE.PlaneGeometry(1, 1, 1, 24));
    const scarfU = { uBoost: { value: 0 } };
    const m = new THREE.Mesh(geo, this.mat(RIBBON_V, RIBBON_F, { ...this.L, uTime: this.Wu.uTime, uSide: { value: 0.15 }, uLen: { value: 4.5 }, uBoost: scarfU.uBoost, uA: { value: new THREE.Color(W.scarf) }, uB: { value: new THREE.Color('#8E2620') }, uInk: { value: new THREE.Color('#3A0E0A') } }, { side: THREE.DoubleSide }));
    m.scale.setScalar(0.32);
    m.position.set(0, 1.2, -0.58);
    m.frustumCulled = false;
    g.add(m);
    this.scarf.push(scarfU);
  }

  private buildRing(): Ring {
    const g = new THREE.Group();
    this.part(this.track(new THREE.TorusGeometry(RING_R, 0.16, 12, 72)), '#F5F0E4', g, { ink: '#2A3150', thick: 0.05, emit: 0.25, spec: 0.6 });
    this.part(this.track(new THREE.TorusGeometry(RING_R * 0.82, 0.04, 6, 72)), '#FFFFFF', g, { outline: false, emit: 0.6 });
    const disc = this.track(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    const dm = new THREE.Mesh(this.track(new THREE.CircleGeometry(RING_R - 0.12, 64)), disc);
    g.add(dm);
    g.visible = false;
    this.scene.add(g);
    const label = document.createElement('div');
    label.className = 'flight-label';
    label.style.opacity = '0';
    this.opts.labels.appendChild(label);
    return { idx: 0, x: 0, y: 0, z: 0, age: 0, got: -1, g, disc, label, on: false };
  }

  /* ---------------- choosing a bird ---------------- */

  /** Ride a different bird. Its world comes with it. */
  setRider(el: El, first = false) {
    if (this.dead) return;
    this.riderEl = el;
    const sides = ELEMENTS.filter((e) => e !== el);
    this.order = [this.byEl[sides[0]], this.byEl[el], this.byEl[sides[1]]];
    this.order.forEach((b, slot) => {
      b.slot = slot;
      b.scale = slot === 1 ? 1 : 0.82;
      b.g.scale.setScalar(b.scale);
    });
    this.byEl[el].g.add(this.riderG);
    const W = WORLD[el];
    this.Wu.uWorld.value = W.id;
    this.L.uSun.value.set(...W.sun).normalize();
    this.L.uSunCol.value.set(W.sunCol).multiplyScalar(W.sunPow);
    this.L.uSkyAmb.value.set(W.skyAmb);
    this.L.uGroundAmb.value.set(W.groundAmb);
    this.L.uRimCol.value.set(W.rim);
    // loaded models use real lights; match them to this world's sun and sky
    this.sunLight.color.set(W.sunCol);
    this.sunLight.intensity = 2.2 * W.sunPow;
    this.sunLight.position.set(W.sun[0] * 80, W.sun[1] * 80 + 10, W.sun[2] * 80);
    this.hemi.color.set(W.skyAmb);
    this.hemi.groundColor.set(W.groundAmb);
    const T = this.worldTextures(el);
    this.backU.uMap.value = T.back;
    this.groundU.uMap.value = T.ground;
    this.groundU.uDeck.value = T.deck;
    this.deckU.uMap.value = T.deck;
    this.propU.uMap.value = T.props;
    this.Fog.uFogCol.value.set(W.fog);
    this.Fog.uFogNear.value = W.fogNear;
    this.Fog.uFogFar.value = W.fogFar;
    this.groundU.uSea.value = el === 'fire' ? 1 : 0;
    this.groundU.uShadow.value = el === 'thunder' ? 0.42 : 0.28;
    this.deckU.uOpacity.value = W.deck;
    this.deck.visible = W.deck > 0;
    this.puffU.uLit.value.set(W.cloudLit);
    this.puffU.uShade.value.set(W.cloudShade);
    this.puffU.uHi.value.set(W.cloudHi);
    this.puffU.uOpacity.value = W.cloudOpacity;
    (this.streakMat.uniforms.uTint.value as THREE.Color).set(W.streak);
    (this.dustMat.uniforms.uCol.value as THREE.Color).set(W.dust);
    this.dustMat.uniforms.uSize.value = W.dustSize;
    this.dustMat.uniforms.uRise.value = W.dustRise;
    this.flashes = W.flashes;
    this.stormT = 1.5;
    this.r.setClearColor(new THREE.Color(W.fog));
    if (!first) {
      this.introT = Math.min(this.introT, 0.45);
      this.boostPulse = 0.8;
      if (this.opts.reduced) this.frame(performance.now(), true);
      this.kick();
    }
  }

  get rider() {
    return this.riderEl;
  }

  /* ---------------- sizing and coordinates ---------------- */

  private camK = 1;
  private fov = 42;

  private resize() {
    if (this.dead) return;
    const W = this.canvas.clientWidth || 1;
    const H = this.canvas.clientHeight || 1;
    this.W = W;
    this.H = H;
    const cap = this.opts.mobile ? 1.5 : 1.75;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.qual < 0.75 ? 1 : this.qual < 1 ? 1.25 : cap);
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(W, H, false);
    this.cam.aspect = W / H;
    // portrait screens: pull the camera back so the whole wingspan fits
    this.camK = Math.max(1, 1.05 / this.cam.aspect);
    this.cam.updateProjectionMatrix();
    this.updatePx();
    if (this.opts.reduced) this.frame(performance.now(), true);
    else this.kick();
  }

  private updatePx() {
    const px = (this.H * this.dpr) / (2 * Math.tan((this.cam.fov * Math.PI) / 360));
    this.pMat.uniforms.uPx.value = px;
    this.dustMat.uniforms.uPx.value = px;
  }

  private screen(x: number, y: number, z: number): [number, number, number] {
    this.v3b.set(x, y, z).project(this.cam);
    return [(this.v3b.x * 0.5 + 0.5) * this.W, (-this.v3b.y * 0.5 + 0.5) * this.H, this.v3b.z];
  }

  /** Screen pixels → a point on the flock's flying plane. */
  private ground(sx: number, sy: number): [number, number] | null {
    this.ray.setFromCamera(new THREE.Vector2((sx / this.W) * 2 - 1, -(sy / this.H) * 2 + 1), this.cam);
    const hit = this.ray.ray.intersectPlane(this.plane, this.v3b);
    return hit ? [hit.x, hit.y] : null;
  }

  /* ---------------- input ---------------- */

  setPointer(sx: number, sy: number) {
    if (this.dead) return;
    this.lastPointer = this.t;
    const p = this.ground(sx, sy);
    if (p) {
      this.target.x = clamp(p[0], -8, 8);
      this.target.y = clamp(p[1] - ALT, -4.5, 4.5);
    }
    const h = this.ringAt(sx, sy) ? 'ring' : this.birdAt(sx, sy) ? 'bird' : null;
    if (h !== this.hoverState) {
      this.hoverState = h;
      this.opts.onHover(h);
    }
  }
  press(sx: number, sy: number) {
    this.holding = true;
    this.pressAt = this.t;
    this.pressX = sx;
    this.pressY = sy;
  }
  release(sx: number, sy: number) {
    const short = this.t - this.pressAt < 0.22 && Math.hypot(sx - this.pressX, sy - this.pressY) < 10;
    this.holding = false;
    if (short) this.click(sx, sy);
  }
  leave() {
    this.holding = false;
    if (this.hoverState) {
      this.hoverState = null;
      this.opts.onHover(null);
    }
  }
  setHold(on: boolean) {
    this.holding = on;
    this.pressAt = on ? this.t - 1 : this.pressAt;
  }
  nudge(dx: number, dy: number) {
    this.lastPointer = this.t;
    this.target.x = clamp(this.target.x + dx * 1.8, -8, 8);
    this.target.y = clamp(this.target.y - dy * 1.2, -4.5, 4.5);
  }
  /** Bring the next project's ring right in front of you. */
  next() {
    if (this.dead) return;
    this.spawnRing(true);
    this.boostPulse = 0.9;
    this.kick();
  }
  private click(sx: number, sy: number) {
    const r = this.ringAt(sx, sy);
    if (r) {
      this.opts.onOpen(this.opts.projects[r.idx]);
      return;
    }
    const b = this.birdAt(sx, sy);
    if (b && b.barrel < 0) {
      b.barrel = 0;
      for (let i = 0; i < 50; i++) this.spawnTrail(b, true);
    }
  }
  private ringAt(sx: number, sy: number) {
    for (const r of this.rings) {
      if (!r.on || r.got >= 0 || r.age < 0.3) continue;
      const [x, y, d] = this.screen(r.x, r.y, r.z);
      if (d > 1) continue;
      const [ex] = this.screen(r.x + RING_R, r.y, r.z);
      if (Math.hypot(sx - x, sy - y) < Math.max(36, Math.abs(ex - x) * 1.25)) return r;
    }
    return null;
  }
  private birdAt(sx: number, sy: number) {
    for (const b of this.order) {
      const [x, y] = this.screen(b.x, ALT + b.y + 0.3, b.z);
      const [ex] = this.screen(b.x + 2.2 * b.scale, ALT + b.y + 0.3, b.z);
      if (Math.hypot(sx - x, sy - y) < Math.abs(ex - x)) return b;
    }
    return null;
  }

  /* ---------------- particles and lightning ---------------- */

  private emit(x: number, y: number, z: number, c: [number, number, number], vx: number, vy: number, vz: number, life: number, size: number) {
    const i = this.pHead;
    this.pHead = (this.pHead + 1) % this.pN;
    const P = this.pGeo.attributes.position.array as Float32Array;
    const C = this.pGeo.attributes.aCol.array as Float32Array;
    P[i * 3] = x;
    P[i * 3 + 1] = y;
    P[i * 3 + 2] = z;
    C[i * 3] = c[0];
    C[i * 3 + 1] = c[1];
    C[i * 3 + 2] = c[2];
    const v = this.pv;
    v[i * 6] = vx;
    v[i * 6 + 1] = vy;
    v[i * 6 + 2] = vz;
    v[i * 6 + 3] = life;
    v[i * 6 + 4] = life;
    v[i * 6 + 5] = size;
  }

  /** A point on the wing (s along the span, c along the chord) in world space. Mirrors WING_V. */
  private wingPoint(b: Bird, side: number, s: number, c: number, out: THREE.Vector3) {
    const u = b.u;
    const span = u.uSpan.value;
    const x = s * span;
    const w = 0.45 * span;
    let zc = c * u.uExt.value * u.uChord.value - 0.12 + s * s * u.uSweep.value;
    const tw = u.uTwist.value * s;
    const h = -(zc - 0.2) * Math.sin(tw) - c * c * 0.16;
    zc = 0.2 + (zc - 0.2) * Math.cos(tw);
    const A1 = u.uA1.value;
    let px: number;
    let py: number;
    if (x < w) {
      px = x * Math.cos(A1) - h * Math.sin(A1);
      py = x * Math.sin(A1) + h * Math.cos(A1);
    } else {
      const a2 = A1 + u.uA2.value;
      const r = x - w;
      px = w * Math.cos(A1) + r * Math.cos(a2) - h * Math.sin(a2);
      py = w * Math.sin(A1) + r * Math.sin(a2) + h * Math.cos(a2);
    }
    out.set((px + u.uRootX.value) * side, py + 0.3, zc - 0.62);
    return out.applyMatrix4(b.g.matrixWorld);
  }

  private spawnTrail(b: Bird, burst = false) {
    const B = BIRD[b.el];
    const c = B.trail[(Math.random() * B.trail.length) | 0];
    const p = this.v3;
    const r = Math.random();
    if (r < 0.7) this.wingPoint(b, Math.random() < 0.5 ? -1 : 1, rnd(b.el === 'fire' ? 0.3 : 0.75, 1), rnd(0.5, 1), p);
    else p.set(b.x + rnd(-0.4, 0.4), ALT + b.y, b.z + (b.el === 'ice' ? rnd(3, 7) : rnd(2.5, 4)) * b.scale);
    const out = burst ? rnd(4, 12) : 0;
    const a = rnd(0, Math.PI * 2);
    const ox = Math.cos(a) * out;
    const oy = Math.sin(a) * out;
    if (b.el === 'ice') this.emit(p.x, p.y, p.z, c, rnd(-0.6, 0.6) + ox, rnd(-0.9, 0.2) + oy, rnd(0, 2), rnd(0.8, 1.6), rnd(0.08, 0.22));
    else if (b.el === 'fire') this.emit(p.x, p.y, p.z, c, rnd(-0.8, 0.8) + ox, rnd(0.2, 1.6) + oy, rnd(0, 3), rnd(0.4, 0.9), rnd(0.12, 0.3));
    else this.emit(p.x, p.y, p.z, c, rnd(-3, 3) + ox, rnd(-2, 2) + oy, rnd(-1, 4), rnd(0.12, 0.3), rnd(0.08, 0.16));
  }

  private bolt(a: THREE.Vector3, b: THREE.Vector3, segs: number, jag: number, w: number, life: number, branches: number) {
    const pts: THREE.Vector3[] = [a.clone()];
    const d = b.clone().sub(a);
    const len = d.length();
    const perp1 = new THREE.Vector3(d.y, -d.x, 0).normalize();
    const perp2 = d.clone().cross(perp1).normalize();
    let o1 = 0;
    let o2 = 0;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      o1 = clamp(o1 + rnd(-1, 1) * jag, -len * 0.12, len * 0.12);
      o2 = clamp(o2 + rnd(-1, 1) * jag, -len * 0.12, len * 0.12);
      pts.push(a.clone().addScaledVector(d, t).addScaledVector(perp1, o1).addScaledVector(perp2, o2));
    }
    pts.push(b.clone());
    this.bolts.push({ pts, life, max: life, w });
    for (let k = 0; k < branches; k++) {
      const i = 2 + Math.floor(Math.random() * (segs - 4));
      const s = pts[i];
      const e = s.clone().addScaledVector(d, rnd(0.15, 0.3)).addScaledVector(perp1, rnd(-0.25, 0.25) * len).addScaledVector(perp2, rnd(-0.2, 0.2) * len);
      this.bolt(s, e, Math.max(4, Math.floor(segs / 3)), jag * 0.7, w * 0.55, life, 0);
    }
  }

  private spawnArc(b: Bird) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const a = this.wingPoint(b, side, 1, rnd(0.2, 0.7), new THREE.Vector3());
    const e = a.clone().add(new THREE.Vector3(side * rnd(1.5, 4), rnd(-2.5, 1.5), rnd(1, 4)));
    this.bolt(a, e, 9, 0.35, 0.09, 0.14, 1);
  }

  private updateBolts(dt: number) {
    const P = this.boltGeo.attributes.position.array as Float32Array;
    const A = this.boltGeo.attributes.aA.array as Float32Array;
    let n = 0;
    const cp = this.cam.position;
    const dir = new THREE.Vector3();
    const view = new THREE.Vector3();
    const side = new THREE.Vector3();
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const bo = this.bolts[i];
      bo.life -= dt;
      if (bo.life <= 0) {
        this.bolts.splice(i, 1);
        continue;
      }
      const fall = this.speed * dt * 0.85;
      for (const p of bo.pts) p.z += fall;
      const k = bo.life / bo.max;
      const al = k * (0.6 + 0.4 * Math.sin(this.t * 90 + i)) ;
      for (let j = 0; j < bo.pts.length - 1 && n < MAX_BOLT_SEG; j++) {
        const a = bo.pts[j];
        const b = bo.pts[j + 1];
        dir.subVectors(b, a);
        view.subVectors(cp, a);
        side.crossVectors(dir, view).normalize().multiplyScalar(bo.w);
        const o = n * 12;
        P[o] = a.x - side.x; P[o + 1] = a.y - side.y; P[o + 2] = a.z - side.z;
        P[o + 3] = a.x + side.x; P[o + 4] = a.y + side.y; P[o + 5] = a.z + side.z;
        P[o + 6] = b.x - side.x; P[o + 7] = b.y - side.y; P[o + 8] = b.z - side.z;
        P[o + 9] = b.x + side.x; P[o + 10] = b.y + side.y; P[o + 11] = b.z + side.z;
        A[n * 4] = A[n * 4 + 1] = A[n * 4 + 2] = A[n * 4 + 3] = al;
        n++;
      }
    }
    this.boltGeo.setDrawRange(0, n * 6);
    this.boltGeo.attributes.position.needsUpdate = true;
    this.boltGeo.attributes.aA.needsUpdate = true;
  }

  private spawnRing(near = false) {
    const n = this.opts.projects.length;
    if (!n) return;
    const r = this.rings.find((x) => !x.on);
    if (!r) return;
    const idx = this.ringNext % n;
    this.ringNext++;
    const m = this.order[1];
    r.idx = idx;
    r.x = near ? clamp(m.x + rnd(-2, 2), -7, 7) : rnd(-6.5, 6.5);
    r.y = ALT + (near ? clamp(m.y + rnd(-1, 1), -3.5, 3.5) : rnd(-3, 3));
    r.z = near ? -110 : -320;
    r.age = 0;
    r.got = -1;
    r.on = true;
    r.g.visible = true;
    const p = this.opts.projects[idx];
    r.disc.color.set(p.accent);
    r.label.innerHTML = `<b style="color:${p.accent}">${p.code}</b> ${p.name}`;
    this.ringDist = 0;
  }

  /* ---------------- loop ---------------- */

  kick = () => {
    if (this.dead || this.opts.reduced) return;
    if (!this.raf && this.visible && !document.hidden) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  };

  private loop = (now: number) => {
    this.raf = 0;
    if (!this.visible || document.hidden || this.dead) return;
    this.frame(now, false);
    this.raf = requestAnimationFrame(this.loop);
  };

  private frame(now: number, still: boolean) {
    const dt = still ? 0 : Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.update(dt);
    this.r.render(this.scene, this.cam);
    if (!this.started) {
      this.started = true;
      this.canvas.dataset.ready = '1';
    }
    // adaptive quality: lower the resolution step by step if frames get slow
    if (!still && this.t > 3.5) {
      this.perfAcc += dt;
      this.perfN++;
      if (this.perfAcc > 1.5) {
        const avg = this.perfAcc / this.perfN;
        this.perfAcc = 0;
        this.perfN = 0;
        if (avg > 1 / 45 && this.qual > 0.5) {
          this.qual -= 0.25;
          this.streakGeo.instanceCount = Math.round(this.streakN * (0.4 + 0.6 * this.qual));
          this.resize();
        }
      }
    }
  }

  private update(dt: number) {
    this.t += dt;
    this.Wu.uTime.value = this.t;
    if (this.introT < 1) {
      this.introT = Math.min(1, this.introT + dt / 3.4);
      if (this.introT >= 1 && !this.introDone) {
        this.introDone = true;
        this.opts.onIntroDone();
      }
    }
    const intro = easeInOut(this.introT);

    // speed and boost
    this.boostPulse = Math.max(0, this.boostPulse - dt);
    const want = (this.holding && this.t - this.pressAt > 0.14) || this.boostPulse > 0 ? 1 : 0;
    this.boost += (want - this.boost) * Math.min(1, dt * (want ? 2.6 : 1.6));
    this.speed = lerp(46, 120, this.boost) * (1 + 1.4 * (1 - intro));
    this.scroll += this.speed * dt;
    this.Wu.uScroll.value = this.scroll;
    this.streakMat.uniforms.uS.value = this.scroll * 0.55;
    this.streakMat.uniforms.uBoost.value = this.boost;
    this.dustMat.uniforms.uS.value = this.scroll;
    for (const s of this.scarf) s.uBoost.value = this.boost;

    // autopilot toward the next ring when you aren't steering
    const main = this.order[1];
    if (this.t - this.lastPointer > 3.5) {
      let aim: Ring | null = null;
      for (const r of this.rings) if (r.on && r.got < 0 && r.z < main.z - 8 && (!aim || r.z > aim.z)) aim = r;
      this.target.x = aim ? aim.x : Math.sin(this.t * 0.3) * 4;
      this.target.y = aim ? aim.y - ALT : Math.sin(this.t * 0.45) * 1.8;
    }

    // flock
    for (const b of this.order) {
      const o = OFFS[b.slot];
      const enter = easeOut(clamp((this.introT * 3 - 0.35 - b.slot * 0.28) / 1.6, 0, 1));
      let tx = b.slot === 1 ? this.target.x : main.x * 0.6 + o.x;
      let ty = b.slot === 1 ? this.target.y : main.y * 0.6 + o.y + Math.sin(this.t * 0.7 + b.slot * 2) * 0.6;
      let tz = o.z + (b.slot === 1 ? 0 : Math.sin(this.t * 0.4 + b.slot) * 1.2);
      if (!this.introDone) {
        tx = lerp(o.x * 0.6, tx, enter);
        ty = lerp(o.y - 6, ty, enter);
        tz = lerp(38 + b.slot * 6, tz, enter);
      }
      const stiff = b.slot === 1 ? 2.6 : 1.9;
      const damp = b.slot === 1 ? 2.8 : 2.4;
      if (dt > 0) {
        b.vx += ((tx - b.x) * stiff - b.vx * damp) * dt;
        b.vy += ((ty - b.y) * stiff - b.vy * damp) * dt;
        b.vz += ((tz - b.z) * stiff - b.vz * damp) * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
      }
      b.roll += (clamp(b.vx / 7, -1, 1) - b.roll) * Math.min(1, dt * 3);

      // wingbeat: a strong downstroke, glides in between when cruising, tucked when boosting
      b.phase += dt * lerp(3.6, 6.2, this.boost) * (b.slot === 1 ? 0.95 : 1.06);
      const glide = this.boost > 0.5 ? 1 : 0.4 + 0.6 * clamp(Math.sin(this.t * 0.5 + b.slot * 2.1) * 1.5 + 0.5, 0, 1);
      const amp = lerp(0.62, 0.3, this.boost) * glide;
      const s = Math.sin(b.phase);
      const down = Math.sin(b.phase + 0.4);
      b.u.uA1.value = 0.1 + amp * s;
      b.u.uA2.value = amp * 0.75 * Math.sin(b.phase - 0.9) - 0.06 - this.boost * 0.15;
      b.u.uTwist.value = 0.35 * Math.cos(b.phase) * glide;
      b.u.uSweep.value = lerp(0.35, 2.1, this.boost) + Math.max(0, -down) * 0.35;
      b.u.uExt.value = lerp(1, 0.82, this.boost);
      b.flameExt.value = b.u.uExt.value * lerp(1.8, 2.2, this.boost);
      b.tail.uBoost.value = this.boost;
      b.tail.uExt.value = lerp(1, 0.75, this.boost);
      // a real model flaps with its own animation, faster when boosting
      b.model?.mixer?.update(dt * lerp(1, 1.7, this.boost) * (b.slot === 1 ? 0.95 : 1.05));

      if (b.barrel >= 0) {
        b.barrel += dt / 0.85;
        if (b.barrel >= 1) b.barrel = -1;
      }
      const g = b.g;
      g.position.set(b.x, ALT + b.y - s * 0.22 * amp, b.z);
      g.rotation.order = 'YXZ';
      g.rotation.y = -clamp(b.vx / 10, -1, 1) * 0.3;
      g.rotation.x = clamp(b.vy / 10, -1, 1) * 0.3 - 0.05;
      g.rotation.z = -b.roll * 0.55 + (b.barrel >= 0 ? -easeInOut(b.barrel) * Math.PI * 2 : 0);
      g.updateMatrixWorld(true);

      if (dt > 0) {
        const rate = (b.el === 'ice' ? 60 : b.el === 'fire' ? 85 : 40) * (1 + this.boost) * (this.opts.mobile ? 0.5 : 1) * (0.5 + this.qual * 0.5) * (0.3 + 0.7 * intro);
        b.emit += dt * rate;
        while (b.emit >= 1) {
          this.spawnTrail(b);
          b.emit -= 1;
        }
        if (b.el === 'thunder') {
          b.arcT -= dt;
          if (b.arcT <= 0) {
            this.spawnArc(b);
            b.arcT = rnd(0.3, 1.0) * (1 - 0.5 * this.boost);
          }
        }
      }
    }

    // camera: chases the flock from behind and above; the intro drops in from high up
    const k = this.camK * lerp(1, 1.12, this.boost);
    const cx = main.x * 0.55;
    const cy = ALT + main.y * 0.5;
    const want3 = this.v3.set(cx, cy + 6.2 * k, 16.5 * k);
    want3.x = lerp(0, want3.x, intro);
    want3.y = lerp(ALT + 120, want3.y, intro);
    want3.z = lerp(95, want3.z, intro);
    if (dt === 0) this.camPos.copy(want3);
    else this.camPos.lerp(want3, Math.min(1, dt * 2.5));
    const lookY = lerp(ALT - 30, cy + 0.6, intro);
    const lookZ = lerp(-30, -16, intro);
    this.camLook.set(lerp(this.camLook.x, cx * 0.8, Math.min(1, dt * 3)), lookY, lookZ);
    if (dt === 0) this.camLook.set(cx * 0.8, lookY, lookZ);
    this.cam.position.copy(this.camPos);
    this.cam.up.set(Math.sin(main.roll * 0.08), 1, 0);
    this.cam.lookAt(this.camLook);
    const fov = lerp(42, 54, this.boost);
    if (Math.abs(fov - this.fov) > 0.05) {
      this.fov = fov;
      this.cam.fov = fov;
      this.cam.updateProjectionMatrix();
      this.updatePx();
    }
    this.cam.updateMatrixWorld();
    this.backU.uInvProj.value.copy(this.cam.projectionMatrixInverse);
    this.backU.uCamWorld.value.copy(this.cam.matrixWorld);
    this.backU.uDrift.value = this.t * 0.0015;

    // storm: distant lightning and sky flashes
    this.L.uFlash.value = Math.max(0, this.L.uFlash.value - dt * 3.2);
    if (this.flashes && dt > 0) {
      this.stormT -= dt;
      if (this.stormT <= 0) {
        const x = rnd(-260, 260);
        const z = rnd(-750, -320);
        this.bolt(new THREE.Vector3(x, 210, z), new THREE.Vector3(x + rnd(-60, 60), 0, z + rnd(-40, 40)), 34, 9, 1.6, 0.4, 3);
        this.L.uFlash.value = 0.55;
        this.stormT = rnd(1.8, 4.5);
      }
    }
    this.updateBolts(dt);
    this.riderMixer?.update(dt);

    // particles: everything left behind falls back with the air
    const P = this.pGeo.attributes.position.array as Float32Array;
    const Al = this.pGeo.attributes.aAl.array as Float32Array;
    const Sz = this.pGeo.attributes.aSz.array as Float32Array;
    const v = this.pv;
    const fall = this.speed * 0.85 * dt;
    const drag = Math.max(0, 1 - dt * 1.5);
    for (let i = 0; i < this.pN; i++) {
      const j = i * 6;
      if (v[j + 3] <= 0) {
        Al[i] = 0;
        continue;
      }
      v[j + 3] -= dt;
      v[j] *= drag;
      v[j + 1] *= drag;
      v[j + 2] *= drag;
      P[i * 3] += v[j] * dt;
      P[i * 3 + 1] += v[j + 1] * dt;
      P[i * 3 + 2] += v[j + 2] * dt + fall;
      const a = Math.max(0, v[j + 3] / v[j + 4]);
      Al[i] = a;
      Sz[i] = v[j + 5] * (0.4 + 0.6 * a);
    }
    for (const n of ['position', 'aAl', 'aSz', 'aCol']) this.pGeo.attributes[n].needsUpdate = true;

    // rings, one per project
    this.ringDist += this.speed * dt;
    if (this.introT > 0.6 && this.ringDist > 330) this.spawnRing();
    for (const r of this.rings) {
      if (!r.on) continue;
      const before = r.z;
      r.z += this.speed * dt;
      r.age += dt;
      if (r.got >= 0) r.got += dt;
      else if (before < main.z && r.z >= main.z && Math.hypot(main.x - r.x, ALT + main.y - r.y) < RING_R * 1.3) {
        r.got = 0;
        const p = this.opts.projects[r.idx];
        const c = new THREE.Color(p.accent);
        for (let n = 0; n < 90; n++) {
          const a = rnd(0, Math.PI * 2);
          const sp = rnd(5, 14);
          this.emit(r.x + Math.cos(a) * RING_R, r.y + Math.sin(a) * RING_R, main.z - 1, n % 2 ? [c.r, c.g, c.b] : [1, 1, 1], Math.cos(a) * sp, Math.sin(a) * sp, rnd(-2, 2), rnd(0.5, 1.1), rnd(0.15, 0.35));
        }
        this.opts.onCapture(p, r.idx);
      }
      const grow = easeOut(clamp(r.age / 0.8, 0, 1));
      const got = r.got >= 0 ? r.got / 0.7 : 0;
      r.g.position.set(r.x, r.y, r.z);
      r.g.scale.setScalar(Math.max(0.001, grow * (1 + got * 1.2)));
      r.g.rotation.z = this.t * 0.5;
      r.disc.opacity = 0.16 * (1 - got);
      r.g.visible = got < 0.7;
      const [lx, ly, ld] = this.screen(r.x, r.y - RING_R - 0.9, r.z);
      const la = r.got >= 0 || ld > 1 ? 0 : clamp((r.age - 0.4) / 0.5, 0, 1) * (1 - clamp((r.z + 12) / 10, 0, 1));
      r.label.style.opacity = la.toFixed(2);
      r.label.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px) translate(-50%, 0)`;
      if (r.z > 40 || got >= 1) {
        r.on = false;
        r.g.visible = false;
        r.label.style.opacity = '0';
      }
    }
  }

  destroy() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.ro.disconnect();
    this.io.disconnect();
    document.removeEventListener('visibilitychange', this.kick);
    if (this.dead) return;
    this.dead = true;
    for (const r of this.rings) r.label.remove();
    for (const d of this.disposables) d.dispose();
    // no forceContextLoss: React can remount onto the same canvas (fast refresh)
    this.r.dispose();
  }
}
