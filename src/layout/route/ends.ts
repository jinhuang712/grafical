// Edges that end at a container (specs/decisions, "Edges that end at containers"). The router knows only nodes, so
// each container end is routed to a node of the container that faces the other
// end, and the route is then cut where it meets the container's box. A group is
// met at its top or bottom when the other end lies above or below all its layers,
// and at its side when the two share a layer: then the facing node is the member
// beside the other end. A layer, drawn as a band, is met at its top or bottom. A layer
// with a look is drawn as a band too, though no edge ends at it.
// A lane (specs/decisions, "Lanes run one way") is met like a group: at its border across layers, or at its side.

import type { Point, Rect } from "../../core/geometry.ts";
import { isBar } from "../../objects/bars.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { Edge } from "../../objects/edges/edge.ts";
import { type Meeting, meeting } from "../../objects/meeting.ts";
import { type EndKind, endKind, endLayers, endNodes } from "../../objects/members.ts";
import { nodesIn } from "../../objects/places.ts";
import { centreX, type PNode } from "../place/across.ts";

export interface ContainerEnd {
  /** The group, layer or lane id. */
  id: string;
  kind: "group" | "layer" | "lane";
  /** The layer whose nodes face the other end, and may stand in for the container. */
  layer: number;
  /** Whether the other end lies across layers, or beside in a shared layer. */
  across: boolean;
}

export interface EndPlan {
  /** The diagram's edges, with each container end replaced by its stand-in node. */
  edges: Edge[];
  /** Container ends by edge id. */
  ends: Map<string, { from?: ContainerEnd; to?: ContainerEnd }>;
  /** The layers drawn as bands: those an edge ends at, and those with a look (specs/decisions, "Layers unseen, groups as systems"). */
  bands: Set<string>;
  /** The bands with no node: each is drawn as one bar, and its ends stand in until placement. */
  bars: Set<string>;
}

/** How near, in px, two coordinates may lie and still count as one: float noise. */
const FLOAT_NOISE = 1e-6;

/** The middle item, or the earlier of the two middle ones. */
function median<T>(xs: T[]): T | undefined {
  return xs[Math.floor((xs.length - 1) / 2)];
}

/** The facing layer's nodes of a container, in order. */
function facing(d: Diagram, end: ContainerEnd): string[] {
  const inside = new Set(endNodes(d, end.id));
  const layer = d.layers[end.layer];
  const nodes = layer === undefined ? [] : nodesIn(d, layer);
  return nodes.filter((n) => inside.has(n.id)).map((n) => n.id);
}

/** The container ends of one edge. */
type Ends = { from?: ContainerEnd; to?: ContainerEnd };

/** The node a container end stands in by: the member beside the other end, or the middle of the facing layer. */
function standIn(d: Diagram, end: ContainerEnd, meet: Meeting, side: "from" | "to"): string {
  if (meet.kind === "beside") return side === "from" ? meet.a : meet.b;
  return median(facing(d, end)) ?? end.id;
}

/** A container end: met beside in a shared layer, or across at its own layer that faces the other end. */
function containerEnd(
  id: string,
  kind: ContainerEnd["kind"],
  meet: Meeting,
  [own, other]: [[number, number], [number, number]],
): ContainerEnd {
  if (meet.kind === "beside") return { id, kind, layer: meet.layer, across: false };
  const below = own[0] > other[1];
  return { id, kind, layer: below ? own[0] : own[1], across: true };
}

/** Whether an end is a group, a layer or a lane. */
function isContainer(kind: EndKind | undefined): kind is ContainerEnd["kind"] {
  return kind === "group" || kind === "layer" || kind === "lane";
}

/** An edge with each container end replaced by its stand-in, and its ends; undefined where it has none. */
function standIns(d: Diagram, e: Edge): { edge: Edge; plan: Ends } | undefined {
  const kinds = { from: endKind(d, e.from), to: endKind(d, e.to) };
  if (kinds.from === "node" && kinds.to === "node") return undefined;
  const meet = meeting(d, e.from, e.to);
  const rf = endLayers(d, e.from);
  const rt = endLayers(d, e.to);
  if (meet === undefined || rf === undefined || rt === undefined) return undefined;
  const edge: Edge = { ...e };
  const plan: Ends = {};
  for (const side of ["from", "to"] as const) {
    const kind = kinds[side];
    if (!isContainer(kind)) continue;
    const end = containerEnd(e[side], kind, meet, side === "from" ? [rf, rt] : [rt, rf]);
    edge[side] = standIn(d, end, meet, side);
    plan[side] = end;
  }
  return { edge, plan };
}

/**
 * Stand-ins for every container end, before placement: the middle node of the
 * facing layer, or for a side meeting the member beside the other end. Edges the
 * model refused never reach the layout, so every end here is valid (specs/decisions, "Edges that end at containers").
 */
