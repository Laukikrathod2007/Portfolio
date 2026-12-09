import type { WalkerPose, LegPose, ArmPose, Vec2 } from './gait';

export interface WalkerPalette {
  skin: string;
  skinShadow: string;
  hair: string;
  hairHighlight: string;
  jacket: string;
  jacketShadow: string;
  shirt: string;
  pants: string;
  pantsShadow: string;
  sneakers: string;
  sneakerSole: string;
  headphones: string;
  headphonesPad: string;
  backpack: string;
  backpackShadow: string;
  backpackAccent: string;
}

/**
 * Draws a watertight tapered limb segment between two points with rounded joints.
 */
function drawTaperedLimb(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  rA: number,
  rB: number,
  fill: string
): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) return;

  const nx = -dy / len;
  const ny = dx / len;

  ctx.fillStyle = fill;

  ctx.beginPath();
  ctx.arc(a.x, a.y, rA, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(b.x, b.y, rB, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(a.x + nx * rA, a.y + ny * rA);
  ctx.lineTo(b.x + nx * rB, b.y + ny * rB);
  ctx.lineTo(b.x - nx * rB, b.y - ny * rB);
  ctx.lineTo(a.x - nx * rA, a.y - ny * rA);
  ctx.closePath();
  ctx.fill();
}

function drawFootShadow(
  ctx: CanvasRenderingContext2D,
  leg: LegPose,
  darkMode: boolean,
  ambientGlow: number,
  lampOffsetX: number
): void {
  const clearance = Math.max(0, -leg.ankle.y - 3.0);
  const baseAlpha = darkMode ? 0.48 + ambientGlow * 0.14 : 0.24;
  const alpha = Math.max(0.08, baseAlpha - clearance * 0.04);
  const rx = Math.max(3.3, 6.4 - clearance * 0.25 + ambientGlow * 1.0);
  const dirShift = darkMode ? Math.max(-3.0, Math.min(3.0, -lampOffsetX * 0.025)) : -1.2;
  const cx = (leg.heel.x + leg.toe.x) * 0.5 + dirShift;

  ctx.fillStyle = darkMode ? `rgba(3, 4, 10, ${alpha})` : `rgba(34, 29, 22, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(cx, 0.55, rx, 1.32, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Black-and-white high-top Jordan-style sneakers matching Cinematic_Sunset_Stride_Above_the_City
 */
function drawHighTopSneaker(
  ctx: CanvasRenderingContext2D,
  leg: LegPose,
  upperFill: string,
  soleFill: string,
  isFar: boolean,
  darkMode: boolean
): void {
  ctx.save();
  ctx.translate(leg.ankle.x, leg.ankle.y);
  ctx.rotate(leg.footAngle);

  const soleY = 3.0;
  const heelX = -2.65;
  const toeX = 5.85;
  const whitePanel = isFar ? '#CBD0DB' : '#F2F4F8';

  // 1. Matte black upper silhouette (high-top collar, heel counter, lace stay & toe cap)
  ctx.fillStyle = upperFill;
  ctx.beginPath();
  ctx.moveTo(heelX, soleY - 0.85);
  ctx.lineTo(heelX + 0.15, -1.85);
  ctx.lineTo(1.1, -1.75);
  ctx.quadraticCurveTo(1.75, -0.05, 3.05, 0.45);
  ctx.quadraticCurveTo(4.75, 0.9, toeX, soleY - 1.0);
  ctx.lineTo(toeX, soleY - 0.4);
  ctx.lineTo(heelX, soleY - 0.4);
  ctx.closePath();
  ctx.fill();

  // 2. Crisp white midfoot side panel & white vamp window (key sneaker signature)
  ctx.fillStyle = whitePanel;
  ctx.beginPath();
  ctx.moveTo(heelX + 0.7, -0.3);
  ctx.lineTo(1.35, -0.4);
  ctx.lineTo(2.9, 1.85);
  ctx.lineTo(heelX + 0.65, 1.85);
  ctx.closePath();
  ctx.fill();

  // Subtle white perforated toe vamp inset
  ctx.beginPath();
  ctx.moveTo(2.65, 0.55);
  ctx.lineTo(4.1, 0.95);
  ctx.lineTo(4.4, 1.9);
  ctx.lineTo(2.85, 1.9);
  ctx.closePath();
  ctx.fill();

  if (!isFar) {
    // Black swoosh curving cleanly across the white midfoot panel
    ctx.strokeStyle = '#0D0E13';
    ctx.lineWidth = 0.62;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(heelX + 1.0, 0.95);
    ctx.quadraticCurveTo(0.25, 1.55, 2.25, 0.35);
    ctx.stroke();

    // Subtle ankle collar rim + outsole highlight
    ctx.strokeStyle = darkMode ? 'rgba(220, 226, 240, 0.38)' : 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(heelX + 0.25, -1.75);
    ctx.lineTo(1.1, -1.7);
    ctx.stroke();
  }

  // 3. Thick crisp white midsole + dark thin outsole base
  ctx.fillStyle = isFar ? '#C5CBD8' : soleFill;
  ctx.beginPath();
  ctx.roundRect(heelX - 0.15, soleY - 1.0, toeX - heelX + 0.35, 1.02, 0.4);
  ctx.fill();

  ctx.fillStyle = '#0B0C11';
  ctx.fillRect(heelX - 0.1, soleY - 0.25, toeX - heelX + 0.25, 0.3);

  if (!isFar) {
    // Pale grey criss-cross laces
    ctx.strokeStyle = 'rgba(224, 228, 238, 0.85)';
    ctx.lineWidth = 0.36;
    ctx.beginPath();
    ctx.moveTo(1.35, -0.55);
    ctx.lineTo(2.2, -0.2);
    ctx.moveTo(1.8, 0.12);
    ctx.lineTo(2.65, 0.42);
    ctx.moveTo(2.25, 0.65);
    ctx.lineTo(3.05, 0.92);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Matte-black relaxed cargo pants with thigh cargo pocket, flap & stacked ankle cuffs
 */
function drawCargoPantsLeg(
  ctx: CanvasRenderingContext2D,
  leg: LegPose,
  trouserFill: string,
  trouserShadow: string,
  sneakerUpper: string,
  sneakerSole: string,
  hairLagX: number,
  isFar: boolean,
  darkMode: boolean
): void {
  const hemAnchor: Vec2 = {
    x: leg.ankle.x - Math.sin(leg.footAngle) * 0.35,
    y: leg.ankle.y + 0.25,
  };

  drawTaperedLimb(ctx, leg.hip, leg.knee, 4.1, 3.65, trouserFill);
  drawTaperedLimb(ctx, leg.knee, hemAnchor, 3.65, 2.75, trouserFill);

  const dx = hemAnchor.x - leg.knee.x;
  const dy = hemAnchor.y - leg.knee.y;
  const len = Math.max(0.001, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const sway = hairLagX * 0.22;

  if (!isFar) {
    // Crisp crease sheen + warm rim separation from dark night promenade
    ctx.strokeStyle = darkMode ? 'rgba(184, 152, 134, 0.34)' : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 0.72;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leg.hip.x + nx * 3.1, leg.hip.y + ny * 3.1);
    ctx.lineTo(leg.knee.x + nx * 3.0, leg.knee.y + ny * 3.0);
    ctx.lineTo(hemAnchor.x + nx * 2.2, hemAnchor.y + ny * 2.2);
    ctx.stroke();

    // Subtle fabric fold behind knee & shin
    ctx.fillStyle = trouserShadow;
    ctx.beginPath();
    ctx.moveTo(leg.knee.x - nx * 2.0, leg.knee.y - ny * 2.0);
    ctx.quadraticCurveTo(
      leg.knee.x + dx * 0.45 - nx * (3.3 - sway),
      leg.knee.y + dy * 0.45 - ny * 3.3,
      hemAnchor.x - nx * 2.7,
      hemAnchor.y - ny * 2.7
    );
    ctx.lineTo(hemAnchor.x - nx * 0.85, hemAnchor.y - ny * 0.85);
    ctx.closePath();
    ctx.fill();

    // Signature outer-thigh bellows cargo pocket + beveled flap + micro spec tag
    const pocketX = leg.hip.x + (leg.knee.x - leg.hip.x) * 0.56;
    const pocketY = leg.hip.y + (leg.knee.y - leg.hip.y) * 0.56;
    const thighAng = Math.atan2(leg.knee.y - leg.hip.y, leg.knee.x - leg.hip.x) - Math.PI * 0.5;
    ctx.save();
    ctx.translate(pocketX, pocketY);
    ctx.rotate(thighAng);
    ctx.fillStyle = '#0D0E14';
    ctx.beginPath();
    ctx.roundRect(-2.45, -2.1, 4.7, 5.2, 0.75);
    ctx.fill();
    ctx.strokeStyle = darkMode ? 'rgba(156, 168, 192, 0.32)' : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 0.45;
    ctx.stroke();
    // Pocket flap seam + tiny white spec woven tag
    ctx.beginPath();
    ctx.moveTo(-2.3, -0.7);
    ctx.lineTo(2.1, -0.7);
    ctx.stroke();
    ctx.fillStyle = 'rgba(218, 224, 236, 0.72)';
    ctx.fillRect(0.6, -1.75, 1.15, 0.6);
    ctx.restore();

    // Stacked ribbed ankle cuff
    ctx.fillStyle = trouserShadow;
    ctx.beginPath();
    ctx.ellipse(hemAnchor.x, hemAnchor.y, 2.95, 0.85, leg.footAngle * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHighTopSneaker(ctx, leg, sneakerUpper, sneakerSole, isFar, darkMode);
}

/**
 * Oversized matte-black hoodie arm + subtle sleeve graphic + matte black wristwatch on near wrist
 */
function drawHoodieArm(
  ctx: CanvasRenderingContext2D,
  arm: ArmPose,
  sleeveColor: string,
  sleeveShadow: string,
  skinColor: string,
  isNear: boolean,
  darkMode: boolean,
  ambientGlow: number
): void {
  // Loose oversized hoodie sleeves
  drawTaperedLimb(ctx, arm.shoulder, arm.elbow, 3.35, 2.7, sleeveColor);
  const wristCuff: Vec2 = {
    x: arm.elbow.x + (arm.wrist.x - arm.elbow.x) * 0.84,
    y: arm.elbow.y + (arm.wrist.y - arm.elbow.y) * 0.84,
  };
  drawTaperedLimb(ctx, arm.elbow, wristCuff, 2.65, 1.88, sleeveColor);

  if (isNear) {
    // Fold creases & outer sleeve highlight
    const midUpperX = (arm.shoulder.x + arm.elbow.x) * 0.5;
    const midUpperY = (arm.shoulder.y + arm.elbow.y) * 0.5;
    ctx.fillStyle = sleeveShadow;
    ctx.beginPath();
    ctx.ellipse(midUpperX - 0.5, midUpperY, 1.0, 2.7, arm.shoulderSwingRad, 0, Math.PI * 2);
    ctx.fill();

    // Signature pale-grey abstract vertical sleeve graphic on upper outer sleeve
    ctx.save();
    ctx.translate(arm.shoulder.x - 1.2, arm.shoulder.y + 3.8);
    ctx.rotate(Math.atan2(arm.elbow.y - arm.shoulder.y, arm.elbow.x - arm.shoulder.x) - Math.PI * 0.5);
    ctx.strokeStyle = 'rgba(176, 184, 202, 0.52)';
    ctx.lineWidth = 0.65;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-0.35, -1.9);
    ctx.lineTo(0.8, -0.4);
    ctx.lineTo(-0.6, 0.25);
    ctx.lineTo(0.45, 2.1);
    ctx.stroke();
    ctx.restore();

    if (darkMode) {
      ctx.strokeStyle =
        ambientGlow > 0.1
          ? `rgba(245, 196, 105, ${(0.22 + ambientGlow * 0.32).toFixed(2)})`
          : 'rgba(164, 176, 204, 0.34)';
      ctx.lineWidth = 0.62;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(arm.shoulder.x - 2.1, arm.shoulder.y + 0.4);
      ctx.lineTo(arm.elbow.x - 1.9, arm.elbow.y);
      ctx.lineTo(wristCuff.x - 1.3, wristCuff.y);
      ctx.stroke();
    }
  }

  // Ribbed hoodie sleeve cuff
  ctx.fillStyle = sleeveShadow;
  ctx.beginPath();
  ctx.ellipse(wristCuff.x, wristCuff.y, 1.85, 1.05, arm.shoulderSwingRad, 0, Math.PI * 2);
  ctx.fill();

  // Near-wrist matte-black wristwatch (visible right between cuff & hand)
  if (isNear) {
    const watchPos: Vec2 = {
      x: wristCuff.x + (arm.wrist.x - wristCuff.x) * 0.42,
      y: wristCuff.y + (arm.wrist.y - wristCuff.y) * 0.42,
    };
    ctx.fillStyle = '#090A0F';
    ctx.beginPath();
    ctx.roundRect(watchPos.x - 1.45, watchPos.y - 0.85, 2.9, 1.7, 0.5);
    ctx.fill();
    ctx.fillStyle = '#262936';
    ctx.beginPath();
    ctx.arc(watchPos.x + 0.2, watchPos.y, 1.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190, 202, 224, 0.5)';
    ctx.lineWidth = 0.32;
    ctx.stroke();
  }

  // Hand
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.ellipse(arm.wrist.x, arm.wrist.y + 0.35, 1.4, 1.65, arm.shoulderSwingRad * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Matte-black technical backpack + hanging rectangular spec tag + webbing strap tail
 */
function drawTechnicalBackpack(
  ctx: CanvasRenderingContext2D,
  palette: WalkerPalette,
  bounceY: number,
  swayX: number,
  darkMode: boolean
): void {
  ctx.save();
  ctx.translate(0, bounceY);

  // Main structured pack volume
  ctx.fillStyle = palette.backpackShadow;
  ctx.beginPath();
  ctx.roundRect(-11.4, -7.2, 8.2, 15.2, [2.6, 1.4, 2.2, 2.8]);
  ctx.fill();

  // Outer compartment panel
  ctx.fillStyle = palette.backpack;
  ctx.beginPath();
  ctx.roundRect(-10.9, -6.6, 7.0, 13.6, [2.2, 1.2, 2.0, 2.4]);
  ctx.fill();

  // Crisp slate rim highlight
  ctx.strokeStyle = darkMode ? 'rgba(168, 181, 204, 0.36)' : 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-10.7, 4.8);
  ctx.lineTo(-10.7, -5.0);
  ctx.quadraticCurveTo(-10.7, -6.6, -7.6, -6.6);
  ctx.stroke();

  // Front lower zip pocket
  ctx.fillStyle = palette.backpackShadow;
  ctx.beginPath();
  ctx.roundRect(-11.1, 0.2, 4.6, 6.4, [1.5, 1.0, 1.6, 1.8]);
  ctx.fill();
  ctx.fillStyle = palette.backpackAccent;
  ctx.fillRect(-10.3, 0.8, 2.8, 0.55);

  // Signature hanging black rectangular spec tag attached by webbing loop
  ctx.save();
  ctx.translate(-8.2, 0.6);
  ctx.rotate(swayX * 0.08);
  ctx.strokeStyle = '#6E788E';
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, -1.1);
  ctx.lineTo(0, 0.2);
  ctx.stroke();

  ctx.fillStyle = '#0D0E14';
  ctx.strokeStyle = 'rgba(176, 186, 208, 0.45)';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.roundRect(-1.35, 0.1, 2.7, 4.2, 0.35);
  ctx.fill();
  ctx.stroke();

  // Micro emblem lines + mini circle + barcode bar on spec tag
  ctx.fillStyle = 'rgba(218, 224, 236, 0.72)';
  ctx.fillRect(-0.85, 0.8, 1.7, 0.3);
  ctx.fillRect(-0.85, 1.35, 1.2, 0.3);
  ctx.beginPath();
  ctx.arc(0, 2.45, 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillRect(-0.85, 3.45, 1.7, 0.45);
  ctx.restore();

  // Dangling vertical webbing strap tail below pack
  ctx.strokeStyle = '#0D0E14';
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-7.2, 7.6);
  ctx.quadraticCurveTo(-7.6 + swayX * 0.65, 10.6, -8.3 + swayX * 1.15, 13.6);
  ctx.stroke();
  ctx.fillStyle = palette.backpackAccent;
  ctx.fillRect(-8.8 + swayX * 1.15, 13.2, 1.15, 0.65);

  ctx.restore();
}

/**
 * Renders the exact reference character onto Canvas 2D:
 * Tousled curly black hair, trimmed beard & mustache, over-ear headphones,
 * oversized matte-black hoodie with sleeve graphic & white tee hem,
 * technical backpack with hanging tag, silver hip chain, black cargo pants,
 * wristwatch, and black-and-white high-top Jordan-style sneakers.
 */
export function drawWalker(
  ctx: CanvasRenderingContext2D,
  pose: WalkerPose,
  screenX: number,
  groundY: number,
  scale: number,
  palette: WalkerPalette,
  darkMode: boolean,
  ambientGlow = 0,
  lampOffsetX = 0
): void {
  ctx.save();
  ctx.translate(screenX, groundY);
  ctx.scale(scale, scale);

  // 0. Ground contact shadows
  drawFootShadow(ctx, pose.leftLeg, darkMode, ambientGlow, lampOffsetX);
  drawFootShadow(ctx, pose.rightLeg, darkMode, ambientGlow, lampOffsetX);

  // 1. Far arm (behind torso, natural opposite swing)
  drawHoodieArm(
    ctx,
    pose.leftArm,
    palette.jacketShadow,
    palette.jacketShadow,
    palette.skinShadow,
    false,
    darkMode,
    ambientGlow
  );

  // 2. Far leg (matte black cargo + B&W sneaker)
  drawCargoPantsLeg(
    ctx,
    pose.leftLeg,
    palette.pantsShadow,
    '#07080B',
    '#0E0F14',
    '#C4CAD6',
    pose.hairLagOffset.x,
    true,
    darkMode
  );

  // 3. Near leg (matte black cargo + pocket + B&W sneaker)
  drawCargoPantsLeg(
    ctx,
    pose.rightLeg,
    palette.pants,
    palette.pantsShadow,
    palette.sneakers,
    palette.sneakerSole,
    pose.hairLagOffset.x,
    false,
    darkMode
  );

  // 4. Oversized Black Hoodie, White Layered Tee Hem, Backpack, Silver Hip Chain
  ctx.save();
  const midTorsoX = (pose.pelvis.x + pose.shoulderCenter.x) * 0.5;
  const midTorsoY = (pose.pelvis.y + pose.shoulderCenter.y) * 0.5;
  ctx.translate(midTorsoX, midTorsoY);
  ctx.rotate(pose.torsoLeanRad);

  const packBounce = pose.hairLagOffset.y * 0.45;
  drawTechnicalBackpack(ctx, palette, packBounce, pose.hairLagOffset.x, darkMode);

  // Crisp white layered undershirt tee peeking cleanly at waist hem (signature detail)
  ctx.fillStyle = palette.shirt;
  ctx.beginPath();
  ctx.moveTo(-4.1, 6.2);
  ctx.lineTo(3.9, 6.2);
  ctx.lineTo(4.2, 9.2);
  ctx.quadraticCurveTo(0.2, 9.6, -4.3, 8.9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 140, 160, 0.45)';
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.moveTo(-2.5, 7.6);
  ctx.quadraticCurveTo(-0.5, 8.2, 1.8, 7.7);
  ctx.stroke();

  // Silver hip wallet chain looping smoothly across hip right below white tee hem
  ctx.save();
  ctx.strokeStyle = darkMode ? '#C8D0DF' : '#8A94A6';
  ctx.lineWidth = 0.58;
  ctx.setLineDash([0.85, 0.75]);
  ctx.beginPath();
  ctx.moveTo(-3.4, 8.6);
  ctx.quadraticCurveTo(-0.4, 12.1, 2.3, 8.8);
  ctx.stroke();
  ctx.setLineDash([]);
  // Dangling vertical hip chain charm/tag
  ctx.strokeStyle = darkMode ? '#B5C0D2' : '#7A8496';
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(-1.1, 10.6);
  ctx.lineTo(-1.25, 14.1);
  ctx.stroke();
  ctx.fillStyle = '#0E0F14';
  ctx.fillRect(-1.6, 12.5, 0.75, 1.8);
  ctx.restore();

  // Matte-black oversized hoodie torso
  ctx.fillStyle = palette.jacketShadow;
  ctx.beginPath();
  ctx.moveTo(-5.0, -10.4);
  ctx.quadraticCurveTo(0.4, -11.4, 4.9, -9.2);
  ctx.lineTo(4.1, 7.3);
  ctx.lineTo(-4.3, 7.3);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.jacket;
  ctx.beginPath();
  ctx.moveTo(-4.6, -10.1);
  ctx.lineTo(3.2, -9.8);
  ctx.lineTo(4.2, -6.0);
  ctx.lineTo(4.0, 6.9);
  ctx.lineTo(-4.1, 6.9);
  ctx.closePath();
  ctx.fill();

  // Kangaroo pocket arch + subtle black hoodie drawstrings
  ctx.strokeStyle = darkMode ? 'rgba(164, 174, 198, 0.25)' : 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.moveTo(-0.2, 2.2);
  ctx.quadraticCurveTo(2.0, 2.1, 3.6, 2.8);
  ctx.stroke();

  ctx.strokeStyle = '#08090D';
  ctx.lineWidth = 0.72;
  ctx.beginPath();
  ctx.moveTo(2.4, -9.2);
  ctx.quadraticCurveTo(3.1, -6.2, 3.0, -2.8);
  ctx.moveTo(3.1, -9.1);
  ctx.quadraticCurveTo(3.8, -6.5, 3.7, -3.5);
  ctx.stroke();

  // Dropped oversized black hood draped behind collar
  ctx.fillStyle = palette.jacket;
  ctx.beginPath();
  ctx.moveTo(-1.1, -10.7);
  ctx.quadraticCurveTo(-7.6, -11.8, -9.2, -6.3);
  ctx.quadraticCurveTo(-7.2, -4.1, -2.4, -6.3);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = darkMode
    ? ambientGlow > 0.1
      ? `rgba(245, 196, 105, ${(0.22 + ambientGlow * 0.36).toFixed(2)})`
      : 'rgba(218, 168, 134, 0.34)'
    : 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 0.68;
  ctx.beginPath();
  ctx.moveTo(-1.1, -10.7);
  ctx.quadraticCurveTo(-7.6, -11.8, -9.2, -6.3);
  ctx.stroke();

  // Warm directional chest/shoulder rim light
  if (darkMode && ambientGlow > 0.08) {
    ctx.strokeStyle = `rgba(245, 196, 105, ${(ambientGlow * 0.48).toFixed(2)})`;
    ctx.lineWidth = 0.62;
    ctx.beginPath();
    ctx.moveTo(4.2, -8.8);
    ctx.lineTo(4.1, 6.2);
    ctx.stroke();
  }

  // Diagonal matte-black padded backpack shoulder strap + silver buckle across chest
  ctx.strokeStyle = palette.backpack;
  ctx.lineWidth = 2.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2.1, -9.4);
  ctx.quadraticCurveTo(1.2, -4.4, -1.7, 4.9);
  ctx.stroke();

  ctx.strokeStyle = palette.backpackAccent;
  ctx.lineWidth = 0.45;
  ctx.strokeRect(-0.85, -3.7, 1.55, 1.25);

  ctx.restore();

  // 5. Head: Warm Olive-Tan Skin, Trimmed Full Beard & Mustache, Tousled Curly Black Hair & Over-Ear Headphones
  ctx.save();
  ctx.translate(pose.headCenter.x, pose.headCenter.y);
  ctx.rotate(pose.headTiltRad);

  // Muscular neck + deep under-jaw shadow
  ctx.fillStyle = palette.skin;
  ctx.beginPath();
  ctx.roundRect(-1.85, 2.2, 3.35, 5.0, 1.0);
  ctx.fill();

  ctx.fillStyle = palette.skinShadow;
  ctx.beginPath();
  ctx.moveTo(-1.4, 2.3);
  ctx.lineTo(1.45, 2.3);
  ctx.lineTo(-0.9, 5.3);
  ctx.closePath();
  ctx.fill();

  // Chiseled profile head & jawline
  ctx.fillStyle = palette.skin;
  ctx.beginPath();
  ctx.ellipse(0.15, 0, 3.75, 4.15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(3.2, -1.2);
  ctx.lineTo(4.82, 0.5);
  ctx.lineTo(3.82, 1.2);
  ctx.lineTo(3.52, 3.24);
  ctx.lineTo(0.28, 3.96);
  ctx.lineTo(-1.8, 2.2);
  ctx.closePath();
  ctx.fill();

  // Full trimmed matte-black beard + mustache framing cheek, jawline, chin & upper lip
  ctx.fillStyle = palette.hair;
  ctx.beginPath();
  ctx.moveTo(-0.55, 0.45);
  ctx.quadraticCurveTo(0.35, 1.65, 2.15, 2.35);
  ctx.lineTo(3.48, 2.38);
  ctx.lineTo(3.62, 3.32);
  ctx.quadraticCurveTo(2.1, 4.18, 0.25, 4.02);
  ctx.lineTo(-1.62, 2.48);
  ctx.lineTo(-1.25, 0.8);
  ctx.closePath();
  ctx.fill();

  // Mustache + subtle soul-patch shadow
  ctx.beginPath();
  ctx.moveTo(2.25, 1.62);
  ctx.quadraticCurveTo(3.15, 1.48, 3.85, 1.88);
  ctx.lineTo(3.62, 2.18);
  ctx.quadraticCurveTo(2.95, 1.95, 2.15, 2.1);
  ctx.closePath();
  ctx.fill();

  // Sharp upper nose & mouth profile contour
  ctx.strokeStyle = 'rgba(26, 20, 22, 0.58)';
  ctx.lineWidth = 0.36;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(3.2, -1.2);
  ctx.lineTo(4.82, 0.5);
  ctx.lineTo(3.82, 1.2);
  ctx.lineTo(3.65, 1.95);
  ctx.stroke();

  // Defined profile eye + crisp thick brow
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(2.02, -0.52);
  ctx.quadraticCurveTo(2.62, -0.8, 3.16, -0.45);
  ctx.quadraticCurveTo(2.68, -0.06, 2.12, -0.22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#181A24';
  ctx.beginPath();
  ctx.ellipse(2.74, -0.42, 0.34, 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = palette.hair;
  ctx.lineWidth = 0.56;
  ctx.beginPath();
  ctx.moveTo(1.94, -0.56);
  ctx.quadraticCurveTo(2.62, -0.9, 3.3, -0.46);
  ctx.stroke();

  ctx.fillStyle = palette.hair;
  ctx.beginPath();
  ctx.moveTo(1.45, -1.55);
  ctx.lineTo(3.52, -1.72);
  ctx.lineTo(3.52, -1.32);
  ctx.lineTo(1.45, -1.18);
  ctx.closePath();
  ctx.fill();

  // Tousled curly matte-black hair mass (matching Cinematic_Sunset_Stride_Above_the_City)
  const { frontBang, crownWave, backMid } = pose.hairLocks;

  ctx.fillStyle = palette.hair;
  ctx.beginPath();
  ctx.ellipse(-0.4, -2.55, 4.35, 3.15, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Curly overlapping locks around back/nape, crown & bouncy forehead bangs
  const curls: Array<{ x: number; y: number; rx: number; ry: number; rot: number }> = [
    { x: -3.9 + backMid.x * 0.16, y: -0.2 + backMid.y * 0.14, rx: 1.5, ry: 1.3, rot: 0.4 },
    { x: -4.2 + backMid.x * 0.2, y: -1.8 + backMid.y * 0.12, rx: 1.7, ry: 1.5, rot: 0.2 },
    { x: -3.4 + crownWave.x * 0.14, y: -3.6 + crownWave.y * 0.12, rx: 1.85, ry: 1.5, rot: -0.2 },
    { x: -1.5 + crownWave.x * 0.16, y: -4.9 + crownWave.y * 0.14, rx: 2.0, ry: 1.45, rot: -0.1 },
    { x: 0.8 + crownWave.x * 0.18, y: -4.9 + crownWave.y * 0.16, rx: 2.1, ry: 1.55, rot: 0.15 },
    { x: 2.9 + frontBang.x * 0.28, y: -4.05 + frontBang.y * 0.22, rx: 1.9, ry: 1.45, rot: 0.35 },
    { x: 4.35 + frontBang.x * 0.42, y: -2.85 + frontBang.y * 0.3, rx: 1.55, ry: 1.2, rot: 0.55 },
    { x: 3.15 + frontBang.x * 0.32, y: -2.1 + frontBang.y * 0.24, rx: 1.4, ry: 1.05, rot: 0.25 },
  ];
  for (const curl of curls) {
    ctx.beginPath();
    ctx.ellipse(curl.x, curl.y, curl.rx, curl.ry, curl.rot, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tousled curly tip tendrils at crown & forehead
  ctx.strokeStyle = palette.hair;
  ctx.lineWidth = 0.62;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0.2, -5.8);
  ctx.quadraticCurveTo(1.2 + crownWave.x * 0.3, -6.9 + crownWave.y * 0.35, 2.3 + crownWave.x * 0.4, -5.8 + crownWave.y * 0.25);
  ctx.moveTo(3.4, -4.4);
  ctx.quadraticCurveTo(5.2 + frontBang.x * 0.45, -4.2 + frontBang.y * 0.35, 5.75 + frontBang.x * 0.55, -2.55 + frontBang.y * 0.4);
  ctx.moveTo(3.7, -3.1);
  ctx.quadraticCurveTo(5.1 + frontBang.x * 0.42, -2.2 + frontBang.y * 0.32, 4.95 + frontBang.x * 0.5, -1.15 + frontBang.y * 0.35);
  ctx.moveTo(-3.9, 0.3);
  ctx.quadraticCurveTo(-4.85 + backMid.x * 0.22, 1.15 + backMid.y * 0.18, -4.1 + backMid.x * 0.25, 2.1 + backMid.y * 0.2);
  ctx.stroke();

  // Warm dusk/sunset rim highlight along outer curly hair edges
  if (darkMode) {
    ctx.strokeStyle =
      ambientGlow > 0.1
        ? `rgba(245, 206, 146, ${(0.38 + ambientGlow * 0.34).toFixed(2)})`
        : 'rgba(232, 174, 134, 0.45)';
    ctx.lineWidth = 0.48;
    ctx.beginPath();
    ctx.moveTo(-4.4, -0.5);
    ctx.quadraticCurveTo(-4.9, -3.4, -2.5, -5.4);
    ctx.quadraticCurveTo(0.6, -6.5, 3.6, -4.7);
    ctx.stroke();
  }

  // Over-Ear Matte-Black Headphones WORN ON HEAD (exact match to both reference images)
  // Curved headband arching cleanly over the curly crown
  ctx.strokeStyle = palette.headphones;
  ctx.lineWidth = 1.38;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-1.1, -0.3);
  ctx.quadraticCurveTo(-1.0, -5.3, 0.15, -5.4);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(186, 198, 224, 0.42)';
  ctx.lineWidth = 0.38;
  ctx.beginPath();
  ctx.moveTo(-1.3, -2.6);
  ctx.quadraticCurveTo(-1.05, -4.95, 0.05, -5.25);
  ctx.stroke();

  // Over-ear matte black circular earcup centered over ear + crisp metallic `+` emblem
  ctx.fillStyle = '#0D0E13';
  ctx.beginPath();
  ctx.ellipse(-1.15, 0.05, 1.52, 1.88, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.headphones;
  ctx.beginPath();
  ctx.ellipse(-1.05, 0.05, 1.18, 1.5, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(216, 226, 244, 0.55)';
  ctx.lineWidth = 0.36;
  ctx.stroke();

  // Subtle metallic `+` mark on earcup face (directly seen in Cinematic_Sunset_Stride_Above_the_City)
  ctx.strokeStyle = palette.headphonesPad;
  ctx.lineWidth = 0.38;
  ctx.beginPath();
  ctx.moveTo(-1.45, 0.05);
  ctx.lineTo(-0.65, 0.05);
  ctx.moveTo(-1.05, -0.35);
  ctx.lineTo(-1.05, 0.45);
  ctx.stroke();

  ctx.restore();

  // 6. Near arm (black hoodie sleeve + sleeve graphic + wristwatch + chest strap hold / expressive actions)
  drawHoodieArm(
    ctx,
    pose.rightArm,
    palette.jacket,
    palette.jacketShadow,
    palette.skin,
    true,
    darkMode,
    ambientGlow
  );

  ctx.restore();
}
