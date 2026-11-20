// How tall a gutter is for the tracks it holds (specs/decisions, "Styles set spacing as CSS does, and a later style
// wins"). Pure.

import { ROUTE } from "../../style/geometry.ts";
import { GRID } from "../base/snap.ts";
import type { Spacing } from "../base/space.ts";

/** How far a gutter's first track lies below its top, and its last track above its bottom. */
export function trackLead(sp: Spacing): number {
  return Math.max(ROUTE.endRun, sp.trackPitch);
}

/** The smallest gutter step that holds this many tracks, growing past the last step by its last increment. */
export function gutterHeight(rows: number, sp: Spacing): number {
  const need = (rows - 1) * sp.trackPitch + 2 * trackLead(sp);
  for (const h of sp.gutterSteps) if (h >= need) return h;
  const last = sp.gutterSteps[sp.gutterSteps.length - 1] ?? need;
  const prev = sp.gutterSteps[sp.gutterSteps.length - 2] ?? 0;
  // A gutter grows by one grid step at least, should its last two steps lie closer.
  const inc = Math.max(GRID, last - prev);
  let h = last;
  while (h < need) h += inc;
  return h;
}
