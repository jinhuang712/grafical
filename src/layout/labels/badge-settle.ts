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
import { overlaps, segmentHits } from "../base/rects.ts";
import { ROUTE, STEP } from "../base/sizes.ts";
import type { PlacedText, SceneBadge, SceneEdge } from "../scene.ts";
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

/** Step between the places a badge tries along its edge. */
const SLIDE = 2;
/** The places along each edge two badges try together, nearest first. */
const PAIR = 40;
/** How far, in badge radii, a badge tries places on an edge's way into a container it ends at. */
const INTO_RADII = 3;
/** How far apart, in badge radii past their rings and clearances, two badges may be and still move together. */
const PAIR_RADII = 4;

/** The badges' edges and what every badge keeps clear of. */
export interface Settle {
  edges: SceneEdge[];
  room: BadgeRoom;
}

/** A place a badge may take, with how far along its edge it lies. */
interface Spot {
  p: Point;
  d: number;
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

/**
 * The places, SLIDE apart, where the whole badge lies on a straight part of the edge;
 * how far along the edge the badge b sits now, 0 when off every part; and the edge's length.
 */
function partSpots(
  pts: Point[],
  heads: Heads,
  b: SceneBadge,
): { spots: Spot[]; now: number; total: number } {
  const spots: Spot[] = [];
  let start = 0;
  let now = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i] as Point;
    const q = pts[i + 1] as Point;
    const across = a.y === q.y;
    if (liesOn(a, q, b)) now = start + walk(b, a);
    const [lo, hi] = span(pts, i, heads);
    for (let t = lo; t <= hi + EPS; t += SLIDE) {
      const p = across ? { x: t, y: a.y } : { x: a.x, y: t };
      spots.push({ p, d: start + walk(p, a) });
    }
    start += walk(q, a);
  }
  return { spots, now, total: start };
}

/** The places on an edge's way into a container from its end p, away from q, `from` along it, counted by `sign`. */
function intoSpots(p: Point, q: Point, from: number, sign: number): Spot[] {
  const spots: Spot[] = [];
  for (let t = 0; t <= INTO_RADII * STEP.r; t += SLIDE) {
    const at = { x: p.x + Math.sign(p.x - q.x) * t, y: p.y + Math.sign(p.y - q.y) * t };
    spots.push({ p: at, d: from + sign * t });
  }
  return spots;
}

/** How far along the edge to measure from: where the badge sits, or the nearest place when it sits off every one. */
function measureFrom(spots: Spot[], now: number, b: SceneBadge): number {
  if (spots.length === 0 || spots.some((s) => Math.abs(s.d - now) < EPS)) return now;
  // A badge off every straight part, as beside a short run's end, measures from the part nearest it.
  return spots.reduce((u, s) =>
    Math.hypot(s.p.x - b.x, s.p.y - b.y) < Math.hypot(u.p.x - b.x, u.p.y - b.y) ? s : u,
  ).d;
}

/**
 * Every place where the whole badge lies on a straight part of the edge, or on its way
 * into a group, a layer or a lane it ends at, nearest to where it sits now first.
 */
function spotsOf(room: BadgeRoom, e: SceneEdge, b: SceneBadge): Point[] {
  const pts = e.points;
  const { spots, now: on, total } = partSpots(pts, room.heads(e), b);
  const inside = room.inside(e);
  const n = pts.length;
  if (inside.start && n > 1) spots.push(...intoSpots(pts[0] as Point, pts[1] as Point, 0, -1));
  if (inside.end && n > 1)
    spots.push(...intoSpots(pts[n - 1] as Point, pts[n - 2] as Point, total, 1));
  const now = measureFrom(spots, on, b);
  spots.sort((u, v) => Math.abs(u.d - now) - Math.abs(v.d - now) || u.d - v.d);
  return spots.map((s) => s.p);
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
