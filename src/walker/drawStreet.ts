import type { CityTheme, ProjectItem } from '../content';
import type { LandmarkBlock } from '../utils/street';
import { STREET_LOOP_WIDTH, wrapWorldX } from '../utils/street';
import {
  ZERO_STREET_PARALLAX,
  type LayerOffset,
  type StreetParallaxOffsets,
} from '../utils/streetParallax';
import { computePuneLampProximity, drawPuneReferenceScene } from './drawPuneReference';

interface StreetColors {
  skyStops: [string, string, string, string];
  horizonGlow: string;
  waterBase: string;
  waterGlint: string;
  hillFar: string;
  hillMid: string;
  skylineFar: string;
  skylineShade: string;
  line: string;
  lineMuted: string;
  groundFill: string;
  curbFill: string;
  groundLine: string;
  coral: string;
  amber: string;
  amberSoft: string;
  buildingA: string;
  buildingB: string;
  buildingC: string;
  buildingD: string;
  roofA: string;
  roofB: string;
  sandstone: string;
  sandstoneShadow: string;
  ivoryStone: string;
  windowDim: string;
  windowLit: string;
  foliage: string;
  foliageShadow: string;
  sakura: string;
  sakuraDark: string;
  rickshawGreen: string;
  rickshawYellow: string;
  terracotta: string;
  lantern: string;
  ink: string;
}

const glowSpriteCache = new Map<string, HTMLCanvasElement>();

function drawCachedGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  innerRgba: string,
  outerRgba: string
): void {
  if (typeof document === 'undefined') return;
  const key = `${innerRgba}|${outerRgba}`;
  let sprite = glowSpriteCache.get(key);
  if (!sprite) {
    sprite = document.createElement('canvas');
    sprite.width = 64;
    sprite.height = 64;
    const gctx = sprite.getContext('2d');
    if (gctx) {
      const grad = gctx.createRadialGradient(32, 32, 1, 32, 32, 32);
      grad.addColorStop(0, innerRgba);
      grad.addColorStop(1, outerRgba);
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, 64, 64);
    }
    glowSpriteCache.set(key, sprite);
  }
  ctx.drawImage(sprite, cx - radius, cy - radius, radius * 2, radius * 2);
}

let cachedSkyKey = '';
let cachedSkyStrip: HTMLCanvasElement | null = null;

function drawCachedSky(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  c: StreetColors,
  darkMode: boolean
): void {
  if (typeof document === 'undefined') return;
  const key = `${groundY}|${darkMode ? 1 : 0}`;
  if (!cachedSkyStrip || cachedSkyKey !== key) {
    const strip = document.createElement('canvas');
    strip.width = 4;
    strip.height = Math.max(1, Math.ceil(groundY));
    const sctx = strip.getContext('2d');
    if (sctx) {
      const skyGrad = sctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, c.skyStops[0]);
      skyGrad.addColorStop(0.42, c.skyStops[1]);
      skyGrad.addColorStop(0.76, c.skyStops[2]);
      skyGrad.addColorStop(1, c.skyStops[3]);
      sctx.fillStyle = skyGrad;
      sctx.fillRect(0, 0, 4, groundY);

      const horizGrad = sctx.createLinearGradient(0, groundY - 78, 0, groundY);
      horizGrad.addColorStop(0, 'rgba(255, 160, 108, 0)');
      horizGrad.addColorStop(1, c.horizonGlow);
      sctx.fillStyle = horizGrad;
      sctx.fillRect(0, groundY - 78, 4, 78);
    }
    cachedSkyStrip = strip;
    cachedSkyKey = key;
  }
  ctx.drawImage(cachedSkyStrip, 0, 0, width, groundY);
}

const cloudSpriteCache = new Map<string, HTMLCanvasElement>();

interface CloudLobe {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  rim?: boolean;
}

