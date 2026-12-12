/**
 * Proportions of the procedural bracelet (world units ≈ cm). Tuned in /lab.
 * Model space: the wrist runs along X; the strap is an ellipse in the YZ plane;
 * the screen faces +Z (towards the camera in the board view).
 */
export type Dims = {
  /** Strap ellipse half-axes: A across the wrist (Y), B through it (Z). Child wrist size. */
  A: number;
  B: number;
  /** Strap band width (along the wrist) and thickness — flattened ~4:1. */
  strapW: number;
  strapT: number;
  bodyW: number;
  bodyH: number;
  bodyD: number;
  screenW: number;
  screenH: number;
  screenR: number;
};

export const DEFAULT_DIMS: Dims = {
  A: 2.45,
  B: 1.75,
  strapW: 1.7,
  strapT: 0.34,
  bodyW: 2.5,
  bodyH: 2.9,
  bodyD: 0.72,
  screenW: 2.0,
  screenH: 2.4,
  screenR: 0.42,
};

/** z of the body's front face (the screen sits just in front of it). */
export const bodyFrontZ = (d: Dims) => d.B + d.strapT / 2 - 0.12 + d.bodyD;
export const bodyCenterZ = (d: Dims) => d.B + d.strapT / 2 - 0.12 + d.bodyD / 2;
export const screenZ = (d: Dims) => bodyFrontZ(d) + 0.014;

/** Direction (and distance at exploded = 1) each part travels when the model comes apart. */
export const EXPLODE: Record<string, [number, number, number]> = {
  screen: [0, 0, 2.7],
  led_ring: [0, 0, 2.05],
  body: [0, 0, 1.25],
  motor: [-2.3, 1.0, 0.65],
  battery: [0, -2.1, 0.65],
  chip: [2.3, 1.0, 0.65],
  strap: [0, 0, -1.3],
  accent: [0, 0, -1.3],
  clasp: [0, 0, -2.5],
};

/** Resting centre of each part (before exploding) — used for hotspot labels. */
export function partHome(part: string, d: Dims): [number, number, number] {
  const cz = bodyCenterZ(d);
  switch (part) {
    case 'screen':
      return [0, 0, screenZ(d)];
    case 'led_ring':
      return [d.screenW / 2 + 0.05, d.screenH / 2 + 0.05, screenZ(d) - 0.006];
    case 'body':
      return [0, 0, cz];
    case 'motor':
      return [-0.55, 0.55, cz];
    case 'battery':
      return [0, -0.45, cz - 0.05];
    case 'chip':
      return [0.6, 0.55, cz + 0.1];
    case 'strap':
      return [0, -d.A, 0];
    case 'clasp':
      return [0, 0, -(d.B + d.strapT / 2 + 0.16)];
    default:
      return [0, 0, 0];
  }
}
