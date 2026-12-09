// The first clear place along a run: the one search every seeker of a place on a line makes, a label on a band's
// head, on a bar, beside or across a wall, in a group's head, on its edge's run, a badge on its edge. The seeker gives
// the run, the order it tries the places in, and its own test; the places are the run's two ends and the points
// between of the 4 px grid every position of the layout keeps. Pure.

import { GRID } from "../../core/geometry.ts";
import { ROUNDING_SLACK } from "./snap.ts";

/** A run of places, from lo to hi: where along it a thing may start. */
export interface Run {
  lo: number;
  hi: number;
}

/**
 * The order a seeker tries a run's places in: from its low end up, from its high end down, or outward from a point
 * within it, the lower side first at an equal distance.
 */
export type Order = "up" | "down" | { near: number };

/** The places of a run, low to high: its two ends, and the points of the 4 px grid between them. */
function placesOf({ lo, hi }: Run): number[] {
  if (hi < lo - ROUNDING_SLACK) return [];
  const out = [lo];
  const first = Math.ceil(lo / GRID - ROUNDING_SLACK);
  const last = Math.floor(hi / GRID + ROUNDING_SLACK);
  for (let k = first; k <= last; k++) {
    const p = k * GRID;
    if (p - (out[out.length - 1] as number) > ROUNDING_SLACK) out.push(p);
  }
  if (hi - (out[out.length - 1] as number) > ROUNDING_SLACK) out.push(hi);
  return out;
}

/**
 * The places of a run in the seeker's order: its two ends and the points of the 4 px grid between, from one end, or
 * outward from the point, the nearer first and the lower at an equal distance.
 */
export function placesAlong(run: Run, order: Order): number[] {
  const places = placesOf(run);
  if (order === "up") return places;
  if (order === "down") return places.reverse();
  const gap = (p: number) => Math.abs(p - order.near);
  return places
    .map((p, k) => ({ p, k }))
    .sort((u, v) => gap(u.p) - gap(v.p) || u.k - v.k)
    .map((x) => x.p);
}

/** The first place of the run, in the seeker's order, that `take` accepts, as `take` gives it; undefined for none. */
export function firstAlong<T>(
  run: Run,
  order: Order,
  take: (p: number) => T | undefined,
): T | undefined {
  for (const p of placesAlong(run, order)) {
    const got = take(p);
    if (got !== undefined) return got;
  }
  return undefined;
}

/** The first place of the run, in the seeker's order, that is clear; undefined for none. */
export const firstClear = (run: Run, order: Order, clear: (p: number) => boolean) =>
  firstAlong(run, order, (p) => (clear(p) ? p : undefined));
