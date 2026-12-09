// What a shape with a flat top and a flat foot between two sides that are not upright answers the same way: a
// parallelogram, a hexagon and a pipe. An edge meets it where its outline lies: on its top or its foot, which may lean
// or curve near a corner where a crowded side puts a port, or on a side at the edge's height.

import type { Point, Rect } from "../core/geometry.ts";
import { textInside, textTop } from "./common.ts";
import { BOX, SHAPE } from "./sizes.ts";
import type { ShapeDef } from "./types.ts";

/** How far a shape's left and right side lie inside its box at one height. */
export interface Sides {
  left: number;
  right: number;
}

/** How far a shape's top and foot lie inside its box at one place across. */
export interface Ends {
  top: number;
  foot: number;
}

/** What each such shape says itself: its name, its outline, its corners, and where its outline lies across and down. */
interface Own extends Pick<ShapeDef, "name" | "corner" | "draw" | "sample"> {
  sidesAt: (r: Rect, y: number) => Sides;
  endsAt: (r: Rect, x: number) => Ends;
}

/** A shape with a flat top and a flat foot, from what it says itself. */
export function flatTopped({ sidesAt, endsAt, ...own }: Own): ShapeDef {
  return {
    ...own,
    dot: false,
    dashes: true,
    leftSlot: true,
    narrowsWithText: false,
    ownHeight: false,
    roomBeside: 0,
    box: (step) => BOX[step],
    lineRoom: (w) => w - 2 * SHAPE.sideRoom,
    textInside(r, t) {
      const aside = SHAPE.sideRoom - SHAPE.textPad;
      return textInside({ ...r, x: r.x + aside, w: r.w - 2 * aside }, t);
    },
    textTop,
    meet(r: Rect, end: Point, next: Point): Point {
      if (end.x === next.x) {
        const { top, foot } = endsAt(r, end.x);
        return { x: end.x, y: next.y < end.y ? r.y + top : r.y + r.h - foot };
      }
      if (end.y !== next.y) return end;
      const { left, right } = sidesAt(r, end.y);
      return { x: next.x < end.x ? r.x + left : r.x + r.w - right, y: end.y };
    },
  };
}
