// A dot: a filled circle of one size, and no label drawn (DECISIONS.md, "Every layered diagram type").

import { corner, ellipseMeet, lineRoom, textInside, textTop } from "./common.ts";
import { num } from "./draw.ts";
import type { ShapeDef } from "./types.ts";

/** The one size of a dot and a ring (DECISIONS.md, "Every layered diagram type"). */
export const DOT = 24;

export const dot: ShapeDef = {
  name: "dot",
  dot: true,
  dashes: false,
  leftSlot: false,
  narrowsWithText: false,
  ownHeight: true,
  roomBeside: 0,
  box: () => ({ w: DOT, h: DOT }),
  lineRoom,
  textInside,
  textTop,
  corner,
  meet: ellipseMeet,
  draw: (n) => {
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
