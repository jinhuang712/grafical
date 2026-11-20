// Exact conflicts between the edges, labels and step badges of one gutter (gutter.ts), in row px, for a run on a
// given row: what makes a row unclear for a run.

import { ROUTE, STEP } from "../style/geometry.ts";
import { type Box, badgeBox, EPS, inside, labelBox, spanAt } from "./gutter-boxes.ts";
import { NEAR } from "./gutter-order.ts";
import type { Visit } from "./route/index.ts";

/** An edge on another edge weighs more than an edge through a label: a free row always avoids it. */
const ON_EDGE = 100;
/** Two stubs closer than this lie at one x. */
export const SAME_X = 0.5;
/** Room a label keeps from the gutter's top or bottom line, beyond the line itself. */
export const EDGE_PAD = 2;

/** A vertical end of a run, to or from the gutter's top or bottom. */
type Stub = Visit["stubs"][number];

/** A run on a row, with its label's box there, if it has a label. */
export interface Seat {
  v: Visit;
  row: number;
  box: Box | undefined;
}

/** The conflicts of runs on rows of one gutter. */
export interface Conflicts {
  /** The box a run's label takes on a row, or undefined for no label or no row. */
  boxOf: (u: Visit, row: number) => Box | undefined;
  /** Conflicts between two seated runs. */
  pair: (a: Seat, b: Seat) => number;
  /** A run's label leaving the gutter's top or crossing its own edge. */
  own: (v: Visit, rv: number, bv: Box) => number;
}

/** Whether two boxes come closer than d on both axes. */
function near(p: Box, q: Box, d: number): boolean {
  return p.x0 < q.x1 + d && q.x0 < p.x1 + d && p.y0 < q.y1 + d && q.y0 < p.y1 + d;
}

/** Whether two label boxes clash: closer than a label's space across and its clear down. */
function clash(p: Box, q: Box): boolean {
  const space = ROUTE.labelSpace;
  const clr = ROUTE.labelClear;
  return p.x0 < q.x1 + space && q.x0 < p.x1 + space && p.y0 < q.y1 + clr && q.y0 < p.y1 + clr;
}

/** Stubs of u, on row ru, that touch the box, within clr. */
function stubHits(b: Box, u: Visit, ru: number, clr: number, pitch: number): number {
  let c = 0;
  for (const s of u.stubs) {
    if (!inside(s.x, b.x0 - clr, b.x1 + clr)) continue;
    const [y0, y1] = spanAt(s, ru, pitch);
    if (y0 < b.y1 + clr && b.y0 - clr < y1) c++;
  }
  return c;
}

/** Whether u's run, on row ru, touches the box, within clr. */
function runHits(b: Box, u: Visit, ru: number, clr: number, pitch: number): boolean {
  if (ru < 0 || u.hi - u.lo <= EPS) return false;
  const y = ru * pitch;
  return y > b.y0 - clr && y < b.y1 + clr && u.lo < b.x1 + clr && b.x0 - clr < u.hi;
}

/** Edges of the seated run that touch the box, within clr. */
function hits(b: Box, at: { v: Visit; row: number }, clr: number, pitch: number): number {
  return stubHits(b, at.v, at.row, clr, pitch) + (runHits(b, at.v, at.row, clr, pitch) ? 1 : 0);
}

/** Whether a run has length: a straight vertical edge has none. */
function long(v: Visit): boolean {
  return v.hi - v.lo > EPS;
}

/** Two runs on one row that lie on each other. */
function runsOnEachOther(a: Seat, b: Seat): number {
  if (a.row < 0 || a.row !== b.row || !long(a.v) || !long(b.v)) return 0;
  const sep = ROUTE.runSeparation;
  return a.v.lo - sep < b.v.hi && b.v.lo < a.v.hi + sep ? ON_EDGE : 0;
}

/** A stub s of seat a and a stub t of seat b, as the rows of their seats place them. */
interface StubPair {
  s: Stub;
  t: Stub;
  rv: number;
  ru: number;
  oneBus: boolean;
}

/** Whether two stubs lie close enough across that their overlap down counts. */
function stubsMayMeet({ s, t, rv, ru, oneBus }: StubPair): boolean {
  const d = Math.abs(s.x - t.x);
  if (d >= NEAR) return false;
  // The runs of one fan-out or fan-in share their trunk's stub: one line.
  if (oneBus && d < SAME_X) return false;
  // Edges that enter from one boundary, or that need no row, are kept apart
  // across by the ports and tracks; only a true overlap counts between them.
  const opposite = s.top !== t.top && rv >= 0 && ru >= 0;
  return opposite || d < SAME_X;
}

