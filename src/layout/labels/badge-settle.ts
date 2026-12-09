// How settleBadges in badge.ts moves a badge that touches something along its edge: alone, with another badge, or
// where one other edge's label makes way (specs/labels.md, "Step badges"). It changes the edges in place.

import type { Point, Rect } from "../../core/geometry.ts";
import {
  inset,
  type Segment,
  segmentCrossesRect,
  segmentsOf,
  toBorder,
  toRect,
  toSegment,
} from "../../core/geometry.ts";
import { placesAlong } from "../base/along.ts";
import { overlaps, segmentHits } from "../base/rects.ts";
import { ROUTE, STEP } from "../base/sizes.ts";
import type { PlacedText, SceneBadge, SceneEdge } from "../scene/scene.ts";
import { alongRun } from "./edge-label.ts";
import { arrowheads, EPS, type Heads, type Inside, span, walk } from "./ride.ts";

/** What every badge keeps clear of, besides the edges, labels and badges of the edges. */
export interface BadgeRoom {
  /** What is solid and every text. */
  solid: Rect[];
  /** The walls' space, which lets in the badge of an edge that runs through it. */
  spaces: Rect[];
  /** Lines that are not edges, such as a labelled wall's divider. */
  lines: Segment[];
  /** The frames, whose border is drawn as a line. */
  borders: { id: string; rect: Rect }[];
  heads: (e: SceneEdge) => Heads;
  inside: (e: SceneEdge) => Inside;
  /**
   * Whether an edge's label may stand at r as far as all but edges, labels and badges go:
   * off what is solid and text, wholly inside or outside each frame, out of every wall.
   */
  label: (r: Rect) => boolean;
}

/** The places along each edge two badges try together, nearest first: 40 px each way. */
const PAIR = 20;
/**
 * How far, in badge radii, a badge tries places on an edge's way into a container it ends at. The code and its
 * history give no reason for 3.
 */
const INTO_RADII = 3;
/**
 * How far apart, in badge radii past their rings and clearances, two badges may be and still move together. The
 * code and its history give no reason for 4.
 */
const PAIR_RADII = 4;

/** The badges' edges and what every badge keeps clear of. */
export interface Settle {
  edges: SceneEdge[];
  room: BadgeRoom;
}

/** A stretch of the edge a whole badge may lie on, from d0 to d1 along it, and the point at each distance along. */
interface Stretch {
  d0: number;
  d1: number;
  at: (d: number) => Point;
}

/** Whether a badge's ring at c, `need` past its radius, clears the room's solids, borders and lines. */
function clearOfRoom(room: BadgeRoom, e: SceneEdge, c: Point, need: number): boolean {
  if (room.solid.some((b) => toRect(c, b) < need)) return false;
  const runs = segmentsOf(e.points);
  const through = (r: Rect) => runs.some((s) => segmentCrossesRect(s, r));
  if (room.spaces.some((r) => !through(r) && toRect(c, r) < need)) return false;
  // An edge that ends at a group or a band meets its border there.
  const own = (id: string) => id === e.from || id === e.to;
  if (room.borders.some((b) => !own(b.id) && toBorder(c, b.rect) < need)) return false;
  return !room.lines.some((s) => toSegment(c, s) < need);
}

/** Whether a badge of e at c clears its own label and the other edges, their labels and their badges. */
function clearOfEdges(edges: SceneEdge[], e: SceneEdge, c: Point, need: number): boolean {
  if (e.label !== undefined && toRect(c, e.label.bbox) < need) return false;
  for (const o of edges) {
    if (o === e) continue;
    if (o.label !== undefined && toRect(c, o.label.bbox) < need) return false;
    if (o.step !== undefined && Math.hypot(o.step.x - c.x, o.step.y - c.y) < need + o.step.r)
      return false;
    if (segmentsOf(o.points).some((s) => toSegment(c, s) < need)) return false;
  }
  return true;
}

/** Whether a badge of radius r on edge e at c touches nothing, its own arrowheads included. */
function free(s: Settle, e: SceneEdge, c: Point, r: number): boolean {
  const need = r + STEP.clear;
  return (
    clearOfRoom(s.room, e, c, need) &&
    clearOfEdges(s.edges, e, c, need) &&
    !arrowheads(e.points, s.room.heads(e)).some((t) => toSegment(c, t) < need)
  );
}

