// What a shape with a rectangular room for text answers the same way: a box, a pill, a cylinder and the
// small shapes that draw no text.

import type { Point, Rect } from "../core/geometry.ts";
import { SHAPE } from "./sizes.ts";
import type { Corner } from "./types.ts";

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

/** The corner of the node's own box, which a mark is centred on where the outline reaches it. */
export function corner(r: Rect, at: Corner): Point {
  return {
    x: at.endsWith("left") ? r.x : r.x + r.w,
    y: at.startsWith("top") ? r.y : r.y + r.h,
  };
}

/**
 * How far a half-ellipse lies from the line its tip touches: `depth` deep and `half` wide on each side of the tip, at
 * `off` from the tip.
 */
export function ellipseInset(depth: number, half: number, off: number): number {
  const d = Math.min(1, Math.abs(off) / half);
  return depth - depth * Math.sqrt(1 - d * d);
}

/** Where an edge along the node's side meets the ellipse that fills its box. */
export function ellipseMeet(r: Rect, end: Point, next: Point): Point {
  const hw = r.w / 2;
  const hh = r.h / 2;
  if (end.x === next.x) {
    const inset = ellipseInset(hh, hw, end.x - (r.x + hw));
    return { x: end.x, y: next.y < end.y ? r.y + inset : r.y + r.h - inset };
  }
  if (end.y === next.y) {
    const inset = ellipseInset(hw, hh, end.y - (r.y + hh));
    return { x: next.x < end.x ? r.x + inset : r.x + r.w - inset, y: end.y };
  }
  return end;
}

/** An outline that is the node: an edge meets it where it ends. */
export function meetAtEnd(_r: Rect, end: Point, _next: Point): Point {
  return end;
}
