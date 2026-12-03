// Where an edge's label goes when the route it sat on was cut at a container (specs/decisions, "Edges that end at
// containers"): beside a part of the route that remains, clear of the container's border. Pure.

import type { Point, Rect } from "../../core/geometry.ts";
import { firstAlong } from "../base/along.ts";
import { overlaps, type Part, partsOf } from "../base/rects.ts";
import { ROUTE } from "../base/sizes.ts";

import type { AssembledLabel } from "../route/index.ts";

/** How far past the label gap a label may lie from a part of its route and still count as beside it. */
const BESIDE_SLACK = 4;

/** How long a part is. */
const span = ([a, b]: Part) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** Whether the label lies within the label gap, and a little more, of some part of its route. */
function nearRoute(parts: Part[], at: Rect): boolean {
  const near = ROUTE.labelGap + BESIDE_SLACK;
  return parts.some(([a, b]) => {
    const dx = Math.max(0, at.x - Math.max(a.x, b.x), Math.min(a.x, b.x) - (at.x + at.w));
    const dy = Math.max(0, at.y - Math.max(a.y, b.y), Math.min(a.y, b.y) - (at.y + at.h));
    return Math.max(dx, dy) <= near;
  });
}

/** Whether a box lies across the border of `b`: over it, and not wholly inside. */
function straddles(r: Rect, b: Rect): boolean {
  return (
    overlaps(r, b) &&
    !(r.x >= b.x && r.x + r.w <= b.x + b.w && r.y >= b.y && r.y + r.h <= b.y + b.h)
  );
}

/**
 * The places right beside a part, `away` past the label gap: above or below a part across, right or left of a part
 * down, at its middle or at one of its ends.
 */
function besidePart([a, b]: Part, at: Rect, away: number): Point[] {
  const gap = ROUTE.labelGap + away;
  if (a.y === b.y) {
    const lo = Math.min(a.x, b.x);
    const hi = Math.max(a.x, b.x);
    const xs = [(lo + hi) / 2 - at.w / 2, lo + ROUTE.labelGap, hi - ROUTE.labelGap - at.w];
    return [a.y - gap - at.h, a.y + gap].flatMap((y) => xs.map((x) => ({ x, y })));
  }
  const lo = Math.min(a.y, b.y);
  const hi = Math.max(a.y, b.y);
  const ys = [(lo + hi) / 2 - at.h / 2, lo + ROUTE.labelGap, hi - ROUTE.labelGap - at.h];
  return [a.x + gap, a.x - gap - at.w].flatMap((x) => ys.map((y) => ({ x, y })));
}

/** The places past the route's end `p`, whose next point is `q`, beside where the edge would go on. */
function pastEnd(p: Point, q: Point, at: Rect): Point[] {
  const gap = ROUTE.labelGap;
  if (p.x === q.x) {
    const y = q.y > p.y ? p.y - gap - at.h : p.y + gap;
    return [p.x + gap, p.x - gap - at.w].map((x) => ({ x, y }));
  }
  const x = q.x > p.x ? p.x - gap - at.w : p.x + gap;
  return [p.y - gap - at.h, p.y + gap].map((y) => ({ x, y }));
}

/**
 * The first place beside its route, in the order a label tries them, that `take` accepts. Right beside each part
 * first, the longest first; then, where other edges crowd it, stepping away from it, up to twice the label's size,
 * past the edges in the way. Last, past an end of the route, beside where the edge would go on: a part too short for
 * the label, cut at a border, leaves it room only outside the border.
 */
function firstBeside(
  points: Point[],
  parts: Part[],
  at: Rect,
  take: (r: Rect) => boolean,
): Rect | undefined {
  const box = (p: Point): Rect => ({ x: p.x, y: p.y, w: at.w, h: at.h });
  const longest = [...parts].sort((p, q) => span(q) - span(p));
  const reach = 2 * Math.max(at.w, at.h);
  const beside = firstAlong({ lo: 0, hi: reach }, "up", (away) =>
    longest
      .flatMap((part) => besidePart(part, at, away))
      .map(box)
      .find(take),
  );
  if (beside !== undefined) return beside;
  const [p0, p1] = [points[0], points[1]];
  const [pn, pm] = [points[points.length - 1], points[points.length - 2]];
  const ends = [
    ...(p0 !== undefined && p1 !== undefined ? pastEnd(p0, p1, at) : []),
    ...(pn !== undefined && pm !== undefined ? pastEnd(pn, pm, at) : []),
  ];
  return ends.map(box).find(take);
}

/**
 * A label stays where the router put it while it still lies beside its edge, clear. A
 * route cut at a container (specs/decisions, "Edges that end at containers") can lose the part the label sat on, or leave
 * the label across the container's border: the label then moves beside a part
 * that remains, the longest first, above or below it, or right or left of it,
 * at its middle or one of its ends, stepping away from it while other edges
 * crowd it: the first place `free` accepts, clear of the border. `drawn` gives
 * the text in a place, which a step's badge may push out of it (specs/decisions, "Step
 * badges ride the edge"): the text too must be clear. Failing every place, no edge
 * moves for the label: it takes the first place `free` accepts across the border,
 * or else the first place, and is not clear (specs/decisions, "A text the engine seats moves no node and no edge").
 */
export function besideRoute(
  points: Point[],
  at: AssembledLabel,
  boxes: Rect[],
  free: (r: Rect) => boolean,
  drawn: (r: Rect) => Rect,
): { at: AssembledLabel; clear: boolean } {
  const across = (r: Rect) => boxes.some((b) => straddles(r, b));
  const fits = (r: Rect) => {
    const t = drawn(r);
    return free(r) && (t === r || free(t));
  };
  const clear = (r: Rect) => !across(r) && !across(drawn(r)) && fits(r);
  const parts = partsOf(points);
  if (clear(at) && nearRoute(parts, at)) return { at, clear: true };
  const place = firstBeside(points, parts, at, clear);
  if (place !== undefined) return { at: { ...at, ...place }, clear: true };
  const first = firstBeside(points, parts, at, fits) ?? firstBeside(points, parts, at, () => true);
  return { at: first === undefined ? at : { ...at, ...first }, clear: false };
}
