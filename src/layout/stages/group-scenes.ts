// The groups' boxes in the scene: each with its label and sublabel seated in its head, foot or side, its look and its
// depth, outer boxes first. Pure.

import type { Rect } from "../../core/geometry.ts";
import { lookOf } from "../../theme/look.ts";
import { firstClear } from "../base/along.ts";
import { empty, placeLine } from "../base/lines.ts";
import { GROUP } from "../base/sizes.ts";
import { atSide, outsideOf } from "../place/group-frames.ts";
import type { PlacedText, SceneGroup } from "../scene/scene.ts";
import { thingsOf } from "../scene/things.ts";
import { clearOf, drawnOf } from "./drawn.ts";
import { type Assembled, type Framed, layerH, MIDDLE } from "./scene-base.ts";

type FGroup = Framed["groups"][number];

/** How deep a group sits: 1 for a group in no other, and one more for each group around it. */
function depthOf(groups: readonly FGroup[], g: FGroup): number {
  const parent = groups.find((p) => p.id === g.parent);
  return parent === undefined ? 1 : 1 + depthOf(groups, parent);
}

/** The groups' boxes, outer boxes first, so that each is drawn under the boxes inside it. */
export function groupScenes(c: Framed, assembled: Assembled): SceneGroup[] {
  const { groups } = c;
  return groups
    .map((g, k) => ({ g, k }))
    .sort((a, b) => depthOf(groups, a.g) - depthOf(groups, b.g) || a.k - b.k)
    .map(({ g }) => groupScene(c, assembled, g));
}

/** How far below where a label is placed its ink's middle lies. */
function middleOf(c: Framed, text: string): number {
  const b = placeLine("group-label", text, { x: 0, top: 0 }, c.m, c.T).bbox;
  return b.y + b.h / 2;
}

/**
 * Where a label the agent did not place starts: the leftmost seat in its group's head, every
 * 4 px, that no edge and no edge's label comes nearer than the engine keeps its edges. No edge or node moves for it: where no seat is clear, it sits at
 * the left, and the write is refused as title-blocked (DECISIONS.md, "A text the engine seats moves no node and no edge").
 */
function groupSeat(c: Framed, assembled: Assembled, g: FGroup, ly: number): number {
  const { centre, m, T } = c;
  const first = centre + g.x0 + GROUP.labelInset;
  if (!c.withText) return first;
  const last = centre + g.x1 - GROUP.labelInset - g.labelW;
  // The label and its sublabel take one span, as high as the label.
  const ink = placeLine("group-label", g.label, { x: first, top: ly }, m, T).bbox;
  const clr = GROUP.labelClear;
  // What is drawn so far: the picture's own words and the texts at its sides, and the edges as routed with their
  // labels' slots. The frames are drawn with the titles.
  const edges = [...assembled].map(([id, a]) => ({
    id,
    points: a.points,
    ...(a.label === undefined ? {} : { label: { bbox: a.label } }),
  }));
  const room = thingsOf({ ...drawnOf(c), edges }).filter((t) => t.what !== "frame");
  const clear = (x: number) =>
    clearOf({ x: x - clr, y: ink.y - clr, w: g.labelW + 2 * clr, h: ink.h + 2 * clr }, room);
  return firstClear({ lo: first, hi: last }, "up", clear) ?? first;
}

/** The top of the head a group's label sits in: its head, its foot, or a head's height outside its top or bottom side. */
function headTop(c: Framed, g: FGroup, y0: number, y1: number): number {
  if (outsideOf(g, "top")) return y0 - GROUP.head;
  if (outsideOf(g, "bottom")) return y1;
  if (c.inFoot(g)) return y1 - GROUP.head;
  return y0;
}

/** Where a group's label is placed down the page: in its head or foot, or along its side beside its layers. */
function groupLabelY(c: Framed, g: FGroup, y0: number, y1: number): number {
  if (!atSide(g)) return headTop(c, g, y0, y1) + GROUP.labelTop;
  const mid = c.withText ? middleOf(c, g.label) : 0;
  const along = g.titleAt?.at ?? MIDDLE;
  return y0 + GROUP.labelTop + along * (y1 - y0 - 2 * GROUP.labelTop - 2 * mid);
}

/** A group's label where its seat is, and the sublabel after it when the group has one. */
function groupLabels(
  c: Framed,
  assembled: Assembled,
  g: FGroup,
  [y0, y1]: [number, number],
): { label: PlacedText; sublabel?: PlacedText } {
  const { m, T } = c;
  const ly = groupLabelY(c, g, y0, y1);
  const lx = g.titleAt === undefined ? groupSeat(c, assembled, g, ly) : c.centre + g.labelX;
  if (!c.withText) return { label: empty("group-label", lx, ly) };
  const label = placeLine("group-label", g.label, { x: lx, top: ly }, m, T);
  const sub = c.labels.get(g.id)?.sublabel;
  if (sub === undefined) return { label };
  const x = lx + c.labelW(g) + GROUP.sublabelGap;
  return { label, sublabel: placeLine("group-sublabel", sub, { x, top: ly }, m, T) };
}

/** One group's box, its label and sublabel, its look and its depth. */
function groupScene(c: Framed, assembled: Assembled, g: FGroup): SceneGroup {
  const { d, layerTops } = c;
  const y0 = (layerTops[g.top] ?? 0) - c.heads(g) + c.outside(g, "top");
  const y1 = (layerTops[g.bottom] ?? 0) + layerH(c, g.bottom) + c.pads(g) - c.outside(g, "bottom");
  const rect: Rect = { x: c.centre + g.x0, y: y0, w: g.x1 - g.x0, h: y1 - y0 };
  const own = d.groups?.find((x) => x.id === g.id);
  const groupLook = lookOf(d, own, d.groups);
  const { label, sublabel } = groupLabels(c, assembled, g, [y0, y1]);
  const out: SceneGroup = { id: g.id, rect, label, members: g.members };
  if (groupLook !== undefined) out.look = groupLook;
  if (own?.type !== undefined) out.type = own.type;
  const depth = depthOf(c.groups, g);
  if (depth > 1) out.depth = depth;
  if (sublabel !== undefined) out.sublabel = sublabel;
  if (g.titleAt !== undefined) out.stated = true;
  return out;
}
