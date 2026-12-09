import { GRID } from "../../core/geometry.ts";
import { EPS } from "./types.ts";

/** count points spread evenly over [lo, hi], or its middle for one point. */
export function evenly(count: number, lo: number, hi: number): number[] {
  if (count === 1) return [(lo + hi) / 2];
  return Array.from({ length: count }, (_, i) => lo + ((hi - lo) * i) / (count - 1));
}

/** Where points may sit: inside [lo, hi], each at least `pitch` after the one before, on the grid shifted by `offset`. */
export interface GridRow {
  lo: number;
  hi: number;
  pitch: number;
  offset?: number;
}

/** What each point wants: its x, and how much a move away from it costs. */
export interface Wants {
  want: number[];
  weights: number[];
}

/** The grid points of a row: the x of point j, how many there are, and the least step in points between two positions. */
interface Grid {
  at: (j: number) => number;
  size: number;
  stride: number;
}

function gridOf(row: GridRow): Grid {
  const offset = row.offset ?? 0;
  const g0 = Math.ceil((row.lo - offset) / GRID - EPS);
  const g1 = Math.floor((row.hi - offset) / GRID + EPS);
  return {
    at: (j) => (g0 + j) * GRID + offset,
    size: g1 - g0 + 1,
    stride: Math.max(1, Math.ceil(row.pitch / GRID - EPS)),
  };
}

/** The least cost of each grid point for one position, and the point the position before it took for that cost. */
interface Step {
  cost: Float64Array;
  arg: Int32Array;
}

/**
 * The next step of the search: for each grid point j, the least cost of positions 0..i
 * with position i at j, from the costs of positions 0..i-1 in `prev`. `cost(j)` is what
 * position i pays at j, or undefined where it may not sit.
 */
function nextStep(
  i: number,
  prev: Float64Array,
  grid: Grid,
  cost: (j: number) => number | undefined,
): Step {
  const out: Step = {
    cost: new Float64Array(grid.size).fill(Number.POSITIVE_INFINITY),
    arg: new Int32Array(grid.size).fill(-1),
  };
  let best = i === 0 ? 0 : Number.POSITIVE_INFINITY;
  let bestJ = -1;
  for (let j = 0; j < grid.size; j++) {
    const jp = j - grid.stride;
    const pv = jp >= 0 ? (prev[jp] ?? Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY;
    if (i > 0 && pv < best) {
      best = pv;
      bestJ = jp;
    }
    if (best === Number.POSITIVE_INFINITY) continue;
    const c = cost(j);
    if (c === undefined) continue;
    out.cost[j] = best + c;
    out.arg[j] = bestJ;
  }
  return out;
}

/** The positions of the cheapest way through the steps, from the last back to the first. */
function walkBack(last: Float64Array, back: Int32Array[], grid: Grid): number[] | undefined {
  let bj = -1;
  let bv = Number.POSITIVE_INFINITY;
  for (let j = 0; j < grid.size; j++) {
    const v = last[j] ?? Number.POSITIVE_INFINITY;
    if (v < bv) {
      bv = v;
      bj = j;
    }
  }
  if (bj < 0) return undefined;
  const out: number[] = new Array(back.length).fill(0);
  for (let i = back.length - 1; i >= 0; i--) {
    out[i] = grid.at(bj);
    bj = back[i]?.[bj] ?? -1;
  }
  return out;
}

/**
 * Positions on the grid of `row`, in the given order, each where `ok` allows it, as close
 * as possible to what they want in weighted squares. Undefined when they do not fit.
 */
export function onGrid(
  wants: Wants,
  row: GridRow,
  ok: (i: number, x: number) => boolean,
): number[] | undefined {
  const n = wants.want.length;
  if (n === 0) return [];
  const grid = gridOf(row);
  if (grid.size <= 0 || (n - 1) * grid.stride > grid.size - 1) return undefined;
  let prev: Float64Array = new Float64Array(grid.size);
  const back: Int32Array[] = [];
  for (let i = 0; i < n; i++) {
    const w = wants.weights[i] ?? 1;
    const d = wants.want[i] ?? 0;
    const cost = (j: number) => {
      const x = grid.at(j);
      return ok(i, x) ? w * (x - d) * (x - d) : undefined;
    };
    const step = nextStep(i, prev, grid, cost);
    back.push(step.arg);
    prev = step.cost;
  }
  return walkBack(prev, back, grid);
}
