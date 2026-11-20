// Placing measured text into the scene. Text never decides a node size (specs/decisions, "Facts over coordinates"): it is
// wrapped to the room it is given, and whatever does not fit is left for the
// checker to report as overflow.

import type { Rect } from "../../core/geometry.ts";
import type { LabelAlign } from "../../model/objects/label.ts";
import type { PlacedText } from "../../scene/index.ts";
import type { TextRole } from "../../style/themes.ts";
import { TYPE_RAMP, type TypeRamp } from "../../style/themes.ts";
import type { Line, Measurer } from "../../text/types.ts";

/** The height one line of a role takes in a stack of lines. */
export function lineHeight(role: TextRole, m: Measurer, ramp: TypeRamp = TYPE_RAMP): number {
  return m.metrics(ramp[role]).lineHeight;
}

/** The height of the ink box of one line: ascent plus descent. */
export function lineBox(role: TextRole, m: Measurer, ramp: TypeRamp = TYPE_RAMP): number {
  const mt = m.metrics(ramp[role]);
  return mt.ascent + mt.descent;
}

/** Where a line meets its anchor: its start, its middle or its end, as a share of its width. */
const SHARE = { start: 0, middle: 0.5, end: 1 } as const;

/** Where stacked lines are placed. */
export interface LinesAt {
  x: number;
  top: number;
  /** The part of each line that meets `x`. A number is the fraction of the line there. */
  align: "start" | "middle" | "end" | number;
}

/**
 * Lines stacked from `top`, each taking one line height, and each starting at `x`,
 * centred on it or ending at it. The bbox is the union of the lines' ink boxes.
 */
export function placeLines(
  role: TextRole,
  lines: Line[],
  at: LinesAt,
  m: Measurer,
  ramp: TypeRamp = TYPE_RAMP,
): PlacedText {
  const { x, top, align } = at;
  const share = typeof align === "number" ? align : SHARE[align];
  const style = ramp[role];
  const mt = m.metrics(style);
  const ink = mt.ascent + mt.descent;
  const lead = (mt.lineHeight - ink) / 2;
  const runs: PlacedText["runs"] = [];
  let x0 = Number.POSITIVE_INFINITY;
  let x1 = Number.NEGATIVE_INFINITY;
  lines.forEach((line, i) => {
    const left = x - share * line.width;
    x0 = Math.min(x0, left);
    x1 = Math.max(x1, left + line.width);
    const baseline = top + i * mt.lineHeight + lead + mt.ascent;
    for (const r of line.runs) {
      runs.push({ text: r.text, face: r.face, size: style.size, x: left + r.dx, y: baseline });
    }
  });
  if (lines.length === 0) {
    x0 = x;
    x1 = x;
  }
  const bbox: Rect = {
    x: x0,
    y: top + lead,
    w: x1 - x0,
    h: lines.length === 0 ? 0 : (lines.length - 1) * mt.lineHeight + ink,
  };
  return { role, runs, bbox };
}

/** Where lines stated to align sit in a block from `x` that is `w` wide, by the anchor of placeLines. */
export function alignedIn(
  align: LabelAlign | undefined,
  x: number,
  w: number,
): { x: number; align: "start" | "middle" | "end" } {
  if (align === "left") return { x, align: "start" };
  if (align === "right") return { x: x + w, align: "end" };
  return { x: x + w / 2, align: "middle" };
}

/** One unwrapped line whose ink box has its top left corner at (x, top). */
export function placeLine(
  role: TextRole,
  text: string,
  at: { x: number; top: number },
  m: Measurer,
  ramp: TypeRamp = TYPE_RAMP,
): PlacedText {
  const { x, top } = at;
  const style = ramp[role];
  const mt = m.metrics(style);
  const line = m.measure(text, style);
  return {
    role,
    runs: line.runs.map((r) => ({
      text: r.text,
      face: r.face,
      size: style.size,
      x: x + r.dx,
      y: top + mt.ascent,
    })),
    bbox: { x, y: top, w: line.width, h: mt.ascent + mt.descent },
  };
}

/** A text with no words, at (x, y): where a label would sit when there is none to draw. */
export const empty = (role: PlacedText["role"], x: number, y: number): PlacedText => ({
  role,
  runs: [],
  bbox: { x, y, w: 0, h: 0 },
});
