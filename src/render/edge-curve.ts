// The curved corners of a route: what a rounded corner keeps clear of, and whether a corner rounded to a given reach
// keeps clear of it (DECISIONS.md, "Edges meet any side").

import type { Point, Rect } from "../core/geometry.ts";

/** What a curved corner keeps clear of: what is solid, the texts, and every line. */
export interface Room {
  boxes: Rect[];
  edges: { id: string; a: Point; b: Point }[];
}

/** Least distance a curved corner keeps from a node, a label or another edge (DECISIONS.md, "Edges meet any side"). */
const CURVE_CLEAR = 4;

/** The least length two stretches must run side by side, in px, before they count as running along each other. */
const MIN_OVERLAP = 0.5;

/** Whether the stretch a-b runs along the stretch c-d for some length. */
export function sameStretch(a: Point, b: Point, c: Point, d: Point): boolean {
  if (a.x === b.x && c.x === d.x && a.x === c.x)
    return (
      Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y)) -
        Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) >
      MIN_OVERLAP
    );
  if (a.y === b.y && c.y === d.y && a.y === c.y)
    return (
      Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) -
        Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) >
      MIN_OVERLAP
    );
  return false;
}

/** The corner of a route that is being rounded: the edge it belongs to, the point and the points before and after it. */
interface Corner {
  id: string;
  prev: Point;
  p: Point;
  next: Point;
}

/** How many equal parts the curve of a corner is cut into, to check the points between them against what lies near. */
const CURVE_STEPS = 4;

/** The point at fraction t along the quadratic curve from a to b with control point p. */
function curveAt(a: Point, p: Point, b: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * p.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * p.y + t * t * b.y,
  };
}

/** Whether a point lies within the clearance of a box, or inside it. */
function nearBox(q: Point, r: Rect): boolean {
  return (
    q.x > r.x - CURVE_CLEAR &&
    q.x < r.x + r.w + CURVE_CLEAR &&
    q.y > r.y - CURVE_CLEAR &&
    q.y < r.y + r.h + CURVE_CLEAR
  );
}

/** Whether a point lies within the clearance of a straight stretch. */
function nearStretch(q: Point, l: { a: Point; b: Point }): boolean {
  const x = Math.min(Math.max(q.x, Math.min(l.a.x, l.b.x)), Math.max(l.a.x, l.b.x));
  const y = Math.min(Math.max(q.y, Math.min(l.a.y, l.b.y)), Math.max(l.a.y, l.b.y));
  return Math.hypot(q.x - x, q.y - y) < CURVE_CLEAR;
}

/**
 * Whether the corner rounded from a to b keeps clear of every node, label and
 * edge, except the edges that run along its own two stretches, such as a trunk's.
 */
export function clearCorner(corner: Corner, a: Point, b: Point, room: Room): boolean {
  const { id, prev, p, next } = corner;
  const own = (l: { a: Point; b: Point }) =>
    sameStretch(l.a, l.b, prev, p) || sameStretch(l.a, l.b, p, next);
  for (let k = 1; k < CURVE_STEPS; k++) {
    const q = curveAt(a, p, b, k / CURVE_STEPS);
    if (room.boxes.some((r) => nearBox(q, r))) return false;
    if (room.edges.some((l) => l.id !== id && !own(l) && nearStretch(q, l))) return false;
  }
  return true;
}
