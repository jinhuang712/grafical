// The path of a route (DECISIONS.md, "Edges meet any side"): its points without repeats, where it hops over the edges
// that cross it, and its corners rounded by a curve.

import type { Point } from "../core/geometry.ts";
import type { SceneEdge } from "../layout/scene/scene.ts";
import { num } from "../shapes/draw.ts";
import type { Paint } from "../theme/paint.ts";
import { clearCorner, type Room } from "./edge-curve.ts";

/** Drops repeated points and points in the middle of a straight run. */
export function simplify(points: Point[]): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last && last.x === p.x && last.y === p.y) continue;
    out.push({ x: p.x, y: p.y });
  }
  for (let i = out.length - 2; i > 0; i--) {
    const a = out[i - 1] as Point;
    const b = out[i] as Point;
    const c = out[i + 1] as Point;
    if ((a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y)) out.splice(i, 1);
  }
  return out;
}

/** Radius of the hop an edge makes over another where the two cross (DECISIONS.md, "Edges meet any side"). */
const HOP = 4;

/** The x where one horizontal stretch of an edge, at y, crosses another edge's vertical stretch. */
export interface Hop {
  y: number;
  xs: number[];
}

/**
 * Where each edge's horizontal stretches cross another edge's vertical one (DECISIONS.md, "Edges meet any side").
 * The horizontal edge hops there, so that a crossing never reads as a join.
 */
export function hopsOf(edges: SceneEdge[]): Map<string, Hop[]> {
  const across: { id: string; y: number; lo: number; hi: number }[] = [];
  const down: { id: string; x: number; lo: number; hi: number }[] = [];
  for (const e of edges) {
    const pts = simplify(e.points);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1] as Point;
      const b = pts[i] as Point;
      if (a.x === b.x)
        down.push({ id: e.id, x: a.x, lo: Math.min(a.y, b.y), hi: Math.max(a.y, b.y) });
      else if (a.y === b.y)
        across.push({ id: e.id, y: a.y, lo: Math.min(a.x, b.x), hi: Math.max(a.x, b.x) });
    }
  }
  const out = new Map<string, Hop[]>();
  for (const h of across) {
    const xs = down
      .filter((v) => v.id !== h.id && v.x > h.lo && v.x < h.hi && h.y > v.lo && h.y < v.hi)
      .map((v) => v.x);
    if (xs.length === 0) continue;
    const list = out.get(h.id) ?? [];
    list.push({ y: h.y, xs: [...new Set(xs)].sort((a, b) => a - b) });
    out.set(h.id, list);
  }
  return out;
}

/**
 * A straight run of a route, hopping over the crossings on it. Crossings closer
 * than a hop share one wider hop, and a crossing too near the run's ends for a
 * hop is drawn plain.
 */
function straight(from: Point, to: Point, hops: Hop[]): string {
  const end = `L${num(to.x)} ${num(to.y)}`;
  const on = from.y === to.y ? hops.find((h) => h.y === from.y) : undefined;
  if (on === undefined) return end;
  const dir = Math.sign(to.x - from.x);
  const xs = on.xs
    .filter((x) => (x - from.x) * dir > HOP + 1 && (to.x - x) * dir > HOP + 1)
    .sort((a, b) => (a - b) * dir);
  let d = "";
  for (let k = 0; k < xs.length; ) {
    let last = k;
    while (
      last + 1 < xs.length &&
      Math.abs((xs[last + 1] as number) - (xs[last] as number)) < 2 * HOP + 2
    )
      last++;
    const a = (xs[k] as number) - dir * HOP;
    const b = (xs[last] as number) + dir * HOP;
    // Over the top: clockwise when running right, anticlockwise when running left.
    d += `L${num(a)} ${num(from.y)}A${num(Math.abs(b - a) / 2)} ${num(HOP)} 0 0 ${dir > 0 ? 1 : 0} ${num(b)} ${num(from.y)}`;
    k = last + 1;
  }
  return d + end;
}

/**
 * A route as a path with corners rounded by a quadratic curve, hopping over
 * crossings. In the curved style a corner is as round as half of each of its two
 * stretches, halved while it would come near a node, a label or another edge, and
 * never less round than the orthogonal style (DECISIONS.md, "Edges meet any side").
 */
export function roundedPath(
  pts: Point[],
  P: Paint,
  hops: Hop[] = [],
  room?: Room,
  id = "",
): string {
  const first = pts[0] as Point;
  let d = `M${num(first.x)} ${num(first.y)}`;
  let at = first;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i] as Point;
    const prev = pts[i - 1] as Point;
    const next = pts[i + 1];
    if (!next) {
      d += straight(at, p, hops);
      break;
    }
    const inLen = Math.hypot(p.x - prev.x, p.y - prev.y);
    const outLen = Math.hypot(next.x - p.x, next.y - p.y);
    const ends = (r: number): [Point, Point] => [
      { x: p.x - ((p.x - prev.x) / inLen) * r, y: p.y - ((p.y - prev.y) / inLen) * r },
      { x: p.x + ((next.x - p.x) / outLen) * r, y: p.y + ((next.y - p.y) / outLen) * r },
    ];
    let r = Math.min(P.edge.cornerRadius, inLen / 2, outLen / 2);
    if (room !== undefined) {
      let round = Math.min(inLen / 2, outLen / 2);
      while (round > r && !clearCorner({ id, prev, p, next }, ...ends(round), room)) round /= 2;
      if (round > r) r = round;
    }
    const [{ x: ax, y: ay }, { x: bx, y: by }] = ends(r);
    d += `${straight(at, { x: ax, y: ay }, hops)}Q${num(p.x)} ${num(p.y)} ${num(bx)} ${num(by)}`;
    at = { x: bx, y: by };
  }
  return d;
}
