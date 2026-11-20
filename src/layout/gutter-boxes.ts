// The boxes one gutter's labels and step badges take (gutter.ts), in row px: row t lies at t * pitch.

import { ROUTE, STEP } from "../style/geometry.ts";
import type { Visit, VisitLabel } from "./route/index.ts";

/** Below this, two positions count as one. */
export const EPS = 1e-6;
/** How far a label on a run keeps from the run's corners. */
export const ON_CLEAR = 8;
/** How far a label beside a straight edge, or a badge beside its label, keeps from it: the label gap and the line. */
export const BESIDE_GAP = ROUTE.labelGap + 2;

/** A box in row px. */
export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Whether x lies strictly between a and b. */
export function inside(x: number, a: number, b: number): boolean {
  return x > a + EPS && x < b - EPS;
}

/** Vertical extent of a stub in row px: a top stub runs from the gutter's top to its row. */
export function spanAt(stub: { top: boolean }, row: number, pitch: number): [number, number] {
  if (row < 0) return [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
  const y = row * pitch;
  return stub.top ? [Number.NEGATIVE_INFINITY, y] : [y, Number.POSITIVE_INFINITY];
}

/** The top of a label seated by `mode` on a run at y. */
function labelTop(lab: VisitLabel, mode: VisitLabel["mode"], y: number): number {
  const gap = lab.through === undefined ? ROUTE.labelGap : ROUTE.throughGap;
  if (mode === "above") return y - gap - lab.h;
  if (mode === "below") return y + gap;
  return y - lab.h / 2;
}

/** The box a label takes when its run lies on layer `row`. */
export function labelBox(
  lab: VisitLabel,
  mode: VisitLabel["mode"],
  x0: number,
  row: number,
  pitch: number,
): Box {
  const y0 = labelTop(lab, mode, row * pitch);
  return { x0, x1: x0 + lab.w, y0, y1: y0 + lab.h };
}

/** Is the badge's end of a slot, from x0 across 2r, over the run? */
export function onRun(v: Visit, x0: number): boolean {
  return x0 >= v.lo - EPS && x0 + 2 * STEP.r <= v.hi + EPS;
}

/**
 * The square a step's badge takes when its run lies on layer `row` (specs/decisions, "Step badges ride the edge"):
 * centred on the run under the start of the label's text, or its end where the start is off the run; or on the edge
 * beside a label level with it.
 */
export function badgeBox(v: Visit, lab: VisitLabel, row: number, pitch: number): Box | undefined {
  if (lab.badge === undefined) return undefined;
  const r = STEP.r;
  const y = row * pitch;
  let x = onRun(v, lab.x0) ? lab.x0 + r : lab.x0 + lab.w - r;
  if (lab.mode === "beside") {
    x = lab.x0 >= v.hi - EPS ? lab.x0 - BESIDE_GAP : lab.x0 + lab.w + BESIDE_GAP;
  }
  return { x0: x - r, x1: x + r, y0: y - r, y1: y + r };
}
