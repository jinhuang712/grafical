// A cylinder: a store. Straight sides, an elliptical lid seen from a little above, and the curved front of its bottom.
// Its text drops below the lid, and the gutters beside its layer keep more room from it.

import type { Point, Rect } from "../../core/geometry.ts";
import { BOX, FRAME, ROUTE } from "../geometry.ts";
import { lineRoom, textInside } from "./common.ts";
import { num } from "./draw.ts";
import type { ShapeDef } from "./types.ts";

/**
 * A store is a cylinder inside its box: straight sides, an elliptical lid seen
 * from a little above, and the curved front of its bottom. The lid's back edge
 * touches the node top and the bottom's front edge the node bottom, so edges meet
 * the shape where they meet the node at its middle.
 */
function outline(
  r: Rect,
  fill: string,
  stroke: string,
  sw: number,
  ry: number = FRAME.storeLid,
): string[] {
  const hw = r.w / 2;
  const x0 = r.x;
  const x1 = r.x + r.w;
  const top = r.y + ry;
  const bottom = r.y + r.h - ry;
  const arc = (x: number, y: number, sweep: 0 | 1) =>
    `A${num(hw)} ${num(ry)} 0 0 ${sweep} ${num(x)} ${num(y)}`;
  const body =
    `M${num(x0)} ${num(top)}${arc(x1, top, 1)}L${num(x1)} ${num(bottom)}` +
    `${arc(x0, bottom, 1)}Z`;
  const lid = `M${num(x0)} ${num(top)}${arc(x1, top, 0)}`;
  return [
    `<path d="${body}" fill="${fill}" stroke="${stroke}" stroke-width="${num(sw)}"/>`,
    `<path d="${lid}" fill="none" stroke="${stroke}" stroke-width="${num(sw)}"/>`,
  ];
}

/**
 * How far below the node top (or above the node bottom) a store's outline lies at
 * x: the lid and the bottom are half-ellipses, so the outline leaves the box edge
 * away from the middle.
 */
function storeInset(r: Rect, x: number): number {
  const ry = FRAME.storeLid;
  const hw = r.w / 2;
  const d = Math.min(1, Math.abs(x - (r.x + hw)) / hw);
  return ry - ry * Math.sqrt(1 - d * d);
}

/** How near, in px, a route's end must lie to a store's top or bottom to count as ending on it. */
const ON_SIDE = 0.01;

export const cylinder: ShapeDef = {
  name: "cylinder",
  dot: false,
  leftSlot: true,
  narrowsWithText: false,
  ownHeight: false,
  roomBeside: ROUTE.storeRoom,
  box: (step) => BOX[step],
  lineRoom,
  textInside,
  /** The top of a node's text block, `blockH` tall: centred, and below the lid. */
  textTop(r, blockH) {
    const slack = (r.h - blockH) / 2;
    // A store's text drops below its lid, but keeps a lid's height from the bottom.
    const drop = Math.max(0, Math.min(FRAME.storeLid / 2, slack - FRAME.storeLid));
    return r.y + slack + drop;
  },
  meet(r: Rect, end: Point, next: Point): Point {
    if (end.x !== next.x) return end;
    const inset = storeInset(r, end.x);
    if (inset === 0) return end;
    if (Math.abs(end.y - r.y) < ON_SIDE && next.y < end.y) return { x: end.x, y: end.y + inset };
    const bottom = r.y + r.h;
    if (Math.abs(end.y - bottom) < ON_SIDE && next.y > end.y) return { x: end.x, y: end.y - inset };
    return end;
  },
  draw: (n) => outline(n.rect, n.fill, n.stroke, n.sw),
  sample: (s) => outline(s.rect, s.fill, s.stroke, s.sw, FRAME.legendLid),
};