export function planEnds(d: Diagram): EndPlan {
  const ends = new Map<string, Ends>();
  const bands = new Set<string>();
  const bars = new Set<string>();
  const edges = d.edges.map((e) => {
    const s = standIns(d, e);
    if (s === undefined) return e;
    for (const end of [s.plan.from, s.plan.to]) {
      if (end?.kind !== "layer") continue;
      bands.add(end.id);
      if (isBar(d, end.id)) bars.add(end.id);
    }
    ends.set(e.id, s.plan);
    return s.edge;
  });
  for (const l of d.layers) {
    if (l.look === undefined) continue;
    bands.add(l.id);
    if (nodesIn(d, l).length === 0) bars.add(l.id);
  }
  return { edges, ends, bands, bars };
}

/** The node of an end's facing layer nearest x; ties go to the first in order. */
function nearestFacing(
  d: Diagram,
  end: ContainerEnd,
  nodes: Map<string, PNode>,
  x: number,
): string | undefined {
  let best: string | undefined;
  let bestD = Number.POSITIVE_INFINITY;
  for (const id of facing(d, end)) {
    const n = nodes.get(id);
    if (n === undefined) continue;
    const dist = Math.abs(centreX(n) - x);
    if (dist < bestD - FLOAT_NOISE) {
      best = id;
      bestD = dist;
    }
  }
  return best;
}

/**
 * After placement, each end met across layers takes the node of its facing layer
 * nearest the other end, so that the edge can come straight. Ties go to the
 * first in order. Returns the edges for routing.
 */
export function refineEnds(d: Diagram, plan: EndPlan, nodes: Map<string, PNode>): Edge[] {
  return plan.edges.map((e) => {
    const p = plan.ends.get(e.id);
    if (p === undefined) return e;
    const out: Edge = { ...e };
    for (const side of ["from", "to"] as const) {
      const end = p[side];
      if (end === undefined || !end.across) continue;
      const other = nodes.get(side === "from" ? e.to : e.from);
      if (other === undefined) continue;
      const best = nearestFacing(d, end, nodes, centreX(other));
      if (best !== undefined) out[side] = best;
    }
    return out;
  });
}

const inside = (p: Point, r: Rect) =>
  p.x > r.x + FLOAT_NOISE &&
  p.x < r.x + r.w - FLOAT_NOISE &&
  p.y > r.y + FLOAT_NOISE &&
  p.y < r.y + r.h - FLOAT_NOISE;

/** Whether the orthogonal run a-b crosses into the box: through its inside, not along its border. */
function enters(a: Point, b: Point, box: Rect): boolean {
  if (a.x === b.x) {
    return (
      a.x > box.x &&
      a.x < box.x + box.w &&
      Math.min(a.y, b.y) < box.y + box.h &&
      Math.max(a.y, b.y) > box.y
    );
  }
  return (
    a.y > box.y &&
    a.y < box.y + box.h &&
    Math.min(a.x, b.x) < box.x + box.w &&
    Math.max(a.x, b.x) > box.x
  );
}

/** Where the run from a toward b meets the box's border. */
function borderHit(a: Point, b: Point, box: Rect): Point {
  if (a.x === b.x) return { x: a.x, y: b.y > a.y ? box.y : box.y + box.h };
  return { x: b.x > a.x ? box.x : box.x + box.w, y: a.y };
}

/**
 * The route cut where it first enters the node, walking from its start. The
 * route is orthogonal, so the cut is where one run crosses the node's border.
 */
function cutAtEntry(points: Point[], box: Rect): Point[] {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    if (inside(a, box)) return points.slice(0, i);
    if (enters(a, b, box)) return [...points.slice(0, i), borderHit(a, b, box)];
  }
  return points;
}

/** The route cut at the source's node (start) or the target's node (end). */
export function cutRoute(points: Point[], box: Rect, at: "start" | "end"): Point[] {
  if (at === "end") return cutAtEntry(points, box);
  return cutAtEntry([...points].reverse(), box).reverse();
}

/** The route, ending at the band, from its earliest stretch that heads into the band and may run straight on. */
function straightInto(
  points: Point[],
  band: Rect,
  clear: (a: Point, b: Point) => boolean,
): Point[] {
  const n = points.length - 1;
  const last = points[n] as Point;
  const before = points[n - 1];
  if (n < 2 || before === undefined || before.x !== last.x) return points;
  const dir = Math.sign(last.y - before.y);
  for (let k = 0; k < n - 1; k++) {
    const a = points[k] as Point;
    const b = points[k + 1] as Point;
    if (a.x !== b.x || Math.sign(b.y - a.y) !== dir) continue;
    if (a.x <= band.x || a.x >= band.x + band.w) continue;
    const end = { x: a.x, y: last.y };
    if (clear(a, end)) return [...points.slice(0, k + 1), end];
  }
  return points;
}

/**
 * An edge that meets a band across layers was routed to the band's box nearest its other
 * end, so it may turn toward that box before it meets the band. The band spans the
 * content, so the edge runs straight on into it from its earliest stretch that already
 * heads there, where that stretch is clear of every node, text and other edge.
 */
export function straightIntoBand(
  points: Point[],
  band: Rect,
  at: "start" | "end",
  clear: (a: Point, b: Point) => boolean,
): Point[] {
  if (at === "end") return straightInto(points, band, clear);
  return straightInto([...points].reverse(), band, clear).reverse();
}
