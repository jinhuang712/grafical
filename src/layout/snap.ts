// Rounding up to the steps of the picture's grid (src/theme/geometry.ts): node centres and edges stay on it.

/** The step every side, centre and track of the picture sits on, in px. */
export const GRID = 4;

/** How far past a multiple a value may lie and still round to it: room for float error, far below a pixel. */
const ON_STEP = 1e-9;

/** x rounded up to a multiple of step, a value a float error past a multiple staying on it. */
export function ceilTo(x: number, step: number): number {
  return Math.ceil(x / step - ON_STEP) * step;
}
