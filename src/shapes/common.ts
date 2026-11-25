// What a shape with a rectangular room for text answers the same way: a box, a round box, a pill, a cylinder and the
// small shapes that draw no text.

import type { Point, Rect } from "../core/geometry.ts";
import { SHAPE } from "./sizes.ts";

/** The widest a line of text may be: the node's width less its padding. */
export function lineRoom(w: number): number {
  return w - 2 * SHAPE.textPad;
}

/** Does the text box `t` lie inside the node's padded box? */
export function textInside(r: Rect, t: Rect): boolean {
  const e = 1e-6;
  return (
    t.x >= r.x + SHAPE.textPad - e &&
    t.y >= r.y + SHAPE.textPadY - e &&
    t.x + t.w <= r.x + r.w - SHAPE.textPad + e &&
    t.y + t.h <= r.y + r.h - SHAPE.textPadY + e
  );
}

/** The top of a text block, centred in the node. */
export function textTop(r: Rect, blockH: number): number {
  const slack = (r.h - blockH) / 2;
  return r.y + slack;
}

/** An outline that is the node: an edge meets it where it ends. */
export function meetAtEnd(_r: Rect, end: Point, _next: Point): Point {
  return end;
}
