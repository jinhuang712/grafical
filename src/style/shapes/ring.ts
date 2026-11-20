// A ring: a state machine's end, a ring around a smaller dot (specs/decisions, "Every layered diagram type").

import { dot } from "./dot.ts";
import { num } from "./draw.ts";
import type { ShapeDef } from "./types.ts";

/** The width of the ring between the edge of the outer circle and the edge of the dot inside it, in px. */
const RING_WIDTH = 5;

export const ring: ShapeDef = {
  ...dot,
  name: "ring",
  draw: (n) => {
    const rad = n.rect.w / 2;
    const cx = num(n.rect.x + rad);
    const cy = num(n.rect.y + rad);
    return [
      ...dot.draw(n),
      `<circle cx="${cx}" cy="${cy}" r="${num(rad - RING_WIDTH)}" fill="${n.stroke}"/>`,
    ];
  },
  sample: (s) => {
    const r = s.rect;
    const rad = r.h / 2 - s.sw / 2;
    return [
      ...dot.sample(s),
      `<circle cx="${num(r.x + r.w / 2)}" cy="${num(r.y + r.h / 2)}" r="${num(rad / 2)}" fill="${s.stroke}"/>`,
    ];
  },
};
