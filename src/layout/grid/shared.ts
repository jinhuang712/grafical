/**
 * A cell of a class: a layer, and an offset from the class's column. Offsets stay well
 * inside ±4096, so the key of a cell one column right is the key plus one.
 */
export const cellKey = (r: number, o: number): number => r * 8192 + o + 4096;
export const cellRow = (key: number): number => Math.floor(key / 8192);
export const cellOff = (key: number): number => (key % 8192) - 4096;

export interface Cand {
  u: number;
  v: number;
  score: number;
  key: string;
}

/** What a stated edge adds to a join's score, past any score it could earn. */
export const FIRST = 1000;

export function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Extra columns a join may add beyond the widest layer. */
export const SLACK = 0;
