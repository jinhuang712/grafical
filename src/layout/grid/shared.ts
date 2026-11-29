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