function getCumulusSprite(variant: 0 | 1 | 2, darkMode: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `v3|${variant}|${darkMode ? 1 : 0}`;
  const existing = cloudSpriteCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = variant === 0 ? 316 : variant === 1 ? 260 : 224;
  canvas.height = variant === 0 ? 158 : variant === 1 ? 124 : 90;
  const cctx = canvas.getContext('2d');
  if (!cctx) return null;

  const w = canvas.width;
  const h = canvas.height;
  const baseY = h - 14;

  // Build deterministic, asymmetrical painterly cumulus & wispy stratocumulus masses
  const buildLobes = (v: 0 | 1 | 2): CloudLobe[] => {
    const seed = v === 0 ? 17.3 : v === 1 ? 43.7 : 89.1;
    const rand = (n: number) => {
      const s = Math.sin(seed + n * 12.9898) * 43758.5453;
      return s - Math.floor(s);
    };

    const spine =
      v === 0
        ? [
            { x: 0.10, y: 0.80, rx: 24, ry: 10 },
            { x: 0.20, y: 0.72, rx: 30, ry: 15 },
            { x: 0.30, y: 0.60, rx: 32, ry: 20 },
            { x: 0.39, y: 0.45, rx: 30, ry: 22 },
            { x: 0.47, y: 0.30, rx: 34, ry: 24 },
            { x: 0.56, y: 0.23, rx: 31, ry: 21 },
            { x: 0.63, y: 0.34, rx: 28, ry: 20 },
            { x: 0.70, y: 0.47, rx: 31, ry: 20 },
            { x: 0.77, y: 0.61, rx: 32, ry: 17 },
            { x: 0.85, y: 0.74, rx: 28, ry: 12 },
            { x: 0.92, y: 0.82, rx: 19, ry: 8 },
            { x: 0.33, y: 0.74, rx: 42, ry: 20 },
            { x: 0.50, y: 0.67, rx: 50, ry: 24 },
            { x: 0.67, y: 0.73, rx: 42, ry: 18 },
            { x: 0.49, y: 0.49, rx: 40, ry: 24 },
            { x: 0.60, y: 0.54, rx: 37, ry: 21 },
          ]
        : v === 1
          ? [
              { x: 0.13, y: 0.80, rx: 22, ry: 9 },
              { x: 0.26, y: 0.69, rx: 30, ry: 15 },
              { x: 0.38, y: 0.53, rx: 31, ry: 19 },
              { x: 0.50, y: 0.36, rx: 30, ry: 20 },
              { x: 0.61, y: 0.44, rx: 28, ry: 17 },
              { x: 0.72, y: 0.59, rx: 30, ry: 16 },
              { x: 0.82, y: 0.74, rx: 26, ry: 11 },
              { x: 0.90, y: 0.82, rx: 18, ry: 7 },
              { x: 0.42, y: 0.74, rx: 38, ry: 17 },
              { x: 0.62, y: 0.72, rx: 36, ry: 16 },
              { x: 0.51, y: 0.57, rx: 35, ry: 20 },
            ]
          : [
              // Wider wind-sheared coastal stratocumulus bank
              { x: 0.12, y: 0.77, rx: 24, ry: 8 },
              { x: 0.28, y: 0.67, rx: 32, ry: 12 },
              { x: 0.44, y: 0.54, rx: 34, ry: 15 },
              { x: 0.58, y: 0.50, rx: 31, ry: 15 },
              { x: 0.72, y: 0.63, rx: 30, ry: 12 },
              { x: 0.86, y: 0.76, rx: 24, ry: 8 },
              { x: 0.48, y: 0.73, rx: 46, ry: 14 },
            ];

    const lobes: CloudLobe[] = [];
    spine.forEach((p, i) => {
      lobes.push({
        x: w * p.x,
        y: h * p.y,
        rx: p.rx,
        ry: p.ry,
        rot: (rand(i * 3) - 0.5) * 0.45,
      });
      for (let s = 1; s <= 2; s++) {
        const ang = rand(i * 7 + s) * Math.PI * 2;
        const dist = p.rx * (0.26 + rand(i * 11 + s) * 0.30);
        lobes.push({
          x: w * p.x + Math.cos(ang) * dist,
          y: h * p.y + Math.sin(ang) * dist * 0.65,
          rx: p.rx * (0.48 + rand(i * 13 + s) * 0.30),
          ry: p.ry * (0.46 + rand(i * 17 + s) * 0.28),
          rot: (rand(i * 19 + s) - 0.5) * 0.7,
        });
      }
    });
    return lobes;
  };

  const lobes = buildLobes(variant);

  const drawSilhouette = (targetCtx: CanvasRenderingContext2D, dx: number, dy: number, scale: number) => {
    targetCtx.beginPath();
    targetCtx.moveTo(w * 0.07 + dx, baseY + dy);
    targetCtx.lineTo(w * 0.93 + dx, baseY + dy);
    for (const l of lobes) {
      targetCtx.moveTo(l.x + dx + l.rx * scale, l.y + dy);
      targetCtx.ellipse(l.x + dx, l.y + dy, l.rx * scale, l.ry * scale, l.rot, 0, Math.PI * 2);
    }
    targetCtx.fill();
  };

  // Pass 1: Soft outer atmospheric mist halo (dissolves edges smoothly into sky)
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const mctx = maskCanvas.getContext('2d');
  if (mctx) {
    mctx.save();
    mctx.filter = 'blur(6px)';
    mctx.fillStyle = darkMode ? 'rgba(62, 72, 124, 0.48)' : 'rgba(218, 236, 252, 0.54)';
    drawSilhouette(mctx, 0, 2, 1.03);
    mctx.restore();
    cctx.drawImage(maskCanvas, 0, 0);
  }

  // Pass 2: Continuous blurred volume with directional sunlit scattering & smooth ambient occlusion
  const bodyCanvas = document.createElement('canvas');
  bodyCanvas.width = w;
  bodyCanvas.height = h;
  const bctx = bodyCanvas.getContext('2d');
  if (bctx) {
    bctx.save();
    bctx.filter = 'blur(2.8px)';
    bctx.fillStyle = '#ffffff';
    drawSilhouette(bctx, 0, 0, 0.96);
    bctx.restore();

    // Base smooth atmospheric directional light across entire cloud volume
    bctx.globalCompositeOperation = 'source-atop';
    const scatterGrad = bctx.createLinearGradient(w * 0.80, h * 0.12, w * 0.24, h * 0.88);
    if (darkMode) {
      scatterGrad.addColorStop(0, 'rgba(255, 226, 188, 0.96)');
      scatterGrad.addColorStop(0.28, 'rgba(252, 172, 128, 0.94)');
      scatterGrad.addColorStop(0.62, 'rgba(128, 96, 130, 0.92)');
      scatterGrad.addColorStop(1, 'rgba(54, 62, 108, 0.94)');
    } else {
      scatterGrad.addColorStop(0, 'rgba(255, 255, 255, 0.99)');
      scatterGrad.addColorStop(0.42, 'rgba(251, 251, 248, 0.96)');
      scatterGrad.addColorStop(0.76, 'rgba(214, 226, 242, 0.92)');
      scatterGrad.addColorStop(1, 'rgba(154, 182, 214, 0.88)');
    }
    bctx.fillStyle = scatterGrad;
    bctx.fillRect(0, 0, w, h);

    // Continuous sunlit rim highlight carved smoothly along upper-right cloud crests (no spots)
    const rimCanvas = document.createElement('canvas');
    rimCanvas.width = w;
    rimCanvas.height = h;
    const rctx = rimCanvas.getContext('2d');
    if (rctx) {
      rctx.filter = 'blur(3.5px)';
      rctx.fillStyle = darkMode ? 'rgba(255, 236, 204, 0.72)' : 'rgba(255, 255, 255, 0.82)';
      drawSilhouette(rctx, 0, 0, 0.95);
      // Erase offset shadow area so only natural upper-right sunlit ridge remains
      rctx.globalCompositeOperation = 'destination-out';
      rctx.filter = 'blur(4.5px)';
      rctx.fillStyle = '#000000';
      drawSilhouette(rctx, -9, 9, 0.95);
      rctx.globalCompositeOperation = 'source-over';
      bctx.drawImage(rimCanvas, 0, 0);
    }

    // Soft cool ambient occlusion pillow along cloud underside
    const bellyGrad = bctx.createLinearGradient(0, h * 0.56, 0, baseY);
    bellyGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    bellyGrad.addColorStop(1, darkMode ? 'rgba(34, 42, 82, 0.44)' : 'rgba(130, 162, 198, 0.34)');
    bctx.fillStyle = bellyGrad;
    bctx.fillRect(0, h * 0.55, w, baseY - h * 0.55);

    bctx.globalCompositeOperation = 'source-over';
    cctx.drawImage(bodyCanvas, 0, 0);
  } else {
    cctx.fillStyle = darkMode ? 'rgba(182, 132, 132, 0.88)' : 'rgba(250, 252, 255, 0.94)';
    drawSilhouette(cctx, 0, 0, 0.96);
  }

  // Pass 3: Whisper-soft horizontal condensation base fade
  cctx.save();
  cctx.filter = 'blur(3.2px)';
  cctx.fillStyle = darkMode ? 'rgba(84, 78, 124, 0.36)' : 'rgba(196, 218, 240, 0.40)';
  cctx.beginPath();
  cctx.ellipse(w * 0.5, baseY - 2, w * 0.43, 6.5, 0, 0, Math.PI * 2);
  cctx.fill();
  cctx.restore();

  cctx.globalCompositeOperation = 'destination-out';
  const fade = cctx.createLinearGradient(0, baseY - 17, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.68, 'rgba(0,0,0,0.74)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  cctx.fillStyle = fade;
  cctx.fillRect(0, baseY - 17, w, 29);
  cctx.globalCompositeOperation = 'source-over';

  cloudSpriteCache.set(key, canvas);
  return canvas;
}

function getStreetColors(darkMode: boolean): StreetColors {
  if (darkMode) {
    // Deep Makoto Shinkai cobalt-indigo zenith fading into warm sunset peach-amber horizon
    return {
      skyStops: ['#09102B', '#182854', '#4B396A', '#B95E4A'],
      horizonGlow: 'rgba(255, 152, 92, 0.36)',
      waterBase: '#19365A',
      waterGlint: 'rgba(255, 206, 148, 0.48)',
      hillFar: '#24294A',
      hillMid: '#182438',
      skylineFar: '#1A1A2E',
      skylineShade: '#111120',
      line: '#645D7E',
      lineMuted: '#3E3954',
      groundFill: '#0F0F19',
      curbFill: '#242034',
      groundLine: '#635A75',
      coral: '#FF7148',
      amber: '#F5C469',
      amberSoft: 'rgba(255, 142, 88, 0.32)',
      buildingA: '#262238',
      buildingB: '#1F263A',
      buildingC: '#2D2234',
      buildingD: '#1D2436',
      roofA: '#3E3652',
      roofB: '#323B58',
      sandstone: '#6F5444',
      sandstoneShadow: '#47362D',
      ivoryStone: '#4F4B5E',
      windowDim: '#2E2940',
      windowLit: '#F9CF78',
      foliage: '#2B5146',
      foliageShadow: '#1A342E',
      sakura: '#ED98AE',
      sakuraDark: '#B5637A',
      rickshawGreen: '#3E825E',
      rickshawYellow: '#EAB854',
      terracotta: '#AF6352',
      lantern: '#FF6B4A',
      ink: '#EDE7DB',
    };
  }
  // Vibrant sunlit cerulean summer sky, lush emerald hills & colourful architectural plaster
  return {
    skyStops: ['#3B88D3', '#75B8EE', '#BCE2FA', '#FBE6C6'],
    horizonGlow: 'rgba(255, 198, 122, 0.36)',
    waterBase: '#2E93B8',
    waterGlint: 'rgba(255, 252, 238, 0.78)',
    hillFar: '#5FA084',
    hillMid: '#4C9654',
    skylineFar: '#C7D3DF',
    skylineShade: '#AEBDCF',
    line: '#7E7A72',
    lineMuted: '#B8B6AC',
    groundFill: '#E1D9CB',
    curbFill: '#CDC4B3',
    groundLine: '#7C7469',
    coral: '#EA5B3A',
    amber: '#E59718',
    amberSoft: 'rgba(234, 91, 58, 0.18)',
    buildingA: '#FCF4E6',
    buildingB: '#DCF0EB',
    buildingC: '#FBE5D8',
    buildingD: '#DDEAF5',
    roofA: '#94A69D',
    roofB: '#5D83A0',
    sandstone: '#CC9C6E',
    sandstoneShadow: '#9F744C',
    ivoryStone: '#F7F1E4',
    windowDim: '#79AAC7',
    windowLit: '#F4B948',
    foliage: '#44944D',
    foliageShadow: '#266338',
    sakura: '#F39AB6',
    sakuraDark: '#CE6D8D',
    rickshawGreen: '#3C8B5C',
    rickshawYellow: '#F0BC42',
    terracotta: '#D46A4E',
    lantern: '#E55A48',
    ink: '#2F2A25',
  };
}

function drawTwilightStarsAndMoon(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  timeSec: number,
  cameraLeftWorldX: number,
  darkMode: boolean,
  layerParallax: LayerOffset = { x: 0, y: 0 }
): void {
  // High-altitude soft feathered cirrus streaks catching sunset / summer light
  ctx.save();
  ctx.lineCap = 'round';
  const cirrusOffset = -wrapWorldX(cameraLeftWorldX * 0.035 + layerParallax.x, 760);
  for (let rep = -1; rep <= Math.ceil(width / 760) + 1; rep++) {
    const cx = cirrusOffset + rep * 760;
    const grad = ctx.createLinearGradient(cx + 320, 38, cx + 690, 22);
    if (darkMode) {
      grad.addColorStop(0, 'rgba(255, 206, 158, 0)');
      grad.addColorStop(0.45, 'rgba(255, 198, 150, 0.16)');
      grad.addColorStop(1, 'rgba(255, 206, 158, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.36)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(cx + 340, 44 + layerParallax.y);
    ctx.quadraticCurveTo(cx + 520, 33 + layerParallax.y, cx + 685, 22 + layerParallax.y);
    ctx.stroke();

    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + 410, 52 + layerParallax.y);
    ctx.quadraticCurveTo(cx + 555, 43 + layerParallax.y, cx + 705, 34 + layerParallax.y);
    ctx.stroke();
  }
  ctx.restore();

  // Solar golden-hour glow in light mode
  if (!darkMode) {
    const sunX = ((width * 0.8 - cameraLeftWorldX * 0.025 - layerParallax.x) % width + width) % width;
    const sunY = 44 + layerParallax.y;
    drawCachedGlow(ctx, sunX, sunY, 72, 'rgba(255, 240, 182, 0.52)', 'rgba(255, 240, 182, 0)');
    ctx.fillStyle = 'rgba(255, 252, 238, 0.92)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 9.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle distant gliding birds above the horizon
  const birdSpan = 640;
  const birdOffset = -wrapWorldX(cameraLeftWorldX * 0.05 + layerParallax.x - timeSec * 8.5, birdSpan);
  ctx.strokeStyle = darkMode ? 'rgba(232, 220, 238, 0.34)' : 'rgba(54, 78, 108, 0.5)';
  ctx.lineWidth = 0.85;
  ctx.lineCap = 'round';
  for (let rep = -1; rep <= Math.ceil(width / birdSpan) + 1; rep++) {
    const bx = birdOffset + rep * birdSpan + 180;
    for (let b = 0; b < 3; b++) {
      const px = bx + b * 14;
      const py = 54 + b * 6 + Math.sin(timeSec * 1.4 + b) * 1.5 + layerParallax.y;
      const flap = Math.sin(timeSec * 4.5 + b * 1.7) * 2.1;
      ctx.beginPath();
      ctx.moveTo(px - 3.6, py + flap);
      ctx.quadraticCurveTo(px - 1.6, py - 1.6, px, py);
      ctx.quadraticCurveTo(px + 1.6, py - 1.6, px + 3.6, py + flap);
      ctx.stroke();
    }
  }

  if (!darkMode) return;

  const moonX = ((width * 0.78 - cameraLeftWorldX * 0.03 - layerParallax.x) % width + width) % width;
  const moonY = 34 + layerParallax.y;
  ctx.save();
  drawCachedGlow(ctx, moonX, moonY, 38, 'rgba(245, 228, 194, 0.28)', 'rgba(245, 228, 194, 0)');
  const moonKey = 'crescent-moon';
  let moonSprite = glowSpriteCache.get(moonKey);
  if (!moonSprite && typeof document !== 'undefined') {
    moonSprite = document.createElement('canvas');
    moonSprite.width = 28;
    moonSprite.height = 28;
    const mxCtx = moonSprite.getContext('2d');
    if (mxCtx) {
      mxCtx.fillStyle = 'rgba(252, 238, 210, 0.96)';
      mxCtx.beginPath();
      mxCtx.arc(14, 14, 9.5, 0, Math.PI * 2);
      mxCtx.fill();
      mxCtx.globalCompositeOperation = 'destination-out';
      mxCtx.beginPath();
      mxCtx.arc(18.2, 12.2, 8.2, 0, Math.PI * 2);
      mxCtx.fill();
    }
    glowSpriteCache.set(moonKey, moonSprite);
  }
  if (moonSprite) {
    ctx.drawImage(moonSprite, moonX - 14, moonY - 14);
  }
  ctx.restore();

  const starSpan = 480;
  const offset = -wrapWorldX(cameraLeftWorldX * 0.04 + layerParallax.x, starSpan);
  const starCoords = [
    [35, 16], [92, 28], [148, 12], [210, 34], [268, 18], [322, 25], [388, 14], [442, 31],
    [68, 48], [176, 44], [296, 49], [416, 42],
  ];
  for (let rep = -1; rep <= Math.ceil(width / starSpan) + 1; rep++) {
    for (let i = 0; i < starCoords.length; i++) {
      const sx = offset + rep * starSpan + starCoords[i][0];
      const sy = starCoords[i][1] + layerParallax.y;
      if (sx < 0 || sx > width || sy > groundY - 90) continue;
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 1.6 + i * 1.9);
      const alpha = 0.28 + 0.55 * pulse;
      ctx.fillStyle = `rgba(244, 238, 224, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 1.15 : 0.85, 0, Math.PI * 2);
      ctx.fill();
      if (i % 3 === 0) {
        const arm = 1.8 + pulse * 1.5;
        ctx.strokeStyle = `rgba(244, 238, 224, ${(alpha * 0.55).toFixed(2)})`;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(sx - arm, sy);
        ctx.lineTo(sx + arm, sy);
        ctx.moveTo(sx, sy - arm);
        ctx.lineTo(sx, sy + arm);
        ctx.stroke();
      }
    }
  }

  // Periodic subtle shooting star streak across deep night zenith
  const meteorPeriod = 7.5;
  const meteorPhase = (timeSec % meteorPeriod) / 1.15;
  if (meteorPhase >= 0 && meteorPhase <= 1) {
    const startX = width * 0.24 + (Math.floor(timeSec / meteorPeriod) % 3) * (width * 0.19);
    const startY = 16 + layerParallax.y;
    const mx = startX + meteorPhase * 125;
    const my = startY + meteorPhase * 42;
    const fadeAlpha = Math.sin(meteorPhase * Math.PI);
    const tailGrad = ctx.createLinearGradient(mx - 42, my - 14, mx, my);
    tailGrad.addColorStop(0, 'rgba(255, 240, 200, 0)');
    tailGrad.addColorStop(1, `rgba(255, 242, 208, ${(0.82 * fadeAlpha).toFixed(2)})`);
    ctx.save();
    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx - 42, my - 14);
    ctx.lineTo(mx, my);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 250, 234, ${fadeAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(mx, my, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawDuskClouds(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  timeSec: number,
  cameraLeftWorldX: number,
  darkMode: boolean,
  layerParallax: LayerOffset = { x: 0, y: 0 }
): void {
  const span = 640;
  const drift = timeSec * 4.2;
  const offset = -wrapWorldX(cameraLeftWorldX * 0.08 + layerParallax.x + drift, span);

  const placements: Array<{ x: number; y: number; variant: 0 | 1 | 2; scale: number }> = [
    { x: 24, y: groundY - 208, variant: 0, scale: 1.05 },
    { x: 292, y: groundY - 190, variant: 1, scale: 0.96 },
    { x: 484, y: groundY - 168, variant: 2, scale: 0.90 },
  ];

  ctx.save();
  for (let rep = -1; rep <= Math.ceil(width / span) + 1; rep++) {
    for (const pl of placements) {
      const sprite = getCumulusSprite(pl.variant, darkMode);
      if (!sprite) continue;
      const cx = offset + rep * span + pl.x;
      const cy = pl.y + layerParallax.y;
      const dw = sprite.width * pl.scale;
      const dh = sprite.height * pl.scale;
      if (cx + dw < -20 || cx > width + 20) continue;
      ctx.drawImage(sprite, cx, cy, dw, dh);
    }
  }
  ctx.restore();
}

function drawPalmTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  height: number,
  sway: number,
  trunkColor: string,
  frondColor: string
): void {
  ctx.save();
  const topX = x + sway * 1.4;
  const topY = groundY - height;

  ctx.strokeStyle = trunkColor;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.quadraticCurveTo(x + sway * 0.5 + 2.5, groundY - height * 0.52, topX, topY);
  ctx.stroke();

  ctx.strokeStyle = frondColor;
  ctx.lineWidth = 1.65;
  const angles = [-2.6, -2.0, -0.95, -0.35, 0.25];
  for (const ang of angles) {
    const len = 10 + (Math.abs(ang) < 1.5 ? 2 : 0);
    const fx = topX + Math.cos(ang) * len;
    const fy = topY + Math.sin(ang) * len * 0.72 + 2.5;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + Math.cos(ang) * len * 0.6, topY - 3.5, fx, fy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPuneSkyline(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  cameraLeftWorldX: number,
  c: StreetColors,
  darkMode: boolean,
  layerParallax: LayerOffset = { x: 0, y: 0 }
): void {
  const span = 520;
  const offset = -wrapWorldX(cameraLeftWorldX * 0.25 + layerParallax.x, span);
  const baseY = groundY + layerParallax.y;

  ctx.save();
  for (let rep = -1; rep <= Math.ceil(width / span) + 1; rep++) {
    const bx = offset + rep * span;
    if (bx + span < -30 || bx > width + 30) continue;

    ctx.fillStyle = c.skylineFar;

    // 1. Stepped Parvati / Dagdusheth temple shikhara silhouette
    const sx = bx + 38;
    ctx.fillRect(sx, baseY - 48, 36, 48);
    ctx.fillRect(sx + 5, baseY - 64, 26, 16);
    ctx.fillRect(sx + 10, baseY - 78, 16, 14);
    ctx.beginPath();
    ctx.moveTo(sx + 12, baseY - 78);
    ctx.lineTo(sx + 18, baseY - 96);
    ctx.lineTo(sx + 24, baseY - 78);
    ctx.closePath();
    ctx.fill();

    // 2. Heritage Wada multi-storey façade + shaded side bevel
    ctx.fillRect(bx + 94, baseY - 68, 56, 68);
    ctx.fillStyle = c.skylineShade;
    ctx.fillRect(bx + 138, baseY - 68, 12, 68);
    ctx.fillStyle = c.skylineFar;
    ctx.beginPath();
    ctx.moveTo(bx + 90, baseY - 68);
    ctx.lineTo(bx + 122, baseY - 84);
    ctx.lineTo(bx + 154, baseY - 68);
    ctx.closePath();
    ctx.fill();

    // 3. Domed colonial palace cluster
    ctx.fillRect(bx + 174, baseY - 60, 66, 60);
    ctx.beginPath();
    ctx.arc(bx + 190, baseY - 60, 10, Math.PI, 0);
    ctx.arc(bx + 207, baseY - 64, 13, Math.PI, 0);
    ctx.arc(bx + 224, baseY - 60, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(bx + 205.5, baseY - 86, 3, 12);

    // 4. Tall Pune clock-tower / spire silhouette
    ctx.fillRect(bx + 266, baseY - 104, 16, 104);
    ctx.beginPath();
    ctx.moveTo(bx + 265, baseY - 104);
    ctx.lineTo(bx + 274, baseY - 124);
    ctx.lineTo(bx + 283, baseY - 104);
    ctx.closePath();
    ctx.fill();

    // 5. Fortified wall + palm
    ctx.fillRect(bx + 306, baseY - 52, 74, 52);
    ctx.fillRect(bx + 324, baseY - 72, 38, 20);
    drawPalmTree(ctx, bx + 402, baseY, 66, 0, c.skylineFar, c.skylineFar);

    // 6. Modern university / tech blocks with subtle shaded side
    ctx.fillRect(bx + 428, baseY - 80, 52, 80);
    ctx.fillStyle = c.skylineShade;
    ctx.fillRect(bx + 468, baseY - 80, 12, 80);

    if (darkMode) {
      ctx.fillStyle = 'rgba(245, 196, 105, 0.36)';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(bx + 104 + i * 14, baseY - 56, 5, 7);
        ctx.fillRect(bx + 436 + i * 12, baseY - 66, 4, 5);
      }
      ctx.fillRect(bx + 271.5, baseY - 92, 5, 6);
    }
  }
  ctx.restore();
}

function drawTokyoSkyline(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  cameraLeftWorldX: number,
  c: StreetColors,
  darkMode: boolean,
  layerParallax: LayerOffset = { x: 0, y: 0 }
): void {
  const span = 480;
  const offset = -wrapWorldX(cameraLeftWorldX * 0.25 + layerParallax.x, span);
  const baseGroundY = groundY + layerParallax.y;

  const towers = [
    { x: 16, w: 34, h: 74, spire: false },
    { x: 60, w: 46, h: 102, spire: true },
    { x: 120, w: 32, h: 62, spire: false },
    { x: 168, w: 50, h: 90, spire: false },
    { x: 234, w: 38, h: 78, spire: false },
    { x: 286, w: 46, h: 108, spire: true },
    { x: 348, w: 42, h: 70, spire: false },
    { x: 404, w: 48, h: 88, spire: false },
  ];

  for (let rep = -1; rep <= Math.ceil(width / span) + 1; rep++) {
    const base = offset + rep * span;
    for (const tw of towers) {
      const tx = base + tw.x;
      if (tx + tw.w < -20 || tx > width + 20) continue;
      const topY = baseGroundY - tw.h;
      ctx.fillStyle = c.skylineFar;
      ctx.fillRect(tx, topY, tw.w, Math.max(0, groundY - topY));

      // Directional right-hand architectural shadow plane for 3D depth
      ctx.fillStyle = c.skylineShade;
      ctx.fillRect(tx + tw.w * 0.72, topY, tw.w * 0.28, Math.max(0, groundY - topY));

      if (tw.spire) {
        ctx.fillStyle = c.skylineFar;
        ctx.beginPath();
        ctx.moveTo(tx + tw.w * 0.34, topY);
        ctx.lineTo(tx + tw.w * 0.5, topY - 26);
        ctx.lineTo(tx + tw.w * 0.66, topY);
        ctx.closePath();
        ctx.fill();
        if (darkMode) {
          ctx.fillStyle = c.coral;
          ctx.beginPath();
          ctx.arc(tx + tw.w * 0.5, topY - 26, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (darkMode) {
        for (let wy = topY + 8; wy < groundY - 28; wy += 9) {
          for (let wx = tx + 6; wx < tx + tw.w * 0.72 - 4; wx += 8) {
            const hash = Math.abs(Math.sin(wx * 12.9898 + wy * 78.233)) % 1;
            if (hash > 0.74) {
              ctx.fillStyle =
                hash > 0.89 ? 'rgba(247, 203, 116, 0.55)' : 'rgba(255, 113, 72, 0.34)';
              ctx.fillRect(wx, wy, 2.5, 3.2);
            }
          }
        }
      }
    }
  }
}

function drawShinkansenViaduct(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  timeSec: number,
  cameraLeftWorldX: number,
  c: StreetColors,
  darkMode: boolean,
  layerParallax: LayerOffset = { x: 0, y: 0 }
): void {
  const viaductY = groundY - 66 + layerParallax.y * 0.4;
  const pillarSpan = 135;
  const pillarOffset = -wrapWorldX(cameraLeftWorldX * 0.36 + layerParallax.x * 0.65, pillarSpan);

  ctx.save();
  ctx.fillStyle = darkMode ? '#1F1B2E' : '#D5CDC0';
  for (let rep = -1; rep <= Math.ceil(width / pillarSpan) + 1; rep++) {
    const px = pillarOffset + rep * pillarSpan;
    ctx.fillRect(px, viaductY + 5, 7, Math.max(0, groundY - (viaductY + 5)));
  }

  ctx.fillStyle = darkMode ? '#2B253E' : '#C8BFB0';
  ctx.fillRect(0, viaductY, width, 5.5);
  ctx.fillStyle = c.lineMuted;
  ctx.fillRect(0, viaductY, width, 1);

  const cycleW = width + 340;
  const trainHeadX = ((timeSec * 125) % cycleW) - 110;
  const trainY = viaductY - 6.5;

  for (let car = 3; car >= 0; car--) {
    const carW = 28;
    const cx = trainHeadX - car * (carW + 2.5);
    if (cx + carW < -20 || cx > width + 30) continue;

    ctx.fillStyle = darkMode ? '#E6ECF8' : '#FAF8F3';
    ctx.beginPath();
    if (car === 0) {
      ctx.moveTo(cx, trainY);
      ctx.lineTo(cx + carW - 5, trainY);
      ctx.quadraticCurveTo(cx + carW + 7, trainY + 2, cx + carW + 9, trainY + 6.2);
      ctx.lineTo(cx, trainY + 6.2);
    } else {
      ctx.roundRect(cx, trainY, carW, 6.2, 1.2);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = c.coral;
    ctx.fillRect(cx + 1, trainY + 4.1, car === 0 ? carW + 2 : carW - 2, 1.1);

    if (car === 1) {
      ctx.strokeStyle = c.line;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(cx + carW * 0.4, trainY);
      ctx.lineTo(cx + carW * 0.52, trainY - 3.2);
      ctx.lineTo(cx + carW * 0.62, trainY);
      ctx.stroke();
    }

    ctx.fillStyle = darkMode ? c.amber : '#4A5568';
    for (let w = 0; w < 4; w++) {
      ctx.fillRect(cx + 3 + w * 5.8, trainY + 1.5, 4.0, 1.9);
    }
    if (darkMode) {
      drawCachedGlow(ctx, cx + carW * 0.5, trainY + 3, 12, 'rgba(245, 196, 105, 0.16)', 'rgba(245, 196, 105, 0)');
    }
  }

  const tailX = trainHeadX - 3 * 30.5;
  if (tailX > -40 && tailX < width + 60) {
    ctx.strokeStyle = darkMode ? 'rgba(255, 113, 72, 0.25)' : 'rgba(180, 165, 148, 0.35)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(tailX - 24, trainY + 2.2);
    ctx.lineTo(tailX - 3, trainY + 2.2);
    ctx.moveTo(tailX - 18, trainY + 4.5);
    ctx.lineTo(tailX - 2, trainY + 4.5);
    ctx.stroke();
  }

  if (darkMode && trainHeadX > -20 && trainHeadX < width + 20) {
    const beam = ctx.createLinearGradient(trainHeadX + 35, trainY + 3, trainHeadX + 78, trainY + 3);
    beam.addColorStop(0, 'rgba(245, 196, 105, 0.45)');
    beam.addColorStop(1, 'rgba(245, 196, 105, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(trainHeadX + 35, trainY + 2.5);
    ctx.lineTo(trainHeadX + 82, trainY - 2);
    ctx.lineTo(trainHeadX + 82, trainY + 7);
    ctx.lineTo(trainHeadX + 35, trainY + 4.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawHotAirBalloon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  bodyColor: string,
  stripeColor: string,
  lineColor: string,
  darkMode: boolean
): void {
  ctx.save();
  ctx.translate(x, y);

  if (darkMode) {
    drawCachedGlow(ctx, 0, r * 0.4, r * 2.2, 'rgba(255, 140, 82, 0.26)', 'rgba(255, 140, 82, 0)');
  }

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI, 0, false);
  ctx.bezierCurveTo(r, r * 0.7, r * 0.35, r * 1.15, r * 0.28, r * 1.25);
  ctx.lineTo(-r * 0.28, r * 1.25);
  ctx.bezierCurveTo(-r * 0.35, r * 1.15, -r, r * 0.7, -r, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = stripeColor;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.12, r * 0.38, r * 1.0, 0, 0, Math.PI * 2);
  ctx.fill();

  if (darkMode) {
    ctx.fillStyle = '#FFE39C';
    ctx.beginPath();
    ctx.arc(0, r * 1.38, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-r * 0.22, r * 1.25);
  ctx.lineTo(-r * 0.18, r * 1.65);
  ctx.moveTo(r * 0.22, r * 1.25);
  ctx.lineTo(r * 0.18, r * 1.65);
  ctx.stroke();

  ctx.fillStyle = lineColor;
  ctx.fillRect(-r * 0.22, r * 1.65, r * 0.44, r * 0.3);

  ctx.restore();
}

function drawFerrisWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  radius: number,
  angle: number,
  c: StreetColors,
  darkMode: boolean
): void {
  const cy = groundY - radius - 14;
  ctx.save();
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 0.95;

  ctx.beginPath();
  ctx.moveTo(x - radius * 0.48, groundY);
  ctx.lineTo(x, cy);
  ctx.lineTo(x + radius * 0.48, groundY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, cy, radius * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  const cabins = 10;
  for (let i = 0; i < cabins; i++) {
    const a = angle + (i * Math.PI * 2) / cabins;
    const px = x + Math.cos(a) * radius;
    const py = cy + Math.sin(a) * radius;
    ctx.strokeStyle = c.lineMuted;
    ctx.beginPath();
    ctx.moveTo(x, cy);
    ctx.lineTo(px, py);
    ctx.stroke();

    ctx.fillStyle = i % 2 === 0 ? c.amber : c.coral;
    ctx.fillRect(px - 2.3, py - 0.5, 4.6, 3.8);

    if (darkMode) {
      ctx.fillStyle = 'rgba(245, 196, 105, 0.28)';
      ctx.beginPath();
      ctx.arc(px, py + 1.2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRollerCoaster(
  ctx: CanvasRenderingContext2D,
  startX: number,
  groundY: number,
  timeSec: number,
  c: StreetColors,
  darkMode: boolean
): void {
  ctx.save();
  ctx.strokeStyle = c.lineMuted;
  ctx.lineWidth = 1.05;

  const span = 185;
  const trackY = (t: number) =>
    groundY - 12 - Math.sin(t * Math.PI) * 38 - Math.sin(t * Math.PI * 3) * 11;

  for (let i = 1; i <= 8; i++) {
    const t = i / 9;
    const px = startX + t * span;
    ctx.beginPath();
    ctx.moveTo(px, groundY);
    ctx.lineTo(px, trackY(t));
    ctx.stroke();
  }

  ctx.strokeStyle = c.line;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i <= 36; i++) {
    const t = i / 36;
    const px = startX + t * span;
    const py = trackY(t);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  const trainT = (timeSec * 0.16) % 1;
  for (let car = 0; car < 3; car++) {
    const ct = Math.max(0.02, Math.min(0.98, trainT - car * 0.028));
    const cx = startX + ct * span;
    const cy = trackY(ct) - 2.2;
    ctx.fillStyle = car === 0 ? c.amber : c.coral;
    ctx.fillRect(cx - 2.2, cy - 1.5, 4.4, 2.8);

    if (darkMode && car === 0) {
      ctx.fillStyle = 'rgba(255, 113, 72, 0.35)';
      ctx.beginPath();
      ctx.arc(cx + 1.5, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawCoastalBusShelter(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  c: StreetColors,
  darkMode: boolean
): void {
  // Inspired by coastal sunset bus stop with warm lit mullions, bench & bicycle
  ctx.save();
  const w = 44;
  const h = 30;
  ctx.fillStyle = darkMode ? 'rgba(255, 186, 108, 0.24)' : 'rgba(255, 240, 206, 0.72)';
  ctx.fillRect(x - w / 2 + 2, groundY - h + 4, w - 4, h - 6);

  if (darkMode) {
    drawCachedGlow(ctx, x, groundY - 14, 28, 'rgba(245, 196, 105, 0.2)', 'rgba(245, 196, 105, 0)');
  }

  // Timber frame & mullions
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(x - w / 2, groundY - h + 3, w, h - 3);
  ctx.lineWidth = 0.75;
  for (let m = -1; m <= 1; m++) {
    ctx.beginPath();
    ctx.moveTo(x + m * 10.5, groundY - h + 3);
    ctx.lineTo(x + m * 10.5, groundY - 6);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x - w / 2, groundY - 15);
  ctx.lineTo(x + w / 2, groundY - 15);
  ctx.stroke();

  // Corrugated eaves roof
  ctx.fillStyle = c.roofA;
  ctx.fillRect(x - w / 2 - 4, groundY - h, w + 8, 3.6);

  // Wooden bench inside shelter
  ctx.fillStyle = c.sandstoneShadow;
  ctx.fillRect(x - 14, groundY - 7, 22, 2.4);
  ctx.fillRect(x - 12, groundY - 4.6, 2, 4.6);
  ctx.fillRect(x + 4, groundY - 4.6, 2, 4.6);

  // Bicycle leaned beside shelter right post
  const bx = x + w / 2 + 7;
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(bx - 5.5, groundY - 4.5, 4.2, 0, Math.PI * 2);
  ctx.moveTo(bx + 9.5, groundY - 4.5);
  ctx.arc(bx + 5.5, groundY - 4.5, 4.2, 0, Math.PI * 2);
  ctx.moveTo(bx - 5.5, groundY - 4.5);
  ctx.lineTo(bx, groundY - 10);
  ctx.lineTo(bx + 5.5, groundY - 4.5);
  ctx.moveTo(bx, groundY - 10);
  ctx.lineTo(bx + 3.2, groundY - 12.2);
  ctx.stroke();
  ctx.restore();
}

function drawPuneLandmark(
  ctx: CanvasRenderingContext2D,
  project: ProjectItem,
  x: number,
  groundY: number,
  highlighted: boolean,
  timeSec: number,
  c: StreetColors,
  darkMode: boolean
): void {
  const type = project.landmarkType;
  const stroke = highlighted ? c.coral : c.line;
  const winColor = highlighted ? c.windowLit : darkMode ? 'rgba(245, 196, 105, 0.48)' : c.windowDim;
  const palmSway = Math.sin(timeSec * 1.4) * 1.2;

  if (type === 'library') {
    // Shaniwar Wada Dilli Darwaza
    drawPalmTree(ctx, x - 44, groundY - 40, 32, palmSway, c.sandstoneShadow, c.foliage);
    drawPalmTree(ctx, x + 44, groundY - 38, 28, -palmSway * 0.7, c.sandstoneShadow, c.foliage);

    ctx.fillStyle = c.sandstoneShadow;
    ctx.fillRect(x - 56, groundY - 44, 112, 44);

    for (const dir of [-1, 1]) {
      const bx = x + dir * 28;
      ctx.fillStyle = c.sandstone;
      ctx.beginPath();
      ctx.roundRect(bx - 16, groundY - 56, 32, 56, [3, 3, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = highlighted ? 1.4 : 0.9;
      ctx.stroke();

      ctx.fillStyle = c.sandstoneShadow;
      ctx.fillRect(bx - 16, groundY - 12, 32, 12);
      ctx.fillStyle = darkMode ? '#1B1618' : '#57463A';
      for (const sx of [-9, -3, 3, 9]) {
        ctx.fillRect(bx + sx - 0.8, groundY - 48, 1.6, 8);
        ctx.fillRect(bx + sx - 0.8, groundY - 34, 1.6, 7);
      }
    }

    ctx.fillStyle = c.sandstoneShadow;
    ctx.fillRect(x - 18, groundY - 62, 36, 62);
    ctx.fillStyle = c.roofA;
    ctx.fillRect(x - 21, groundY - 76, 42, 14);
    ctx.strokeStyle = stroke;
    ctx.strokeRect(x - 21, groundY - 76, 42, 14);

    ctx.fillStyle = winColor;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.roundRect(x + i * 7 - 2, groundY - 72, 4, 8, [2, 2, 0, 0]);
      ctx.fill();
    }

    ctx.fillStyle = darkMode ? '#141016' : '#3C2F28';
    ctx.beginPath();
    ctx.roundRect(x - 10, groundY - 34, 20, 34, [10, 10, 0, 0]);
    ctx.fill();
    ctx.strokeStyle = highlighted ? c.amber : stroke;
    ctx.stroke();
  } else if (type === 'camera') {
    // Aga Khan Palace Colonial Arcade Pavilion
    drawPalmTree(ctx, x - 48, groundY - 26, 36, palmSway, c.line, c.foliage);

    const w = 104;
    const h = 58;
    ctx.fillStyle = c.ivoryStone;
    ctx.fillRect(x - w / 2, groundY - h, w, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = highlighted ? 1.45 : 1;
    ctx.strokeRect(x - w / 2, groundY - h, w, h);

    ctx.fillStyle = c.ivoryStone;
    ctx.fillRect(x - 24, groundY - h - 18, 48, 18);
    ctx.strokeRect(x - 24, groundY - h - 18, 48, 18);
    ctx.fillStyle = c.roofA;
    ctx.beginPath();
    ctx.arc(x, groundY - h - 18, 11, Math.PI, 0);
    ctx.arc(x - 42, groundY - h, 8, Math.PI, 0);
    ctx.arc(x + 42, groundY - h, 8, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = winColor;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.roundRect(x + i * 18 - 5.5, groundY - 32, 11, 24, [5.5, 5.5, 0, 0]);
      ctx.fill();
    }
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.roundRect(x + i * 13 - 3.5, groundY - h - 12, 7, 10, [3.5, 3.5, 0, 0]);
      ctx.fill();
    }
  } else if (type === 'stadium') {
    // Dagdusheth / Parvati Golden Stepped Shikhara Temple
    const w = 86;
    const h = 44;
    ctx.fillStyle = c.buildingC;
    ctx.fillRect(x - w / 2, groundY - h, w, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = highlighted ? 1.45 : 1;
    ctx.strokeRect(x - w / 2, groundY - h, w, h);

    ctx.fillStyle = c.amber;
    ctx.fillRect(x - 24, groundY - h - 10, 48, 10);
    ctx.fillStyle = c.sandstone;
    ctx.fillRect(x - 18, groundY - h - 20, 36, 10);
    ctx.fillStyle = c.amber;
    ctx.fillRect(x - 12, groundY - h - 29, 24, 9);
    ctx.beginPath();
    ctx.moveTo(x - 9, groundY - h - 29);
    ctx.lineTo(x, groundY - h - 42);
    ctx.lineTo(x + 9, groundY - h - 29);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = highlighted ? c.coral : c.amber;
    ctx.beginPath();
    ctx.arc(x, groundY - h - 44, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = winColor;
    ctx.beginPath();
    ctx.roundRect(x - 11, groundY - 30, 22, 26, [11, 11, 0, 0]);
    ctx.fill();
    for (const sx of [-28, 28]) {
      ctx.beginPath();
      ctx.roundRect(x + sx - 5, groundY - 26, 10, 18, [5, 5, 0, 0]);
      ctx.fill();
    }
  } else {
    // Hinjewadi Compute Hub
    drawPalmTree(ctx, x + 42, groundY - 20, 38, palmSway, c.line, c.foliage);
    const w = 78;
    const h = 80;
    ctx.fillStyle = c.buildingD;
    ctx.fillRect(x - w / 2, groundY - h, w, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = highlighted ? 1.45 : 1;
    ctx.strokeRect(x - w / 2, groundY - h, w, h);

    ctx.fillStyle = c.terracotta;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 6, groundY - h);
    ctx.lineTo(x + w / 2 + 6, groundY - h);
    ctx.lineTo(x + w / 2, groundY - h - 9);
    ctx.lineTo(x - w / 2, groundY - h - 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = winColor;
    for (let row = 0; row < 4; row++) {
      for (let col = -1; col <= 1; col++) {
        ctx.fillRect(x + col * 19 - 6, groundY - 68 + row * 15, 12, 8);
      }
    }
  }
}

function drawTokyoLandmark(
  ctx: CanvasRenderingContext2D,
  project: ProjectItem,
  x: number,
  groundY: number,
  highlighted: boolean,
  c: StreetColors,
  darkMode: boolean
): void {
  const type = project.landmarkType;
  const stroke = highlighted ? c.coral : c.line;
  const winColor = highlighted ? c.windowLit : darkMode ? 'rgba(247, 203, 116, 0.48)' : c.windowDim;

  if (type === 'library') {
    // Jinbocho Timber Book Archive & String-Lit Café Awning
    const w = 96;
    const h = 70;
    ctx.fillStyle = c.buildingA;
    ctx.fillRect(x - w / 2, groundY - h, w, h);
    // Right-side wall shading for 3D depth
    ctx.fillStyle = darkMode ? 'rgba(10, 9, 18, 0.28)' : 'rgba(130, 120, 108, 0.14)';
    ctx.fillRect(x + w / 2 - 12, groundY - h, 12, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = highlighted ? 1.5 : 1;
    ctx.strokeRect(x - w / 2, groundY - h, w, h);

    // Traditional curved kawara roof overhang + rooftop AC unit
    ctx.fillStyle = c.roofA;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - 8, groundY - h);
    ctx.quadraticCurveTo(x, groundY - h - 14, x + w / 2 + 8, groundY - h);
    ctx.lineTo(x + w / 2 + 4, groundY - h + 4);
    ctx.lineTo(x - w / 2 - 4, groundY - h + 4);
    ctx.closePath();
    ctx.fill();

    // Glowing arched study windows + interior bookshelf spines + crisp wooden mullions
    for (let i = -1; i <= 1; i++) {
      const wx = x + i * 25;
      ctx.fillStyle = winColor;
      ctx.beginPath();
      ctx.roundRect(wx - 6.5, groundY - 54, 13, 22, [6, 6, 1, 1]);
      ctx.fill();

      ctx.fillStyle = darkMode ? 'rgba(42, 24, 24, 0.28)' : 'rgba(130, 105, 76, 0.22)';
      ctx.fillRect(wx - 4.5, groundY - 41, 2.2, 8);
      ctx.fillRect(wx - 1.5, groundY - 42, 2.0, 9);
      ctx.fillRect(wx + 2.2, groundY - 40, 2.4, 7);

      ctx.strokeStyle = stroke;
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(wx, groundY - 54);
      ctx.lineTo(wx, groundY - 32);
      ctx.moveTo(wx - 6.5, groundY - 43);
      ctx.lineTo(wx + 6.5, groundY - 43);
      ctx.stroke();
    }

    // Corrugated shop awning + warm string-light bulbs under eaves (inspired by corner shop ref)
    ctx.fillStyle = c.terracotta;
    ctx.fillRect(x - 36, groundY - 26, 72, 4.5);
    for (let b = -3; b <= 3; b++) {
      ctx.fillStyle = darkMode ? '#FFE199' : '#FFF3CC';
      ctx.beginPath();
      ctx.arc(x + b * 10, groundY - 20.5, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hanging Noren curtains over doorway
    for (let n = -2; n <= 2; n++) {
      ctx.fillStyle = n % 2 === 0 ? c.coral : c.roofB;
      ctx.fillRect(x + n * 7 - 2.5, groundY - 19, 5, 7);
    }
    ctx.fillStyle = highlighted ? c.amberSoft : c.roofA;
    ctx.fillRect(x - 16, groundY - 12, 32, 12);
  } else if (type === 'camera') {
    // Akihabara Vision Electronics Tower with rooftop AC unit, water tower & dish
    const w = 90;
    const h = 70;
    ctx.fillStyle = c.buildingB;
    ctx.fillRect(x - w / 2, groundY - h, w, h);
    ctx.fillStyle = darkMode ? 'rgba(10, 9, 18, 0.28)' : 'rgba(130, 120, 108, 0.14)';
    ctx.fillRect(x + w / 2 - 11, groundY - h, 11, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = highlighted ? 1.5 : 1;
    ctx.strokeRect(x - w / 2, groundY - h, w, h);

    // Rooftop parapet + water tank silhouette + AC condenser + anchored satellite dish
    ctx.fillStyle = c.roofB;
    ctx.fillRect(x - w / 2 - 2, groundY - h - 6, w + 4, 6);

    // AC condenser box on left roof
    ctx.fillStyle = c.roofA;
    ctx.fillRect(x - 30, groundY - h - 16, 14, 10);
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x - 30, groundY - h - 16, 14, 10);
    ctx.beginPath();
    ctx.arc(x - 25, groundY - h - 11, 3, 0, Math.PI * 2);
    ctx.stroke();

    // Anchored dish on right roof
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x + 20, groundY - h - 6);
    ctx.lineTo(x + 22, groundY - h - 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + 23, groundY - h - 14, 6.5, Math.PI * 0.85, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 23, groundY - h - 14);
    ctx.lineTo(x + 27, groundY - h - 17);
    ctx.stroke();

    ctx.fillStyle = winColor;
    ctx.fillRect(x - 34, groundY - 56, 68, 12);
    ctx.fillRect(x - 34, groundY - 38, 38, 11);
    ctx.strokeStyle = highlighted ? c.coral : c.line;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x + 20, groundY - 31, 8, 0, Math.PI * 2);
    ctx.stroke();
  } else if (type === 'stadium') {
    // Shibuya Crossing Tech Loft
    const w = 96;
    const h = 64;
    ctx.fillStyle = c.buildingC;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, groundY - h, w, h, [10, 10, 0, 0]);
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = highlighted ? 1.5 : 1;
    ctx.stroke();

    ctx.fillStyle = c.roofA;
    ctx.fillRect(x - 32, groundY - h - 11, 64, 11);
    ctx.fillStyle = highlighted ? c.coral : c.amber;
    ctx.fillRect(x - 24, groundY - h - 7, 48, 3.2);

    ctx.fillStyle = winColor;
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(x + i * 16 - 4.5, groundY - 45, 9, 25);
    }
  } else {
    // Otemachi Cyber Pagoda Data Center
    const w = 78;
    const h = 84;
    ctx.fillStyle = c.buildingD;
    ctx.fillRect(x - w / 2, groundY - h, w, h);
    ctx.fillStyle = darkMode ? 'rgba(10, 9, 18, 0.28)' : 'rgba(130, 120, 108, 0.14)';
    ctx.fillRect(x + w / 2 - 10, groundY - h, 10, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = highlighted ? 1.5 : 1;
    ctx.strokeRect(x - w / 2, groundY - h, w, h);

    ctx.fillStyle = c.roofB;
    ctx.fillRect(x - 24, groundY - h - 11, 48, 11);
    ctx.strokeStyle = c.coral;
    ctx.beginPath();
    ctx.moveTo(x, groundY - h - 11);
    ctx.lineTo(x, groundY - h - 24);
    ctx.stroke();

    ctx.fillStyle = winColor;
    for (let row = 0; row < 4; row++) {
      for (let col = -1; col <= 1; col++) {
        ctx.fillRect(x + col * 19 - 6, groundY - 70 + row * 15, 12, 8);
      }
    }
  }
}

function drawLandmarkBuilding(
  ctx: CanvasRenderingContext2D,
  project: ProjectItem,
  x: number,
  groundY: number,
  isActive: boolean,
  isHovered: boolean,
  theme: CityTheme,
  timeSec: number,
  c: StreetColors,
  darkMode: boolean
): void {
  ctx.save();
  const highlighted = isActive || isHovered;

  if (highlighted && darkMode) {
    drawCachedGlow(ctx, x, groundY - 42, 86, 'rgba(255, 124, 80, 0.22)', 'rgba(255, 124, 80, 0)');
  } else if (!darkMode) {
    ctx.fillStyle = 'rgba(84, 74, 62, 0.1)';
    ctx.beginPath();
    ctx.moveTo(x - 52, groundY);
    ctx.lineTo(x + 48, groundY);
    ctx.lineTo(x + 56, groundY + 3);
    ctx.lineTo(x - 46, groundY + 3);
    ctx.closePath();
    ctx.fill();
  }

  if (theme === 'pune') {
    drawPuneLandmark(ctx, project, x, groundY, highlighted, timeSec, c, darkMode);
  } else {
    drawTokyoLandmark(ctx, project, x, groundY, highlighted, c, darkMode);
  }

  // Architectural signboard plaque recessed cleanly on façade cornice/lintel (leaves doorway unobstructed)
  const tagText = theme === 'tokyo' ? `${project.code} · 工` : `${project.code} · पुणे`;
  ctx.font = '600 9px "JetBrains Mono", monospace';
  const tagWidth = Math.ceil(ctx.measureText(tagText).width) + 10;
  const badgeY = groundY - 12;
  ctx.fillStyle = darkMode ? 'rgba(14, 14, 24, 0.9)' : 'rgba(252, 249, 242, 0.94)';
  ctx.fillRect(x - tagWidth / 2, badgeY, tagWidth, 11.5);
  ctx.strokeStyle = highlighted ? c.amber : c.lineMuted;
  ctx.lineWidth = 0.65;
  ctx.strokeRect(x - tagWidth / 2, badgeY, tagWidth, 11.5);
  ctx.fillStyle = highlighted ? c.amber : c.ink;
  ctx.textAlign = 'center';
  ctx.fillText(tagText, x, badgeY + 8.5);

  if (isActive) {
    const pinY = groundY - (project.landmarkType === 'server' ? 114 : 98);
    ctx.fillStyle = c.coral;
    ctx.beginPath();
    ctx.arc(x, pinY, 5.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 3.5, pinY + 3);
    ctx.lineTo(x + 3.5, pinY + 3);
    ctx.lineTo(x, pinY + 9.2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawNeighbourBuilding(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  c: StreetColors,
  darkMode: boolean
): void {
  const w = 54;
  const h = 42;
  ctx.save();
  ctx.fillStyle = c.buildingB;
  ctx.fillRect(x - w / 2, groundY - h, w, h);
  ctx.strokeStyle = c.lineMuted;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - w / 2, groundY - h, w, h);

  // Rooftop AC unit & striped corrugated shop awning
  ctx.fillStyle = c.roofB;
  ctx.fillRect(x + 6, groundY - h - 6, 10, 6);

  ctx.fillStyle = c.terracotta;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 2, groundY - 20);
  ctx.lineTo(x + w / 2 + 2, groundY - 20);
  ctx.lineTo(x + w / 2 + 4, groundY - 14.5);
  ctx.lineTo(x - w / 2 - 4, groundY - 14.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = darkMode ? 'rgba(245, 196, 105, 0.42)' : c.windowDim;
  ctx.fillRect(x - 15, groundY - 34, 11, 9);
  ctx.fillRect(x + 4, groundY - 34, 11, 9);

  // Lush potted planter box & blossoms flanking shopfront
  ctx.fillStyle = c.terracotta;
  ctx.fillRect(x - w / 2 - 11, groundY - 7, 9, 7);
  ctx.fillStyle = c.foliageShadow;
  ctx.beginPath();
  ctx.arc(x - w / 2 - 6.5, groundY - 9, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.foliage;
  ctx.beginPath();
  ctx.arc(x - w / 2 - 5.5, groundY - 10.5, 4, 0, Math.PI * 2);
  ctx.fill();
  if (!darkMode) {
    ctx.fillStyle = c.coral;
    ctx.beginPath();
    ctx.arc(x - w / 2 - 7.5, groundY - 11, 1.2, 0, Math.PI * 2);
    ctx.arc(x - w / 2 - 4.2, groundY - 9.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPuneProps(
  ctx: CanvasRenderingContext2D,
  propIndex: number,
  x: number,
  groundY: number,
  timeSec: number,
  c: StreetColors,
  darkMode: boolean
): void {
  ctx.save();
  if (propIndex % 3 === 0) {
    if (darkMode) {
      const beam = ctx.createLinearGradient(x + 12, groundY - 9, x + 48, groundY - 4);
      beam.addColorStop(0, 'rgba(245, 196, 105, 0.42)');
      beam.addColorStop(1, 'rgba(245, 196, 105, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x + 12, groundY - 10);
      ctx.lineTo(x + 48, groundY - 15);
      ctx.lineTo(x + 48, groundY - 1);
      ctx.lineTo(x + 12, groundY - 7);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = c.rickshawYellow;
    ctx.beginPath();
    ctx.roundRect(x - 14, groundY - 14, 26, 10, 3);
    ctx.fill();

    ctx.fillStyle = c.rickshawGreen;
    ctx.beginPath();
    ctx.moveTo(x - 13, groundY - 14);
    ctx.quadraticCurveTo(x - 10, groundY - 25, x + 4, groundY - 25);
    ctx.lineTo(x + 11, groundY - 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = c.windowDim;
    ctx.beginPath();
    ctx.roundRect(x + 4, groundY - 21, 5.2, 6, 1);
    ctx.fill();

    ctx.fillStyle = darkMode ? c.amber : '#FFF4D4';
    ctx.beginPath();
    ctx.arc(x + 11.4, groundY - 8.6, 1.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#15131B';
    ctx.beginPath();
    ctx.arc(x - 8, groundY - 3.2, 3.2, 0, Math.PI * 2);
    ctx.arc(x + 9, groundY - 3.2, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.lineMuted;
    ctx.beginPath();
    ctx.arc(x - 8, groundY - 3.2, 1.15, 0, Math.PI * 2);
    ctx.arc(x + 9, groundY - 3.2, 1.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (propIndex % 3 === 1) {
    ctx.fillStyle = c.buildingC;
    ctx.fillRect(x - 16, groundY - 22, 32, 22);
    ctx.fillStyle = c.coral;
    ctx.fillRect(x - 18, groundY - 26, 36, 5);

    if (darkMode) {
      drawCachedGlow(ctx, x + 6, groundY - 15, 18, 'rgba(245, 196, 105, 0.45)', 'rgba(245, 196, 105, 0)');
    }

    ctx.fillStyle = c.line;
    ctx.beginPath();
    ctx.arc(x - 4, groundY - 14, 3, 0, Math.PI * 2);
    ctx.fill();

    const sway = Math.sin(timeSec * 2.4) * 2;
    ctx.strokeStyle = darkMode ? 'rgba(244, 240, 232, 0.35)' : c.lineMuted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 4, groundY - 18);
    ctx.quadraticCurveTo(x - 2 + sway, groundY - 23, x - 5 - sway * 0.5, groundY - 28);
    ctx.stroke();
  } else {
    ctx.fillStyle = c.terracotta;
    ctx.fillRect(x - 14, groundY - 18, 28, 18);
    ctx.beginPath();
    ctx.moveTo(x - 12, groundY - 18);
    ctx.quadraticCurveTo(x, groundY - 40, x + 12, groundY - 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.amber;
    ctx.beginPath();
    ctx.arc(x, groundY - 32, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = darkMode ? 'rgba(245, 196, 105, 0.48)' : c.windowDim;
    ctx.beginPath();
    ctx.roundRect(x - 5, groundY - 12, 10, 12, [5, 5, 0, 0]);
    ctx.fill();
  }
  ctx.restore();
}

function drawTokyoProps(
  ctx: CanvasRenderingContext2D,
  propIndex: number,
  x: number,
  groundY: number,
  timeSec: number,
  c: StreetColors,
  darkMode: boolean
): void {
  ctx.save();
  if (propIndex % 3 === 0) {
    // Torii gate + stone lantern
    ctx.fillStyle = c.lantern;
    ctx.fillRect(x - 12, groundY - 32, 3.2, 32);
    ctx.fillRect(x + 9, groundY - 32, 3.2, 32);
    ctx.fillRect(x - 16, groundY - 34, 32, 3.2);
    ctx.fillRect(x - 13, groundY - 26, 26, 2.5);
  } else if (propIndex % 3 === 1) {
    // Tea stand with swaying glowing chochin lantern
    ctx.fillStyle = c.buildingB;
    ctx.fillRect(x - 16, groundY - 22, 32, 22);
    ctx.fillStyle = c.roofB;
    ctx.fillRect(x - 18, groundY - 25, 36, 4);

    const sway = Math.sin(timeSec * 2.1 + propIndex) * 1.1;
    if (darkMode) {
      drawCachedGlow(
        ctx,
        x + 12 + sway,
        groundY - 16,
        18,
        'rgba(255, 107, 74, 0.5)',
        'rgba(255, 107, 74, 0)'
      );
    }

    ctx.fillStyle = c.lantern;
    ctx.beginPath();
    ctx.ellipse(x + 12 + sway, groundY - 16, 3.2, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = c.ink;
    ctx.font = '500 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('茶', x - 4, groundY - 11);
  } else {
    // Glowing orange/coral Japanese vending machine (inspired by coastal shop & rural platform refs)
    if (darkMode) {
      drawCachedGlow(ctx, x, groundY - 15, 24, 'rgba(255, 148, 86, 0.42)', 'rgba(255, 148, 86, 0)');
    }
    ctx.fillStyle = c.coral;
    ctx.fillRect(x - 8, groundY - 24, 16, 24);
    ctx.fillStyle = darkMode ? '#FFE6B0' : '#FFF7E0';
    ctx.fillRect(x - 6, groundY - 21, 12, 10);
    // Tiny drink rows inside lit glass display
    ctx.fillStyle = c.terracotta;
    ctx.fillRect(x - 5, groundY - 18, 10, 1.2);
    ctx.fillRect(x - 5, groundY - 14.5, 10, 1.2);
    ctx.fillStyle = darkMode ? '#14131E' : '#3C3731';
    ctx.fillRect(x - 5, groundY - 7, 10, 3);

    // Station signboard post beside vending machine
    ctx.fillStyle = c.ink;
    ctx.font = '500 7.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('駅', x + 16, groundY - 11);
    ctx.strokeStyle = c.line;
    ctx.beginPath();
    ctx.moveTo(x + 16, groundY);
    ctx.lineTo(x + 16, groundY - 19);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStreetBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  groundY: number,
  cameraLeftWorldX: number,
  timeSec: number,
  landmarks: LandmarkBlock[],
  projects: ProjectItem[],
  activeProjectIndex: number,
  hoveredProjectIndex: number | null,
  theme: CityTheme,
  darkMode: boolean,
  parallax: StreetParallaxOffsets = ZERO_STREET_PARALLAX
): void {
  if (theme === 'pune') {
    drawPuneReferenceScene(
      ctx,
      width,
      height,
      groundY,
      cameraLeftWorldX,
      timeSec,
      landmarks,
      activeProjectIndex,
      hoveredProjectIndex,
      darkMode,
      parallax
    );
    return;
  }

  const c = getStreetColors(darkMode);

  // 1. Multi-stop Shinkai twilight / sunlit golden-cream sky
  drawCachedSky(ctx, width, groundY, c, darkMode);

  // 2. Contrail wisps, birds, moon/sun & volumetric cumulus towers
  drawTwilightStarsAndMoon(
    ctx,
    width,
    groundY,
    timeSec,
    cameraLeftWorldX,
    darkMode,
    parallax.starsMoon
  );
  drawDuskClouds(ctx, width, groundY, timeSec, cameraLeftWorldX, darkMode, parallax.clouds);

  // 3. Far Horizon Hills / Mount Fuji + Lush Rolling Mid-Hill + Coastal Ocean / River Shimmer Band
  const farOffset = -wrapWorldX(cameraLeftWorldX * 0.12 + parallax.farHills.x, 480);
  const farHillY = groundY + parallax.farHills.y;
  ctx.fillStyle = c.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let rep = -1; rep <= Math.ceil(width / 480) + 1; rep++) {
    const bx = farOffset + rep * 480;
    if (theme === 'tokyo') {
      ctx.lineTo(bx + 70, farHillY - 30);
      ctx.lineTo(bx + 165, farHillY - 78);
      ctx.lineTo(bx + 205, farHillY - 78);
      ctx.lineTo(bx + 295, farHillY - 28);
      ctx.lineTo(bx + 480, farHillY - 34);
    } else {
      ctx.quadraticCurveTo(bx + 120, farHillY - 62, bx + 240, farHillY - 34);
      ctx.quadraticCurveTo(bx + 360, farHillY - 68, bx + 480, farHillY - 30);
    }
  }
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  if (theme === 'tokyo') {
    ctx.fillStyle = darkMode ? 'rgba(220, 228, 245, 0.24)' : 'rgba(255, 255, 255, 0.85)';
    for (let rep = -1; rep <= Math.ceil(width / 480) + 1; rep++) {
      const bx = farOffset + rep * 480;
      ctx.beginPath();
      ctx.moveTo(bx + 165, farHillY - 78);
      ctx.lineTo(bx + 205, farHillY - 78);
      ctx.lineTo(bx + 220, farHillY - 63);
      ctx.lineTo(bx + 196, farHillY - 67);
      ctx.lineTo(bx + 185, farHillY - 61);
      ctx.lineTo(bx + 174, farHillY - 67);
      ctx.lineTo(bx + 150, farHillY - 63);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Lush rolling green meadow foothills ahead of distant ridge (vibrant in daylight, moody indigo-jade at night)
  const hillMidSpan = 420;
  const hillMidOffset = -wrapWorldX(cameraLeftWorldX * 0.16 + parallax.farHills.x * 1.15, hillMidSpan);
  ctx.fillStyle = c.hillMid;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let rep = -1; rep <= Math.ceil(width / hillMidSpan) + 1; rep++) {
    const hx = hillMidOffset + rep * hillMidSpan;
    ctx.quadraticCurveTo(hx + 105, farHillY - 40, hx + 210, farHillY - 24);
    ctx.quadraticCurveTo(hx + 315, farHillY - 36, hx + 420, farHillY - 20);
  }
  ctx.lineTo(width, groundY);
  ctx.closePath();
  ctx.fill();

  // Coastal water / Mutha river reflection ribbon along far horizon
  const waterTop = groundY - 22;
  ctx.fillStyle = c.waterBase;
  ctx.fillRect(0, waterTop, width, 22);
  ctx.fillStyle = c.waterGlint;
  const glintOffset = -wrapWorldX(cameraLeftWorldX * 0.14 - timeSec * 5, 180);
  for (let gx = glintOffset; gx < width + 180; gx += 45) {
    ctx.fillRect(gx, waterTop + 5, 18, 1.1);
    ctx.fillRect(gx + 22, waterTop + 11, 12, 0.9);
  }
  if (darkMode) {
    // Shimmering colored twilight/neon vertical reflections across the water surface
    for (let gx = glintOffset; gx < width + 180; gx += 90) {
      const ripple = Math.sin(timeSec * 2.2 + gx * 0.05) * 2.2;
      ctx.fillStyle = 'rgba(255, 178, 108, 0.24)';
      ctx.fillRect(gx + ripple, waterTop + 3, 8, 1.5);
      ctx.fillRect(gx - ripple * 0.6 + 2, waterTop + 8, 5, 1.2);
      ctx.fillStyle = 'rgba(255, 113, 72, 0.18)';
      ctx.fillRect(gx + 42 - ripple, waterTop + 6, 7, 1.3);
      ctx.fillRect(gx + 44 + ripple * 0.5, waterTop + 13, 4, 1.0);
    }
  }

  // 4. Distant rides & balloons (0.18x walk + 0.22x scroll parallax)
  const rideSpan = 960;
  const rideOffset = -wrapWorldX(cameraLeftWorldX * 0.18 + parallax.ridesBalloons.x, rideSpan);
  const rideGroundY = groundY + parallax.ridesBalloons.y;
  for (let rep = -1; rep <= Math.ceil(width / rideSpan) + 1; rep++) {
    const rx = rideOffset + rep * rideSpan;
    const bobA = Math.sin(timeSec * 0.9) * 3.0;
    const bobB = Math.cos(timeSec * 0.75 + 1.4) * 2.5;
    drawHotAirBalloon(
      ctx,
      rx + 258,
      36 + bobA + parallax.ridesBalloons.y,
      9.2,
      c.coral,
      c.amber,
      c.line,
      darkMode
    );
    drawHotAirBalloon(
      ctx,
      rx + 605,
      34 + bobB + parallax.ridesBalloons.y,
      7.4,
      c.terracotta,
      c.amber,
      c.line,
      darkMode
    );

    drawFerrisWheel(ctx, rx + 390, rideGroundY - 6, 38, timeSec * 0.28, c, darkMode);
    drawRollerCoaster(ctx, rx + 720, rideGroundY - 4, timeSec, c, darkMode);
  }

  // 5. Distant Regional City Skyline + Shinkansen Viaduct (Tokyo)
  drawTokyoSkyline(ctx, width, groundY, cameraLeftWorldX, c, darkMode, parallax.skyline);
  drawShinkansenViaduct(
    ctx,
    width,
    groundY,
    timeSec,
    cameraLeftWorldX,
    c,
    darkMode,
    parallax.midground
  );

  // 6. Midground Trees, Flowering Shrubs, Utility Poles, Bus Shelter & Street Lamps
  const midSpan = 340;
  const midOffset = -wrapWorldX(cameraLeftWorldX * 0.48 + parallax.midground.x, midSpan);
  const midY = groundY + parallax.midground.y * 0.5;

  // Utility poles + crossarms + pole transformer + dual sagged power lines
  ctx.save();
  ctx.strokeStyle = darkMode ? 'rgba(132, 126, 158, 0.42)' : 'rgba(92, 86, 78, 0.42)';
  ctx.lineWidth = 0.85;
  for (let rep = -1; rep <= Math.ceil(width / midSpan) + 1; rep++) {
    const mx = midOffset + rep * midSpan;
    const poleX = mx + 292;
    const nextPoleX = poleX + midSpan;

    // Dual catenary wires
    ctx.beginPath();
    ctx.moveTo(poleX, midY - 76);
    ctx.quadraticCurveTo((poleX + nextPoleX) * 0.5, midY - 62, nextPoleX, midY - 76);
    ctx.moveTo(poleX, midY - 69);
    ctx.quadraticCurveTo((poleX + nextPoleX) * 0.5, midY - 54, nextPoleX, midY - 69);
    ctx.stroke();

    // Wooden/concrete pole + dual crossarms + cylindrical transformer
    ctx.fillStyle = c.line;
    ctx.fillRect(poleX - 1.3, midY - 82, 2.6, Math.max(0, groundY - (midY - 82)));
    ctx.fillRect(poleX - 8, midY - 77, 16, 1.9);
    ctx.fillRect(poleX - 6, midY - 70, 12, 1.5);
    ctx.fillStyle = c.lineMuted;
    ctx.fillRect(poleX + 1.6, midY - 66, 3.6, 5.5);
  }
  ctx.restore();

  const drawRoadsideHedge = (hx: number, hy: number, scale = 1) => {
    ctx.save();
    ctx.fillStyle = c.foliageShadow;
    ctx.beginPath();
    ctx.arc(hx - 8 * scale, hy - 5 * scale, 7.5 * scale, Math.PI, 0);
    ctx.arc(hx + 2 * scale, hy - 6 * scale, 9 * scale, Math.PI, 0);
    ctx.arc(hx + 12 * scale, hy - 4.5 * scale, 7 * scale, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = c.foliage;
    ctx.beginPath();
    ctx.arc(hx - 6 * scale, hy - 6 * scale, 6 * scale, 0, Math.PI * 2);
    ctx.arc(hx + 2 * scale, hy - 8 * scale, 7.5 * scale, 0, Math.PI * 2);
    ctx.arc(hx + 10 * scale, hy - 5.5 * scale, 5.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    if (!darkMode) {
      // Sunlit leaf top glint & tiny seasonal blossoms
      ctx.fillStyle = '#73C25D';
      ctx.beginPath();
      ctx.arc(hx + 3 * scale, hy - 11 * scale, 3.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = theme === 'tokyo' ? c.sakura : c.amber;
      ctx.beginPath();
      ctx.arc(hx - 4 * scale, hy - 8 * scale, 1.35 * scale, 0, Math.PI * 2);
      ctx.arc(hx + 7 * scale, hy - 9 * scale, 1.25 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  for (let rep = -1; rep <= Math.ceil(width / midSpan) + 1; rep++) {
    const mx = midOffset + rep * midSpan;

    // Coastal bus-stop shelter in alternate midground bay
    if (rep % 2 === 0) {
      drawCoastalBusShelter(ctx, mx + 132, groundY, c, darkMode);
    } else {
      drawRoadsideHedge(mx + 132, groundY, 1.15);
    }

    if (theme === 'tokyo') {
      ctx.fillStyle = c.sakuraDark;
      ctx.beginPath();
      ctx.arc(mx + 56, midY - 26, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.sakura;
      ctx.beginPath();
      ctx.arc(mx + 68, midY - 31, 16, 0, Math.PI * 2);
      ctx.fill();
      if (!darkMode) {
        ctx.fillStyle = '#FFD0DF';
        ctx.beginPath();
        ctx.arc(mx + 71, midY - 36, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = c.line;
      ctx.fillRect(mx + 62, midY - 17, 2.3, Math.max(0, groundY - (midY - 17)));
      drawRoadsideHedge(mx + 56, groundY, 0.92);

      for (let p = 0; p < 5; p++) {
        const life = ((timeSec * 0.24 + p * 0.21) % 1 + 1) % 1;
        const px = mx + 52 + life * 44 + Math.sin(timeSec * 2.2 + p * 1.7) * 5;
        const py = midY - 34 + life * 32 + Math.cos(timeSec * 1.8 + p) * 2;
        const alpha = Math.sin(Math.PI * life) * 0.82;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(timeSec * 1.9 + p * 1.3);
        ctx.fillStyle = `rgba(244, 168, 194, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.7, 1.0, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      drawPalmTree(
        ctx,
        mx + 42,
        groundY,
        48,
        Math.sin(timeSec * 1.3 + rep) * 1.2,
        c.line,
        c.foliage
      );
      ctx.fillStyle = c.foliageShadow;
      ctx.beginPath();
      ctx.arc(mx + 74, midY - 24, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.foliage;
      ctx.beginPath();
      ctx.arc(mx + 84, midY - 29, 16, 0, Math.PI * 2);
      ctx.fill();
      if (!darkMode) {
        ctx.fillStyle = '#74C45E';
        ctx.beginPath();
        ctx.arc(mx + 88, midY - 34, 7.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = c.line;
      ctx.fillRect(mx + 77, midY - 16, 2.2, Math.max(0, groundY - (midY - 16)));
      drawRoadsideHedge(mx + 66, groundY, 0.96);
    }

    // Lush bush beside utility pole
    drawRoadsideHedge(mx + 258, groundY, 0.85);

    // Street lamp + warm downward volumetric light cone & sidewalk pool (anchored at mx + 204, bulb at mx + 211)
    const lx = mx + 204;
    ctx.strokeStyle = c.lineMuted;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(lx, groundY);
    ctx.lineTo(lx, midY - 46);
    ctx.lineTo(lx + 7, midY - 46);
    ctx.stroke();

    if (darkMode) {
      // Soft downward volumetric light cone onto sidewalk
      const coneGrad = ctx.createLinearGradient(lx + 7, midY - 44, lx + 7, groundY);
      coneGrad.addColorStop(0, 'rgba(255, 214, 134, 0.24)');
      coneGrad.addColorStop(0.55, 'rgba(245, 196, 105, 0.09)');
      coneGrad.addColorStop(1, 'rgba(245, 196, 105, 0.02)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(lx + 5, midY - 44);
      ctx.lineTo(lx + 9, midY - 44);
      ctx.lineTo(lx + 29, groundY);
      ctx.lineTo(lx - 15, groundY);
      ctx.closePath();
      ctx.fill();

      drawCachedGlow(ctx, lx + 7, midY - 42, 34, 'rgba(245, 196, 105, 0.36)', 'rgba(245, 196, 105, 0)');
      drawCachedGlow(ctx, lx + 7, groundY - 2, 28, 'rgba(245, 196, 105, 0.22)', 'rgba(245, 196, 105, 0)');
    }

    ctx.fillStyle = c.amber;
    ctx.beginPath();
    ctx.arc(lx + 7, midY - 44.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Floating twilight fireflies / sunlit golden bokeh motes around foliage
    const moteCount = darkMode ? 4 : 2;
    for (let m = 0; m < moteCount; m++) {
      const mPhase = timeSec * (darkMode ? 0.85 : 0.65) + rep * 1.9 + m * 2.3;
      const mxMote = mx + 72 + m * 56 + Math.sin(mPhase) * 14;
      const myMote = midY - 12 - (m % 2) * 14 + Math.cos(mPhase * 1.3) * 5;
      const mAlpha = (0.35 + 0.5 * Math.sin(mPhase * 2.1)) * (darkMode ? 0.85 : 0.45);
      if (darkMode) {
        drawCachedGlow(
          ctx,
          mxMote,
          myMote,
          5.5,
          `rgba(255, 224, 134, ${(mAlpha * 0.48).toFixed(2)})`,
          'rgba(255, 224, 134, 0)'
        );
      }
      ctx.fillStyle = darkMode
        ? `rgba(255, 238, 174, ${mAlpha.toFixed(2)})`
        : `rgba(244, 190, 96, ${mAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(mxMote, myMote, darkMode ? 1.25 : 1.05, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft horizon atmospheric mist ribbon
  ctx.fillStyle = darkMode ? 'rgba(64, 52, 82, 0.16)' : 'rgba(255, 250, 238, 0.24)';
  ctx.fillRect(0, groundY - 26, width, 26);

  // 7. Foreground Landmark Buildings, Neighbour & Regional Props (1.0x)
  const fgCameraLeft = cameraLeftWorldX + parallax.foreground.x;
  const firstLoop = Math.floor(fgCameraLeft / STREET_LOOP_WIDTH) - 1;
  const lastLoop = Math.ceil((fgCameraLeft + width) / STREET_LOOP_WIDTH) + 1;

  for (let loopIdx = firstLoop; loopIdx <= lastLoop; loopIdx++) {
    const loopOriginX = loopIdx * STREET_LOOP_WIDTH - fgCameraLeft;

    landmarks.forEach((lm, idx) => {
      const bx = loopOriginX + lm.centerX;
      if (bx < -160 || bx > width + 220) return;

      const project = projects[idx];
      drawLandmarkBuilding(
        ctx,
        project,
        bx,
        groundY,
        idx === activeProjectIndex,
        idx === hoveredProjectIndex,
        theme,
        timeSec,
        c,
        darkMode
      );
      drawNeighbourBuilding(ctx, loopOriginX + lm.neighbourX, groundY, c, darkMode);

      const propX = loopOriginX + lm.centerX + 190;
      drawTokyoProps(ctx, idx, propX, groundY, timeSec, c, darkMode);
    });
  }

  // 8. Sidewalk Curb, Asphalt & Wet Specular Reflections
  ctx.fillStyle = c.curbFill;
  ctx.fillRect(0, groundY, width, 4.5);
  ctx.fillStyle = c.groundFill;
  ctx.fillRect(0, groundY + 4.5, width, height - (groundY + 4.5));

  if (darkMode) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, groundY, width, height - groundY);
    ctx.clip();
    for (let loopIdx = firstLoop; loopIdx <= lastLoop; loopIdx++) {
      const loopOriginX = loopIdx * STREET_LOOP_WIDTH - fgCameraLeft;
      landmarks.forEach((lm, idx) => {
        const bx = loopOriginX + lm.centerX;
        if (bx < -100 || bx > width + 100) return;
        const active = idx === activeProjectIndex || idx === hoveredProjectIndex;
        const shimmer = Math.sin(timeSec * 2.4 + idx) * 1.5;
        drawCachedGlow(
          ctx,
          bx,
          groundY + 7,
          active ? 64 : 38,
          active ? 'rgba(255, 113, 72, 0.28)' : 'rgba(245, 196, 105, 0.16)',
          'rgba(255, 113, 72, 0)'
        );
        ctx.fillStyle = active ? 'rgba(255, 165, 120, 0.24)' : 'rgba(245, 196, 105, 0.13)';
        ctx.fillRect(bx - 18 + shimmer * 0.5, groundY + 5, 36, 1.0);
        ctx.fillRect(bx - 10 - shimmer * 0.4, groundY + 9.5, 20, 0.8);

        // Specular reflection under sidewalk prop (vending machine / lantern / rickshaw)
        const propX = loopOriginX + lm.centerX + 190;
        ctx.fillStyle = 'rgba(255, 134, 86, 0.18)';
        ctx.fillRect(propX - 9 + shimmer * 0.4, groundY + 6, 18, 1.0);
      });
    }
    ctx.restore();
  }

  ctx.strokeStyle = c.groundLine;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(width, groundY);
  ctx.stroke();

  const tickSpacing = 44;
  const tickOffset = -wrapWorldX(fgCameraLeft, tickSpacing);
  ctx.strokeStyle = c.lineMuted;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let tx = tickOffset; tx < width + tickSpacing; tx += tickSpacing) {
    ctx.moveTo(tx, groundY + 11.5);
    ctx.lineTo(tx + 14, groundY + 11.5);
  }
  ctx.stroke();

  // Foreground roadside lush grass verge anchored cleanly along bottom strip edge (1.18x depth)
  const vergeH = 4.2;
  ctx.fillStyle = darkMode ? '#142126' : '#4E9452';
  ctx.fillRect(0, height - vergeH, width, vergeH);

  const fgEdgeSpan = 220;
  const fgEdgeOffset = -wrapWorldX(fgCameraLeft * 1.18, fgEdgeSpan);
  const breeze = Math.sin(timeSec * 2.1) * 1.9;
  ctx.strokeStyle = darkMode ? 'rgba(28, 52, 48, 0.92)' : 'rgba(54, 126, 62, 0.85)';
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let rep = -1; rep <= Math.ceil(width / fgEdgeSpan) + 1; rep++) {
    const gx = fgEdgeOffset + rep * fgEdgeSpan + 36;
    if (gx < -20 || gx > width + 20) continue;
    for (let b = 0; b < 6; b++) {
      const bx = gx + b * 3.6;
      const bh = 6.0 + (b % 2) * 3.8;
      ctx.moveTo(bx, height - 1);
      ctx.quadraticCurveTo(
        bx + breeze * 0.5,
        height - 1 - bh * 0.55,
        bx + breeze + (b - 2.5) * 1.0,
        height - 1 - bh
      );
    }
    const gx2 = gx + 108;
    for (let b = 0; b < 5; b++) {
      const bx = gx2 + b * 3.8;
      const bh = 5.0 + ((b + 1) % 2) * 3.4;
      ctx.moveTo(bx, height - 1);
      ctx.quadraticCurveTo(
        bx + breeze * 0.45,
        height - 1 - bh * 0.55,
        bx + breeze + (b - 2) * 1.0,
        height - 1 - bh
      );
    }
  }
  ctx.stroke();

  if (!darkMode) {
    // Tiny sunlit wildflower dots in foreground meadow verge
    for (let rep = -1; rep <= Math.ceil(width / fgEdgeSpan) + 1; rep++) {
      const gx = fgEdgeOffset + rep * fgEdgeSpan + 44;
      if (gx < -10 || gx > width + 10) continue;
      ctx.fillStyle = c.coral;
      ctx.beginPath();
      ctx.arc(gx + breeze * 0.8, height - 6.5, 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = c.amber;
      ctx.beginPath();
      ctx.arc(gx + 106 + breeze * 0.7, height - 6, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/**
 * Computes how close the walker currently is to the nearest street lamp
 * or glowing storefront so drawWalker can apply warm directional rim light & shadow tilt.
 */
export function computeWalkerLampProximity(
  cameraLeftWorldX: number,
  walkerScreenX: number,
  parallax: StreetParallaxOffsets = ZERO_STREET_PARALLAX,
  theme: CityTheme = 'tokyo'
): { glow: number; offsetX: number } {
  if (theme === 'pune') {
    return computePuneLampProximity(cameraLeftWorldX, walkerScreenX, parallax);
  }
  const midSpan = 340;
  const midOffset = -wrapWorldX(cameraLeftWorldX * 0.48 + parallax.midground.x, midSpan);
  let bestDist = Infinity;
  let bestOffsetX = 0;

  for (let rep = -1; rep <= 5; rep++) {
    const lampScreenX = midOffset + rep * midSpan + 211;
    const dx = lampScreenX - walkerScreenX;
    const dist = Math.abs(dx);
    if (dist < bestDist) {
      bestDist = dist;
      bestOffsetX = dx;
    }
  }

  const glow = Math.max(0, 1 - bestDist / 115);
  return { glow, offsetX: bestOffsetX };
}
