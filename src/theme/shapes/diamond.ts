// A diamond: a decision. Its text lies inside the slanted sides, so its room narrows as the text block grows.

import type { Point, Rect } from "../../core/geometry.ts";
import type { SizeStep } from "../../model/objects/style.ts";
import { FRAME } from "../geometry.ts";
import { textTop } from "./common.ts";
import { dashAttr, num } from "./draw.ts";
import type { DrawnNode, SampleOf, ShapeDef } from "./types.ts";

/**
 * A decision's box per size step (specs/decisions, "Every layered diagram type"). A diamond holds text only in its middle, so
 * its box is larger than a plain box of the same step: medium fits "Within 30
 * days?" on one line, large two short lines of about 115 px.
 */
export const DIAMOND: Record<SizeStep, { w: number; h: number }> = {
  s: { w: 136, h: 64 },
  m: { w: 184, h: 80 },
  l: { w: 232, h: 96 },
};

/** Where an edge along the node's side meets a diamond's slanted outline. */
export function diamondMeet(r: Rect, end: Point, next: Point): Point {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  if (end.x === next.x) {
    // Down into the top, or up into the bottom: the outline is this far in at x.
    const inset = (r.h / 2) * Math.min(1, Math.abs(end.x - cx) / (r.w / 2));
    return { x: end.x, y: next.y < end.y ? r.y + inset : r.y + r.h - inset };
  }
  if (end.y === next.y) {
    const inset = (r.w / 2) * Math.min(1, Math.abs(end.y - cy) / (r.h / 2));
    return { x: next.x < end.x ? r.x + inset : r.x + r.w - inset, y: end.y };
  }
  return end;
}

/** A diamond on a node. */
export function diamondDraw(n: DrawnNode): string[] {
  const r = n.rect;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const d = `M${num(cx)} ${num(r.y)}L${num(r.x + r.w)} ${num(cy)}L${num(cx)} ${num(r.y + r.h)}L${num(r.x)} ${num(cy)}Z`;
  return [
    `<path d="${d}" fill="${n.fill}" stroke="${n.stroke}" stroke-width="${num(n.sw)}"${dashAttr(n.dash)}/>`,
  ];
}

/** A diamond in a legend sample, `hw` wide on each side of the middle. */
export function diamondSample(s: SampleOf, hw: number): string[] {
  const r = s.rect;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const d = `M${num(cx)} ${num(r.y)}L${num(cx + hw)} ${num(cy)}L${num(cx)} ${num(r.y + r.h)}L${num(cx - hw)} ${num(cy)}Z`;
  const paint = `fill="${s.fill}" stroke="${s.stroke}" stroke-width="${num(s.sw)}"`;
  return [`<path d="${d}" ${paint}${dashAttr(s.dash)}/>`];
}

export const diamond: ShapeDef = {
  name: "diamond",
  dot: false,
  leftSlot: false,
  narrowsWithText: true,
  ownHeight: true,
  roomBeside: 0,
  box: (step) => DIAMOND[step],
  /**
   * The widest a line of a node's text may be, for a text block `blockH` tall. In a
   * diamond, a padded block of width tw and height th fits when tw/w + th/h <= 1,
   * so a taller block leaves narrower lines.
   */
  lineRoom: (w, h, blockH) =>
    Math.max(0, w * (1 - (blockH + 2 * FRAME.textPadY) / h) - 2 * FRAME.textPad),
  textInside(r, t) {
    const e = 1e-6;
    // The corner of the node farthest from the middle, padded, stays inside the diamond.
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const dx = Math.max(Math.abs(t.x - cx), Math.abs(t.x + t.w - cx)) + FRAME.textPad;
    const dy = Math.max(Math.abs(t.y - cy), Math.abs(t.y + t.h - cy)) + FRAME.textPadY;
    return dx / (r.w / 2) + dy / (r.h / 2) <= 1 + e;
  },
  textTop,
  meet: diamondMeet,
  draw: diamondDraw,
  // The diamond a decision draws is as wide as its node.
  sample: (s) => diamondSample(s, s.rect.w / 2),
};
