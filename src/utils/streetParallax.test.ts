import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateSectionParallaxY,
  calculateStreetParallaxOffsets,
  MAX_SCROLL_SHIFT_X,
  STREET_PARALLAX_FACTORS,
} from './streetParallax';

test('scroll parallax returns zero offsets at top of page and when reduced motion is enabled', () => {
  const atTop = calculateStreetParallaxOffsets({
    scrollY: 0,
    viewportHeight: 900,
  });
  assert.equal(atTop.skyline.x, 0);
  assert.equal(atTop.clouds.x, 0);
  assert.equal(atTop.foreground.x, 0);
  assert.equal(atTop.starsMoon.y, 0);

  const reduced = calculateStreetParallaxOffsets({
    scrollY: 320,
    viewportHeight: 900,
    reducedMotion: true,
  });
  assert.equal(reduced.skyline.x, 0);
  assert.equal(reduced.midground.x, 0);
  assert.equal(reduced.foreground.x, 0);
});

test('background buildings move strictly slower than midground and foreground elements on scroll', () => {
  const offsets = calculateStreetParallaxOffsets({
    scrollY: 260,
    viewportHeight: 900,
    elementTop: 280,
  });

  assert.ok(offsets.starsMoon.x > 0);
  assert.ok(offsets.starsMoon.x < offsets.clouds.x);
  assert.ok(offsets.clouds.x < offsets.farHills.x);
  assert.ok(offsets.farHills.x < offsets.ridesBalloons.x);
  assert.ok(offsets.ridesBalloons.x < offsets.skyline.x);
  assert.ok(offsets.skyline.x < offsets.midground.x);
  assert.ok(offsets.midground.x < offsets.foreground.x);

  // Foreground pavement remains vertically anchored while background layers shift for depth
  assert.equal(offsets.foreground.y, 0);
  assert.ok(offsets.skyline.y > 0);

  // Ratio between skyline and foreground matches configured depth factors
  const ratio = offsets.skyline.x / offsets.foreground.x;
  assert.ok(Math.abs(ratio - STREET_PARALLAX_FACTORS.skyline.x) < 1e-6);
});

test('scroll parallax clamps cleanly at large scroll depths', () => {
  const deepScroll = calculateStreetParallaxOffsets({
    scrollY: 4000,
    viewportHeight: 900,
    elementTop: -1200,
  });

  assert.ok(deepScroll.foreground.x <= MAX_SCROLL_SHIFT_X + 1e-6);
  assert.ok(deepScroll.skyline.x < deepScroll.foreground.x);
});

test('section vertical parallax stays bounded and respects reduced motion', () => {
  assert.equal(calculateSectionParallaxY(100, 200, 900, 12, true), 0);
  const above = calculateSectionParallaxY(-200, 100, 900, 12, false);
  const below = calculateSectionParallaxY(1100, 100, 900, 12, false);
  assert.ok(above > 0 && above <= 12);
  assert.ok(below < 0 && below >= -12);
});
