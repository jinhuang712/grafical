import type { Edge } from "../../objects/edge.ts";
import { builtInType } from "../../objects/type.ts";
import { portInset } from "../../shapes/index.ts";
import { lineOf } from "../../theme/paint.ts";
import { ROUTE } from "../base/sizes.ts";
import { centreX, type PLayer, type PNode } from "../place/across.ts";
import { inSpans, nearestFree } from "./spans.ts";
import { sideways } from "./traits.ts";
import type { LabelBox, Plan, RouteExtra, Side } from "./types.ts";
import { cmp } from "./util.ts";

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

/** How many ports a node's top or bottom side holds at the port pitch. */
function portsOn(n: PNode): number {
  return Math.floor((n.w - 2 * portInset(n.w)) / ROUTE.portPitch) + 1;
}

/** How many edges meet each node side, by `${node}:${side}`. */
function loadOf(plans: Plan[]): Map<string, number> {
  const load = new Map<string, number>();
  for (const pl of plans) {
    if (pl.kind === "neighbour") continue;
    for (const k of [`${pl.u.id}:${pl.srcSide}`, `${pl.v.id}:${pl.dstSide}`]) {
      load.set(k, (load.get(k) ?? 0) + 1);
    }
  }
  return load;
}

/** The edges that may share a port, grouped by `key`, in key order: groups of ROUTE.bundleMin or more. */
function groupsOf(
  plans: Plan[],
  alone: Set<string>,
  key: (pl: Plan) => string,
  skip: (pl: Plan) => boolean,
): { id: string; members: Plan[]; port: number }[] {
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
}

/**
 * Every edge meets its node side at a port of its own (specs/decisions, "Edges meet any side"), with two exceptions.
 * Unlabelled edges of one line that leave one side leave as a bundle, one port
 * and one trunk that splits near their targets: three or more of them from any
 * side (specs/decisions, "Fan-outs of three bundle"), two or more from a side with more edges than slots. Of the rest, a
 * fan-in of unlabelled edges of one line into such a crowded side arrives through
 * one port.
 */
export function assignBundles(
  plans: Plan[],
  alone: Set<string>,
  { paint, types }: Pick<RouteExtra, "paint" | "types">,
): void {
  const load = loadOf(plans);
  const roomy = (n: PNode, side: Side) => (load.get(`${n.id}:${side}`) ?? 0) <= portsOn(n);
  // A two-way edge has an arrowhead at its start, so it never shares a trunk from there, and
  // a main-path edge shares one only with main-path edges, which are as thick (specs/decisions, "Edges meet any side").
  // Edges of one weight share a trunk (specs/decisions, "Edge weights").
  const look = (pl: Plan) =>
    `${lineOf(paint, builtInType(types, pl.edge.type))}:${pl.edge.weight ?? ""}`;
  const fanOuts = groupsOf(
    plans,
    alone,
    (pl) => `${pl.u.id}:${pl.srcSide}:${look(pl)}`,
    (pl) => pl.edge.both === true,
  );
  for (const bundle of fanOuts) {
    const first = bundle.members[0] as Plan;
    if (bundle.members.length < ROUTE.fanOut && roomy(first.u, first.srcSide)) continue;
    for (const pl of bundle.members) pl.bundle = bundle;
  }
  // The fan-ins are gathered once the fan-outs are known: a member of a fan-out joins none.
  const fanIns = groupsOf(
    plans,
    alone,
    (pl) => `in ${pl.v.id}:${pl.dstSide}:${look(pl)}`,
    (pl) => pl.bundle !== undefined || roomy(pl.v, pl.dstSide),
  );
  for (const fan of fanIns) {
    for (const pl of fan.members) pl.fanIn = fan;
  }
}
