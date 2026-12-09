// A circle that holds text. Its text lies inside it, so its room narrows as the text block grows. A node with a multiple
// of its width or its height draws it as an ellipse.

import { corner, ellipseMeet, textTop } from "./common.ts";
import { dot } from "./dot.ts";
import { dashAttr, num } from "./draw.ts";
import { SHAPE, type SizeStep } from "./sizes.ts";
import type { ShapeDef } from "./types.ts";

/** How wide and high a circle is per size step: medium holds two short lines of about 60 px. */
const ACROSS: Record<SizeStep, number> = { s: 64, m: 88, l: 120 };

/** How far in from each side of its box a circle's outline lies at 45 degrees, as a share of the side. */
const DIAGONAL = (1 - Math.SQRT1_2) / 2;

export const circle: ShapeDef = {
  name: "circle",
  dot: false,
  dashes: true,
  leftSlot: false,
  narrowsWithText: true,
  ownHeight: true,
  roomBeside: 0,
  box: (step) => ({ w: ACROSS[step], h: ACROSS[step] }),
  /** A padded block of width tw and height th fits an ellipse when (tw/w)² + (th/h)² <= 1. */
  lineRoom(w, h, blockH) {
    const share = Math.min(1, (blockH + 2 * SHAPE.textPadY) / h);
    return Math.max(0, w * Math.sqrt(1 - share * share) - 2 * SHAPE.textPad);
  },
  textInside(r, t) {
    const e = 1e-6;
    // The corner of the text farthest from the middle, padded, stays inside the ellipse.
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const dx = Math.max(Math.abs(t.x - cx), Math.abs(t.x + t.w - cx)) + SHAPE.textPad;
    const dy = Math.max(Math.abs(t.y - cy), Math.abs(t.y + t.h - cy)) + SHAPE.textPadY;
    return (dx / (r.w / 2)) ** 2 + (dy / (r.h / 2)) ** 2 <= 1 + e;
  },
  textTop,
  corner(r, at) {
    const inner = {
      x: r.x + r.w * DIAGONAL,
      y: r.y + r.h * DIAGONAL,
      w: r.w * (1 - 2 * DIAGONAL),
      h: r.h * (1 - 2 * DIAGONAL),
    };
    return corner(inner, at);
  },
  meet: ellipseMeet,
  draw(n) {
    const rx = n.rect.w / 2;
    const ry = n.rect.h / 2;
    const at = `cx="${num(n.rect.x + rx)}" cy="${num(n.rect.y + ry)}" rx="${num(rx)}" ry="${num(ry)}"`;
    const paint = `fill="${n.fill}" stroke="${n.stroke}" stroke-width="${num(n.sw)}"`;
    return [`<ellipse ${at} ${paint}${dashAttr(n.dash)}/>`];
  },
  sample: dot.sample,
};
