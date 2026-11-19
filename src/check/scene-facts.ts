// What the drawing's facts are read from in a scene: the box of each element an edge can end at, the span of each
// layer, the bundles and crossings of the edges, the sides, gaps and lengths of routes, the sides edges meet and the
// ports they share. Pure.

import type { Point, Rect, Scene, SceneEdge, SceneNode } from "../scene.ts";
import { type DrawnEdge, SIDES, type Side } from "./drawn.ts";

/** The span of a layer's nodes, or of a bar, top to bottom and left to right. */
export interface Span {
  y0: number;
  y1: number;
  x0: number;
  x1: number;
}

/** The side of a node an edge's end point lies on: the nearest one. */
export function sideOf(p: Point, r: Rect): Side {
  const gaps: Record<Side, number> = {
    top: Math.abs(p.y - r.y),
    bottom: Math.abs(p.y - (r.y + r.h)),
    left: Math.abs(p.x - r.x),
    right: Math.abs(p.x - (r.x + r.w)),
  };
  return SIDES.reduce((best, s) => (gaps[s] < gaps[best] ? s : best), "top" as Side);
}

/** The gap between two nodes across, plus the gap down: the shortest an edge between them can be. */
export function gapOf(a: Rect, b: Rect): number {
  const dx = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w));
  const dy = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h));
  return dx + dy;
}

/** Every element an edge can end at, with the node it is drawn in: nodes, groups, bands and lanes. */
export function rectsOf(scene: Scene): Map<string, Rect> {
  const rects = new Map<string, Rect>();
  for (const n of scene.nodes) rects.set(n.id, n.rect);
  for (const g of scene.groups ?? []) rects.set(g.id, g.rect);
  for (const b of scene.bands ?? []) rects.set(b.id, b.rect);
  for (const l of scene.lanes ?? []) rects.set(l.id, l.rect);
  return rects;
}

/** The span of each layer's nodes, and of each bar: a bar holds no node, and an edge that runs over it passes its layer. */
export function spansOf(scene: Scene): Map<string, Span> {
  const spans = new Map<string, Span>();
  for (const n of scene.nodes) {
    const s = spans.get(n.layer);
    const r = n.rect;
    if (s === undefined) spans.set(n.layer, { y0: r.y, y1: r.y + r.h, x0: r.x, x1: r.x + r.w });
    else {
      s.y0 = Math.min(s.y0, r.y);
      s.y1 = Math.max(s.y1, r.y + r.h);
      s.x0 = Math.min(s.x0, r.x);
      s.x1 = Math.max(s.x1, r.x + r.w);
    }
  }
  for (const b of scene.bands ?? []) {
    if (spans.has(b.id)) continue;
    const r = b.rect;
    spans.set(b.id, { y0: r.y, y1: r.y + r.h, x0: r.x, x1: r.x + r.w });
  }
  return spans;
}

/** For each edge, the edges it crosses, from the pairs that cross. */
export function crossedBy(pairs: [string, string][]): Map<string, string[]> {
  const crosses = new Map<string, string[]>();
  for (const [a, b] of pairs) {
    crosses.set(a, [...(crosses.get(a) ?? []), b]);
    crosses.set(b, [...(crosses.get(b) ?? []), a]);
  }
  return crosses;
}

/**
 * For each edge, the edges that share one of its ports: every edge meets its node at a port of its own, except the
 * edges of a bundle (specs/decisions, "Edges meet any side", "Fan-outs of three bundle").
 */
export function bundlesOf(edges: SceneEdge[]): Map<string, Set<string>> {
  const ends = (e: SceneEdge) => [
    `${e.from}@${e.points[0]?.x},${e.points[0]?.y}`,
    `${e.to}@${e.points.at(-1)?.x},${e.points.at(-1)?.y}`,
  ];
  const atPort = new Map<string, string[]>();
  for (const e of edges) {
    for (const k of ends(e)) atPort.set(k, [...(atPort.get(k) ?? []), e.id]);
  }
  const bundles = new Map<string, Set<string>>();
  for (const ids of atPort.values()) {
    for (const id of ids) {
      const set = bundles.get(id) ?? new Set();
      for (const o of ids) if (o !== id) set.add(o);
      bundles.set(id, set);
    }
  }
  return bundles;
}

/** The length of a route: the sum of its runs, each across plus down. */
export function routeLength(points: Point[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    length += Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  }
  return length;
}

/** True when the route has a vertical run through the span, strictly inside it across and down. */
export function runsThrough(points: Point[], s: Span): boolean {
  return points.some((p, k) => {
    const q = points[k + 1];
    if (q === undefined || p.x !== q.x) return false;
    return Math.min(p.y, q.y) < s.y1 && Math.max(p.y, q.y) > s.y0 && p.x > s.x0 && p.x < s.x1;
  });
}

/** For each element, how many edge ends meet each of its sides. */
export function sidesMet(edges: DrawnEdge[]): Map<string, Partial<Record<Side, number>>> {
  const atNode = new Map<string, Partial<Record<Side, number>>>();
  const meet = (id: string, side: Side) => {
    const at = atNode.get(id) ?? {};
    at[side] = (at[side] ?? 0) + 1;
    atNode.set(id, at);
  };
  for (const e of edges) {
    meet(e.from, e.leaves);
    meet(e.to, e.enters);
  }
  return atNode;
}

/** A port: the element an edge meets and the point where it meets it. */
function portKey(id: string, p: Point): string {
  return `${id}@${p.x},${p.y}`;
}

/** How many edge ends meet at each port. */
export function portUse(scene: Scene): Map<string, number> {
  const shared = new Map<string, number>();
  for (const e of scene.edges) {
    for (const [id, p] of [
      [e.from, e.points[0]],
      [e.to, e.points.at(-1)],
    ] as const) {
      if (p !== undefined) shared.set(portKey(id, p), (shared.get(portKey(id, p)) ?? 0) + 1);
    }
  }
  return shared;
}

/** A drawn node, with the port where an edge meets it. */
export interface NodeAt {
  node: SceneNode;
  port: Point;
}

/** The drawn nodes at an edge's two ends, each with the point where the edge meets it; undefined when either is no node. */
function endsAt(e: SceneEdge, nodes: Map<string, SceneNode>): [NodeAt, NodeAt] | undefined {
  const a = nodes.get(e.from);
  const b = nodes.get(e.to);
  const p = e.points[0];
  const q = e.points.at(-1);
  if (a === undefined || b === undefined || p === undefined || q === undefined) return undefined;
  return [
    { node: a, port: p },
    { node: b, port: q },
  ];
}

/**
 * The upper and the lower end of an edge between nodes in neighbouring layers; undefined for any other edge, or one
 * that shares a port with another edge at either end.
 */
export function neighbourEnds(
  e: SceneEdge,
  nodes: Map<string, SceneNode>,
  layerAt: Map<string, number>,
  shared: Map<string, number>,
): [NodeAt, NodeAt] | undefined {
  const ends = endsAt(e, nodes);
  if (ends === undefined) return undefined;
  const [from, to] = ends;
  const ra = layerAt.get(from.node.layer) ?? Number.NaN;
  const rb = layerAt.get(to.node.layer) ?? Number.NaN;
  if (Math.abs(ra - rb) !== 1) return undefined;
  const alone = (id: string, x: NodeAt) => (shared.get(portKey(id, x.port)) ?? 0) <= 1;
  if (!alone(e.from, from) || !alone(e.to, to)) return undefined;
  return ra < rb ? [from, to] : [to, from];
}
