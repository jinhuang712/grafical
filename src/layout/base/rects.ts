// The parts of a route, and whether boxes and runs meet, for the label and badge places that keep clear of them. Pure.

import type { Point, Rect } from "../../core/geometry.ts";

/** Whether two boxes share an area, not just an edge. */
export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Does the axis-parallel run a-b pass through the inside of r? */
export function segmentHits(a: Point, b: Point, r: Rect): boolean {
  if (a.y === b.y) {
    return (
      a.y > r.y && a.y < r.y + r.h && Math.max(a.x, b.x) > r.x && Math.min(a.x, b.x) < r.x + r.w
    );
  }
  return a.x > r.x && a.x < r.x + r.w && Math.max(a.y, b.y) > r.y && Math.min(a.y, b.y) < r.y + r.h;
}

/** A straight part of a route, from one point to the next. */
export type Part = [Point, Point];

/** The parts of a route, in order. */
export function partsOf(points: Point[]): Part[] {
  const parts: Part[] = [];
  for (let i = 1; i < points.length; i++) parts.push([points[i - 1] as Point, points[i] as Point]);
  return parts;
}
