/**
 * The keys of one layer's cells lie this far apart: twice the widest offset a class may
 * hold, so that a layer's keys never meet the next layer's.
 */
const CELL_LAYER_STRIDE = 8192;
/** The key of offset 0 within a layer: offsets stay well inside ±4096 of it. */
const CELL_ORIGIN = 4096;

/**
 * A cell of a class: a layer, and an offset from the class's column. Offsets stay well
 * inside ±4096, so the key of a cell one column right is the key plus one.
 */
export const cellKey = (r: number, o: number): number => r * CELL_LAYER_STRIDE + o + CELL_ORIGIN;
/** The layer of a cell's key. */
export const cellRow = (key: number): number => Math.floor(key / CELL_LAYER_STRIDE);
/** The offset from its class's column of a cell's key. */
export const cellOff = (key: number): number => (key % CELL_LAYER_STRIDE) - CELL_ORIGIN;

/** An edge that may join its two ends into one column, and how good the join is. */
export interface Cand {
  u: number;
  v: number;
  score: number;
  key: string;
}

/** What a stated edge adds to a join's score, past any score it could earn. */
export const FIRST = 1000;

/** Orders two strings by code unit, as a sort's compare function. */
export function cmp(a: string, b: string): number {
  if (a < b) return -1;
  return a > b ? 1 : 0;
}

/** Extra columns a join may add beyond the widest layer. */
export const SLACK = 0;
