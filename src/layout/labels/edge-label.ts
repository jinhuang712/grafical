// Where an edge's label sits once the edges are drawn (specs/labels.md; specs/decisions, "An edge's label sits on
// its edge"): the narrower forms of a label, and a place on its own run. Pure.

import type { Point, Rect } from "../../core/geometry.ts";
import { ROUTE } from "../../style/geometry.ts";
import type { TypeRamp } from "../../style/themes.ts";
import type { Measurer } from "../../text/types.ts";
import { partsOf, segmentHits } from "../base/rects.ts";
import { GRID, ROUNDING_SLACK } from "../base/snap.ts";
import { ON_CLEAR } from "../route/gutter-boxes.ts";
import type { AssembledLabel, LabelForm } from "../route/index.ts";

/** The most lines a label that finds no clear slot on one line is wrapped onto: it tries two, then three. */
const MOST_LINES = 3;
/**
 * Halvings of the search for the least width that wraps a label onto so many lines: after 8 the width found lies
 * within 1/256 of the search's first span above the least.
 */
const WIDTH_HALVINGS = 8;

/**
 * An edge label on two and on three lines, each at the least width that wraps it
 * onto that many, for a label that finds no clear slot on one line. A label that
 * cannot break, or gets no narrower, has none.
 */
export function narrower(text: string, width: number, m: Measurer, T: TypeRamp): LabelForm[] {
  const style = T["edge-label"];
  const mt = m.metrics(style);
  const out: LabelForm[] = [];
  let widest = width;
  for (let k = 2; k <= MOST_LINES; k++) {
    let lo = width / k - 1;
    let hi = width;
    for (let i = 0; i < WIDTH_HALVINGS; i++) {
      const mid = (lo + hi) / 2;
      if (m.wrap(text, style, mid).length <= k) hi = mid;
      else lo = mid;
    }
    const lines = m.wrap(text, style, hi);
    const w = Math.max(...lines.map((l) => l.width));
    if (lines.length < 2 || w >= widest - 1) continue;
    out.push({
      w,
      h: (lines.length - 1) * mt.lineHeight + mt.ascent + mt.descent,
      lines: lines.length,
      maxWidth: hi,
    });
    widest = w;
  }
  return out;
}

/** Whether the run a-b, across or down, passes under the point (cx, cy): within 1 px of it, and level with it. */
function under(a: Point, b: Point, cx: number, cy: number): boolean {
  const down = a.x === b.x;
  if (!down && a.y !== b.y) return false;
  const [c, along] = down ? [cx, cy] : [cy, cx];
  const [p, q] = down ? [a.y, b.y] : [a.x, b.x];
  return (
    Math.abs((down ? a.x : a.y) - c) <= 1 && along >= Math.min(p, q) && along <= Math.max(p, q)
  );
}

/**
 * Where along the run a-b a label on it may lie, clear of the run's ends: from `lo` to `hi`, the label's start along
 * the run. A run down keeps clear of an arrowhead, a run across of the gutter's own clearance.
 */
function roomOn(a: Point, b: Point, at: Rect): { down: boolean; lo: number; hi: number } {
  const down = a.x === b.x;
  const [p, q] = down ? [a.y, b.y] : [a.x, b.x];
  const pad = down ? ROUTE.onArrow : ON_CLEAR;
  const size = down ? at.h : at.w;
  return { down, lo: Math.min(p, q) + pad, hi: Math.max(p, q) - pad - size };
}

/** The label moved from `at.y` toward `mid` in 4 px steps, at the first place within lo..hi that `free` accepts. */
function towardMiddle(
  at: AssembledLabel,
  { lo, hi }: { lo: number; hi: number },
  free: (r: Rect) => boolean,
): AssembledLabel {
  const mid = (lo + hi) / 2;
  const way = at.y < mid ? -GRID : GRID;
  for (let y = mid; way < 0 ? y > at.y : y < at.y; y += way) {
    if (y >= lo && y <= hi && free({ ...at, y })) return { ...at, y };
  }
  return at;
}

/**
 * A label on a vertical run of its edge sits at the run's middle, or as near it as `free`
 * allows, on its way back to where the gutter seated it (specs/decisions, "An edge's label
 * sits on its edge"). It keeps off the run's ends, which may carry a corner or an arrowhead.
 */
