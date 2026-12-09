import type { ProjectItem } from '../content';
import type { LandmarkBlock } from '../utils/street';
import { STREET_LOOP_WIDTH, wrapWorldX } from '../utils/street';
import type { LayerOffset, StreetParallaxOffsets } from '../utils/streetParallax';

const glowCache = new Map<string, HTMLCanvasElement>();

function drawRadialGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  innerRgba: string,
  outerRgba: string
): void {
  if (typeof document === 'undefined') return;
  const key = `${innerRgba}|${outerRgba}`;
  let sprite = glowCache.get(key);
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
    glowCache.set(key, sprite);
  }
  ctx.drawImage(sprite, cx - radius, cy - radius, radius * 2, radius * 2);
}

const puneCloudCache = new Map<string, HTMLCanvasElement>();

function getPuneCloudBank(variant: 0 | 1, darkMode: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `pune-cloud-${variant}-${darkMode ? 1 : 0}`;
  const existing = puneCloudCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = variant === 0 ? 340 : 280;
  canvas.height = variant === 0 ? 116 : 98;
  const cctx = canvas.getContext('2d');
  if (!cctx) return null;

  const w = canvas.width;
  const h = canvas.height;

  const puffs =
    variant === 0
      ? [
          { x: 0.14, y: 0.78, rx: 36, ry: 15 },
          { x: 0.28, y: 0.62, rx: 42, ry: 22 },
          { x: 0.42, y: 0.42, rx: 38, ry: 26 },
          { x: 0.56, y: 0.36, rx: 40, ry: 28 },
          { x: 0.69, y: 0.52, rx: 42, ry: 24 },
          { x: 0.82, y: 0.70, rx: 38, ry: 16 },
          { x: 0.50, y: 0.72, rx: 74, ry: 24 },
        ]
      : [
          { x: 0.16, y: 0.78, rx: 30, ry: 13 },
          { x: 0.34, y: 0.58, rx: 36, ry: 20 },
          { x: 0.52, y: 0.44, rx: 38, ry: 24 },
          { x: 0.68, y: 0.60, rx: 36, ry: 18 },
          { x: 0.84, y: 0.76, rx: 28, ry: 12 },
          { x: 0.50, y: 0.74, rx: 64, ry: 18 },
        ];

  const drawShape = (target: CanvasRenderingContext2D, dx: number, dy: number) => {
    target.beginPath();
    for (const p of puffs) {
      target.moveTo(w * p.x + dx + p.rx, h * p.y + dy);
      target.ellipse(w * p.x + dx, h * p.y + dy, p.rx, p.ry, 0, 0, Math.PI * 2);
    }
    target.fill();
  };

  const body = document.createElement('canvas');
  body.width = w;
  body.height = h;
  const bctx = body.getContext('2d');
  if (bctx) {
    bctx.filter = 'blur(3.2px)';
    bctx.fillStyle = '#ffffff';
    drawShape(bctx, 0, 0);

    bctx.globalCompositeOperation = 'source-atop';
    const grad = bctx.createLinearGradient(0, h * 0.12, 0, h * 0.92);
    if (darkMode) {
      // Warm rose-coral / mauve backlit clouds matching image_5fd374bb.png
      grad.addColorStop(0, 'rgba(222, 138, 128, 0.92)');
      grad.addColorStop(0.45, 'rgba(136, 84, 114, 0.88)');
      grad.addColorStop(1, 'rgba(42, 44, 88, 0.90)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      grad.addColorStop(0.55, 'rgba(230, 238, 250, 0.94)');
      grad.addColorStop(1, 'rgba(176, 198, 226, 0.88)');
    }
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, w, h);

    // Subtle sunlit/moonlit upper edge
    const rim = document.createElement('canvas');
    rim.width = w;
    rim.height = h;
    const rctx = rim.getContext('2d');
    if (rctx) {
      rctx.filter = 'blur(3px)';
      rctx.fillStyle = darkMode ? 'rgba(255, 192, 148, 0.58)' : 'rgba(255, 255, 255, 0.85)';
      drawShape(rctx, 0, 0);
      rctx.globalCompositeOperation = 'destination-out';
      rctx.filter = 'blur(4px)';
      rctx.fillStyle = '#000';
      drawShape(rctx, -7, 8);
      bctx.drawImage(rim, 0, 0);
    }
    bctx.globalCompositeOperation = 'source-over';
    cctx.drawImage(body, 0, 0);
  }

  // Soft horizon blend bottom fade
  cctx.globalCompositeOperation = 'destination-out';
  const fade = cctx.createLinearGradient(0, h - 22, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  cctx.fillStyle = fade;
  cctx.fillRect(0, h - 22, w, 22);
  cctx.globalCompositeOperation = 'source-over';

  puneCloudCache.set(key, canvas);
  return canvas;
}

function drawPuneSkyAndAtmosphere(
  ctx: CanvasRenderingContext2D,
  width: number,
  bankY: number,
  timeSec: number,
  cameraLeftWorldX: number,
  darkMode: boolean,
  parallax: StreetParallaxOffsets
): void {
  // 1. Deep cobalt-navy twilight gradient (or bright sunlit day blue in light mode)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, bankY + 12);
  if (darkMode) {
    skyGrad.addColorStop(0, '#09102A');
    skyGrad.addColorStop(0.45, '#131F48');
    skyGrad.addColorStop(0.82, '#242E60');
    skyGrad.addColorStop(1, '#3B345E');
  } else {
    skyGrad.addColorStop(0, '#3684D0');
    skyGrad.addColorStop(0.5, '#72B7EC');
    skyGrad.addColorStop(0.86, '#BCE0F7');
    skyGrad.addColorStop(1, '#FBE2C2');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, bankY + 18);

  // 2. Pinpoint twinkling stars + horizontal contrails + crescent moon (darkMode)
  if (darkMode) {
    const starSpan = 480;
    const starOffset = -wrapWorldX(cameraLeftWorldX * 0.03 + parallax.starsMoon.x, starSpan);
    const stars = [
      [34, 14], [88, 28], [142, 11], [198, 22], [254, 13], [312, 30], [372, 16], [428, 25],
      [62, 46], [164, 41], [286, 48], [408, 43], [462, 19],
    ];
    for (let rep = -1; rep <= Math.ceil(width / starSpan) + 1; rep++) {
      for (let i = 0; i < stars.length; i++) {
        const sx = starOffset + rep * starSpan + stars[i][0];
        const sy = stars[i][1] + parallax.starsMoon.y;
        if (sx < 0 || sx > width || sy > bankY - 60) continue;
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 1.5 + i * 2.1);
        ctx.fillStyle = `rgba(246, 240, 228, ${(0.35 + pulse * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, i % 4 === 0 ? 1.15 : 0.78, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp horizontal high-altitude contrails & subtle central shooting glint
    const glintX = width * 0.48 + parallax.starsMoon.x * 0.5;
    const contrailGrad = ctx.createLinearGradient(glintX - 180, 32, glintX + 190, 38);
    contrailGrad.addColorStop(0, 'rgba(255, 228, 194, 0)');
    contrailGrad.addColorStop(0.5, 'rgba(255, 232, 196, 0.42)');
    contrailGrad.addColorStop(1, 'rgba(255, 228, 194, 0)');
    ctx.strokeStyle = contrailGrad;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(glintX - 180, 34 + parallax.starsMoon.y);
    ctx.lineTo(glintX + 190, 39 + parallax.starsMoon.y);
    ctx.stroke();

    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(glintX - 130, 24 + parallax.starsMoon.y);
    ctx.lineTo(glintX + 95, 28 + parallax.starsMoon.y);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 246, 214, 0.85)';
    ctx.beginPath();
    ctx.arc(glintX + 22, 36.5 + parallax.starsMoon.y, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Glowing crisp crescent moon upper-right (matching image_5fd374bb.png)
    const moonX = ((width * 0.79 - cameraLeftWorldX * 0.025 - parallax.starsMoon.x) % width + width) % width;
    const moonY = 30 + parallax.starsMoon.y;
    drawRadialGlow(ctx, moonX, moonY, 34, 'rgba(255, 236, 190, 0.34)', 'rgba(255, 236, 190, 0)');

    let moonSprite = glowCache.get('pune-crescent');
    if (!moonSprite && typeof document !== 'undefined') {
      moonSprite = document.createElement('canvas');
      moonSprite.width = 28;
      moonSprite.height = 28;
      const mctx = moonSprite.getContext('2d');
      if (mctx) {
        mctx.fillStyle = '#FFF5D6';
        mctx.beginPath();
        mctx.arc(14, 14, 9.5, 0, Math.PI * 2);
        mctx.fill();
        mctx.globalCompositeOperation = 'destination-out';
        mctx.beginPath();
        mctx.arc(11.0, 11.4, 8.2, 0, Math.PI * 2);
        mctx.fill();
      }
      glowCache.set('pune-crescent', moonSprite);
    }
    if (moonSprite) {
      ctx.drawImage(moonSprite, moonX - 14, moonY - 14);
    }
  } else {
    const sunX = ((width * 0.8 - cameraLeftWorldX * 0.025 - parallax.starsMoon.x) % width + width) % width;
    drawRadialGlow(ctx, sunX, 38 + parallax.starsMoon.y, 64, 'rgba(255, 240, 180, 0.55)', 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = 'rgba(255, 252, 236, 0.94)';
    ctx.beginPath();
    ctx.arc(sunX, 38 + parallax.starsMoon.y, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Horizon rose-amber cloud banks hugging the skyline
  const cloudSpan = 640;
  const cloudOffset = -wrapWorldX(cameraLeftWorldX * 0.06 + timeSec * 2.4 + parallax.clouds.x, cloudSpan);
  for (let rep = -1; rep <= Math.ceil(width / cloudSpan) + 1; rep++) {
    const c0 = getPuneCloudBank(0, darkMode);
    const c1 = getPuneCloudBank(1, darkMode);
    if (c0) ctx.drawImage(c0, cloudOffset + rep * cloudSpan + 16, bankY - 122 + parallax.clouds.y);
    if (c1) ctx.drawImage(c1, cloudOffset + rep * cloudSpan + 350, bankY - 110 + parallax.clouds.y);
  }

  // 4. ONE single glowing warm orange hot-air balloon (upper-left-center, matching reference)
  const balloonSpan = 1280;
  const balloonOffset = -wrapWorldX(cameraLeftWorldX * 0.14 + parallax.ridesBalloons.x, balloonSpan);
  for (let rep = -1; rep <= Math.ceil(width / balloonSpan) + 1; rep++) {
    const bx = balloonOffset + rep * balloonSpan + 340;
    if (bx < -40 || bx > width + 40) continue;
    const by = 40 + Math.sin(timeSec * 0.9) * 2.5 + parallax.ridesBalloons.y;
    if (darkMode) {
      drawRadialGlow(ctx, bx, by + 3, 24, 'rgba(255, 138, 66, 0.36)', 'rgba(255, 138, 66, 0)');
    }
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = '#F26B2C';
    ctx.beginPath();
    ctx.arc(0, 0, 8.8, Math.PI, 0, false);
    ctx.bezierCurveTo(8.8, 6.2, 3.1, 10.2, 2.4, 11.2);
    ctx.lineTo(-2.4, 11.2);
    ctx.bezierCurveTo(-3.1, 10.2, -8.8, 6.2, -8.8, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#FFBF54';
    ctx.beginPath();
    ctx.ellipse(0, 1.0, 3.2, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFE89E';
    ctx.beginPath();
    ctx.arc(0, 12.2, 1.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#382B44';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-1.8, 11.2);
    ctx.lineTo(-1.5, 14.5);
    ctx.moveTo(1.8, 11.2);
    ctx.lineTo(1.5, 14.5);
    ctx.stroke();
    ctx.fillStyle = '#2B2238';
    ctx.fillRect(-1.8, 14.5, 3.6, 2.4);
    ctx.restore();
  }
}

function drawPunePalmSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  height: number,
  darkMode: boolean
): void {
  ctx.save();
  const topX = x + 3;
  const topY = baseY - height;
  ctx.strokeStyle = darkMode ? '#14172C' : '#3C5E44';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + 2, baseY - height * 0.52, topX, topY);
  ctx.stroke();

  ctx.strokeStyle = darkMode ? '#1A2438' : '#3C7A46';
  ctx.lineWidth = 1.8;
  const angles = [-2.7, -2.1, -1.5, -0.85, -0.25, 0.35];
  for (const ang of angles) {
    const len = 13;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(ang) * len * 0.55,
      topY - 4,
      topX + Math.cos(ang) * len,
      topY + Math.sin(ang) * len * 0.75 + 3
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawPuneModernBackgroundTowers(
  ctx: CanvasRenderingContext2D,
  loopOriginX: number,
  bankY: number,
  darkMode: boolean
): void {
  const towers: Array<{ x: number; w: number; h: number; accent?: 'purple' | 'goodluck' | 'whiteRight' }> = [
    { x: 295, w: 34, h: 64 },
    { x: 344, w: 38, h: 72 },
    { x: 486, w: 42, h: 66 },
    { x: 544, w: 38, h: 72 },
    { x: 594, w: 42, h: 68, accent: 'purple' },
    { x: 644, w: 44, h: 96 },
    { x: 742, w: 48, h: 78 },
    { x: 798, w: 54, h: 102 },
    { x: 868, w: 44, h: 70 },
    { x: 924, w: 66, h: 78 },
    { x: 1002, w: 58, h: 76, accent: 'goodluck' },
    { x: 1072, w: 38, h: 86 },
    { x: 1188, w: 48, h: 76 },
    { x: 1212, w: 62, h: 106, accent: 'whiteRight' },
  ];

  // Silhouette palms on left side behind Aga Khan & Dagdusheth
  drawPunePalmSilhouette(ctx, loopOriginX + 16, bankY, 126, darkMode);
  drawPunePalmSilhouette(ctx, loopOriginX + 368, bankY, 96, darkMode);

  for (const tw of towers) {
    const x = loopOriginX + tw.x;
    const topY = bankY - tw.h;

    if (tw.accent === 'whiteRight') {
      ctx.fillStyle = darkMode ? '#525A78' : '#E8ECF2';
      ctx.fillRect(x, topY, tw.w, tw.h);
      ctx.fillStyle = darkMode ? '#333A56' : '#C9D2E0';
      ctx.fillRect(x, topY, tw.w, 13);
      // Warm/cool Marathi cornice board matching top-right tower in image_5fd374bb.png
      ctx.fillStyle = '#181E38';
      ctx.fillRect(x + 7, topY + 3, tw.w - 14, 7.5);
      ctx.fillStyle = '#DCE4F6';
      ctx.font = '600 5.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('पुणे नगर', x + tw.w * 0.5, topY + 8.5);
    } else {
      ctx.fillStyle = darkMode ? '#1A203E' : '#8FA2BD';
      ctx.fillRect(x, topY, tw.w, tw.h);
      ctx.fillStyle = darkMode ? '#12172F' : '#778CA9';
      ctx.fillRect(x + tw.w * 0.72, topY, tw.w * 0.28, tw.h);
    }

    // Illuminated amber / magenta windows
    const cols = Math.max(2, Math.floor((tw.w - 10) / 10));
    for (let r = 0; r < 6; r++) {
      const wy = topY + 18 + r * 11;
      if (wy > bankY - 14) break;
      for (let c = 0; c < cols; c++) {
        const wx = x + 5 + c * 9.5;
        const hash = Math.abs(Math.sin((tw.x + wx) * 13.7 + wy * 7.9)) % 1;
        if (tw.accent === 'purple') {
          ctx.fillStyle = hash > 0.35 ? 'rgba(218, 92, 238, 0.72)' : 'rgba(255, 194, 112, 0.45)';
        } else {
          ctx.fillStyle =
            hash > 0.3
              ? darkMode
                ? 'rgba(255, 198, 108, 0.76)'
                : 'rgba(246, 224, 168, 0.65)'
              : darkMode
                ? 'rgba(42, 54, 96, 0.6)'
                : 'rgba(130, 152, 182, 0.55)';
        }
        ctx.fillRect(wx, wy, 5.5, 6.2);
      }
    }

    // Iconic red glowing GOODLUCK sign on right-mid tower
    if (tw.accent === 'goodluck') {
      if (darkMode) {
        drawRadialGlow(ctx, x + tw.w * 0.5, topY - 4, 28, 'rgba(245, 58, 54, 0.42)', 'rgba(245, 58, 54, 0)');
      }
      ctx.fillStyle = '#CC2424';
      ctx.fillRect(x + 4, topY - 9.5, tw.w - 8, 9.5);
      ctx.strokeStyle = '#FF7E68';
      ctx.lineWidth = 0.55;
      ctx.strokeRect(x + 4, topY - 9.5, tw.w - 8, 9.5);
      ctx.fillStyle = '#FFF5F2';
      ctx.font = '800 6.2px "JetBrains Mono", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GOODLUCK', x + tw.w * 0.5, topY - 2.6);
    }
  }
}

/**
 * 1. Elevated Shaniwar Wada Bastions & Saffron Bhagwa Flag + Aga Khan Palace Arcade (Left, near lm[0])
 */
function drawShaniwarFortAndAgaKhan(
  ctx: CanvasRenderingContext2D,
  loopOriginX: number,
  bankY: number,
  timeSec: number,
  highlighted: boolean,
  darkMode: boolean
): void {
  const fortBaseY = bankY - 44;
  const x0 = loopOriginX + 30;

  if (highlighted && darkMode) {
    drawRadialGlow(ctx, x0 + 130, bankY - 56, 130, 'rgba(255, 166, 78, 0.24)', 'rgba(255, 166, 78, 0)');
  }

  // Elevated Shaniwar Wada stone rampart behind Aga Khan Palace
  const wallGrad = ctx.createLinearGradient(x0, fortBaseY - 62, x0, fortBaseY + 12);
  if (darkMode) {
    wallGrad.addColorStop(0, '#5A3A2C');
    wallGrad.addColorStop(0.55, '#B06A36');
    wallGrad.addColorStop(1, '#DDA052');
  } else {
    wallGrad.addColorStop(0, '#A8744E');
    wallGrad.addColorStop(1, '#CFA076');
  }

  // Left circular bastion + connecting battlement + arched gateway + right bastion
  ctx.fillStyle = wallGrad;
  ctx.beginPath();
  ctx.roundRect(x0 + 16, fortBaseY - 56, 78, 66, [18, 18, 0, 0]);
  ctx.fillRect(x0 + 88, fortBaseY - 40, 74, 50);
  ctx.roundRect(x0 + 158, fortBaseY - 52, 68, 62, [16, 16, 0, 0]);
  ctx.fill();

  // Battlement crenelations along top
  ctx.fillStyle = darkMode ? '#4B3227' : '#8A5D3B';
  for (let bx = x0 + 22; bx < x0 + 220; bx += 11) {
    ctx.fillRect(bx, fortBaseY - 58, 6, 4);
  }
  // Greenery tufts & fluttering Saffron Bhagwa Flag on fort terrace
  ctx.fillStyle = darkMode ? '#1F3A2E' : '#3E7A44';
  ctx.beginPath();
  ctx.arc(x0 + 48, fortBaseY - 58, 9, Math.PI, 0);
  ctx.arc(x0 + 74, fortBaseY - 58, 7, Math.PI, 0);
  ctx.arc(x0 + 178, fortBaseY - 54, 8, Math.PI, 0);
  ctx.fill();

  const flagX = x0 + 82;
  const flagY = fortBaseY - 82;
  ctx.strokeStyle = '#D9B684';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(flagX, fortBaseY - 58);
  ctx.lineTo(flagX, flagY);
  ctx.stroke();
  const wave = Math.sin(timeSec * 3.8) * 1.4;
  ctx.fillStyle = '#FF6A16';
  ctx.beginPath();
  ctx.moveTo(flagX, flagY);
  ctx.lineTo(flagX + 16, flagY + 2 + wave * 0.5);
  ctx.lineTo(flagX + 10, flagY + 5.5 + wave);
  ctx.lineTo(flagX + 16, flagY + 9 + wave * 0.6);
  ctx.lineTo(flagX, flagY + 10);
  ctx.closePath();
  ctx.fill();

  // Arched recessed gate on Shaniwar Wada wall
  ctx.fillStyle = '#2B1B15';
  ctx.beginPath();
  ctx.roundRect(x0 + 114, fortBaseY - 30, 22, 34, [11, 11, 0, 0]);
  ctx.fill();
  if (darkMode) {
    drawRadialGlow(ctx, x0 + 125, fortBaseY - 10, 22, 'rgba(255, 184, 92, 0.34)', 'rgba(255, 184, 92, 0)');
  }

  // Aga Khan Palace white colonial arcaded mansion in foreground-left (`x0..x0+310`)
  const pX = loopOriginX + 24;
  const pW = 304;
  const pH = 54;
  const pTop = bankY - pH;

  // Main ivory walls
  ctx.fillStyle = darkMode ? '#D8D0C6' : '#F6F2EA';
  ctx.fillRect(pX, pTop + 14, pW, pH - 14);

  // Pitched terracotta red-brown roofs
  ctx.fillStyle = darkMode ? '#7B2B22' : '#A43B2E';
  ctx.beginPath();
  ctx.moveTo(pX - 5, pTop + 16);
  ctx.lineTo(pX + 28, pTop + 4);
  ctx.lineTo(pX + 118, pTop + 4);
  ctx.lineTo(pX + 132, pTop + 16);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(pX + 150, pTop + 16);
  ctx.lineTo(pX + 184, pTop + 2);
  ctx.lineTo(pX + 278, pTop + 2);
  ctx.lineTo(pX + pW + 6, pTop + 16);
  ctx.closePath();
  ctx.fill();

  // Central decorative pediment gable
  ctx.fillStyle = darkMode ? '#E4DDD2' : '#FCF9F2';
  ctx.beginPath();
  ctx.moveTo(pX + 196, pTop + 14);
  ctx.lineTo(pX + 232, pTop - 2);
  ctx.lineTo(pX + 268, pTop + 14);
  ctx.closePath();
  ctx.fill();

  // Ground-floor illuminated colonial arches & upper-floor gallery arches
  for (let i = 0; i < 12; i++) {
    const ax = pX + 10 + i * 24.5;
    // Upper arcade window
    ctx.fillStyle = darkMode ? '#2A2838' : '#586A80';
    ctx.beginPath();
    ctx.roundRect(ax, pTop + 20, 14, 13, [7, 7, 0, 0]);
    ctx.fill();
    // Lower warm floodlit colonnade arch
    ctx.fillStyle = darkMode ? '#F6CA78' : '#3C4759';
    ctx.beginPath();
    ctx.roundRect(ax, pTop + 37, 15, 17, [7.5, 7.5, 0, 0]);
    ctx.fill();
    if (darkMode) {
      ctx.fillStyle = 'rgba(26, 20, 28, 0.72)';
      ctx.fillRect(ax + 4, pTop + 42, 7, 12);
    }
  }

  // Lush dark tree flanking Aga Khan front courtyard
  ctx.fillStyle = darkMode ? '#1A3429' : '#367C42';
  ctx.beginPath();
  ctx.arc(pX + 94, bankY - 16, 17, 0, Math.PI * 2);
  ctx.arc(pX + 108, bankY - 14, 13, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 2. Dagdusheth Ganpati Idol + Ornate Vishrambaug Heritage Mansion (`lm[1]` region)
 */
function drawDagdushethAndHeritageWada(
  ctx: CanvasRenderingContext2D,
  loopOriginX: number,
  bankY: number,
  highlighted: boolean,
  darkMode: boolean
): void {
  // Glowing Dagdusheth Ganpati Idol (`x ~ 414`)
  const gx = loopOriginX + 414;
  if (darkMode) {
    drawRadialGlow(
      ctx,
      gx,
      bankY - 46,
      highlighted ? 76 : 56,
      'rgba(255, 168, 56, 0.34)',
      'rgba(255, 168, 56, 0)'
    );
  }

  // Dark emerald garden foliage framing Ganpati shrine
  ctx.fillStyle = darkMode ? '#19352A' : '#367B42';
  ctx.beginPath();
  ctx.arc(gx - 28, bankY - 22, 18, 0, Math.PI * 2);
  ctx.arc(gx + 28, bankY - 22, 18, 0, Math.PI * 2);
  ctx.fill();

  // Ornate arch mandap halo behind idol
  ctx.fillStyle = darkMode ? '#6A2318' : '#8D3624';
  ctx.beginPath();
  ctx.roundRect(gx - 24, bankY - 68, 48, 68, [24, 24, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = '#F7C252';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Seated golden-saffron Lord Ganesha silhouette + Mukut crown
  ctx.fillStyle = '#F4B642';
  ctx.beginPath();
  ctx.moveTo(gx - 7, bankY - 58);
  ctx.lineTo(gx, bankY - 78);
  ctx.lineTo(gx + 7, bankY - 58);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#E85A26';
  // Head + ears + curved trunk + seated torso + dhoti pedestal
  ctx.beginPath();
  ctx.arc(gx, bankY - 49, 8.5, 0, Math.PI * 2);
  ctx.ellipse(gx - 9.5, bankY - 49, 4.2, 6.2, -0.2, 0, Math.PI * 2);
  ctx.ellipse(gx + 9.5, bankY - 49, 4.2, 6.2, 0.2, 0, Math.PI * 2);
  ctx.ellipse(gx, bankY - 28, 16, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#F58A34';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx, bankY - 46);
  ctx.quadraticCurveTo(gx + 3.5, bankY - 37, gx - 2, bankY - 34);
  ctx.stroke();

  // Golden crown & red garland accent
  ctx.strokeStyle = '#FFD664';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(gx, bankY - 32, 12, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.fillStyle = '#8F1E18';
  ctx.fillRect(gx - 24, bankY - 12, 48, 12);

  // Ornate Heritage Cream-Gold Wada Mansion (`x ~ 538`)
  const wx = loopOriginX + 474;
  const ww = 132;
  const wh = 62;
  const wTop = bankY - wh;

  ctx.fillStyle = darkMode ? '#DFC69E' : '#F5EAD4';
  ctx.fillRect(wx, wTop, ww, wh);

  // Ornate stepped colonial / Peshwa gable + finials
  ctx.fillStyle = darkMode ? '#C7A97C' : '#DFC7A0';
  ctx.beginPath();
  ctx.moveTo(wx + 24, wTop);
  ctx.lineTo(wx + ww * 0.5, wTop - 22);
  ctx.lineTo(wx + ww - 24, wTop);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = darkMode ? '#523B2D' : '#855F43';
  ctx.fillRect(wx - 4, wTop - 2, ww + 8, 4);

  // Warm lit arched windows & ornate pilasters
  for (let col = 0; col < 6; col++) {
    const px = wx + 12 + col * 19.5;
    ctx.fillStyle = darkMode ? '#FCE09B' : '#4E5869';
    ctx.beginPath();
    ctx.roundRect(px, wTop + 10, 10, 15, [5, 5, 0, 0]);
    ctx.roundRect(px, wTop + 34, 10, 18, [5, 5, 0, 0]);
    ctx.fill();
  }
  ctx.fillStyle = darkMode ? '#F6C86E' : '#8A674B';
  ctx.beginPath();
  ctx.arc(wx + ww * 0.5, wTop - 8, 4, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * 3. Golden Stepped Shikhara Temple & Shaniwar Wada Dilli Darwaza Gatehouse (`lm[2]` region)
 */
function drawShikharaAndDilliDarwaza(
  ctx: CanvasRenderingContext2D,
  loopOriginX: number,
  bankY: number,
  highlighted: boolean,
  darkMode: boolean
): void {
  // Tall Golden Stepped Shikhara Temple (`x ~ 710`)
  const sx = loopOriginX + 706;
  if (darkMode) {
    drawRadialGlow(
      ctx,
      sx,
      bankY - 62,
      highlighted ? 90 : 68,
      'rgba(255, 194, 78, 0.34)',
      'rgba(255, 194, 78, 0)'
    );
  }

  // Dark colonnaded mandapa plinth
  ctx.fillStyle = darkMode ? '#3D2E25' : '#7E6552';
  ctx.fillRect(sx - 56, bankY - 28, 112, 28);
  ctx.fillStyle = darkMode ? '#F2B852' : '#464F60';
  for (let i = -3; i <= 3; i++) {
    ctx.fillRect(sx + i * 14 - 3, bankY - 18, 6, 14);
  }

  // Stepped glowing gold Nagara/Hemadpanti Shikhara tower
  for (let tier = 0; tier < 7; tier++) {
    const tw = 56 - tier * 6.8;
    const ty = bankY - 36 - tier * 10;
    ctx.fillStyle = tier % 2 === 0 ? '#D48A2A' : '#F4BE52';
    ctx.fillRect(sx - tw * 0.5, ty, tw, 10.5);
    ctx.fillStyle = '#FFE48C';
    ctx.fillRect(sx - tw * 0.45, ty + 2, tw * 0.9, 1.5);
  }
  // Amalaka + Golden Kalash spire finial
  ctx.fillStyle = '#FFE89A';
  ctx.beginPath();
  ctx.arc(sx, bankY - 108, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(sx - 1.1, bankY - 120, 2.2, 12);

  // Shaniwar Wada Dilli Darwaza (`x ~ 892`): twin cylindrical bastions & recessed arched gateway
  const dx = loopOriginX + 888;
  const dw = 152;
  const wallTop = bankY - 68;

  if (highlighted && darkMode) {
    drawRadialGlow(ctx, dx, bankY - 40, 96, 'rgba(255, 178, 86, 0.26)', 'rgba(255, 178, 86, 0)');
  }

  const stoneGrad = ctx.createLinearGradient(dx, wallTop - 16, dx, bankY);
  if (darkMode) {
    stoneGrad.addColorStop(0, '#A66E3E');
    stoneGrad.addColorStop(0.5, '#D79850');
    stoneGrad.addColorStop(1, '#F2BA68');
  } else {
    stoneGrad.addColorStop(0, '#B98A60');
    stoneGrad.addColorStop(1, '#DFBA8E');
  }

  // Central gatehouse bridge + upper timber gallery pavilion
  ctx.fillStyle = stoneGrad;
  ctx.fillRect(dx - 38, wallTop + 8, 76, 60);
  // Upper wooden Nagarkhana balcony with pitched roof
  ctx.fillStyle = darkMode ? '#4B3226' : '#73503C';
  ctx.fillRect(dx - 28, wallTop - 10, 56, 18);
  ctx.beginPath();
  ctx.moveTo(dx - 34, wallTop - 10);
  ctx.lineTo(dx, wallTop - 20);
  ctx.lineTo(dx + 34, wallTop - 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = darkMode ? '#FFE194' : '#4C5566';
  for (let a = -2; a <= 2; a++) {
    ctx.fillRect(dx + a * 10 - 2.5, wallTop - 6, 5, 10);
  }

  // Recessed grand arched wooden door
  ctx.fillStyle = '#382218';
  ctx.beginPath();
  ctx.roundRect(dx - 17, bankY - 44, 34, 44, [17, 17, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = '#6A442E';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Left & Right twin cylindrical stone bastions with battlement crenelations & arrow slits
  for (const side of [-1, 1]) {
    const bx = dx + side * 52;
    ctx.fillStyle = stoneGrad;
    ctx.beginPath();
    ctx.roundRect(bx - 24, wallTop, 48, 68, [12, 12, 0, 0]);
    ctx.fill();

    ctx.fillStyle = darkMode ? '#523626' : '#855E42';
    for (let cx = -18; cx <= 18; cx += 9) {
      ctx.fillRect(bx + cx - 2.5, wallTop - 4, 5, 5);
    }
    // Arrow embrasure slits
    ctx.fillStyle = '#2B1B14';
    for (let sxOff of [-10, 0, 10]) {
      ctx.fillRect(bx + sxOff - 1, wallTop + 14, 2, 7);
      ctx.fillRect(bx + sxOff - 1, wallTop + 32, 2, 5);
    }
    ctx.strokeStyle = 'rgba(64, 38, 22, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx - 23, wallTop + 26);
    ctx.lineTo(bx + 23, wallTop + 26);
    ctx.stroke();
  }
}

/**
 * 4. Colourful Multi-Tiered Deccan Gopuram Temple (Right, `lm[3]` region)
 */
function drawDeccanGopuram(
  ctx: CanvasRenderingContext2D,
  loopOriginX: number,
  bankY: number,
  highlighted: boolean,
  darkMode: boolean
): void {
  const gx = loopOriginX + 1140;
  if (darkMode) {
    drawRadialGlow(
      ctx,
      gx,
      bankY - 52,
      highlighted ? 92 : 68,
      'rgba(255, 134, 72, 0.30)',
      'rgba(255, 134, 72, 0)'
    );
  }

  // Multi-tiered crimson, gold, emerald, and sandstone Dravidian/Deccan Gopuram silhouette
  const tiers = [
    { w: 122, h: 20, y: bankY - 20, color: darkMode ? '#7C2824' : '#A63A32', trim: '#E5B44D' },
    { w: 96, h: 18, y: bankY - 38, color: darkMode ? '#29573F' : '#3C8558', trim: '#F4C458' },
    { w: 74, h: 17, y: bankY - 55, color: darkMode ? '#8E3326' : '#B54230', trim: '#FFE084' },
    { w: 56, h: 16, y: bankY - 71, color: darkMode ? '#BA7E2D' : '#D99B38', trim: '#FFF0A8' },
    { w: 40, h: 14, y: bankY - 85, color: darkMode ? '#8E2828' : '#B63636', trim: '#FFE288' },
  ];

  for (const t of tiers) {
    ctx.fillStyle = t.color;
    ctx.fillRect(gx - t.w * 0.5, t.y, t.w, t.h);
    ctx.fillStyle = t.trim;
    ctx.fillRect(gx - t.w * 0.5 - 2, t.y, t.w + 4, 2.5);

    // Ornate mini shrine niches & warm festival lights along tier
    const count = Math.max(3, Math.floor(t.w / 14));
    for (let i = 0; i < count; i++) {
      const nx = gx - t.w * 0.42 + (i / Math.max(1, count - 1)) * (t.w * 0.84);
      ctx.fillStyle = darkMode ? '#FFD87A' : '#4C5262';
      ctx.fillRect(nx - 2, t.y + 5, 4, t.h - 8);
    }
  }

  // Barrel-vaulted Shikhara crest + golden Kalash finials
  ctx.fillStyle = '#D99E38';
  ctx.beginPath();
  ctx.roundRect(gx - 18, bankY - 96, 36, 12, [10, 10, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#FFF0A6';
  for (const kx of [-10, 0, 10]) {
    ctx.fillRect(gx + kx - 1, bankY - 102, 2, 6);
  }
}

/**
 * Mutha River reflection band directly between heritage buildings & foreground promenade
 */
function drawMuthaRiverReflections(
  ctx: CanvasRenderingContext2D,
  width: number,
  bankY: number,
  groundY: number,
  loopOriginX: number,
  timeSec: number,
  darkMode: boolean
): void {
  const riverTop = bankY;
  const riverH = groundY - riverTop - 6;

  // River water surface
  const waterGrad = ctx.createLinearGradient(0, riverTop, 0, riverTop + riverH);
  if (darkMode) {
    waterGrad.addColorStop(0, '#0C1732');
    waterGrad.addColorStop(0.55, '#122246');
    waterGrad.addColorStop(1, '#091124');
  } else {
    waterGrad.addColorStop(0, '#368EB2');
    waterGrad.addColorStop(1, '#266E90');
  }
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, riverTop, width, riverH);

  // Colored vertical blurred reflection streaks directly beneath each monument!
  const reflectSources = [
    { x: 175, w: 170, color: darkMode ? 'rgba(246, 194, 102, 0.30)' : 'rgba(255, 248, 232, 0.35)' },
    { x: 414, w: 46, color: darkMode ? 'rgba(242, 96, 52, 0.36)' : 'rgba(242, 130, 72, 0.28)' },
    { x: 540, w: 112, color: darkMode ? 'rgba(235, 198, 132, 0.28)' : 'rgba(252, 236, 198, 0.3)' },
    { x: 706, w: 66, color: darkMode ? 'rgba(255, 192, 68, 0.38)' : 'rgba(255, 212, 112, 0.3)' },
    { x: 888, w: 132, color: darkMode ? 'rgba(245, 174, 86, 0.34)' : 'rgba(236, 198, 148, 0.28)' },
    { x: 1140, w: 94, color: darkMode ? 'rgba(242, 112, 62, 0.34)' : 'rgba(232, 128, 86, 0.26)' },
  ];

  for (const r of reflectSources) {
    const rx = loopOriginX + r.x;
    if (rx + r.w < -40 || rx - r.w > width + 40) continue;
    ctx.fillStyle = r.color;
    for (let row = 0; row < 5; row++) {
      const ripple = Math.sin(timeSec * 2.2 + row * 1.3 + r.x * 0.02) * 3.5;
      const rw = r.w * (0.85 - row * 0.08);
      ctx.fillRect(rx - rw * 0.5 + ripple, riverTop + 4 + row * 7, rw, 3.2);
    }
  }
}

/**
 * Twin-globe Victorian black streetlamp post + warm amber halo (matching image_5fd374bb.png)
 */
function drawTwinGlobeStreetlamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  darkMode: boolean
): void {
  const topY = groundY - 168;
  ctx.save();

  if (darkMode) {
    drawRadialGlow(ctx, x - 9, topY + 8, 36, 'rgba(255, 198, 92, 0.44)', 'rgba(255, 198, 92, 0)');
    drawRadialGlow(ctx, x + 9, topY + 8, 36, 'rgba(255, 198, 92, 0.44)', 'rgba(255, 198, 92, 0)');
    drawRadialGlow(ctx, x, groundY - 4, 42, 'rgba(255, 184, 82, 0.22)', 'rgba(255, 184, 82, 0)');
  }

  // Ornate cast-iron post & fluted pedestal base
  ctx.fillStyle = darkMode ? '#181A24' : '#2C313C';
  ctx.fillRect(x - 3.6, groundY - 22, 7.2, 22);
  ctx.fillRect(x - 2.0, topY, 4.0, groundY - topY - 22);
  ctx.beginPath();
  ctx.roundRect(x - 5.2, groundY - 6, 10.4, 6, 1.5);
  ctx.fill();

  // Twin curved scroll brackets
  ctx.strokeStyle = darkMode ? '#181A24' : '#2C313C';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(x, topY + 18);
  ctx.quadraticCurveTo(x - 9, topY + 14, x - 9.5, topY + 9);
  ctx.moveTo(x, topY + 18);
  ctx.quadraticCurveTo(x + 9, topY + 14, x + 9.5, topY + 9);
  ctx.stroke();

  // Central finial tip
  ctx.fillStyle = darkMode ? '#181A24' : '#2C313C';
  ctx.fillRect(x - 1.1, topY - 8, 2.2, 10);

  // Glowing twin lantern heads
  for (const gx of [x - 9.5, x + 9.5]) {
    ctx.fillStyle = darkMode ? '#FFE594' : '#FFF7DA';
    ctx.beginPath();
    ctx.moveTo(gx - 3.8, topY + 3);
    ctx.lineTo(gx + 3.8, topY + 3);
    ctx.lineTo(gx + 2.6, topY + 11);
    ctx.lineTo(gx - 2.6, topY + 11);
    ctx.closePath();
    ctx.fill();
    // Lantern cap
    ctx.fillStyle = darkMode ? '#161822' : '#2A2E38';
    ctx.beginPath();
    ctx.moveTo(gx - 4.8, topY + 3.2);
    ctx.lineTo(gx, topY - 1.5);
    ctx.lineTo(gx + 4.8, topY + 3.2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Foreground stone riverwalk balustrade, flowering iron grille, floor uplights & central || पुणे शहर || plaque
 */
function drawStonePromenadeBalustrade(
  ctx: CanvasRenderingContext2D,
  width: number,
  groundY: number,
  loopOriginX: number,
  darkMode: boolean
): void {
  const wallTop = groundY - 42;
  const copingH = 5.5;
  const plinthH = 8.5;

  // 1. Dark flowering riverside shrubs behind the wrought-iron railing panels
  ctx.fillStyle = darkMode ? '#14261E' : '#356E3B';
  for (let bx = loopOriginX + 12; bx < loopOriginX + STREET_LOOP_WIDTH; bx += 28) {
    if (bx < -40 || bx > width + 40) continue;
    ctx.beginPath();
    ctx.arc(bx, groundY - 14, 12, Math.PI, 0);
    ctx.fill();
    // Tiny crimson/rose blossoms (matching image_5fd374bb.png)
    ctx.fillStyle = '#C83B4B';
    ctx.beginPath();
    ctx.arc(bx - 4, groundY - 18, 1.35, 0, Math.PI * 2);
    ctx.arc(bx + 5, groundY - 15, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = darkMode ? '#14261E' : '#356E3B';
  }

  // 2. Wrought-iron floral railing filigree bars across railing bay
  ctx.strokeStyle = darkMode ? '#14151E' : '#2C303A';
  ctx.lineWidth = 1.05;
  const startBay = Math.floor(-loopOriginX / 88) - 1;
  const endBay = Math.ceil((width - loopOriginX) / 88) + 1;
  for (let b = startBay; b <= endBay; b++) {
    const x0 = loopOriginX + b * 88;
    // Vertical wrought iron bars + center decorative ring
    for (let i = 1; i <= 5; i++) {
      const ix = x0 + i * 14.5;
      ctx.beginPath();
      ctx.moveTo(ix, wallTop + copingH);
      ctx.lineTo(ix, groundY - plinthH);
      ctx.stroke();
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.arc(ix, wallTop + 18, 4.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // 3. Horizontal stone coping rail & lower stone plinth base
  ctx.fillStyle = darkMode ? '#2C2A35' : '#A9A195';
  ctx.fillRect(0, wallTop, width, copingH);
  ctx.fillStyle = darkMode ? '#3F3B47' : '#C2B9AC';
  ctx.fillRect(0, wallTop, width, 1.5);

  ctx.fillStyle = darkMode ? '#22212B' : '#968E82';
  ctx.fillRect(0, groundY - plinthH, width, plinthH);

  // 4. Repeating stone piers & recessed floor uplights along the promenade
  const pierXs = [36, 134, 240, 348, 456, 824, 932, 1040, 1146, 1244];
  for (const pxLocal of pierXs) {
    const px = loopOriginX + pxLocal;
    if (px < -30 || px > width + 30) continue;

    ctx.fillStyle = darkMode ? '#2A2833' : '#9E9589';
    ctx.fillRect(px - 8, wallTop - 2, 16, groundY - wallTop + 2);
    ctx.fillStyle = darkMode ? '#3E3A46' : '#B9B0A2';
    ctx.fillRect(px - 9.5, wallTop - 3, 19, 3.5);

    // Subtle upward amber recessed floor uplight at pier base
    if (darkMode) {
      drawRadialGlow(ctx, px, groundY + 1, 14, 'rgba(255, 206, 116, 0.36)', 'rgba(255, 206, 116, 0)');
    }
    ctx.fillStyle = darkMode ? '#FFE194' : '#B8A88C';
    ctx.fillRect(px - 2.2, groundY + 0.2, 4.4, 1.6);
  }

  // Potted floral corner planters beside piers (left & far right of loop, matching image_5fd374bb.png)
  for (const potLocal of [66, 1212]) {
    const px = loopOriginX + potLocal;
    if (px < -30 || px > width + 30) continue;
    ctx.fillStyle = darkMode ? '#523A2C' : '#9E6846';
    ctx.beginPath();
    ctx.moveTo(px - 8, groundY - 12);
    ctx.lineTo(px + 8, groundY - 12);
    ctx.lineTo(px + 6, groundY);
    ctx.lineTo(px - 6, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = darkMode ? '#224432' : '#408A48';
    ctx.beginPath();
    ctx.arc(px, groundY - 15, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F5C452';
    ctx.beginPath();
    ctx.arc(px - 3, groundY - 17, 1.2, 0, Math.PI * 2);
    ctx.arc(px + 3, groundY - 15, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Center wide carved stone plaque reading `|| पुणे शहर ||` (centered at loop x = 640)
  const plaqueCenterX = loopOriginX + 640;
  if (plaqueCenterX > -140 && plaqueCenterX < width + 140) {
    const pw = 186;
    ctx.fillStyle = darkMode ? '#2C2A35' : '#ACA397';
    ctx.fillRect(plaqueCenterX - pw * 0.5, wallTop - 3, pw, groundY - wallTop + 3);
    ctx.fillStyle = darkMode ? '#3D3946' : '#C3BAB0';
    ctx.fillRect(plaqueCenterX - pw * 0.5 - 3, wallTop - 4, pw + 6, 4);

    // Inset dark plaque face
    ctx.fillStyle = darkMode ? '#14141C' : '#3C3934';
    ctx.fillRect(plaqueCenterX - 58, wallTop + 9, 116, 22);
    ctx.strokeStyle = darkMode ? 'rgba(218, 174, 98, 0.45)' : 'rgba(232, 200, 140, 0.5)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(plaqueCenterX - 58, wallTop + 9, 116, 22);

    ctx.fillStyle = '#E8BE6E';
    ctx.font = '700 12px "Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('|| पुणे शहर ||', plaqueCenterX, wallTop + 20.5);
    ctx.textBaseline = 'alphabetic';

    // Flanking floor uplights at plaque ends
    if (darkMode) {
      drawRadialGlow(ctx, plaqueCenterX - 64, groundY + 1, 14, 'rgba(255, 206, 116, 0.36)', 'rgba(255, 206, 116, 0)');
      drawRadialGlow(ctx, plaqueCenterX + 64, groundY + 1, 14, 'rgba(255, 206, 116, 0.36)', 'rgba(255, 206, 116, 0)');
    }
  }
}

/**
 * Strict reproduction of the Pune riverside twilight promenade reference (image_5fd374bb.png).
 * Aligns clickable landmark zones [0..3] with Aga Khan/Shaniwar Wada, Dagdusheth/Wada,
 * Golden Shikhara/Dilli Darwaza, and Goodluck/Deccan Gopuram without invented props or clutter.
 */
export function drawPuneReferenceScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  groundY: number,
  cameraLeftWorldX: number,
  timeSec: number,
  landmarks: LandmarkBlock[],
  activeProjectIndex: number,
  hoveredProjectIndex: number | null,
  darkMode: boolean,
  parallax: StreetParallaxOffsets
): void {
  const bankY = groundY - 58;

  // 1. Deep navy twilight sky, stars, contrails, crescent moon, rose horizon clouds & single balloon
  drawPuneSkyAndAtmosphere(ctx, width, bankY, timeSec, cameraLeftWorldX, darkMode, parallax);

  // 2. Seamless 1280px loop of Pune skyline, heritage landmarks & Mutha River reflections
  const fgCameraLeft = cameraLeftWorldX + parallax.foreground.x;
  const firstLoop = Math.floor(fgCameraLeft / STREET_LOOP_WIDTH) - 1;
  const lastLoop = Math.ceil((fgCameraLeft + width) / STREET_LOOP_WIDTH) + 1;

  for (let loopIdx = firstLoop; loopIdx <= lastLoop; loopIdx++) {
    const loopOriginX = loopIdx * STREET_LOOP_WIDTH - fgCameraLeft;
    if (loopOriginX + STREET_LOOP_WIDTH < -120 || loopOriginX > width + 120) continue;

    // Background urban towers + GOODLUCK + white Devanagari block (subtle depth parallax)
    const skyShift = (fgCameraLeft - cameraLeftWorldX * 0.88 - parallax.skyline.x) * 0.25;
    drawPuneModernBackgroundTowers(ctx, loopOriginX + skyShift, bankY, darkMode);

    // Mutha River reflection band directly below buildings
    drawMuthaRiverReflections(ctx, width, bankY, groundY, loopOriginX, timeSec, darkMode);

    const hl0 = activeProjectIndex === 0 || hoveredProjectIndex === 0;
    const hl1 = activeProjectIndex === 1 || hoveredProjectIndex === 1;
    const hl2 = activeProjectIndex === 2 || hoveredProjectIndex === 2;
    const hl3 = activeProjectIndex === 3 || hoveredProjectIndex === 3;

    // Heritage Lineup (Left -> Right matching image_5fd374bb.png and aligned to landmarks[0..3])
    drawShaniwarFortAndAgaKhan(ctx, loopOriginX, bankY, timeSec, hl0, darkMode);
    drawDagdushethAndHeritageWada(ctx, loopOriginX, bankY, hl1, darkMode);
    drawShikharaAndDilliDarwaza(ctx, loopOriginX, bankY, hl2, darkMode);
    drawDeccanGopuram(ctx, loopOriginX, bankY, hl3, darkMode);
  }

  // 3. Foreground stone promenade balustrade, wrought-iron railings, || पुणे शहर || plaque & twin-globe lamps
  for (let loopIdx = firstLoop; loopIdx <= lastLoop; loopIdx++) {
    const loopOriginX = loopIdx * STREET_LOOP_WIDTH - fgCameraLeft;
    if (loopOriginX + STREET_LOOP_WIDTH < -120 || loopOriginX > width + 120) continue;

    drawStonePromenadeBalustrade(ctx, width, groundY, loopOriginX, darkMode);

    // Twin-globe Victorian black streetlamps (matching left edge, mid-left & right side of image_5fd374bb.png)
    drawTwinGlobeStreetlamp(ctx, loopOriginX + 28, groundY, darkMode);
    drawTwinGlobeStreetlamp(ctx, loopOriginX + 276, groundY, darkMode);
    drawTwinGlobeStreetlamp(ctx, loopOriginX + 1152, groundY, darkMode);
  }

  // 4. Foreground dark asphalt/stone walkway right in front of balustrade
  const roadGrad = ctx.createLinearGradient(0, groundY, 0, height);
  if (darkMode) {
    roadGrad.addColorStop(0, '#1B1C24');
    roadGrad.addColorStop(0.55, '#13141B');
    roadGrad.addColorStop(1, '#0B0C11');
  } else {
    roadGrad.addColorStop(0, '#CFC7B8');
    roadGrad.addColorStop(1, '#B4AB9B');
  }
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, groundY, width, height - groundY);

  // Subtle top curb hairline & soft amber lamp pools on walkway
  ctx.strokeStyle = darkMode ? 'rgba(255, 224, 152, 0.16)' : 'rgba(84, 76, 66, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(width, groundY);
  ctx.stroke();

  if (darkMode) {
    for (let loopIdx = firstLoop; loopIdx <= lastLoop; loopIdx++) {
      const loopOriginX = loopIdx * STREET_LOOP_WIDTH - fgCameraLeft;
      for (const lxLocal of [28, 276, 1152]) {
        const lx = loopOriginX + lxLocal;
        if (lx < -80 || lx > width + 80) continue;
        drawRadialGlow(ctx, lx, groundY + 6, 48, 'rgba(245, 196, 105, 0.22)', 'rgba(245, 196, 105, 0)');
      }
      // Subtle active project glow along walkway directly under selected landmark
      const activeLm = landmarks[activeProjectIndex];
      if (activeLm) {
        const ax = loopOriginX + activeLm.centerX;
        if (ax > -80 && ax < width + 80) {
          drawRadialGlow(ctx, ax, groundY + 8, 42, 'rgba(255, 152, 78, 0.24)', 'rgba(255, 152, 78, 0)');
        }
      }
    }
  }
}

export function computePuneLampProximity(
  cameraLeftWorldX: number,
  walkerScreenX: number,
  parallax: StreetParallaxOffsets
): { glow: number; offsetX: number } {
  const fgCameraLeft = cameraLeftWorldX + parallax.foreground.x;
  const firstLoop = Math.floor(fgCameraLeft / STREET_LOOP_WIDTH) - 1;
  const lastLoop = firstLoop + 3;
  const lampLocals = [28, 276, 1152];
  let bestDist = Infinity;
  let bestOffsetX = 0;

  for (let loopIdx = firstLoop; loopIdx <= lastLoop; loopIdx++) {
    const loopOriginX = loopIdx * STREET_LOOP_WIDTH - fgCameraLeft;
    for (const lxLocal of lampLocals) {
      const lampScreenX = loopOriginX + lxLocal;
      const dx = lampScreenX - walkerScreenX;
      const dist = Math.abs(dx);
      if (dist < bestDist) {
        bestDist = dist;
        bestOffsetX = dx;
      }
    }
  }

  const glow = Math.max(0, 1 - bestDist / 135);
  return { glow, offsetX: bestOffsetX };
}

export type { ProjectItem };