/** Whether b lies on the part from a to q. */
function liesOn(a: Point, q: Point, b: Point): boolean {
  if (a.y === q.y) {
    return (
      Math.abs(b.y - a.y) < EPS &&
      b.x >= Math.min(a.x, q.x) - EPS &&
      b.x <= Math.max(a.x, q.x) + EPS
    );
  }
  return (
    Math.abs(b.x - a.x) < EPS && b.y >= Math.min(a.y, q.y) - EPS && b.y <= Math.max(a.y, q.y) + EPS
  );
}

/** The point `t` from a toward q. */
function toward(a: Point, q: Point, t: number): Point {
  return { x: a.x + Math.sign(q.x - a.x) * t, y: a.y + Math.sign(q.y - a.y) * t };
}

/**
 * The stretches where the whole badge lies on a straight part of the edge; how far along the edge the badge b sits
 * now, or undefined when off every part; and the edge's length.
 */
function partStretches(
  pts: Point[],
  heads: Heads,
  b: SceneBadge,
): { stretches: Stretch[]; on: number | undefined; total: number } {
  const stretches: Stretch[] = [];
  let start = 0;
  let on: number | undefined;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i] as Point;
    const q = pts[i + 1] as Point;
    if (liesOn(a, q, b)) on = start + walk(b, a);
    const [lo, hi] = span(pts, i, heads);
    const p = a.y === q.y ? a.x : a.y;
    const [t0, t1] = [Math.abs(lo - p), Math.abs(hi - p)].sort((u, v) => u - v) as [number, number];
    const from = start;
    if (lo <= hi + EPS)
      stretches.push({ d0: from + t0, d1: from + t1, at: (d) => toward(a, q, d - from) });
    start += walk(q, a);
  }
  return { stretches, on, total: start };
}

/** The stretch on an edge's way into a container from its end p, away from q, which lies `from` along the edge, counted by `sign`. */
function intoStretch(p: Point, q: Point, from: number, sign: number): Stretch {
  const reach = INTO_RADII * STEP.r;
  const away = { x: 2 * p.x - q.x, y: 2 * p.y - q.y };
  const [d0, d1] = sign < 0 ? [from - reach, from] : [from, from + reach];
  return { d0, d1, at: (d) => toward(p, away, Math.abs(d - from)) };
}

/** The point at d along the edge, or undefined where d lies on no stretch. */
function pointAt(stretches: Stretch[], d: number): Point | undefined {
  return stretches.find((x) => d >= x.d0 - EPS && d <= x.d1 + EPS)?.at(d);
}

/** How far along the edge to measure from: where the badge sits, or the nearest place of a stretch when it sits off every one. */
function measureFrom(stretches: Stretch[], on: number | undefined, b: SceneBadge): number {
  if (on !== undefined && pointAt(stretches, on) !== undefined) return on;
  // A badge off every stretch, as beside a short run's end, measures from the stretch's end nearest it.
  const ends = stretches.flatMap((x) => [x.d0, x.d1]);
  const gap = (d: number) => {
    const p = pointAt(stretches, d) as Point;
    return Math.hypot(p.x - b.x, p.y - b.y);
  };
  return ends.reduce((u, d) => (gap(d) < gap(u) ? d : u), ends[0] ?? on ?? 0);
}

/**
 * Every place where the whole badge lies on a straight part of the edge, or on its way
 * into a group, a layer or a lane it ends at, nearest to where it sits now first.
 */
function spotsOf(room: BadgeRoom, e: SceneEdge, b: SceneBadge): Point[] {
  const pts = e.points;
  const { stretches, on, total } = partStretches(pts, room.heads(e), b);
  const inside = room.inside(e);
  const n = pts.length;
  if (inside.start && n > 1) stretches.push(intoStretch(pts[0] as Point, pts[1] as Point, 0, -1));
  if (inside.end && n > 1)
    stretches.push(intoStretch(pts[n - 1] as Point, pts[n - 2] as Point, total, 1));
  if (stretches.length === 0) return [];
  const run = {
    lo: Math.min(...stretches.map((x) => x.d0)),
    hi: Math.max(...stretches.map((x) => x.d1)),
  };
  const near = measureFrom(stretches, on, b);
  return placesAlong(run, { near }).flatMap((d) => pointAt(stretches, d) ?? []);
}

/** Moves e's badge b to p. */
function put(e: SceneEdge, b: SceneBadge, p: Point): void {
  e.step = moved(b, p.x - b.x, p.y - b.y);
}

/** Moves each badge that touches something to its nearest clear place, and returns the edges of those with none. */
export function slideAlone(s: Settle): SceneEdge[] {
  const stuck: SceneEdge[] = [];
  for (const e of s.edges) {
    const b = e.step;
    if (b === undefined || free(s, e, b, b.r)) continue;
    const to = spotsOf(s.room, e, b).find((p) => free(s, e, p, b.r));
    if (to === undefined) stuck.push(e);
    else put(e, b, to);
  }
  return stuck;
}

