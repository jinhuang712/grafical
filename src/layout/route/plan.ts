// The path of every edge before any choice (specs/routing.md): its kind, its sides, its gutters and where its
// waypoints would lie.

import type { Edge } from "../../objects/edges/edge.ts";
import { centreX, type PNode } from "../place/across.ts";
import { sideways } from "./traits.ts";
import type { LabelBox, Plan, RouteExtra, Side } from "./types.ts";

// Pass 1: paths -------------------------------------------------------------

/** What every plan holds before its kind sets its sides, gutters and waypoints. */
type Base = Omit<Plan, "kind" | "srcSide" | "dstSide" | "gutters" | "ideal">;

/** A plan's fields that do not depend on its kind, with nothing chosen yet. */
function baseOf(
  edge: Edge,
  ends: { u: PNode; v: PNode },
  labels: Map<string, LabelBox>,
  extra: RouteExtra,
): Base {
  const side = extra.sideways.get(edge.id);
  // A sideways edge carries its label in its layer, not in a gutter.
  const label = side === undefined ? labels.get(edge.id) : undefined;
  const box = labels.get(edge.id);
  const x0 = extra.sideLabelX.get(edge.id);
  const sideLabel =
    side?.label !== undefined && box !== undefined && x0 !== undefined
      ? { x0, w: box.w, h: box.h }
      : undefined;
  return {
    edge,
    ...ends,
    between: [],
    gaps: [],
    srcPort: 0,
    dstPort: 0,
    gapX: [],
    visits: [],
    label,
    labelAt: -1,
    bundle: undefined,
    fanIn: undefined,
    side,
    sideLabel,
    turn: undefined,
    turnIn: undefined,
  };
}

/** A top side needs a gutter above its layer, open across its node. */
function topOpen(n: PNode, extra: RouteExtra): boolean {
  if (n.layer === 0) return false;
  return !(extra.closedAbove.get(n.layer) ?? []).some(([lo, hi]) => lo < n.x + n.w && hi > n.x);
}

/** The plan of an edge of a layer stated out of a top or bottom and into the other: it passes through its layer. */
function throughPlan(
  base: Base,
  ends: { out: Side; into: Side },
  extra: RouteExtra,
): Plan | undefined {
  const { u, v } = base;
  const fromTop = ends.out === "top";
  if (!topOpen(fromTop ? u : v, extra)) return undefined;
  return {
    ...base,
    kind: fromTop ? "down" : "up",
    srcSide: ends.out,
    dstSide: ends.into,
    gutters: fromTop ? [u.layer - 1, u.layer] : [u.layer, u.layer - 1],
    between: [u.layer],
    ideal: [centreX(u), centreX(u), centreX(v)],
  };
}

/** The plan of an edge straight across to a neighbour, out of the side that faces it. */
function neighbourPlan(base: Base): Plan {
  const { u, v } = base;
  const right = u.order < v.order;
  return {
    ...base,
    kind: "neighbour",
    srcSide: right ? "right" : "left",
    dstSide: right ? "left" : "right",
    gutters: [],
    ideal: [centreX(u), centreX(v)],
  };
}

/**
 * The plan of an edge between two nodes of one layer: through the layer when it is stated
 * out of one side and into the other, straight across to a neighbour, or else round
 * through the gutter below.
 */
function layerPlan(base: Base, extra: RouteExtra): Plan | undefined {
  const { out, in: into } = base.edge;
  const through = out !== into && !sideways(out) && !sideways(into);
  if (base.side === undefined && through && out !== undefined && into !== undefined) {
    return throughPlan(base, { out, into }, extra);
  }
  if (base.side !== undefined) return neighbourPlan(base);
  const { u, v } = base;
  return {
    ...base,
    kind: "uturn",
    srcSide: "bottom",
    dstSide: "bottom",
    gutters: [u.layer],
    ideal: [centreX(u), centreX(v)],
  };
}

/** How an edge between two layers runs: down or up, and whether it goes round its own node at either end. */
interface Way {
  down: boolean;
  leavesAway: boolean;
  entersPast: boolean;
}

/** The gutters an edge between two layers passes, and the layers between them, in path order. */
function pathOf(u: PNode, v: PNode, way: Way): { gutters: number[]; between: number[] } {
  const gutters: number[] = [];
  const between: number[] = [];
  if (way.leavesAway) {
    gutters.push(way.down ? u.layer - 1 : u.layer);
    between.push(u.layer);
  }
  if (way.down) {
    for (let g = u.layer; g < v.layer; g++) gutters.push(g);
    for (let m = u.layer + 1; m < v.layer; m++) between.push(m);
  } else {
    for (let g = u.layer - 1; g >= v.layer; g--) gutters.push(g);
    for (let m = u.layer - 1; m > v.layer; m--) between.push(m);
  }
  if (way.entersPast) {
    between.push(v.layer);
    gutters.push(way.down ? v.layer : v.layer - 1);
  }
  return { gutters, between };
}

/**
 * The plan of an edge between two layers. An edge stated to leave away from its other
 * end, or to enter past it, goes round its own node first or last: through the gutter on
 * that side and through its own layer.
 */
function crossPlan(base: Base, extra: RouteExtra): Plan {
  const { edge, u, v } = base;
  const down = u.layer < v.layer;
  const way: Way = {
    down,
    leavesAway: down ? edge.out === "top" && topOpen(u, extra) : edge.out === "bottom",
    entersPast: down ? edge.in === "bottom" : edge.in === "top" && topOpen(v, extra),
  };
  const ideal = [
    centreX(u),
    ...(way.leavesAway ? [centreX(u)] : []),
    ...(way.entersPast ? [centreX(v)] : []),
    centreX(v),
  ];
  return {
    ...base,
    ...pathOf(u, v, way),
    kind: down ? "down" : "up",
    // Out of the side that faces the other end, unless it leaves away from it.
    srcSide: down === way.leavesAway ? "top" : "bottom",
    dstSide: down === way.entersPast ? "bottom" : "top",
    ideal,
  };
}

/** The path of an edge before any choice: its kind, its sides, its gutters and where its waypoints would lie. */
export function makePlan(
  edge: Edge,
  nodes: Map<string, PNode>,
  labels: Map<string, LabelBox>,
  extra: RouteExtra,
): Plan | undefined {
  const u = nodes.get(edge.from);
  const v = nodes.get(edge.to);
  if (u === undefined || v === undefined) return undefined;
  const base = baseOf(edge, { u, v }, labels, extra);
  return u.layer === v.layer ? layerPlan(base, extra) : crossPlan(base, extra);
}