/** Whether two stubs lie on each other. */
function stubsOverlap(p: StubPair, pitch: number): boolean {
  if (!stubsMayMeet(p)) return false;
  const [p0, p1] = spanAt(p.s, p.rv, pitch);
  const [q0, q1] = spanAt(p.t, p.ru, pitch);
  return Math.min(p1, q1) - Math.max(p0, q0) > EPS;
}

/** Stubs of two seated runs that lie on each other. */
function stubsOnEachOther(a: Seat, b: Seat, pitch: number): number {
  const oneBus = a.v.bundle !== undefined && a.v.bundle === b.v.bundle;
  let c = 0;
  for (const s of a.v.stubs) {
    for (const t of b.v.stubs) {
      if (stubsOverlap({ s, t, rv: a.row, ru: b.row, oneBus }, pitch)) c += ON_EDGE;
    }
  }
  return c;
}

/** Each label against the other's edges and label. */
function labels(a: Seat, b: Seat, pitch: number): number {
  let c = 0;
  if (b.box !== undefined) c += hits(b.box, a, ROUTE.labelClear, pitch);
  if (a.box !== undefined) {
    c += hits(a.box, b, ROUTE.labelClear, pitch);
    if (b.box !== undefined && clash(a.box, b.box)) c++;
  }
  return c;
}

/** The box of a run's step badge on a row, or undefined for no badge or no row. */
function badgeOf(u: Visit, row: number, pitch: number): Box | undefined {
  return u.label === undefined || row < 0 ? undefined : badgeBox(u, u.label, row, pitch);
}

/** One seat's badge against the other seat's edges and label. */
function badgeAgainst(g: Box | undefined, other: Seat, pitch: number): number {
  if (g === undefined) return 0;
  const c = hits(g, other, STEP.clear, pitch);
  return other.box !== undefined && near(g, other.box, STEP.clear) ? c + 1 : c;
}

/**
 * A step's badge reaches across its run, past its label's box, and keeps clear of the other's edges, label and
 * badge there (specs/decisions, "Step badges ride the edge").
 */
function badges(a: Seat, b: Seat, pitch: number): number {
  const gv = badgeOf(a.v, a.row, pitch);
  const gu = badgeOf(b.v, b.row, pitch);
  let c = badgeAgainst(gu, a, pitch) + badgeAgainst(gv, b, pitch);
  if (gv !== undefined && gu !== undefined && near(gv, gu, STEP.clear)) c++;
  return c;
}

/** Whether a label or its badge leaves the gutter's top, or a badge sits on its arrowhead there. */
function topOut(v: Visit, rv: number, bv: Box, pitch: number): boolean {
  const g = badgeOf(v, rv, pitch);
  const head = v.label?.badge?.top ?? 0;
  const reach = head > 0 ? head + STEP.arrowClear : 0;
  const top = Math.min(bv.y0, g === undefined ? bv.y0 : g.y0 - reach);
  // An edge through the label leaves room for the arrowhead it may have there.
  const margin = v.label?.through === undefined ? EDGE_PAD : ROUTE.onArrow;
  return top < -pitch + margin - EPS;
}

/** The conflicts of runs on the rows of a gutter of this pitch. */
export function conflicts(pitch: number): Conflicts {
  const boxOf = (u: Visit, row: number): Box | undefined => {
    const lab = u.label;
    if (lab === undefined || row < 0) return undefined;
    return labelBox(lab, lab.mode, lab.x0, row, pitch);
  };
  const pair = (a: Seat, b: Seat): number =>
    runsOnEachOther(a, b) +
    stubsOnEachOther(a, b, pitch) +
    labels(a, b, pitch) +
    badges(a, b, pitch);
  const own = (v: Visit, rv: number, bv: Box): number => {
    const out = topOut(v, rv, bv, pitch) ? 1 : 0;
    // A label on its edge lies across the edge's own stubs on purpose.
    if (v.label?.mode === "on") return out;
    const across = { ...v, stubs: v.stubs.filter((s) => s.x !== v.label?.through) };
    return out + stubHits(bv, across, rv, ROUTE.labelClear, pitch);
  };
  return { boxOf, pair, own };
}
