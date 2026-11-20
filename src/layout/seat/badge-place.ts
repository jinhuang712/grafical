// Where a step's badge goes on its edge as the router left its label's slot, each way to find it a function of its
// own, tried in turn by stepPlace in badge.ts (specs/labels.md, "Step badges"). Pure.

import type { Point, Rect } from "../../core/geometry.ts";
import { toSegment } from "../../core/geometry.ts";
import { ROUTE, STEP } from "../../theme/geometry.ts";
import { arrowheads, EPS, type Heads, type Inside, span, walk } from "./ride.ts";

/** Where a badge and its label's text go. */
export interface StepPlace {
  /** The badge's centre, on the edge. */
  at: Point;
  /** The top left of the label's text. */
  text: Point;
}

/** How far past the label gap a slot beside its edge keeps from it, as the gutter seats it. */
const BESIDE_EXTRA = 2;
/** Half a pixel more than a beside slot keeps, so that a slot at just that distance still counts as beside. */
const BESIDE_SLACK = 0.5;
/** How far a slot may sit from its edge and still be beside it. */
const NEAR = ROUTE.labelGap + BESIDE_EXTRA + BESIDE_SLACK;

/** Whether v lies within [lo, hi], give or take EPS. */
function within(v: number, [lo, hi]: [number, number]): boolean {
  return v >= lo - EPS && v <= hi + EPS;
}

/** The point of the part from a to b nearest to c. */
function nearestOn(a: Point, b: Point, c: Point): Point {
  return {
    x: Math.min(Math.max(c.x, Math.min(a.x, b.x)), Math.max(a.x, b.x)),
    y: Math.min(Math.max(c.y, Math.min(a.y, b.y)), Math.max(a.y, b.y)),
  };
}

/** The centre of a rect. */
function centreOf(r: Rect): Point {
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

/** Whether a slot lies above or below a run at y, near enough to belong to it. */
function sideOfRun(slot: Rect, y: number): "above" | "below" | undefined {
  if (slot.y + slot.h <= y + EPS && y - (slot.y + slot.h) <= NEAR) return "above";
  if (slot.y >= y - EPS && slot.y - y <= NEAR) return "below";
  return undefined;
}

/** Whether a slot lies right or left of a part up or down at x, near enough to belong to it. */
function sideOfUpright(slot: Rect, x: number): "right" | "left" | undefined {
  if (slot.x >= x - EPS && slot.x - x <= NEAR) return "right";
  if (slot.x + slot.w <= x + EPS && x - (slot.x + slot.w) <= NEAR) return "left";
  return undefined;
}

/**
 * On a run the slot lies above or below: the badge under the start of the text, or under
 * its end where the start is off the run, and the text off the edge past it. A slot that
 * hangs past a run's end may also lie beside the edge's next part, so runs come first.
 */
export function underText(
  points: Point[],
  slot: Rect,
  text: Size,
  heads: Heads,
): StepPlace | undefined {
  const r = STEP.r;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i] as Point;
    const b = points[i + 1] as Point;
    if (a.y !== b.y) continue;
    const side = sideOfRun(slot, a.y);
    if (side === undefined) continue;
    const y = side === "above" ? slot.y : slot.y + slot.h - text.h;
    const s = span(points, i, heads);
    const lead = slot.x + r;
    if (within(lead, s)) return { at: { x: lead, y: a.y }, text: { x: lead, y } };
    const trail = slot.x + slot.w - r;
    if (within(trail, s)) return { at: { x: trail, y: a.y }, text: { x: trail - text.w, y } };
  }
  return undefined;
}

/**
 * Beside a part up or down: the badge on the edge level with the text, or slid along the
 * edge past an arrowhead while still beside it.
 */
export function levelWithText(
  points: Point[],
  slot: Rect,
  text: Size,
  heads: Heads,
): StepPlace | undefined {
  const gap = STEP.r + STEP.gap;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i] as Point;
    const b = points[i + 1] as Point;
    if (a.x !== b.x) continue;
    const side = sideOfUpright(slot, a.x);
    if (side === undefined) continue;
    const mid = slot.y + slot.h / 2;
    const [lo, hi] = span(points, i, heads);
    if (lo > hi + EPS) continue;
    const y = Math.min(Math.max(mid, lo), hi);
    if (Math.abs(y - mid) > slot.h / 2) continue;
    const x = side === "right" ? a.x + gap : a.x - gap - text.w;
    return { at: { x: a.x, y }, text: { x, y: mid - text.h / 2 } };
  }
  return undefined;
}

