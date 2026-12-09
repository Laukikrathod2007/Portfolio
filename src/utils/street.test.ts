import test from 'node:test';
import assert from 'node:assert/strict';
import { PORTFOLIO_CONTENT } from '../content';
import {
  buildStreetLandmarks,
  findNearestLandmarkIndex,
  hitTestLandmark,
  STREET_LOOP_WIDTH,
  wrapWorldX,
} from './street';
import { computeWalkerLampProximity } from '../walker/drawStreet';

test('street landmarks map walker worldX and clicks accurately across loop wrap', () => {
  const landmarks = buildStreetLandmarks(PORTFOLIO_CONTENT.projects);
  assert.equal(landmarks.length, PORTFOLIO_CONTENT.projects.length);

  for (const lm of landmarks) {
    const detected = findNearestLandmarkIndex(lm.centerX + 8, landmarks);
    assert.equal(detected, lm.projectIndex);

    // Also test wrapped negative/multi-loop world positions
    const detectedWrapped = findNearestLandmarkIndex(lm.centerX + STREET_LOOP_WIDTH * 3 - 5, landmarks);
    assert.equal(detectedWrapped, lm.projectIndex);
  }

  // Click hit testing
  const target = landmarks[2];
  const cameraLeft = wrapWorldX(target.centerX - 300);
  const hit = hitTestLandmark(305, cameraLeft, landmarks);
  assert.equal(hit, 2);
});

test('computeWalkerLampProximity peaks under lamp and shifts sign across lamp center', () => {
  const lampScreenX = 211;
  const nearUnder = computeWalkerLampProximity(0, lampScreenX);
  assert.ok(nearUnder.glow > 0.99);
  assert.ok(Math.abs(nearUnder.offsetX) < 1);

  const leftOfLamp = computeWalkerLampProximity(0, lampScreenX - 30);
  const rightOfLamp = computeWalkerLampProximity(0, lampScreenX + 30);
  assert.ok(leftOfLamp.offsetX > 0);
  assert.ok(rightOfLamp.offsetX < 0);
  assert.ok(leftOfLamp.glow > 0.65 && leftOfLamp.glow < nearUnder.glow);

  const farBetweenLamps = computeWalkerLampProximity(0, lampScreenX + 170);
  assert.equal(farBetweenLamps.glow, 0);
});
