// A document: a sheet whose foot is a wave, low on the left and high on the right. Its text sits a little higher, above
// the wave.

import type { Point, Rect } from "../core/geometry.ts";
import { corner, lineRoom, textInside } from "./common.ts";
import { num, type OutlinePaint, pathOutline } from "./draw.ts";
import { BOX, SHAPE } from "./sizes.ts";
import type { ShapeDef } from "./types.ts";

/** Half the height of the wave of a document drawn as a legend sample. */
const SAMPLE_WAVE = 1.5;

/** The degree of the wave's curve: its control points stand a third of the width apart, so it runs across evenly. */
const CUBIC = 3;

/**
 * How far the control points of the wave's curve lie from its middle line, for each px the wave swings: the curve's
 * height is 3 · pull · t(1 − t)(1 − 2t), which is 1 / (2√3) of the pull at its highest.
 */
const PULL = 2 * Math.sqrt(CUBIC);

/** The sheet, whose foot runs from right to left. */
function outline(r: Rect, wave: number, paint: OutlinePaint): string[] {
  const right = r.x + r.w;
  const mid = r.y + r.h - wave;
  const pull = wave * PULL;
  const foot =
    `C${num(right - r.w / CUBIC)} ${num(mid - pull)} ${num(r.x + r.w / CUBIC)} ${num(mid + pull)} ` +
    `${num(r.x)} ${num(mid)}`;
  return [
    pathOutline(
      `M${num(r.x)} ${num(r.y)}L${num(right)} ${num(r.y)}L${num(right)} ${num(mid)}${foot}Z`,
      paint,
    ),
  ];
}

/** The height of the foot at x. */
function footAt(r: Rect, x: number): number {
  const t = (x - r.x) / r.w;
  return r.y + r.h - SHAPE.wave + CUBIC * SHAPE.wave * PULL * t * (1 - t) * (1 - 2 * t);
}

export const document: ShapeDef = {
  name: "document",
  dot: false,
  dashes: true,
  leftSlot: true,
  narrowsWithText: false,
  ownHeight: false,
  roomBeside: 0,
  box: (step) => BOX[step],
  lineRoom,
  textInside,
  /** The top of a node's text block, `blockH` tall: centred above the wave, and never out of the sheet's padding. */
  textTop(r, blockH) {
    const slack = (r.h - blockH) / 2;
    return r.y + slack - Math.max(0, Math.min(SHAPE.wave, slack - SHAPE.textPadY));
  },
  corner(r, at) {
    const c = corner(r, at);
    return at.startsWith("top") ? c : { x: c.x, y: c.y - SHAPE.wave };
  },
  meet(r: Rect, end: Point, next: Point): Point {
    if (end.x !== next.x || next.y < end.y) return end;
    return { x: end.x, y: footAt(r, end.x) };
  },
  draw: (n) => outline(n.rect, SHAPE.wave, n),
  sample: (s) => outline(s.rect, SAMPLE_WAVE, s),
};
