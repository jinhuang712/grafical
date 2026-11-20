// A dot: a state machine's start, one size, filled, and no label drawn (specs/decisions, "Every layered diagram type").

import type { Point, Rect } from "../../core/geometry.ts";
import { lineRoom, textInside, textTop } from "./common.ts";
import { num } from "./draw.ts";
import type { ShapeDef } from "./types.ts";

/** The one size of a state machine's start and end dots (specs/decisions, "Every layered diagram type"). */
export const DOT = 24;

/** Where an edge along the node's side meets a dot's round outline. */
export function circleMeet(r: Rect, end: Point, next: Point): Point {
  const rad = r.w / 2;
  const cx = r.x + rad;
  const cy = r.y + rad;
  if (end.x === next.x) {
    const dx = Math.min(rad, Math.abs(end.x - cx));
    const inset = rad - Math.sqrt(rad * rad - dx * dx);
    return { x: end.x, y: next.y < end.y ? r.y + inset : r.y + r.h - inset };
  }
  if (end.y === next.y) {
    const dy = Math.min(rad, Math.abs(end.y - cy));
    const inset = rad - Math.sqrt(rad * rad - dy * dy);
    return { x: next.x < end.x ? r.x + inset : r.x + r.w - inset, y: end.y };
  }
  return end;
}

export const dot: ShapeDef = {
  name: "dot",
  dot: true,
  leftSlot: false,
  narrowsWithText: false,
  ownHeight: true,
  roomBeside: 0,
  box: () => ({ w: DOT, h: DOT }),
  lineRoom,
  textInside,
  textTop,
  meet: circleMeet,
  draw: (n) => {
    // A start is a filled dot.
    const rad = n.rect.w / 2;
    const cx = num(n.rect.x + rad);
    const cy = num(n.rect.y + rad);
    return [
      `<circle cx="${cx}" cy="${cy}" r="${num(rad)}" fill="${n.fill}" stroke="${n.stroke}" stroke-width="${num(n.sw)}"/>`,
    ];
  },
  sample: (s) => {
    const r = s.rect;
    const rad = r.h / 2 - s.sw / 2;
    const paint = `fill="${s.fill}" stroke="${s.stroke}" stroke-width="${num(s.sw)}"`;
    return [
      `<circle cx="${num(r.x + r.w / 2)}" cy="${num(r.y + r.h / 2)}" r="${num(rad)}" ${paint}/>`,
    ];
  },
};
