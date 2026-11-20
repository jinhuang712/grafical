// The top-to-bottom order of a gutter's runs (gutter.ts): the order that edges meeting at one x and labels' slots
// fix, the harm of one run lying above another, and an order with little harm within the fixed one.

import { ROUTE } from "../theme/geometry.ts";
import { inside } from "./gutter-boxes.ts";
import type { Visit, VisitLabel } from "./route/index.ts";

/** Two vertical edges closer than this would read as one. */
export const NEAR = 8;
/** What two edges on top of each other cost an order: more than any number of crossings. */
const HARD = 1000;
/** What an edge through a label costs an order. */
const LABEL_HIT = 4;
/** How many times single runs are moved in turn, at most, while that lowers the harm. */
const PASSES = 20;

/** The order the gutter fixes between its runs, by index: below[i] holds the runs that must lie below run i. */
export class FixedOrder {
  readonly below: Set<number>[];

  constructor(runs: number) {
    this.below = Array.from({ length: runs }, () => new Set<number>());
  }

  /** Whether the fixed order puts `to` below `from`, directly or through others. */
  reaches(from: number, to: number): boolean {
    const seen = new Set<number>([from]);
    const stack = [from];
    while (stack.length > 0) {
      const k = stack.pop() as number;
      if (k === to) return true;
      for (const j of this.below[k] ?? []) {
        if (!seen.has(j)) {
          seen.add(j);
          stack.push(j);
        }
      }
    }
    return false;
  }

  /** Adds every pair (above, below), or none if that would close a cycle. */
  fix(pairs: [number, number][]): boolean {
    const added: [number, number][] = [];
    for (const [a, b] of pairs) {
      if (a === b || this.below[a]?.has(b)) continue;
      if (this.reaches(b, a)) {
        for (const [x, y] of added) this.below[x]?.delete(y);
        return false;
      }
      this.below[a]?.add(b);
      added.push([a, b]);
    }
    return true;
  }

  /** For each run, every run the fixed order puts below it, with `extra` added, directly or through others. */
  closure(extra: readonly [number, number][]): Set<number>[] {
    const next = this.below.map((set) => [...set]);
    for (const [a, b] of extra) next[a]?.push(b);
    return next.map((_, from) => {
      const seen = new Set<number>();
      const stack = [from];
      while (stack.length > 0) {
        const k = stack.pop() as number;
        for (const j of next[k] ?? []) {
          if (!seen.has(j)) {
            seen.add(j);
            stack.push(j);
          }
        }
      }
      return seen;
    });
  }

  /** How many runs the fixed order puts directly above each run. */
  private incoming(): number[] {
    const incoming = this.below.map(() => 0);
    for (const set of this.below) for (const j of set) incoming[j] = (incoming[j] ?? 0) + 1;
    return incoming;
  }

  /** Every run in an order the fixed order allows, at each step the ready run that comes first in `preferred`. */
  sequence(preferred: number[]): number[] {
    const rank = new Map(preferred.map((k, p) => [k, p]));
    const incoming = this.incoming();
    const order: number[] = [];
    const ready = new Set<number>();
    incoming.forEach((c, k) => {
      if (c === 0) ready.add(k);
    });
    while (ready.size > 0) {
      const next = firstByRank(ready, rank);
      ready.delete(next);
      order.push(next);
      for (const j of this.below[next] ?? []) {
        incoming[j] = (incoming[j] ?? 0) - 1;
        if (incoming[j] === 0) ready.add(j);
      }
    }
    return order;
  }
}

/** The run of `ready` that comes first by `rank`, the first one met on a tie. */
function firstByRank(ready: Set<number>, rank: Map<number, number>): number {
  let next = -1;
  for (const k of ready) if (next < 0 || (rank.get(k) ?? 0) < (rank.get(next) ?? 0)) next = k;
  return next;
}

/** Crossings when run a lies above run b: b's top stubs through a's run, and a's bottom stubs through b's. */
function crossings(a: Visit, b: Visit): number {
  let c = 0;
  for (const s of b.stubs) if (s.top && inside(s.x, a.lo, a.hi)) c += 1;
  for (const s of a.stubs) if (!s.top && inside(s.x, b.lo, b.hi)) c += 1;
  return c;
}

/** What it costs when run a lies above run b and a's bottom stubs would run on top of b's top stubs. */
function overlaps(a: Visit, b: Visit): number {
  let c = 0;
  for (const s of a.stubs) {
    if (s.top) continue;
    for (const t of b.stubs) if (t.top && Math.abs(s.x - t.x) < NEAR) c += HARD;
  }
  return c;
}

/** The side a stub comes from: the gutter's top or its bottom. */
type From = "top" | "bottom";

/** Edges of `through` that cross the label of `of`, from the gutter's top or bottom. */
function labelHits(of: VisitLabel, through: Visit, from: From): number {
  const x0 = of.x0 - ROUTE.labelClear;
  const x1 = of.x0 + of.w + ROUTE.labelClear;
  const fromTop = from === "top";
  let c = 0;
  for (const s of through.stubs) if (s.top === fromTop && inside(s.x, x0, x1)) c += LABEL_HIT;
  return c;
}

/** Crossings and other harm when run a lies above run b, leaving out the label `without`. */
export function pairCost(a: Visit, b: Visit, without?: VisitLabel): number {
  let c = crossings(a, b) + overlaps(a, b);
  if (a.label !== undefined && a.label !== without) c += labelHits(a.label, b, "top");
  if (b.label !== undefined && b.label !== without) c += labelHits(b.label, a, "bottom");
  return c;
}

/** The place in `rest` where run e lies with the least harm, and the harm there and at `p`, where it lies now. */
function bestPlace(
  rest: number[],
  e: number,
  p: number,
  c: (i: number, k: number) => number,
): { at: number; harm: number; now: number } {
  let f = 0;
  for (const x of rest) f += c(e, x);
  let best = f;
  let bestQ = 0;
  let current = Number.NaN;
  for (let q = 0; q <= rest.length; q++) {
    if (q === p) current = f;
    if (f < best) {
      best = f;
      bestQ = q;
    }
    const x = rest[q];
    if (x !== undefined) f += c(x, e) - c(e, x);
  }
  return { at: bestQ, harm: best, now: current };
}

/**
 * A top-to-bottom order of runs with few crossings: start from how many runs each would rather lie above, then move
 * single runs while that lowers the total.
 */
export function orderRuns(cost: number[][]): number[] {
  const n = cost.length;
  const c = (i: number, k: number) => cost[i]?.[k] ?? 0;
  const scores = Array.from({ length: n }, (_, i) => {
    let s = 0;
    for (let k = 0; k < n; k++) if (k !== i) s += Math.sign(c(k, i) - c(i, k));
    return s;
  });
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => (scores[b] ?? 0) - (scores[a] ?? 0) || a - b,
  );
  for (let pass = 0; pass < PASSES; pass++) {
    let improved = false;
    for (let p = 0; p < n; p++) {
      const e = order[p];
      if (e === undefined) continue;
      const rest = order.filter((_, i) => i !== p);
      const place = bestPlace(rest, e, p, c);
      if (place.harm < place.now) {
        rest.splice(place.at, 0, e);
        order.splice(0, n, ...rest);
        improved = true;
      }
    }
    if (!improved) break;
  }
  return order;
}
