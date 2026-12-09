export interface Vec2 {
  x: number;
  y: number;
}

export interface LegPose {
  phase: number; // [0, 1)
  inStance: boolean;
  stanceProgress: number; // [0, 1) when inStance, else 0
  hip: Vec2;
  knee: Vec2;
  ankle: Vec2;
  heel: Vec2;
  toe: Vec2;
  footAngle: number; // radians, + = heel up / toe down, - = toe up / heel down
  kneeFlexionDeg: number; // 0 = straight, + = bent backwards
  contactPivot: 'heel' | 'flat' | 'ball' | 'air';
  contactWorldX: number | null;
}

export interface ArmPose {
  shoulder: Vec2;
  elbow: Vec2;
  wrist: Vec2;
  shoulderSwingRad: number;
}

export type WalkerAction = 'stride' | 'adjust-strap' | 'headphone-tap' | 'landmark-wave';

export interface HairLocks {
  frontBang: Vec2;
  crownWave: Vec2;
  backUpper: Vec2;
  backMid: Vec2;
  backLower: Vec2;
}

export interface WalkerPose {
  cyclePhase: number; // [0, 1)
  bodyWorldX: number;
  pelvis: Vec2;
  shoulderCenter: Vec2;
  headCenter: Vec2;
  headTiltRad: number;
  hairLagOffset: Vec2;
  hairLocks: HairLocks;
  action: WalkerAction;
  actionBlend: number;
  torsoLeanRad: number;
  leftLeg: LegPose;
  rightLeg: LegPose;
  leftArm: ArmPose;
  rightArm: ArmPose;
  primaryStanceLeg: 'left' | 'right';
}

export interface WalkerState {
  cyclePhase: number;
  elapsedSec: number;
  bodyWorldX: number;
  leftFootAnchorWorldX: number;
  rightFootAnchorWorldX: number;
  prevLeftPhi: number;
  prevRightPhi: number;
  hairVelY: number;
  hairOffsetY: number;
  hairLagX: number;
  hairTipPhase: number;
}

// Anatomical constants (7-head adult proportions, total height ~60 units)
export const WALKER_ANATOMY = {
  totalHeight: 60.0,
  headRadius: 4.3, // 60 / 8.6 ~= 7.0 heads tall
  hipBaseY: -30.5,
  bobAmplitude: 0.82, // peak-to-peak = 1.64 px (within 1-2 px)
  torsoLength: 18.0,
  neckToHeadCenter: 7.4,
  thighLength: 14.55,
  shinLength: 14.55,
  upperArmLength: 10.4,
  forearmLength: 9.8,
  ankleFlatY: -3.0,
  heelBackOffset: 2.2,
  ballForwardOffset: 3.0,
  toeTipOffset: 4.8,
  stanceDuty: 0.56,
  stepLength: 21.0, // half stride; full stride = 42.0 units
} as const;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Computes foot pitch angle (radians) and ankle offset relative to the active ground pivot
 * so that whichever point on the sole touches the ground stays mathematically locked.
 */
export function computeStanceFootGeometry(u: number): {
  footAngle: number;
  ankleLocalFromAnkleFlat: Vec2;
  contactPivot: 'heel' | 'flat' | 'ball';
} {
  const { heelBackOffset, ballForwardOffset, ankleFlatY } = WALKER_ANATOMY;

  if (u < 0.18) {
    // Heel-strike -> foot-flat: pivot around HEEL at (x = -heelBackOffset, y = 0)
    const t = smoothstep(u / 0.18);
    const footAngle = -0.32 * (1 - t); // -18.3 deg -> 0 deg
    const dx = heelBackOffset; // vector from heel to ankle at angle=0
    const dy = ankleFlatY;
    const rx = dx * Math.cos(footAngle) - dy * Math.sin(footAngle);
    const ry = dx * Math.sin(footAngle) + dy * Math.cos(footAngle);
    return {
      footAngle,
      ankleLocalFromAnkleFlat: { x: rx - heelBackOffset, y: ry },
      contactPivot: 'heel',
    };
  }

  if (u <= 0.72) {
    // Foot-flat: entire sole sits cleanly on y = 0
    return {
      footAngle: 0,
      ankleLocalFromAnkleFlat: { x: 0, y: ankleFlatY },
      contactPivot: 'flat',
    };
  }

  // Heel-off -> toe-off: pivot around BALL at (x = +ballForwardOffset, y = 0)
  const t = smoothstep((u - 0.72) / 0.28);
  const footAngle = 0.56 * t; // 0 -> +32.1 deg
  const dx = -ballForwardOffset; // vector from ball to ankle at angle=0
  const dy = ankleFlatY;
  const rx = dx * Math.cos(footAngle) - dy * Math.sin(footAngle);
  const ry = dx * Math.sin(footAngle) + dy * Math.cos(footAngle);
  return {
    footAngle,
    ankleLocalFromAnkleFlat: { x: rx + ballForwardOffset, y: ry },
    contactPivot: 'ball',
  };
}

