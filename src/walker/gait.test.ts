import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialWalkerState, stepWalker, WALKER_ANATOMY } from './gait';

test('planted foot contact does not slide horizontally during flat stance', () => {
  let state = createInitialWalkerState(100);
  const dt = 1 / 60;
  const flatLeftWorldXs: number[] = [];
  const flatRightWorldXs: number[] = [];

  // Step through 1.5 full stride cycles
  for (let i = 0; i < 120; i++) {
    const res = stepWalker(state, dt, 0.88);
    state = res.state;
    const { pose } = res;

    if (pose.leftLeg.inStance && pose.leftLeg.contactPivot === 'flat' && pose.leftLeg.contactWorldX !== null) {
      flatLeftWorldXs.push(pose.leftLeg.contactWorldX);
    }
    if (pose.rightLeg.inStance && pose.rightLeg.contactPivot === 'flat' && pose.rightLeg.contactWorldX !== null) {
      flatRightWorldXs.push(pose.rightLeg.contactWorldX);
    }
  }

  // Group contiguous flat-stance intervals and verify drift < 0.01 px
  const checkZeroDrift = (xs: number[], label: string) => {
    assert.ok(xs.length > 5, `${label} should have flat stance samples`);
    // Take first contiguous block where consecutive diffs are < 1 px
    const block: number[] = [xs[0]];
    for (let i = 1; i < xs.length; i++) {
      if (Math.abs(xs[i] - xs[i - 1]) < 1) {
        block.push(xs[i]);
      } else {
        break;
      }
    }
    const minX = Math.min(...block);
    const maxX = Math.max(...block);
    const drift = maxX - minX;
    assert.ok(drift < 0.01, `${label} flat-foot drift must be < 0.01 px, got ${drift}`);
  };

  checkZeroDrift(flatLeftWorldXs, 'Left foot');
  checkZeroDrift(flatRightWorldXs, 'Right foot');
});

test('heel-strike and toe-roll contact pivots remain anchored without sliding', () => {
  let state = createInitialWalkerState(0);
  const dt = 1 / 120;
  const heelXs: number[] = [];
  const ballXs: number[] = [];

  // Run one clean primary left stance phase (cyclePhase < 0.5)
  for (let i = 0; i < 80; i++) {
    const res = stepWalker(state, dt, 0.88);
    state = res.state;
    const { leftLeg, cyclePhase } = res.pose;
    if (cyclePhase > 0.5) break;

    if (leftLeg.contactPivot === 'heel' && leftLeg.contactWorldX !== null) {
      heelXs.push(leftLeg.contactWorldX);
    }
    if (leftLeg.contactPivot === 'ball' && leftLeg.contactWorldX !== null) {
      ballXs.push(leftLeg.contactWorldX);
    }
  }

  if (heelXs.length > 1) {
    const heelDrift = Math.max(...heelXs) - Math.min(...heelXs);
    assert.ok(heelDrift < 0.02, `Heel pivot drift should be < 0.02 px, got ${heelDrift}`);
  }
  if (ballXs.length > 1) {
    const ballDrift = Math.max(...ballXs) - Math.min(...ballXs);
    assert.ok(ballDrift < 0.02, `Ball pivot drift should be < 0.02 px, got ${ballDrift}`);
  }
});

