// Lengths snapped to the grid the layout keeps: 4 px for every height and position, 8 px for a width, so that
// the centre of what it measures stays on the 4 px grid too. Pure.

/** What a length may lie past a step and still round down to it: float error, never a real pixel. */
export const ROUNDING_SLACK = 1e-9;
/** The grid, in px, that every position and height of the layout keeps. */
export const GRID = 4;
/** A width snaps to twice the grid, so that half of it, where its centre lies, stays on the grid. */
const WIDTH_STEP = 2 * GRID;

/** The length rounded up to a multiple of `step`. */
export const ceilTo = (x: number, step: number) => Math.ceil(x / step - ROUNDING_SLACK) * step;

/** The length rounded up to the 4 px grid. */
export const ceil4 = (x: number) => ceilTo(x, GRID);

/** The width rounded up to 8 px, so that its centre stays on the 4 px grid. */
export const ceil8 = (x: number) => ceilTo(x, WIDTH_STEP);

/** The position rounded to the nearest point of the 4 px grid. */
export const round4 = (x: number) => Math.round(x / GRID) * GRID;
