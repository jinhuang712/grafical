// The pieces of SVG that every shape's drawing is made of.

import type { Point, Rect } from "../core/geometry.ts";

/** What a number is multiplied by before it is rounded to a whole and divided again: 100 keeps 2 decimals. */
const DECIMALS = 100;

/** At most 2 decimals, no trailing zeros, never "-0". */
export function num(v: number): string {
  const r = Math.round(v * DECIMALS) / DECIMALS;
  return r === 0 ? "0" : String(r);
}

/** The `x`, `y`, `width` and `height` attributes of a rectangle. */
export function rectAttrs(r: Rect): string {
  return `x="${num(r.x)}" y="${num(r.y)}" width="${num(r.w)}" height="${num(r.h)}"`;
}

/** The `stroke-dasharray` attribute for a dash, or nothing when there is none. */
export function dashAttr(dash: string | undefined): string {
  return dash ? ` stroke-dasharray="${dash}"` : "";
}

/** What an outline is painted with: a fill, a border, and the border's width and dash. */
export interface OutlinePaint {
  fill: string;
  stroke: string;
  sw: number;
  dash: string | undefined;
}

/** A rectangle with rounded corners, painted. */
export function rectOutline(r: Rect, rx: number, paint: OutlinePaint): string[] {
  const { fill, stroke, sw, dash } = paint;
  return [
    `<rect ${rectAttrs(r)} rx="${num(rx)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(sw)}"${dashAttr(dash)}/>`,
  ];
}

/** A path, painted. */
export function pathOutline(d: string, paint: OutlinePaint): string {
  const { fill, stroke, sw, dash } = paint;
  return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${num(sw)}"${dashAttr(dash)}/>`;
}

/** A closed outline of straight sides through its corners, painted. */
export function polygonOutline(corners: readonly Point[], paint: OutlinePaint): string[] {
  const d = corners.map((c, i) => `${i === 0 ? "M" : "L"}${num(c.x)} ${num(c.y)}`).join("");
  return [pathOutline(`${d}Z`, paint)];
}