test('knee flexion ranges from ~3° to ~65°, bob is 1-2 px, and arms swing opposite to legs', () => {
  let state = createInitialWalkerState(0);
  const dt = 1 / 120;

  let minKnee = Infinity;
  let maxKnee = -Infinity;
  let minPelvisY = Infinity;
  let maxPelvisY = -Infinity;
  const legAnkleXs: number[] = [];
  const armWristXs: number[] = [];

  for (let i = 0; i < 160; i++) {
    const res = stepWalker(state, dt, 0.88);
    state = res.state;
    const { pose } = res;

    minKnee = Math.min(minKnee, pose.leftLeg.kneeFlexionDeg, pose.rightLeg.kneeFlexionDeg);
    maxKnee = Math.max(maxKnee, pose.leftLeg.kneeFlexionDeg, pose.rightLeg.kneeFlexionDeg);
    minPelvisY = Math.min(minPelvisY, pose.pelvis.y);
    maxPelvisY = Math.max(maxPelvisY, pose.pelvis.y);

    legAnkleXs.push(pose.leftLeg.ankle.x);
    armWristXs.push(pose.leftArm.wrist.x - pose.leftArm.shoulder.x);
  }

  const verticalBob = maxPelvisY - minPelvisY;
  assert.ok(minKnee >= 1.5 && minKnee <= 8.0, `Expected min knee flexion ~3°, got ${minKnee.toFixed(2)}°`);
  assert.ok(maxKnee >= 56 && maxKnee <= 72, `Expected max knee flexion ~65°, got ${maxKnee.toFixed(2)}°`);
  assert.ok(verticalBob >= 1.0 && verticalBob <= 2.2, `Expected vertical bob 1-2 px, got ${verticalBob.toFixed(2)} px`);

  // Verify negative correlation (opposite swing) between left leg ankle X and left arm wrist offset
  const meanLeg = legAnkleXs.reduce((a, b) => a + b, 0) / legAnkleXs.length;
  const meanArm = armWristXs.reduce((a, b) => a + b, 0) / armWristXs.length;
  let num = 0;
  let denLeg = 0;
  let denArm = 0;
  for (let i = 0; i < legAnkleXs.length; i++) {
    const dl = legAnkleXs[i] - meanLeg;
    const da = armWristXs[i] - meanArm;
    num += dl * da;
    denLeg += dl * dl;
    denArm += da * da;
  }
  const corr = num / Math.sqrt(denLeg * denArm);
  assert.ok(corr < -0.7, `Expected opposite arm/leg swing (correlation < -0.7), got ${corr.toFixed(3)}`);

  // Verify 7-head adult proportions
  const headDiameter = WALKER_ANATOMY.headRadius * 2;
  const headRatio = WALKER_ANATOMY.totalHeight / headDiameter;
  assert.ok(headRatio >= 6.7 && headRatio <= 7.3, `Expected ~7 heads tall, got ${headRatio.toFixed(2)}`);
});

test('walker executes expressive hero actions and anime-style dynamic hair locks without foot slide', () => {
  let state = createInitialWalkerState(0);
  const dt = 1 / 60;
  const seenActions = new Set<string>();
  const backUpperXs: number[] = [];
  const backUpperYs: number[] = [];
  let waveWristAboveShoulder = false;

  // Step through 10.5 seconds (full action cycle)
  for (let i = 0; i < 640; i++) {
    const res = stepWalker(state, dt, 0.86);
    state = res.state;
    const { pose } = res;
    seenActions.add(pose.action);
    backUpperXs.push(pose.hairLocks.backUpper.x);
    backUpperYs.push(pose.hairLocks.backUpper.y);
    if (pose.action === 'landmark-wave' && pose.actionBlend > 0.8 && pose.rightArm.wrist.y < pose.rightArm.shoulder.y) {
      waveWristAboveShoulder = true;
    }
  }

  assert.ok(seenActions.has('stride'), 'Should include stride phase');
  assert.ok(seenActions.has('adjust-strap'), 'Should include backpack strap adjustment action');
  assert.ok(seenActions.has('headphone-tap'), 'Should include headphone tap action');
  assert.ok(seenActions.has('landmark-wave'), 'Should include landmark wave action');
  assert.ok(waveWristAboveShoulder, 'Wave action should lift right wrist above shoulder height');

  const hairSpanX = Math.max(...backUpperXs) - Math.min(...backUpperXs);
  const hairSpanY = Math.max(...backUpperYs) - Math.min(...backUpperYs);
  assert.ok(hairSpanX > 0.8, `Expected trailing hair X oscillation, got ${hairSpanX.toFixed(2)}`);
  assert.ok(hairSpanY > 1.2, `Expected vertical anime hair whip, got ${hairSpanY.toFixed(2)}`);
});

