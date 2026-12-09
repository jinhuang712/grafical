// A pipe: a cylinder on its side, with its open end on the right. What goes in at one end comes out at the other, as
// the messages of a queue do.

import type { Rect } from "../core/geometry.ts";
import { corner, ellipseInset } from "./common.ts";
import { num, type OutlinePaint, pathOutline } from "./draw.ts";
import { flatTopped } from "./flat-topped.ts";
import { SHAPE } from "./sizes.ts";

/** Half the width of the round ends of a pipe drawn as a legend sample. */
const SAMPLE_END = 2.5;

/** The body, whose ends reach the sides of the box at its middle, and the near edge of its open end. */
function outline(r: Rect, rx: number, paint: OutlinePaint): string[] {
  const left = r.x + rx;
  const right = r.x + r.w - rx;
  const cy = r.y + r.h / 2;
  const foot = r.y + r.h;
  const arc = (x: number, y: number, sweep: 0 | 1) =>
    `A${num(rx)} ${num(r.h / 2)} 0 0 ${sweep} ${num(x)} ${num(y)}`;
  const body =
    `M${num(left)} ${num(r.y)}L${num(right)} ${num(r.y)}${arc(r.x + r.w, cy, 1)}${arc(right, foot, 1)}` +
    `L${num(left)} ${num(foot)}${arc(r.x, cy, 1)}${arc(left, r.y, 1)}Z`;
  const end = `M${num(right)} ${num(r.y)}${arc(right, foot, 0)}`;
  return [pathOutline(body, paint), pathOutline(end, { ...paint, fill: "none" })];
}

export const pipe = flatTopped({
  name: "pipe",
  sidesAt(r, y) {
    const inset = ellipseInset(SHAPE.pipeEnd, r.h / 2, y - (r.y + r.h / 2));
    return { left: inset, right: inset };
  },
  endsAt(r, x) {
    const into = Math.min(x - r.x, r.x + r.w - x);
    const inset = ellipseInset(r.h / 2, SHAPE.pipeEnd, Math.max(0, SHAPE.pipeEnd - into));
    return { top: inset, foot: inset };
  },
  corner(r, at) {
    const c = corner(r, at);
    return { x: c.x + (at.endsWith("left") ? SHAPE.pipeEnd : -SHAPE.pipeEnd), y: c.y };
  },
  draw: (n) => outline(n.rect, SHAPE.pipeEnd, n),
  sample: (s) => outline(s.rect, SAMPLE_END, s),
});