/**
 * Desired local ankle X relative to the pelvis during stance u in [0, 1).
 * Linearly sweeps from front (+span/2) to back (-span/2) as the body advances over the planted foot.
 */
export function desiredStanceAnkleLocalX(u: number): number {
  const totalStanceSweep = WALKER_ANATOMY.stepLength * (WALKER_ANATOMY.stanceDuty / 0.5);
  // Center the sweep slightly forward so heel-strike starts at +9.2 and toe-off finishes at -14.3,
  // matching natural human stride asymmetry and allowing ~3° knee extension at heel-strike.
  const startX = 9.0;
  return startX - u * totalStanceSweep;
}

/**
 * 2-bone analytic Inverse Kinematics for a human leg (hip -> knee -> ankle).
 * Knees bend forward (+X direction for knee cap while foot trails or swings).
 */
export function solveLegIK(
  hip: Vec2,
  ankle: Vec2,
  thighLen: number,
  shinLen: number
): { knee: Vec2; kneeFlexionDeg: number } {
  const dx = ankle.x - hip.x;
  const dy = ankle.y - hip.y;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = thighLen + shinLen - 0.015;
  const minReach = Math.abs(thighLen - shinLen) + 0.5;
  const dist = clamp(rawDist, minReach, maxReach);

  // Angle from hip to ankle (canvas coords: +x right, +y down)
  const baseAngle = Math.atan2(dy, dx);

  // Law of cosines for thigh offset angle (knee bends forward, i.e., smaller angle in Y-down -> -offset)
  const cosAlpha = clamp(
    (thighLen * thighLen + dist * dist - shinLen * shinLen) / (2 * thighLen * dist),
    -1,
    1
  );
  const alpha = Math.acos(cosAlpha);

  // Law of cosines for interior knee angle
  const cosKneeInterior = clamp(
    (thighLen * thighLen + shinLen * shinLen - dist * dist) / (2 * thighLen * shinLen),
    -1,
    1
  );
  const kneeInteriorDeg = (Math.acos(cosKneeInterior) * 180) / Math.PI;
  const kneeFlexionDeg = Math.max(0, 180 - kneeInteriorDeg);

  // Walking forward (+X): knee cap is forward (+X), so subtract alpha from baseAngle
  const thighAngle = baseAngle - alpha;
  const knee: Vec2 = {
    x: hip.x + thighLen * Math.cos(thighAngle),
    y: hip.y + thighLen * Math.sin(thighAngle),
  };

  return { knee, kneeFlexionDeg };
}

/**
 * 2-bone analytic Inverse Kinematics for a human arm (shoulder -> elbow -> wrist).
 * Elbows bend slightly backward (-X direction).
 */
export function solveArmIK(
  shoulder: Vec2,
  wrist: Vec2,
  upperLen: number,
  foreLen: number
): Vec2 {
  const dx = wrist.x - shoulder.x;
  const dy = wrist.y - shoulder.y;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = upperLen + foreLen - 0.05;
  const minReach = Math.abs(upperLen - foreLen) + 0.5;
  const dist = clamp(rawDist, minReach, maxReach);

  const baseAngle = Math.atan2(dy, dx);
  const cosAlpha = clamp(
    (upperLen * upperLen + dist * dist - foreLen * foreLen) / (2 * upperLen * dist),
    -1,
    1
  );
  const alpha = Math.acos(cosAlpha);
  // Arm elbow bends backward (+alpha in Y-down when pointing down)
  const upperAngle = baseAngle + alpha;

  return {
    x: shoulder.x + upperLen * Math.cos(upperAngle),
    y: shoulder.y + upperLen * Math.sin(upperAngle),
  };
}

