// What a side exit and a side entry share (specs/routing.md): the open space beside a node's side, and the
// order that lets the edges a wall across would cut take a side first.

import { ROUTE } from "../base/sizes.ts";
import type { PLayer, PNode } from "../place/across.ts";
import { type Shut, wallSpans } from "./spans.ts";
import { stated } from "./traits.ts";
import { besideOf, type GapRuns } from "./turns.ts";
import type { Plan, Side, WallRoom } from "./types.ts";

/** What every side exit and every side entry is chosen against. */
export interface SideContext {
  plans: Plan[];
  layers: PLayer[];
  shut: Shut;
  forbidThrough: Map<number, [number, number][]>;
  walls: WallRoom[];
  taken: Set<string>;
  /** The runs of the side exits, by gap. */
  gapRuns: GapRuns;
}

/** The open space beside a node's left or right side, a corridor's pad clear of it and of its neighbour. */
export const besideSide = (layers: PLayer[], n: PNode, side: Side) =>
  besideOf(layers, n, { side, pad: ROUTE.corridorPad });

/**
 * Whether pl's source (or its target) lies by a wall across in the gutter it leaves into (or arrives from) that does
 * not let it through: its top or bottom there would cross the wall.
 */
function walledIn(pl: Plan, walls: WallRoom[], end: "source" | "target"): boolean {
  const n = end === "source" ? pl.u : pl.v;
  const g = end === "source" ? pl.gutters.slice(0, 1) : pl.gutters.slice(-1);
  return wallSpans(walls, pl, g).some(([a, b]) => a < n.x + n.w && b > n.x);
}

/** After the edges with a stated side, those that would cross a wall by that end's top or bottom take a side first. */
export function wallsFirst(plans: Plan[], walls: WallRoom[], end: "source" | "target"): Plan[] {
  const first = (pl: Plan) => !stated(pl) && walledIn(pl, walls, end);
  return [
    ...plans.filter((pl) => stated(pl)),
    ...plans.filter(first),
    ...plans.filter((pl) => !stated(pl) && !first(pl)),
  ];
}
