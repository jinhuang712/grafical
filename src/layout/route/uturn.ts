// Which gutter an edge between two nodes of one layer runs through, below the layer or above it
// (specs/routing.md), once the corridors are chosen.

import { portInset } from "../../shapes/index.ts";
import { centreX, type PLayer, type PNode } from "../place/across.ts";
import { inSpans, nearestFree } from "./spans.ts";
import type { Plan } from "./types.ts";

/** The edge must keep below its layer: stated so, sent back below, or sharing a port with others. */
function staysBelow(pl: Plan, below: ReadonlySet<string>): boolean {
  const want = pl.edge.out ?? pl.edge.in;
  if (pl.kind !== "uturn" || pl.u === pl.v || pl.u.layer === 0) return true;
  if (want === "bottom" || (below.has(pl.edge.id) && want !== "top")) return true;
  return pl.bundle !== undefined || pl.fanIn !== undefined;
}

/** A node whose top lies under a band's label has no port there. */
function topFree(n: PNode, labels: [number, number][]): boolean {
  const lo = n.x + portInset(n.w);
  const hi = n.x + n.w - portInset(n.w);
  return !inSpans(nearestFree(centreX(n), lo, hi, labels), labels);
}

/**
 * How many other edges meet the nodes strictly between the ends of a run along `span` on
 * their tops, and how many on their bottoms. An edge with both ends from one of the run's
 * ends to the other runs inside the run, and does not count.
 */
function sidesMet(plans: Plan[], pl: Plan, span: PNode[]): { tops: number; bottoms: number } {
  const inner = new Set(span.slice(1, -1));
  let tops = 0;
  let bottoms = 0;
  for (const o of plans) {
    if (o === pl || o.kind === "neighbour" || (span.includes(o.u) && span.includes(o.v))) continue;
    for (const [n, side] of [
      [o.u, o.srcSide],
      [o.v, o.dstSide],
    ] as const) {
      if (!inner.has(n)) continue;
      if (side === "top") tops++;
      else bottoms++;
    }
  }
  return { tops, bottoms };
}

/** The two ends of an edge along a layer, left one first, and the nodes from one to the other, both included. */
function spanOf(layers: PLayer[], pl: Plan): { a: PNode; b: PNode; span: PNode[] } {
  const { u, v } = pl;
  const layerNodes = layers[u.layer]?.nodes ?? [];
  const [a, b] = layerNodes.indexOf(u) < layerNodes.indexOf(v) ? [u, v] : [v, u];
  return { a, b, span: layerNodes.slice(layerNodes.indexOf(a), layerNodes.indexOf(b) + 1) };
}

/** Does a closed span of the gutter above lie over the run from a to b? */
function closedOver(ends: { a: PNode; b: PNode }, closed: [number, number][]): boolean {
  const { a, b } = ends;
  return closed.some(([lo, hi]) => lo < b.x + b.w && hi > a.x);
}

/** Whether the edge between two nodes of one layer takes the gutter above its layer. */
function goesAbove(pl: Plan, ctx: UturnContext): boolean {
  const { u, v } = pl;
  if (staysBelow(pl, ctx.below)) return false;
  const labels = ctx.forbidTop.get(u.layer) ?? [];
  if (!topFree(u, labels) || !topFree(v, labels)) return false;
  const ends = spanOf(ctx.layers, pl);
  const { tops, bottoms } = sidesMet(ctx.plans, pl, ends.span);
  if (tops >= bottoms && (pl.edge.out ?? pl.edge.in) !== "top") return false;
  return !closedOver(ends, ctx.closedAbove.get(u.layer) ?? []);
}

/** What the choice of every u-turn's gutter reads. */
interface UturnContext {
  plans: Plan[];
  layers: PLayer[];
  forbidTop: Map<number, [number, number][]>;
  closedAbove: Map<number, [number, number][]>;
  below: ReadonlySet<string>;
}

/**
 * An edge between two nodes of one layer runs through the gutter below the layer, unless
 * fewer other edges meet the nodes between its ends on their tops than on their
 * bottoms: each of those edges crosses its run, so it then takes the gutter above. A
 * tie keeps it below. An edge of the layer with both ends from one of its ends to the
 * other is not counted: it runs inside the run, in either gutter. Its ports keep clear
 * of the band labels at the top of the layer, as every top port does, so an edge with an
 * end wholly under one stays below, as does an edge whose ends span a wall or a lane's
 * border in the gutter above, and an edge that shares a port with others. It chooses
 * once the corridors are chosen, which count it below its layer, so that where it runs
 * moves no other edge's corridor. Edges choose in id order, each counting the sides the
 * edges before it chose.
 */
export function chooseUturnGutters(
  plans: Plan[],
  layers: PLayer[],
  forbidTop: Map<number, [number, number][]>,
  closedAbove: Map<number, [number, number][]>,
  below: ReadonlySet<string>,
): void {
  const ctx: UturnContext = { plans, layers, forbidTop, closedAbove, below };
  for (const pl of plans) {
    if (!goesAbove(pl, ctx)) continue;
    pl.srcSide = "top";
    pl.dstSide = "top";
    pl.gutters = [pl.u.layer - 1];
  }
}