function computeFootCorners(ankle: Vec2, footAngle: number): { heel: Vec2; toe: Vec2 } {
  const { heelBackOffset, toeTipOffset, ankleFlatY } = WALKER_ANATOMY;
  // Ground sole offset from ankle at angle=0 is (0, -ankleFlatY) = (0, +3.0)
  const soleDy = -ankleFlatY;

  const heelDx = -heelBackOffset;
  const toeDx = toeTipOffset;

  return {
    heel: {
      x: ankle.x + heelDx * Math.cos(footAngle) - soleDy * Math.sin(footAngle),
      y: ankle.y + heelDx * Math.sin(footAngle) + soleDy * Math.cos(footAngle),
    },
    toe: {
      x: ankle.x + toeDx * Math.cos(footAngle) - soleDy * Math.sin(footAngle),
      y: ankle.y + toeDx * Math.sin(footAngle) + soleDy * Math.cos(footAngle),
    },
  };
}

function computeSwingLegTrajectory(swingT: number): {
  ankleLocalX: number;
  ankleY: number;
  footAngle: number;
} {
  const startX = desiredStanceAnkleLocalX(1);
  const endX = desiredStanceAnkleLocalX(0);
  // Smooth S-curve forward swing
  const xProg = smoothstep(swingT);
  const ankleLocalX = startX + (endX - startX) * xProg;

  // Foot lift arc peaking near mid-swing (swingT ~ 0.48), clearing ground cleanly and achieving ~65° knee flexion
  const liftBell = Math.sin(Math.PI * clamp(swingT, 0, 1));
  const liftPeak = 3.15;
  const ankleY =
    WALKER_ANATOMY.ankleFlatY -
    liftPeak * Math.pow(liftBell, 0.85) -
    (1 - swingT) * 1.15 - // starts slightly raised from toe-off
    swingT * 0.55; // prepares heel-strike slightly raised

  // Foot angle goes from +0.56 rad (toe-off) -> neutral -> -0.32 rad (heel-strike prep)
  const footAngle =
    swingT < 0.5
      ? 0.56 * (1 - smoothstep(swingT / 0.5))
      : -0.32 * smoothstep((swingT - 0.5) / 0.5);

  return { ankleLocalX, ankleY, footAngle };
}

export function createInitialWalkerState(startWorldX = 0): WalkerState {
  const initialU0 = 0;
  const geom0 = computeStanceFootGeometry(initialU0);
  const ankle0X = startWorldX + desiredStanceAnkleLocalX(initialU0);
  const footAnchorLeft = ankle0X - geom0.ankleLocalFromAnkleFlat.x;

  return {
    cyclePhase: 0,
    elapsedSec: 0,
    bodyWorldX: startWorldX,
    leftFootAnchorWorldX: footAnchorLeft,
    rightFootAnchorWorldX: startWorldX - 10,
    prevLeftPhi: 0,
    prevRightPhi: 0.5,
    hairVelY: 0,
    hairOffsetY: 0,
    hairLagX: -0.7,
    hairTipPhase: 0,
  };
}

/**
 * Determines the walker's current expressive hero action and smooth [0, 1] blend weight
 * along an autonomous 10.5-second behavior cycle.
 */
export function evaluateWalkerAction(
  elapsedSec: number,
  forcedAction?: WalkerAction | null
): { action: WalkerAction; blend: number } {
  if (forcedAction && forcedAction !== 'stride') {
    return { action: forcedAction, blend: 1 };
  }

  const cycleLen = 10.5;
  const t = ((elapsedSec % cycleLen) + cycleLen) % cycleLen;

  // 2.2s - 4.0s: adjusts college backpack strap on shoulder
  if (t >= 2.2 && t <= 4.0) {
    const local = (t - 2.2) / 1.8;
    const blend = Math.sin(Math.PI * local);
    return { action: 'adjust-strap', blend: clamp(blend * 1.45, 0, 1) };
  }

  // 5.5s - 7.3s: taps neck-worn headphones / nods to the beat
  if (t >= 5.5 && t <= 7.3) {
    const local = (t - 5.5) / 1.8;
    const blend = Math.sin(Math.PI * local);
    return { action: 'headphone-tap', blend: clamp(blend * 1.45, 0, 1) };
  }

  // 8.4s - 10.0s: confident glance-up & relaxed salute/wave toward landmark
  if (t >= 8.4 && t <= 10.0) {
    const local = (t - 8.4) / 1.6;
    const blend = Math.sin(Math.PI * local);
    return { action: 'landmark-wave', blend: clamp(blend * 1.45, 0, 1) };
  }

  return { action: 'stride', blend: 0 };
}

