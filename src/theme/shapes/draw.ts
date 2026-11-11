// The pieces of SVG that every shape's drawing is made of.

import type { Rect } from "../../scene.ts";

/** At most 2 decimals, no trailing zeros, never "-0". */
export function num(v: number): string {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? "0" : String(r);
}

export function rectAttrs(r: Rect): string {
  return `x="${num(r.x)}" y="${num(r.y)}" width="${num(r.w)}" height="${num(r.h)}"`;
}

export function dashAttr(dash: string | undefined): string {
  return dash ? ` stroke-dasharray="${dash}"` : "";
}

/** A rectangle with rounded corners, painted. */
export function rectOutline(
  r: Rect,
  rx: number,
  fill: string,
  stroke: string,
  sw: number,
  dash: string | undefined,
): string[] {
  return [
    `<rect ${rectAttrs(r)} rx="${num(rx)}" fill="${fill}" stroke="${stroke}" stroke-width="${num(sw)}"${dashAttr(dash)}/>`,
  ];
}