/**
 * Beside the end of a run shorter than the badge, or a detour's corner, where the router
 * kept room for it: the point of the edge nearest the slot, a corner as like as not,
 * within NEAR of the slot and clear of the arrowheads.
 */
export function nearestCorner(points: Point[], slot: Rect, heads: Heads): Point | undefined {
  const centre = centreOf(slot);
  const tips = arrowheads(points, heads);
  let best: Point | undefined;
  let dist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length - 1; i++) {
    const p = nearestOn(points[i] as Point, points[i + 1] as Point, centre);
    const d = Math.max(
      slot.x - p.x,
      p.x - (slot.x + slot.w),
      slot.y - p.y,
      p.y - (slot.y + slot.h),
    );
    if (d > NEAR || d >= dist) continue;
    if (tips.some((s) => toSegment(p, s) < STEP.r + STEP.arrowClear - EPS)) continue;
    dist = d;
    best = p;
  }
  return best;
}

/** Elsewhere on a part the badge lies on whole: the place nearest the slot's start. */
export function nearestWhole(points: Point[], lead: Point, heads: Heads): Point | undefined {
  let best: Point | undefined;
  let dist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i] as Point;
    const across = a.y === (points[i + 1] as Point).y;
    const [lo, hi] = span(points, i, heads);
    if (lo > hi + EPS) continue;
    const along = Math.min(Math.max(across ? lead.x : lead.y, lo), hi);
    const p = across ? { x: along, y: a.y } : { x: a.x, y: along };
    const d = walk(p, lead);
    if (d < dist - EPS) {
      dist = d;
      best = p;
    }
  }
  return best;
}

/** The end of an edge too short for its badge that takes it, on its way into the container it ends at. */
function containerEnd(heads: Heads, inside: Inside): "start" | "end" | undefined {
  if (inside.start && (heads.start === 0 || !inside.end)) return "start";
  if (inside.end) return "end";
  return undefined;
}

/**
 * An edge too short for the badge: where it meets a group, a layer or a lane it ends at,
 * on its way into the container, past its arrowhead there and clear of the other end.
 */
export function intoContainer(points: Point[], heads: Heads, inside: Inside): Point | undefined {
  const into = containerEnd(heads, inside);
  if (into === undefined) return undefined;
  const r = STEP.r;
  const last = points.length - 2;
  const atStart = into === "start";
  const p = (atStart ? points[0] : points[last + 1]) as Point;
  const q = (atStart ? points[1] : points[last]) as Point;
  const len = walk(q, p);
  const ownHead = atStart ? heads.start : heads.end;
  const otherHead = atStart ? heads.end : heads.start;
  const farHead = last > 0 ? 0 : otherHead;
  const far = farHead > 0 ? farHead + STEP.arrowClear : STEP.clear;
  const t = ownHead > 0 ? -(r + STEP.arrowClear) : Math.min(len / 2, len - far - r);
  return { x: p.x + Math.sign(q.x - p.x) * t, y: p.y + Math.sign(q.y - p.y) * t };
}

/** The point of the edge nearest the slot's start, or the edge's first point. */
export function nearestToLead(points: Point[], lead: Point): Point {
  let best: Point | undefined;
  let dist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < points.length - 1; i++) {
    const p = nearestOn(points[i] as Point, points[i + 1] as Point, lead);
    const d = walk(p, lead);
    if (d < dist - EPS) {
      dist = d;
      best = p;
    }
  }
  return best ?? (points[0] as Point);
}

/** The badge at p, and the text beside it in the slot. */
export function besideAt(p: Point, slot: Rect, text: Size): StepPlace {
  const centre = centreOf(slot);
  const gap = STEP.r + STEP.gap;
  const x =
    p.x <= centre.x
      ? Math.max(slot.x, p.x + gap)
      : Math.min(slot.x + slot.w - text.w, p.x - gap - text.w);
  return { at: p, text: { x, y: centre.y - text.h / 2 } };
}

/** The width and height of a label's text. */
export interface Size {
  w: number;
  h: number;
}
