import type { ProjectItem } from '../content';

export interface LandmarkBlock {
  projectIndex: number;
  projectId: string;
  centerX: number;
  width: number;
  neighbourX: number;
}

export const STREET_LOOP_WIDTH = 1280;

/**
 * Generates evenly spaced landmark slots with generous breathing room along the street loop.
 */
export function buildStreetLandmarks(projects: ProjectItem[]): LandmarkBlock[] {
  const count = projects.length;
  const spacing = STREET_LOOP_WIDTH / count;
  return projects.map((project, idx) => {
    const centerX = idx * spacing + spacing * 0.48;
    return {
      projectIndex: idx,
      projectId: project.id,
      centerX,
      width: 118,
      neighbourX: centerX + 108,
    };
  });
}

/**
 * Wraps world X cleanly into [0, loopWidth).
 */
export function wrapWorldX(worldX: number, loopWidth = STREET_LOOP_WIDTH): number {
  return ((worldX % loopWidth) + loopWidth) % loopWidth;
}

/**
 * Returns the nearest landmark index to the walker's current wrapped world X.
 */
export function findNearestLandmarkIndex(
  walkerWorldX: number,
  landmarks: LandmarkBlock[],
  loopWidth = STREET_LOOP_WIDTH
): number {
  if (landmarks.length === 0) return 0;
  const wx = wrapWorldX(walkerWorldX, loopWidth);
  let bestIdx = 0;
  let bestDist = Infinity;

  for (const lm of landmarks) {
    const raw = Math.abs(wx - lm.centerX);
    const wrapped = Math.min(raw, loopWidth - raw);
    if (wrapped < bestDist) {
      bestDist = wrapped;
      bestIdx = lm.projectIndex;
    }
  }
  return bestIdx;
}

/**
 * Finds which landmark was clicked given a canvas X coordinate and camera scroll offset.
 */
export function hitTestLandmark(
  canvasX: number,
  cameraLeftWorldX: number,
  landmarks: LandmarkBlock[],
  loopWidth = STREET_LOOP_WIDTH
): number | null {
  const clickedWorldX = wrapWorldX(cameraLeftWorldX + canvasX, loopWidth);
  for (const lm of landmarks) {
    const raw = Math.abs(clickedWorldX - lm.centerX);
    const wrapped = Math.min(raw, loopWidth - raw);
    if (wrapped <= lm.width * 0.72) {
      return lm.projectIndex;
    }
  }
  return null;
}
