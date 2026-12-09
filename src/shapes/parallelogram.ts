// A parallelogram: both sides lean to the right, from its foot to its top. A flowchart draws what comes in or goes
// out as one.

import type { Point, Rect } from "../core/geometry.ts";
import { corner } from "./common.ts";
import { polygonOutline } from "./draw.ts";
import { flatTopped } from "./flat-topped.ts";
import { SHAPE } from "./sizes.ts";

/** How far the sides of a parallelogram drawn as a legend sample lean, in px. */
const SAMPLE_SLANT = 5;

/** Its corners, clockwise from the top left. */
function corners(r: Rect, slant: number): Point[] {
  return [
    { x: r.x + slant, y: r.y },
    { x: r.x + r.w, y: r.y },
    { x: r.x + r.w - slant, y: r.y + r.h },
    { x: r.x, y: r.y + r.h },
  ];
}

export const parallelogram = flatTopped({
  name: "parallelogram",
  sidesAt(r, y) {
    const down = (y - r.y) / r.h;
    return { left: SHAPE.slant * (1 - down), right: SHAPE.slant * down };
  },
  endsAt(r, x) {
    const lean = (into: number) => (r.h * Math.max(0, SHAPE.slant - into)) / SHAPE.slant;
    return { top: lean(x - r.x), foot: lean(r.x + r.w - x) };
  },
  corner(r, at) {
    const c = corner(r, at);
    if (at === "top-left") return { x: c.x + SHAPE.slant, y: c.y };
    if (at === "bottom-right") return { x: c.x - SHAPE.slant, y: c.y };
    return c;
  },
  draw: (n) => polygonOutline(corners(n.rect, SHAPE.slant), n),
  sample: (s) => polygonOutline(corners(s.rect, SAMPLE_SLANT), s),
});
