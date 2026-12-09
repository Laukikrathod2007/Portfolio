export interface LayerOffset {
  x: number;
  y: number;
}

export interface StreetParallaxOffsets {
  starsMoon: LayerOffset;
  clouds: LayerOffset;
  farHills: LayerOffset;
  ridesBalloons: LayerOffset;
  skyline: LayerOffset;
  midground: LayerOffset;
  foreground: LayerOffset;
}

export interface ScrollParallaxInput {
  scrollY: number;
  viewportHeight: number;
  elementTop?: number;
  reducedMotion?: boolean;
}

/**
 * Depth speed multipliers for each street layer (0 = static sky, 1 = foreground street).
 * Background buildings (skyline at 0.30x) move strictly slower than midground (0.62x)
 * and foreground elements (1.00x) to establish multi-plane depth during scroll.
 */
export const STREET_PARALLAX_FACTORS = {
  starsMoon: { x: 0.05, y: 0.08 },
  clouds: { x: 0.09, y: 0.12 },
  farHills: { x: 0.14, y: 0.16 },
  ridesBalloons: { x: 0.22, y: 0.24 },
  skyline: { x: 0.3, y: 0.34 },
  midground: { x: 0.62, y: 0.45 },
  foreground: { x: 1.0, y: 0 },
} as const;

export const MAX_SCROLL_SHIFT_X = 48;
export const MAX_SCROLL_SHIFT_Y = 12;

export const ZERO_STREET_PARALLAX: StreetParallaxOffsets = {
  starsMoon: { x: 0, y: 0 },
  clouds: { x: 0, y: 0 },
  farHills: { x: 0, y: 0 },
  ridesBalloons: { x: 0, y: 0 },
  skyline: { x: 0, y: 0 },
  midground: { x: 0, y: 0 },
  foreground: { x: 0, y: 0 },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes deterministic scroll-based parallax offsets for each street depth plane.
 * At scrollY = 0 all offsets are 0 so initial framing stays exact; as the user scrolls,
 * travel is smoothly bounded within MAX_SCROLL_SHIFT_X/Y so the walker remains framed.
 */
export function calculateStreetParallaxOffsets({
  scrollY,
  viewportHeight,
  elementTop,
  reducedMotion = false,
}: ScrollParallaxInput): StreetParallaxOffsets {
  if (reducedMotion || scrollY <= 0) {
    return ZERO_STREET_PARALLAX;
  }

  const effectiveSpan = Math.max(360, viewportHeight * 0.65);
  const rawProgress =
    elementTop !== undefined && viewportHeight > 0
      ? clamp(
          (scrollY / effectiveSpan) * 0.8 +
            clamp((viewportHeight * 0.55 - elementTop) / effectiveSpan, 0, 1) * 0.2,
          0,
          1
        )
      : clamp(scrollY / effectiveSpan, 0, 1);

  const baseX = rawProgress * MAX_SCROLL_SHIFT_X;
  const baseY = rawProgress * MAX_SCROLL_SHIFT_Y;

  return {
    starsMoon: {
      x: baseX * STREET_PARALLAX_FACTORS.starsMoon.x,
      y: baseY * STREET_PARALLAX_FACTORS.starsMoon.y,
    },
    clouds: {
      x: baseX * STREET_PARALLAX_FACTORS.clouds.x,
      y: baseY * STREET_PARALLAX_FACTORS.clouds.y,
    },
    farHills: {
      x: baseX * STREET_PARALLAX_FACTORS.farHills.x,
      y: baseY * STREET_PARALLAX_FACTORS.farHills.y,
    },
    ridesBalloons: {
      x: baseX * STREET_PARALLAX_FACTORS.ridesBalloons.x,
      y: baseY * STREET_PARALLAX_FACTORS.ridesBalloons.y,
    },
    skyline: {
      x: baseX * STREET_PARALLAX_FACTORS.skyline.x,
      y: baseY * STREET_PARALLAX_FACTORS.skyline.y,
    },
    midground: {
      x: baseX * STREET_PARALLAX_FACTORS.midground.x,
      y: baseY * STREET_PARALLAX_FACTORS.midground.y,
    },
    foreground: {
      x: baseX * STREET_PARALLAX_FACTORS.foreground.x,
      y: baseY * STREET_PARALLAX_FACTORS.foreground.y,
    },
  };
}

/**
 * Computes subtle vertical compositor parallax offset (px) for page sections relative
 * to viewport center, bounded by [-amplitudePx, +amplitudePx].
 */
export function calculateSectionParallaxY(
  elementTop: number,
  elementHeight: number,
  viewportHeight: number,
  amplitudePx = 10,
  reducedMotion = false
): number {
  if (reducedMotion || viewportHeight <= 0) return 0;
  const elementCenter = elementTop + elementHeight * 0.5;
  const viewportCenter = viewportHeight * 0.5;
  const normalized = clamp((viewportCenter - elementCenter) / (viewportHeight * 0.85), -1, 1);
  return normalized * amplitudePx;
}
