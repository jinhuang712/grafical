// A hexagon: a flat top and foot, and a tip at the middle of each side. A flowchart draws a preparation as one.

import type { Point, Rect } from "../core/geometry.ts";
import { corner } from "./common.ts";
import { polygonOutline } from "./draw.ts";
import { flatTopped } from "./flat-topped.ts";
import { SHAPE } from "./sizes.ts";

/** How far the tips of a hexagon drawn as a legend sample stand out, in px. */
const SAMPLE_SLANT = 4;

/** Its corners, clockwise from the top left. */
function corners(r: Rect, slant: number): Point[] {
  const cy = r.y + r.h / 2;
  return [
    { x: r.x + slant, y: r.y },
    { x: r.x + r.w - slant, y: r.y },
    { x: r.x + r.w, y: cy },
    { x: r.x + r.w - slant, y: r.y + r.h },
    { x: r.x + slant, y: r.y + r.h },
    { x: r.x, y: cy },
  ];
}

export const hexagon = flatTopped({
  name: "hexagon",
  sidesAt(r, y) {
    const half = r.h / 2;
    const inset = (SHAPE.slant * Math.abs(y - (r.y + half))) / half;
    return { left: inset, right: inset };
  },
  endsAt(r, x) {
    const into = Math.min(x - r.x, r.x + r.w - x);
    const inset = (r.h / 2) * (Math.max(0, SHAPE.slant - into) / SHAPE.slant);
    return { top: inset, foot: inset };
  },
  corner(r, at) {
    const c = corner(r, at);
    return { x: c.x + (at.endsWith("left") ? SHAPE.slant : -SHAPE.slant), y: c.y };
  },
  draw: (n) => polygonOutline(corners(n.rect, SHAPE.slant), n),
  sample: (s) => polygonOutline(corners(s.rect, SAMPLE_SLANT), s),
});