/** Tries the first PAIR places of badges b on e and c on o together; false, with both put back, when no pair is clear. */
function slidePair(s: Settle, e: SceneEdge, b: SceneBadge, o: SceneEdge, c: SceneBadge): boolean {
  const ps = spotsOf(s.room, e, b).slice(0, PAIR);
  const qs = spotsOf(s.room, o, c).slice(0, PAIR);
  for (const p of ps) {
    for (const q of qs) {
      put(e, b, p);
      put(o, c, q);
      if (free(s, e, p, b.r) && free(s, o, q, c.r)) return true;
    }
  }
  e.step = b;
  o.step = c;
  return false;
}

/**
 * Two badges that leave each other no place alone, as on two edges between the same
 * neighbours, move together.
 */
export function slideInPairs(s: Settle, stuck: SceneEdge[]): void {
  for (const e of stuck) {
    const b = e.step;
    if (b === undefined || free(s, e, b, b.r)) continue;
    const reach = 2 * STEP.clear + PAIR_RADII * STEP.r;
    const near = s.edges.filter(
      (o) =>
        o !== e &&
        o.step !== undefined &&
        Math.hypot(o.step.x - b.x, o.step.y - b.y) < b.r + o.step.r + reach,
    );
    for (const o of near) if (slidePair(s, e, b, o, o.step as SceneBadge)) break;
  }
}

/**
 * Whether o's label may stand at r: clear of the room, of every edge but its own run, of
 * the other labels and of every badge, e's badge at p among them.
 */
function labelFree(s: Settle, o: SceneEdge, r: Rect, e: SceneEdge, p: Point): boolean {
  const wide = inset(r, -ROUTE.labelClear);
  if (!s.room.label(r)) return false;
  const badges = s.edges.flatMap((x) => (x === e || x.step === undefined ? [] : [x.step]));
  if (badges.some((c) => toRect(c, r) < c.r + STEP.clear)) return false;
  if (toRect(p, r) < STEP.r + STEP.clear) return false;
  for (const x of s.edges) {
    if (x !== o && x.label !== undefined && overlaps(wide, x.label.bbox)) return false;
    const runs = segmentsOf(x.points);
    // Its own edge passes through it, along the run it slides on.
    const others = x === o ? runs.filter((t) => !segmentHits(t.a, t.b, r)) : runs;
    if (others.some((t) => segmentHits(t.a, t.b, wide))) return false;
  }
  return true;
}

/**
 * Where the label of one other edge alone stands in the way of e's badge b at p, slides
 * that label along its run to the nearest place clear of the badge and moves the badge to
 * p. A label whose edge has a badge of its own stays. False, with nothing moved, when p
 * stays blocked.
 */
function makeWayAt(s: Settle, e: SceneEdge, b: SceneBadge, p: Point): boolean {
  const by = s.edges.filter(
    (o) => o !== e && o.label !== undefined && toRect(p, o.label.bbox) < b.r + STEP.clear,
  );
  const o = by[0];
  if (by.length !== 1 || o?.label === undefined || o.step !== undefined) return false;
  const was = o.label;
  const to = alongRun(o.points, was.bbox, (r) => labelFree(s, o, r, e, p));
  if (to === undefined) return false;
  o.label = shifted(was, to.x - was.bbox.x, to.y - was.bbox.y);
  if (free(s, e, p, b.r)) {
    put(e, b, p);
    return true;
  }
  o.label = was;
  return false;
}

/** Moves each badge still stuck to its nearest place that one other edge's label can make way for. */
export function makeWay(s: Settle, stuck: SceneEdge[]): void {
  for (const e of stuck) {
    const b = e.step;
    if (b === undefined || free(s, e, b, b.r)) continue;
    for (const p of spotsOf(s.room, e, b)) if (makeWayAt(s, e, b, p)) break;
  }
}

function shifted(t: PlacedText, dx: number, dy: number): PlacedText {
  return {
    role: t.role,
    runs: t.runs.map((r) => ({ ...r, x: r.x + dx, y: r.y + dy })),
    bbox: { ...t.bbox, x: t.bbox.x + dx, y: t.bbox.y + dy },
  };
}

function moved(b: SceneBadge, dx: number, dy: number): SceneBadge {
  return { x: b.x + dx, y: b.y + dy, r: b.r, label: shifted(b.label, dx, dy) };
}
