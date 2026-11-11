import type { Edge } from "../../model/objects/edge.ts";
import { ROUTE } from "../../theme/geometry.ts";
import { edgeStyle } from "../../theme/paint.ts";
import { portInset } from "../../theme/shapes/index.ts";
import { centreX, type PLayer, type PNode } from "../place.ts";
import { nearestFree } from "./assign.ts";
import { inSpans } from "./gaps.ts";
import { EPS, type LabelBox, type Plan, type RouteExtra, type Side } from "./types.ts";
import { cmp } from "./util.ts";

// Pass 1: paths -------------------------------------------------------------

export function makePlan(
  edge: Edge,
  nodes: Map<string, PNode>,
  labels: Map<string, LabelBox>,
  extra: RouteExtra,
): Plan | undefined {
  const u = nodes.get(edge.from);
  const v = nodes.get(edge.to);
  if (u === undefined || v === undefined) return undefined;
  const side = extra.sideways.get(edge.id);
  // A sideways edge carries its label in its layer, not in a gutter.
  const label = side === undefined ? labels.get(edge.id) : undefined;
  const box = labels.get(edge.id);
  const x0 = extra.sideLabelX.get(edge.id);
  const sideLabel =
    side?.label !== undefined && box !== undefined && x0 !== undefined
      ? { x0, w: box.w, h: box.h }
      : undefined;
  const base = {
    edge,
    u,
    v,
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
  // A top side needs a gutter above its layer, open across its node.
  const topOpen = (n: PNode) =>
    n.layer > 0 &&
    !(extra.closedAbove.get(n.layer) ?? []).some(([lo, hi]) => lo < n.x + n.w && hi > n.x);
  if (u.layer === v.layer) {
    // An edge of a layer out of one side and into the other passes through its layer.
    const through = edge.out !== edge.in && !sideways(edge.out) && !sideways(edge.in);
    if (side === undefined && through && edge.out !== undefined && edge.in !== undefined) {
      if (!topOpen(edge.out === "top" ? u : v)) return undefined;
      const fromTop = edge.out === "top";
      return {
        ...base,
        kind: fromTop ? "down" : "up",
        srcSide: edge.out,
        dstSide: edge.in,
        gutters: fromTop ? [u.layer - 1, u.layer] : [u.layer, u.layer - 1],
        between: [u.layer],
        ideal: [centreX(u), centreX(u), centreX(v)],
      };
    }
    if (side !== undefined) {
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
    return {
      ...base,
      kind: "uturn",
      srcSide: "bottom",
      dstSide: "bottom",
      gutters: [u.layer],
      ideal: [centreX(u), centreX(v)],
    };
  }
  const down = u.layer < v.layer;
  const gutters: number[] = [];
  const between: number[] = [];
  // An edge stated to leave away from its other end, or to enter past it, goes round its
  // own node first or last: through the gutter on that side and through its own layer.
  const leavesAway = down ? edge.out === "top" && topOpen(u) : edge.out === "bottom";
  const entersPast = down ? edge.in === "bottom" : edge.in === "top" && topOpen(v);
  if (leavesAway) {
    gutters.push(down ? u.layer - 1 : u.layer);
    between.push(u.layer);
  }
  if (down) {
    for (let g = u.layer; g < v.layer; g++) gutters.push(g);
    for (let m = u.layer + 1; m < v.layer; m++) between.push(m);
  } else {
    for (let g = u.layer - 1; g >= v.layer; g--) gutters.push(g);
    for (let m = u.layer - 1; m > v.layer; m--) between.push(m);
  }
  if (entersPast) {
    between.push(v.layer);
    gutters.push(down ? v.layer : v.layer - 1);
  }
  const ideal = [
    centreX(u),
    ...(leavesAway ? [centreX(u)] : []),
    ...(entersPast ? [centreX(v)] : []),
    centreX(v),
  ];
  return {
    ...base,
    kind: down ? "down" : "up",
    srcSide: leavesAway ? (down ? "top" : "bottom") : down ? "bottom" : "top",
    dstSide: entersPast ? (down ? "bottom" : "top") : down ? "top" : "bottom",
    gutters,
    between,
    ideal,
  };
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
  for (const pl of plans) {
    const { u, v } = pl;
    const want = pl.edge.out ?? pl.edge.in;
    if (pl.kind !== "uturn" || u === v || u.layer === 0) continue;
    if (want === "bottom" || (below.has(pl.edge.id) && want !== "top")) continue;
    if (pl.bundle !== undefined || pl.fanIn !== undefined) continue;
    // A node whose top lies under a band's label has no port there.
    const labels = forbidTop.get(u.layer) ?? [];
    const lo = (n: PNode) => n.x + portInset(n.w);
    const hi = (n: PNode) => n.x + n.w - portInset(n.w);
    const open = (n: PNode) => !inSpans(nearestFree(centreX(n), lo(n), hi(n), labels), labels);
    if (!open(u) || !open(v)) continue;
    const layerNodes = layers[u.layer]?.nodes ?? [];
    const [a, b] = layerNodes.indexOf(u) < layerNodes.indexOf(v) ? [u, v] : [v, u];
    const span = layerNodes.slice(layerNodes.indexOf(a), layerNodes.indexOf(b) + 1);
    const inner = new Set(span.slice(1, -1));
    let tops = 0;
    let bottoms = 0;
    for (const o of plans) {
      // An edge with both ends from one of its ends to the other runs inside its run.
      if (o === pl || o.kind === "neighbour" || (span.includes(o.u) && span.includes(o.v)))
        continue;
      for (const [n, side] of [
        [o.u, o.srcSide],
        [o.v, o.dstSide],
      ] as const) {
        if (!inner.has(n)) continue;
        if (side === "top") tops++;
        else bottoms++;
      }
    }
    if (tops >= bottoms && want !== "top") continue;
    const closed = closedAbove.get(u.layer) ?? [];
    if (closed.some(([lo, hi]) => lo < b.x + b.w && hi > a.x)) continue;
    pl.srcSide = "top";
    pl.dstSide = "top";
    pl.gutters = [u.layer - 1];
  }
}

/** Does the edge turn straight into the port at its far end? */
export const direct = (pl: Plan) => pl.between.length === 0 && pl.away !== true;

/** Has the agent stated a side of this edge? */
export function stated(pl: Plan): boolean {
  return pl.edge.out !== undefined || pl.edge.in !== undefined;
}

/** Edges with a stated side choose before the others, in their own order. */
export function statedFirst(plans: Plan[]): Plan[] {
  return [...plans.filter(stated), ...plans.filter((pl) => !stated(pl))];
}

export const sideways = (s: Side | undefined) => s === "left" || s === "right";

/** A side exit turns once and enters a top or a bottom: only what the agent left open allows it. */
export function mayExit(pl: Plan): boolean {
  const out = pl.edge.out;
  return (out === undefined || sideways(out)) && !sideways(pl.edge.in);
}

/** A side entry leaves a top or a bottom: only what the agent left open allows it. */
export function mayEnter(pl: Plan): boolean {
  const into = pl.edge.in;
  return (into === undefined || sideways(into)) && !sideways(pl.edge.out);
}

/**
 * An edge between neighbouring layers, from the upper node's bottom into the lower node's
 * top through ports of its own, that bends although each port lies within the other
 * node's side: one x would have served both (specs/decisions, "Who chose is punished").
 */
export function needless(pl: Plan): boolean {
  if ((pl.kind !== "down" && pl.kind !== "up") || pl.between.length > 0) return false;
  if (pl.bundle !== undefined || pl.fanIn !== undefined) return false;
  if (pl.turn !== undefined || pl.turnIn !== undefined) return false;
  if (Math.abs(pl.srcPort - pl.dstPort) < EPS) return false;
  const inset = ROUTE.portMin / 2 + 2;
  const within = (x: number, n: PNode) => x >= n.x + inset - EPS && x <= n.x + n.w - inset + EPS;
  return within(pl.srcPort, pl.v) && within(pl.dstPort, pl.u);
}

/** How many ports a node's top or bottom side holds at the port pitch. */
function portsOn(n: PNode): number {
  return Math.floor((n.w - 2 * portInset(n.w)) / ROUTE.portPitch) + 1;
}

/**
 * Every edge meets its node side at a port of its own (specs/decisions, "Edges meet any side"), with two exceptions.
 * Unlabelled edges in one edge style that leave one side leave as a bundle, one port
 * and one trunk that splits near their targets: three or more of them from any
 * side (specs/decisions, "Fan-outs of three bundle"), two or more from a side with more edges than slots. Of the rest, a
 * fan-in of unlabelled edges in one style into such a crowded side arrives through
 * one port.
 */
export function assignBundles(plans: Plan[], alone: Set<string>): void {
  const load = new Map<string, number>();
  for (const pl of plans) {
    if (pl.kind === "neighbour") continue;
    for (const k of [`${pl.u.id}:${pl.srcSide}`, `${pl.v.id}:${pl.dstSide}`]) {
      load.set(k, (load.get(k) ?? 0) + 1);
    }
  }
  const roomy = (n: PNode, side: Side) => (load.get(`${n.id}:${side}`) ?? 0) <= portsOn(n);
  const collect = (key: (pl: Plan) => string, skip: (pl: Plan) => boolean) => {
    const groups = new Map<string, Plan[]>();
    for (const pl of plans) {
      if (pl.kind === "neighbour" || pl.label !== undefined || pl.u === pl.v || skip(pl)) continue;
      if (alone.has(pl.edge.id)) continue;
      const k = key(pl);
      const list = groups.get(k);
      if (list === undefined) groups.set(k, [pl]);
      else list.push(pl);
    }
    return [...groups.keys()]
      .sort(cmp)
      .map((k) => ({ id: k, members: groups.get(k) ?? [], port: 0 }))
      .filter((b) => b.members.length >= ROUTE.bundleMin);
  };
  // A two-way edge has an arrowhead at its start, so it never shares a trunk from there, and
  // a main-path edge shares one only with main-path edges, which are as thick (specs/decisions, "Edges meet any side").
  // Edges of one weight share a trunk (specs/decisions, "Edge weights").
  const look = (pl: Plan) => `${edgeStyle(pl.edge.kind)}:${pl.edge.weight ?? ""}`;
  for (const bundle of collect(
    (pl) => `${pl.u.id}:${pl.srcSide}:${look(pl)}`,
    (pl) => pl.edge.both === true,
  )) {
    const first = bundle.members[0] as Plan;
    if (bundle.members.length < ROUTE.fanOut && roomy(first.u, first.srcSide)) continue;
    for (const pl of bundle.members) pl.bundle = bundle;
  }
  for (const fan of collect(
    (pl) => `in ${pl.v.id}:${pl.dstSide}:${look(pl)}`,
    (pl) => pl.bundle !== undefined || roomy(pl.v, pl.dstSide),
  )) {
    for (const pl of fan.members) pl.fanIn = fan;
  }
}

/**
 * How many edges pl would cross if it passed its layers at x, counting only the
 * crossings that placement already makes certain (specs/decisions, "Who chose is punished"): an edge straight through
 * pl's first or last gutter where pl runs along it, an edge along a gutter that pl
 * passes straight through, and a sideways edge across a layer that pl passes.
 */
