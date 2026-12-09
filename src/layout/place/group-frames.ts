// The boxes drawn around groups across, and where their labels sit (DECISIONS.md, "A region's label sits at a
// fraction of a side"): the room each label takes, the sides of each box and how far its border and label reach.

import { GRID } from "../../core/geometry.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { labelOf, titleOf as titleIn } from "../../objects/labels.ts";
import type { GroupTitle } from "../../objects/texts/label.ts";
import { GROUP } from "../base/sizes.ts";
import { ceilTo } from "../base/snap.ts";
import type { PGroup, PlaceText } from "./across.ts";
import type { Across, TitleRoom } from "./column-facts.ts";
import type { GroupTree } from "./group-tree.ts";

/** Whether `id` is a group of the diagram. */
const isGroup = (d: Diagram, id: string) => d.groups?.some((x) => x.id === id) === true;

/**
 * The room each group's label takes past its members. A stated label place takes only its own room
 * (DECISIONS.md, "A region's label sits at a fraction of a side"): a strip inside the box beside its layers, or
 * room past its left or right side. No node moves for it; the router keeps the edges off it where it can, and where an
 * edge still runs under it, the write is refused as title-blocked (DECISIONS.md, "What a drawn thing keeps off
 * follows where its place comes from").
 */
export function titleRoom(d: Diagram, text: PlaceText, tree: GroupTree): TitleRoom {
  const titleOf = (g: string) => (isGroup(d, g) ? titleIn(labelOf(d, g)) : undefined);
  const besideLayers = (g: string) => atSide({ titleAt: titleOf(g) });
  const strip = (g: string): { left: number; right: number } => {
    const at = titleOf(g);
    if (!atSide({ titleAt: at }) || at?.place !== "inside") return { left: 0, right: 0 };
    const w = ceilTo(
      text.groupLabelW(g) + 2 * GROUP.labelClear + GROUP.labelInset - GROUP.pad,
      GRID,
    );
    return at.side === "left" ? { left: w, right: 0 } : { left: 0, right: w };
  };
  const outRoom = (g: string): { left: number; right: number } => {
    const at = titleOf(g);
    if (!atSide({ titleAt: at }) || at?.place !== "outside") return { left: 0, right: 0 };
    const w = ceilTo(GROUP.outsideGap + text.groupLabelW(g), GRID);
    return at.side === "left" ? { left: w, right: 0 } : { left: 0, right: w };
  };
  const labelSpan = (g: string) =>
    besideLayers(g) ? 0 : text.groupLabelW(g) + 2 * GROUP.labelInset;
  const grows = (g: string): boolean =>
    strip(g).left + strip(g).right + outRoom(g).left + outRoom(g).right > 0 ||
    tree.innerOf(g).some(grows);
  return { strip, outRoom, labelSpan, grows };
}

/**
 * The sides of each group's box, once its members have their x: past its members by a padding per level, past its
 * label, and past each inner box by a padding.
 */
function groupSides(a: Across): (g: string) => [number, number] {
  const { tree, title } = a;
  const sides = new Map<string, [number, number]>();
  const sideOf = (g: string): [number, number] => {
    const known = sides.get(g);
    if (known !== undefined) return known;
    const ms = tree.membersOf.get(g) ?? [];
    const room = title.strip(g);
    const x0 = Math.min(
      ...ms.map((m) => m.x - GROUP.pad * tree.levels(m, g) - room.left),
      ...tree
        .innerOf(g)
        .filter(title.grows)
        .map((c) => sideOf(c)[0] - title.outRoom(c).left - GROUP.pad - room.left),
    );
    const x1 = Math.max(
      ...ms.map((m) => m.x + m.w + GROUP.pad * tree.levels(m, g) + room.right),
      x0 + title.labelSpan(g),
      ...tree.innerOf(g).map((c) => sideOf(c)[1] + title.outRoom(c).right + GROUP.pad + room.right),
    );
    sides.set(g, [x0, x1]);
    return [x0, x1];
  };
  return sideOf;
}

/** Each boxed group that holds a node, as a box with its label, once its members have their x. */
export function frameGroups(a: Across): PGroup[] {
  const { tree } = a;
  const sideOf = groupSides(a);
  const groups: PGroup[] = [];
  for (const g of tree.ids) {
    const ms = tree.membersOf.get(g);
    if (ms === undefined) continue;
    const [x0, x1] = sideOf(g);
    const frame: PGroup = {
      id: g,
      label: (isGroup(a.d, g) ? labelOf(a.d, g)?.text : undefined) ?? g,
      members: ms.map((m) => m.id),
      top: Math.min(...ms.map((m) => m.layer)),
      bottom: Math.max(...ms.map((m) => m.layer)),
      x0,
      x1,
      labelX: x0 + GROUP.labelInset,
      labelW: a.text.groupLabelW(g),
    };
    const at = isGroup(a.d, g) ? titleIn(labelOf(a.d, g)) : undefined;
    // A label at a stated place sits there; one the agent did not place is seated once
    // its edges are drawn (layout/index.ts).
    if (at !== undefined) {
      frame.titleAt = at;
      frame.labelX = titleX(frame);
    }
    const parent = tree.parentOf(g);
    if (parent !== undefined) frame.parent = parent;
    groups.push(frame);
  }
  return groups;
}

/** Whether a group's label sits beside its layers, inside or outside its left or right side. */
export const atSide = (g: { titleAt?: GroupTitle | undefined }): boolean =>
  g.titleAt?.side === "left" || g.titleAt?.side === "right";

/** Whether a group's label sits outside this side of its box. */
export const outsideOf = (g: { titleAt?: GroupTitle | undefined }, side: GroupTitle["side"]) =>
  g.titleAt?.side === side && g.titleAt.place === "outside";

/** How far a group's border and a label outside its left or right side reach across. */
export function reach(g: PGroup): [number, number] {
  const w = GROUP.outsideGap + g.labelW;
  return [g.x0 - (outsideOf(g, "left") ? w : 0), g.x1 + (outsideOf(g, "right") ? w : 0)];
}

/** The left end of a label at its stated place: its own point at the fraction meets the side's. */
function titleX(g: PGroup): number {
  const at = g.titleAt as GroupTitle;
  const inside = at.place === "inside";
  if (at.side === "left")
    return inside ? g.x0 + GROUP.labelInset : g.x0 - GROUP.outsideGap - g.labelW;
  if (at.side === "right") {
    return inside ? g.x1 - GROUP.labelInset - g.labelW : g.x1 + GROUP.outsideGap;
  }
  const inset = inside ? GROUP.labelInset : 0;
  return g.x0 + inset + at.at * (g.x1 - g.x0 - 2 * inset - g.labelW);
}