/**
 * Advances the walker state by dt seconds at `cyclesPerSecond` cadence.
 * Body horizontal position is derived directly from the planted stance foot anchor
 * so the planted sole/heel/ball contact point has zero horizontal slip.
 */
export function stepWalker(
  state: WalkerState,
  dt: number,
  cyclesPerSecond = 0.88,
  forcedAction?: WalkerAction | null
): { state: WalkerState; pose: WalkerPose } {
  const safeDt = clamp(dt, 0, 0.05);
  const nextPhase = (state.cyclePhase + safeDt * cyclesPerSecond) % 1;
  const elapsedSec = state.elapsedSec + safeDt;

  const leftPhi = nextPhase;
  const rightPhi = (nextPhase + 0.5) % 1;

  const { stanceDuty, hipBaseY, bobAmplitude, thighLength, shinLength } = WALKER_ANATOMY;

  // Primary stance leg switches cleanly at each half-cycle (0.0 and 0.5)
  const primaryStanceLeg: 'left' | 'right' = nextPhase < 0.5 ? 'left' : 'right';

  let leftAnchorX = state.leftFootAnchorWorldX;
  let rightAnchorX = state.rightFootAnchorWorldX;

  // Detect heel-strike wrap for left leg (phi crosses 0)
  if (leftPhi < state.prevLeftPhi) {
    const geom = computeStanceFootGeometry(leftPhi / stanceDuty);
    const expectedAnkleWorldX = state.bodyWorldX + desiredStanceAnkleLocalX(leftPhi / stanceDuty);
    leftAnchorX = expectedAnkleWorldX - geom.ankleLocalFromAnkleFlat.x;
  }

  // Detect heel-strike wrap for right leg (phi crosses 0)
  if (rightPhi < state.prevRightPhi) {
    const geom = computeStanceFootGeometry(rightPhi / stanceDuty);
    const expectedAnkleWorldX = state.bodyWorldX + desiredStanceAnkleLocalX(rightPhi / stanceDuty);
    rightAnchorX = expectedAnkleWorldX - geom.ankleLocalFromAnkleFlat.x;
  }

  // Compute bodyWorldX strictly from the primary stance foot anchor!
  let bodyWorldX: number;
  if (primaryStanceLeg === 'left') {
    const u = leftPhi / stanceDuty;
    const geom = computeStanceFootGeometry(u);
    const ankleWorldX = leftAnchorX + geom.ankleLocalFromAnkleFlat.x;
    bodyWorldX = ankleWorldX - desiredStanceAnkleLocalX(u);
  } else {
    const u = rightPhi / stanceDuty;
    const geom = computeStanceFootGeometry(u);
    const ankleWorldX = rightAnchorX + geom.ankleLocalFromAnkleFlat.x;
    bodyWorldX = ankleWorldX - desiredStanceAnkleLocalX(u);
  }

  // Pelvis vertical bob: 2 oscillations per stride cycle (~1.64 px peak-to-peak)
  // Lowest near double support (phase ~0.04 and 0.54), highest near mid-stance (~0.29 and 0.79)
  const bobOffset = bobAmplitude * Math.cos(4 * Math.PI * (nextPhase - 0.04));
  const pelvisY = hipBaseY + bobOffset;
  const pelvis: Vec2 = { x: 0, y: pelvisY };

  // Build left & right leg poses
  const buildLeg = (phi: number, anchorWorldX: number): LegPose => {
    const inStance = phi < stanceDuty;
    if (inStance) {
      const u = phi / stanceDuty;
      const geom = computeStanceFootGeometry(u);
      const ankleWorldX = anchorWorldX + geom.ankleLocalFromAnkleFlat.x;
      const ankle: Vec2 = {
        x: ankleWorldX - bodyWorldX,
        y: geom.ankleLocalFromAnkleFlat.y,
      };
      const { knee, kneeFlexionDeg } = solveLegIK(pelvis, ankle, thighLength, shinLength);
      const { heel, toe } = computeFootCorners(ankle, geom.footAngle);

      // Compute exact world X of the active ground contact point for verification
      const contactWorldX =
        geom.contactPivot === 'heel'
          ? bodyWorldX + heel.x
          : geom.contactPivot === 'ball'
            ? bodyWorldX + ankle.x + WALKER_ANATOMY.ballForwardOffset * Math.cos(geom.footAngle) + WALKER_ANATOMY.ankleFlatY * Math.sin(geom.footAngle)
            : anchorWorldX;

      return {
        phase: phi,
        inStance: true,
        stanceProgress: u,
        hip: pelvis,
        knee,
        ankle,
        heel,
        toe,
        footAngle: geom.footAngle,
        kneeFlexionDeg,
        contactPivot: geom.contactPivot,
        contactWorldX,
      };
    }

    const swingT = (phi - stanceDuty) / (1 - stanceDuty);
    const swing = computeSwingLegTrajectory(swingT);
    const ankle: Vec2 = { x: swing.ankleLocalX, y: swing.ankleY };
    const { knee, kneeFlexionDeg } = solveLegIK(pelvis, ankle, thighLength, shinLength);
    const { heel, toe } = computeFootCorners(ankle, swing.footAngle);

    return {
      phase: phi,
      inStance: false,
      stanceProgress: 0,
      hip: pelvis,
      knee,
      ankle,
      heel,
      toe,
      footAngle: swing.footAngle,
      kneeFlexionDeg,
      contactPivot: 'air',
      contactWorldX: null,
    };
  };

  const leftLeg = buildLeg(leftPhi, leftAnchorX);
  const rightLeg = buildLeg(rightPhi, rightAnchorX);

  // Subtle natural forward lean (~2.5 deg) + tiny counter-oscillation
  const torsoLeanRad = 0.048 + 0.014 * Math.sin(4 * Math.PI * nextPhase);
  const shoulderCenter: Vec2 = {
    x: pelvis.x + WALKER_ANATOMY.torsoLength * Math.sin(torsoLeanRad),
    y: pelvis.y - WALKER_ANATOMY.torsoLength * Math.cos(torsoLeanRad),
  };

  const { action, blend: actionBlend } = evaluateWalkerAction(elapsedSec, forcedAction);

  const headNodExtra =
    action === 'headphone-tap'
      ? Math.sin(elapsedSec * 7.5) * 0.055 * actionBlend
      : action === 'landmark-wave'
        ? -0.09 * actionBlend
        : 0;
  const headTiltRad = -0.02 + 0.015 * Math.sin(4 * Math.PI * nextPhase - 0.5) + headNodExtra;
  const headCenter: Vec2 = {
    x: shoulderCenter.x + 0.8,
    y: shoulderCenter.y - WALKER_ANATOMY.neckToHeadCenter,
  };

  // Multi-lock anime-hero secondary hair physics driven by vertical bob velocity + spring-damper follow-through
  const verticalVel = -4 * Math.PI * bobAmplitude * Math.sin(4 * Math.PI * (nextPhase - 0.04));
  const targetHairY = clamp(-verticalVel * 0.125, -1.95, 1.95);
  const springStiffness = 240;
  const springDamping = 22;
  const springAcc = springStiffness * (targetHairY - state.hairOffsetY) - springDamping * state.hairVelY;
  const hairVelY = state.hairVelY + springAcc * safeDt;
  const hairOffsetY = clamp(state.hairOffsetY + hairVelY * safeDt, -2.1, 2.1);
  const hairTipPhase = state.hairTipPhase + safeDt * 5.4;
  const hairLagX = -1.25 - 0.45 * Math.abs(Math.sin(2 * Math.PI * nextPhase));

  const hairLocks: HairLocks = {
    frontBang: {
      x: hairLagX * 0.42 + Math.sin(hairTipPhase * 0.9) * 0.48,
      y: hairOffsetY * 0.58 + Math.cos(hairTipPhase * 1.1) * 0.36,
    },
    crownWave: {
      x: hairLagX * 0.75 + Math.sin(hairTipPhase * 0.8 - 0.5) * 0.65,
      y: hairOffsetY * 0.82 - Math.abs(Math.sin(2 * Math.PI * nextPhase)) * 0.45,
    },
    backUpper: {
      x: hairLagX * 1.25 + Math.sin(hairTipPhase - 0.8) * 0.85,
      y: hairOffsetY * 1.05 + Math.cos(hairTipPhase * 0.95) * 0.45,
    },
    backMid: {
      x: hairLagX * 1.45 + Math.sin(hairTipPhase - 1.5) * 1.0,
      y: hairOffsetY * 1.22 + Math.cos(hairTipPhase * 1.05 - 0.7) * 0.55,
    },
    backLower: {
      x: hairLagX * 1.15 + Math.sin(hairTipPhase - 2.2) * 0.85,
      y: hairOffsetY * 1.35 + Math.sin(hairTipPhase * 1.15 - 1.2) * 0.55,
    },
  };

  // Opposite arm swing on far (left) arm; signature backpack-strap hold with natural stride micro-bounce & actions on near (right) arm
  const buildArm = (legPhase: number, isNearArm: boolean): ArmPose => {
    const swingAngle = -0.36 * Math.cos(2 * Math.PI * legPhase); // + is forward, - is backward
    const reachFactor = swingAngle > 0 ? 18.2 - swingAngle * 4.2 : 18.8 + Math.abs(swingAngle) * 1.4;
    const wristDist = clamp(reachFactor, 15.6, 19.6);
    const shoulderOffsetX = isNearArm ? swingAngle * 0.45 : swingAngle * 1.65;
    const shoulder: Vec2 = {
      x: shoulderCenter.x + shoulderOffsetX,
      y: shoulderCenter.y,
    };

    // Far arm swings cleanly opposite left leg; near arm holds chest backpack strap naturally as in reference
    const strapHoldWrist: Vec2 = {
      x: shoulderCenter.x + 3.25 + Math.sin(2 * Math.PI * legPhase) * 0.25,
      y: shoulderCenter.y + 4.1 + bobOffset * 0.45,
    };

    const baseWrist: Vec2 = isNearArm
      ? strapHoldWrist
      : {
          x: shoulder.x + wristDist * Math.sin(swingAngle),
          y: shoulder.y + wristDist * Math.cos(swingAngle),
        };

    let wrist = baseWrist;

    if (isNearArm && actionBlend > 0.001) {
      let targetWrist: Vec2 = baseWrist;
      if (action === 'adjust-strap') {
        // Near hand shifts slightly up to cinch the chest backpack strap buckle
        targetWrist = { x: shoulderCenter.x + 2.85, y: shoulderCenter.y + 2.95 };
      } else if (action === 'headphone-tap') {
        // Near hand taps the matte-black headphone earcup worn over the ear
        targetWrist = { x: headCenter.x - 0.8, y: headCenter.y + 0.55 };
      } else if (action === 'landmark-wave') {
        // Confident raised wave / salute above shoulder level
        const waveOsc = Math.sin(elapsedSec * 9.0) * 1.4;
        targetWrist = { x: shoulderCenter.x + 7.2 + waveOsc, y: shoulderCenter.y - 6.8 };
      }

      wrist = {
        x: baseWrist.x + (targetWrist.x - baseWrist.x) * actionBlend,
        y: baseWrist.y + (targetWrist.y - baseWrist.y) * actionBlend,
      };
    }

    const elbow = solveArmIK(
      shoulder,
      wrist,
      WALKER_ANATOMY.upperArmLength,
      WALKER_ANATOMY.forearmLength
    );

    return {
      shoulder,
      elbow,
      wrist,
      shoulderSwingRad: isNearArm ? -0.18 : swingAngle,
    };
  };

  const leftArm = buildArm(leftPhi, false);
  const rightArm = buildArm(rightPhi, true);

  const nextState: WalkerState = {
    cyclePhase: nextPhase,
    elapsedSec,
    bodyWorldX,
    leftFootAnchorWorldX: leftAnchorX,
    rightFootAnchorWorldX: rightAnchorX,
    prevLeftPhi: leftPhi,
    prevRightPhi: rightPhi,
    hairVelY,
    hairOffsetY,
    hairLagX,
    hairTipPhase,
  };

  return {
    state: nextState,
    pose: {
      cyclePhase: nextPhase,
      bodyWorldX,
      pelvis,
      shoulderCenter,
      headCenter,
      headTiltRad,
      hairLagOffset: { x: hairLagX, y: hairOffsetY },
      hairLocks,
      action,
      actionBlend,
      torsoLeanRad,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      primaryStanceLeg,
    },
  };
}
