// The crossings that placement already makes certain for an edge passing its layers at one x (DECISIONS.md,
// "Who chose is punished"), which the choice of a path's corridor counts.

import { centreX } from "../place/across.ts";
import { EPS, type Plan } from "./types.ts";
import { clamp } from "./util.ts";

/** Is t strictly between a and b, in either order? */
function inside(t: number, a: number, b: number): boolean {
  return t > Math.min(a, b) + EPS && t < Math.max(a, b) - EPS;
}

/** Where pl would pass its layers, and the x of its two ends. */
interface Pass {
  pl: Plan;
  x: number;
  xs: number;
  xt: number;
}

/** Does pl, passing at x, cross a sideways edge o across a layer it passes? */
function crossesSideways(p: Pass, o: Plan): boolean {
  const [l, r] = o.u.x < o.v.x ? [o.u, o.v] : [o.v, o.u];
  return p.pl.between.includes(o.u.layer) && inside(p.x, l.x + l.w, r.x);
}

/**
 * Where o runs straight up or down through its gutter j, or undefined where it runs along
 * it. An edge between neighbouring layers that overlap runs straight.
 */
function straightIn(o: Plan, j: number): number | undefined {
  const a = o.ideal[j] ?? 0;
  const b = o.ideal[j + 1] ?? 0;
  const lo = Math.max(o.u.x, o.v.x);
  const hi = Math.min(o.u.x + o.u.w, o.v.x + o.v.w);
  if (o.between.length === 0 && o.u !== o.v && hi > lo) return clamp((a + b) / 2, lo, hi);
  return Math.abs(a - b) < EPS ? a : undefined;
}

/** Does pl, running along its first or last gutter g, cross a run straight through g at `up`? */
function crossesStraight(p: Pass, g: number, up: number | undefined): boolean {
  if (up === undefined) return false;
  const { pl, x } = p;
  if (g === pl.gutters[0] && inside(up, p.xs, x)) return true;
  return g === pl.gutters[pl.gutters.length - 1] && inside(up, x, p.xt);
}

/** Does pl, passing at x, cross o in o's gutter j for certain? */
function crossesIn(p: Pass, o: Plan, j: number): boolean {
  const { pl } = p;
  const g = o.gutters[j] ?? -1;
  const up = straightIn(o, j);
  if (crossesStraight(p, g, up)) return true;
  if (g === pl.gutters[0] || g === pl.gutters[pl.gutters.length - 1]) return false;
  if (!pl.gutters.includes(g)) return false;
  return up === undefined && inside(p.x, o.ideal[j] ?? 0, o.ideal[j + 1] ?? 0);
}

/**
 * How many edges pl would cross if it passed its layers at x, counting only the
 * crossings that placement already makes certain (DECISIONS.md, "Who chose is punished"): an edge straight through
 * pl's first or last gutter where pl runs along it, an edge along a gutter that pl
 * passes straight through, and a sideways edge across a layer that pl passes.
 */
export function certainCrossings(plans: Plan[], pl: Plan, x: number): number {
  const p: Pass = { pl, x, xs: centreX(pl.u), xt: centreX(pl.v) };
  let n = 0;
  for (const o of plans) {
    if (o === pl) continue;
    if (o.kind === "neighbour") {
      if (crossesSideways(p, o)) n++;
      continue;
    }
    // Only edges whose way through every gutter is known: placement's, or chosen.
    if (o.ideal.length !== o.gutters.length + 1) continue;
    o.gutters.forEach((_, j) => {
      if (crossesIn(p, o, j)) n++;
    });
  }
  return n;
}