export function centred(
  points: Point[],
  at: AssembledLabel,
  free: (r: Rect) => boolean,
): AssembledLabel {
  const cx = at.x + at.w / 2;
  const cy = at.y + at.h / 2;
  const run = partsOf(points).find(([a, b]) => a.x === b.x && under(a, b, cx, cy));
  if (run === undefined) return at;
  const room = roomOn(run[0], run[1], at);
  if (room.hi < room.lo) return at;
  return towardMiddle(at, room, free);
}

/** Whether the run a-b passes through the label's box. */
function through(a: Point, b: Point, at: Rect): boolean {
  if (a.x === b.x) {
    return (
      a.x >= at.x &&
      a.x <= at.x + at.w &&
      Math.min(a.y, b.y) < at.y + at.h &&
      Math.max(a.y, b.y) > at.y
    );
  }
  return (
    a.y >= at.y &&
    a.y <= at.y + at.h &&
    Math.min(a.x, b.x) < at.x + at.w &&
    Math.max(a.x, b.x) > at.x
  );
}

/** A straight run of a route, with its length. */
interface Run {
  a: Point;
  b: Point;
  len: number;
}

/** The label centred on the run, nearest the run's middle, where no other run passes and `free` accepts it. */
function ontoRun(
  { a, b }: Run,
  others: Run[],
  at: AssembledLabel,
  free: (r: Rect) => boolean,
): AssembledLabel | undefined {
  const { down, lo, hi } = roomOn(a, b, at);
  if (hi < lo) return undefined;
  return nearestAlong(lo, hi, (lo + hi) / 2, (p) => {
    const r = down ? { ...at, x: a.x - at.w / 2, y: p } : { ...at, x: p, y: a.y - at.h / 2 };
    return others.every((o) => !segmentHits(o.a, o.b, r)) && free(r) ? r : undefined;
  });
}

/**
 * A label the gutter seated off its edge goes onto its edge where `free` finds room: the gutter
 * counts every edge in its height, though a run may leave the label's own height clear. Longest
 * run first, nearest the run's middle first (specs/decisions, "An edge's label sits on its edge").
 */
export function ontoEdge(
  points: Point[],
  at: AssembledLabel,
  free: (r: Rect) => boolean,
): AssembledLabel {
  const runs: Run[] = partsOf(points)
    .filter(([a, b]) => a.x === b.x || a.y === b.y)
    .map(([a, b]) => ({ a, b, len: Math.abs(a.x - b.x) + Math.abs(a.y - b.y) }));
  if (runs.some(({ a, b }) => through(a, b, at))) return at;
  for (const run of [...runs].sort((p, q) => q.len - p.len)) {
    const others = runs.filter((o) => o.a !== run.a);
    const found = ontoRun(run, others, at, free);
    if (found !== undefined) return found;
  }
  return at;
}

/**
 * The first place `take` accepts along lo..hi, from `from` outward in 4 px steps, the
 * nearer side first: where a label moves along its run.
 */
export function nearestAlong<T>(
  lo: number,
  hi: number,
  from: number,
  take: (p: number) => T | undefined,
): T | undefined {
  for (let d = 0; d <= Math.max(from - lo, hi - from) + ROUNDING_SLACK; d += GRID) {
    for (const p of d > 0 ? [from - d, from + d] : [from]) {
      if (p < lo - ROUNDING_SLACK || p > hi + ROUNDING_SLACK) continue;
      const got = take(p);
      if (got !== undefined) return got;
    }
  }
  return undefined;
}

/**
 * The places along the run an edge's label sits on, clear of the run's ends as `ontoEdge`
 * keeps them, nearest first, the first `free` accepts; undefined for a label off its edge.
 */
export function alongRun(points: Point[], at: Rect, free: (r: Rect) => boolean): Rect | undefined {
  const cx = at.x + at.w / 2;
  const cy = at.y + at.h / 2;
  const run = partsOf(points).find(([a, b]) => under(a, b, cx, cy));
  if (run === undefined) return undefined;
  const { down, lo, hi } = roomOn(run[0], run[1], at);
  if (hi < lo) return undefined;
  return nearestAlong(lo, hi, down ? at.y : at.x, (v) => {
    const r = down ? { ...at, y: v } : { ...at, x: v };
    return free(r) ? r : undefined;
  });
}
