// The gap router (specs/decisions, "Our own gap router"): orthogonal routes through the gutters between
// layers and the gaps between neighbouring nodes, never through a node.
//
// It works in three passes, so that a change spreads to another channel only
// through edges that use both:
// 1. Path: each edge's sides, gutters and gaps depend on the placement and on the
//    edge itself. Only a full gap sends an edge to its next best gap.
// 2. Channels: each gap places its vertical tracks, each node side its ports and
//    each gutter its rows and labels, from the edges inside that channel and from
//    keys that come from the placement. The ports of a gutter's lower boundary keep
//    clear of the stubs on its upper boundary, and the upper ports of the gap
//    tracks below, so that two lines of a gutter never share an x.
// 3. Assembly: each route is built from its ports, gap tracks and rows.
//
// Everything here is across only, in x relative to the centre line. Gutter rows are
// counted here; their heights and every y come later, in assembly.
//
// For the target look: edges between neighbours run straight sideways
// (side.ts); every edge meets its node side at a port of its own, unless the side
// has more edges than room, where unlabelled edges of one kind that leave it share
// a trunk and those that arrive at it share a port (specs/decisions, "Edges meet any side"); a path that skips layers
// takes one corridor, an x that is free in every layer it passes; and no vertical
// edge passes a band's label or the label of a sideways edge.

import type { Edge } from "../../model/objects/edge.ts";
import type { PLayer, PNode } from "../place.ts";
import { chooseGaps } from "./choose.ts";
import { channels, gapsOf } from "./gaps.ts";
import { assignBundles, chooseUturnGutters, makePlan } from "./plan.ts";
import { centreEdges, placePorts, straightenPorts } from "./ports.ts";
import { chooseSideEntries, chooseSideExits } from "./sides.ts";
import { assignGapTracks } from "./tracks.ts";
import { needless, stated } from "./traits.ts";
import { type LabelBox, NO_EXTRA, type Plan, type RouteExtra, type Routing } from "./types.ts";
import { cmp } from "./util.ts";

export function routeAcross(
  layers: PLayer[],
  nodes: Map<string, PNode>,
  edges: Edge[],
  labels: Map<string, LabelBox>,
  pitch: number,
  extra: RouteExtra = NO_EXTRA,
): Routing {
  const gapsByLayer = layers.map((l) => gapsOf(l, extra));
  const sorted = [...edges].sort((a, b) => cmp(a.id, b.id));
  // The sides of each group border that runs through a gutter, from a layer above it to one below,
  // and of every column lane.
  const sides = layers.map((_, g) => [
    ...extra.boxes.filter((b) => b.top <= g && b.bottom > g).flatMap((b) => [b.x0, b.x1]),
    ...extra.laneSides,
  ]);
  const route = (below: ReadonlySet<string>) => {
    const plans: Plan[] = [];
    // An edge with a stated side keeps its own port.
    const alone = new Set([
      ...extra.alone,
      ...sorted.filter((e) => e.out !== undefined || e.in !== undefined).map((e) => e.id),
    ]);
    for (const edge of sorted) {
      const pl = makePlan(edge, nodes, labels, extra);
      if (pl !== undefined) plans.push(pl);
    }
    assignBundles(plans, alone);
    chooseGaps(plans, nodes, gapsByLayer, extra.forbidTop, extra.boxes, extra.bandEnds);
    assignGapTracks(plans, extra.boxes);
    chooseUturnGutters(plans, layers, extra.forbidTop, extra.closedAbove, below);
    chooseSideExits(plans, layers, extra.forbidTop, extra.noSideExit);
    chooseSideEntries(plans, layers, extra.forbidTop, extra.noSideExit);
    placePorts(plans, extra.forbidTop);
    straightenPorts(plans);
    centreEdges(plans, extra.forbidTop, extra.boxes);
    return { plans, ...channels(plans, layers, pitch, sides) };
  };
  // An edge between two nodes of a layer that takes the gutter above moves the ports of its
  // nodes and adds a run to that gutter. It goes back below, and everything is routed
  // again, while an edge in that gutter or at one of its nodes bends for nothing, or a
  // label in that gutter steps out of the crowd, that did not while every such edge ran
  // below (specs/decisions, "Who chose is punished").
  const below = new Set<string>();
  let r = route(below);
  const above = (ps: Plan[]) =>
    ps.filter((pl) => pl.kind === "uturn" && pl.srcSide === "top" && !stated(pl));
  if (above(r.plans).length > 0) {
    const all = new Set(
      sorted.filter((e) => nodes.get(e.from)?.layer === nodes.get(e.to)?.layer).map((e) => e.id),
    );
    const base = route(all);
    const bentBefore = new Set(base.plans.filter(needless).map((pl) => pl.edge.id));
    const blockedBefore = new Set(base.blocked.keys());
    for (;;) {
      const bent = r.plans.filter((pl) => needless(pl) && !bentBefore.has(pl.edge.id));
      const crowded = r.plans.flatMap((pl) =>
        r.blocked.has(pl.edge.id) && !blockedBefore.has(pl.edge.id)
          ? [pl.gutters[pl.labelAt] ?? -1]
          : [],
      );
      const back = above(r.plans).filter((pl) => {
        const g = pl.gutters[0] ?? -1;
        return (
          crowded.includes(g) ||
          bent.some((o) => o.gutters[0] === g || [o.u, o.v].some((n) => n === pl.u || n === pl.v))
        );
      });
      if (back.length === 0) break;
      for (const pl of back) below.add(pl.edge.id);
      r = route(below);
    }
  }
  const { plans, gutters, rows, blocked } = r;

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  const see = (x: number) => {
    if (!Number.isFinite(x)) return;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
  };
  for (const vs of gutters) {
    for (const v of vs) {
      see(v.lo);
      see(v.hi);
      if (v.label !== undefined) {
        see(v.label.x0);
        see(v.label.x0 + v.label.w);
      }
    }
  }
  return { plans, gutters, rows, blocked, minX, maxX };
}

export type { AssembledLabel } from "./assemble.ts";
export { assemble, round2, simplify } from "./assemble.ts";
export type { LabelBox, LabelForm, Visit, VisitLabel } from "./types.ts";
