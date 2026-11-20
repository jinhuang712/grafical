// How a step's badge rides its edge (specs/decisions, "Step badges ride the edge"): how far each arrowhead reaches, the
// stretch of each part a whole badge lies on, and the stretch each arrowhead covers. Pure.

import type { Segment } from "../../geometry.ts";
import type { Point } from "../../scene.ts";
import { STEP } from "../../theme/geometry.ts";

/** How near two positions count as one, in px. */
export const EPS = 0.01;

/** How far each arrowhead of an edge reaches along it, 0 where it has none. */
export interface Heads {
  start: number;
  end: number;
}

/** Which ends of an edge meet a group, a layer or a lane it ends at, at its border. */
export interface Inside {
  start: boolean;
  end: boolean;
}

/**
 * The span along part i of an edge, from points[i] to points[i + 1], where a whole
 * badge lies on that part, clear of an arrowhead at the edge's ends. Empty when lo > hi.
 */
export function span(points: Point[], i: number, heads: Heads): [number, number] {
  const a = points[i] as Point;
  const b = points[i + 1] as Point;
  const [p, q] = a.y === b.y ? [a.x, b.x] : [a.y, b.y];
  const r = STEP.r;
  const atP = i === 0 && heads.start > 0 ? heads.start + STEP.arrowClear : 0;
  const atQ = i === points.length - 2 && heads.end > 0 ? heads.end + STEP.arrowClear : 0;
  return p <= q ? [p + r + atP, q - r - atQ] : [q + r + atQ, p - r - atP];
}

/** The stretch of an edge each of its arrowheads covers: from the tip back along the edge. */
export function arrowheads(points: Point[], heads: Heads): Segment[] {
  const out: Segment[] = [];
  const back = (tip: Point, next: Point, len: number) => {
    const d = Math.abs(next.x - tip.x) + Math.abs(next.y - tip.y);
    const t = d === 0 ? 0 : Math.min(len, d) / d;
    out.push({ a: tip, b: { x: tip.x + (next.x - tip.x) * t, y: tip.y + (next.y - tip.y) * t } });
  };
  const n = points.length;
  if (heads.start > 0 && n > 1) back(points[0] as Point, points[1] as Point, heads.start);
  if (heads.end > 0 && n > 1) back(points[n - 1] as Point, points[n - 2] as Point, heads.end);
  return out;
}

/** The distance from p to q along x and y together. */
export function walk(p: Point, q: Point): number {
  return Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
}
