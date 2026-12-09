import type { El } from './roster';

/* Real 3D models for the flight. Drop an optimised .glb into public/models/
   with the name below and it replaces the code-drawn bird (or rider) on the
   next load. Missing files are fine: the drawn version stays.

   Make files light first:  node scripts/models.mjs
   (raw files from a generator are often 300k–500k triangles; aim for ~40k). */

export interface ModelCfg {
  url: string;
  /** Size to fit the model to, in scene units. Birds: wingspan. Rider: height. */
  size: number;
  fitBy: 'x' | 'y';
  /** Turn the model so it faces where it flies. Generators usually face +Z (toward you): use Math.PI. */
  rotY: number;
  /** Tilt nose-down / nose-up, in radians, if the model was made standing up. */
  rotX?: number;
  /** Shift after fitting, in scene units. */
  offset?: [number, number, number];
  /** Animation clip to loop, by name (case-insensitive substring). Defaults to the first clip. */
  clip?: string;
}

export const MODELS: Record<El | 'rider', ModelCfg> = {
  ice: { url: '/models/ice.glb', size: 10.5, fitBy: 'x', rotY: Math.PI, offset: [0, 0.2, 0], clip: 'fly' },
  fire: { url: '/models/fire.glb', size: 10.5, fitBy: 'x', rotY: Math.PI, offset: [0, 0.2, 0], clip: 'fly' },
  thunder: { url: '/models/thunder.glb', size: 10.5, fitBy: 'x', rotY: Math.PI, offset: [0, 0.2, 0], clip: 'fly' },
  // sits on the middle bird's back
  // rider.glb is built by scripts/blender/rider.py: its feet hang ~0.8 below the seat, so it sits lower
  rider: { url: '/models/rider.glb', size: 1.5, fitBy: 'y', rotY: Math.PI, offset: [0, -0.3, -0.35], clip: 'ride' },
};

/** Above this many triangles per model the flight will stutter on laptops. */
export const TRIANGLE_BUDGET = 60_000;
