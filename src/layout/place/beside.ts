// The room between two boxes side by side in a row (specs/placement.md, "The column grid"): the column gap and the
// margins that face each other, or the room the label of a sideways edge between them takes, where that is larger.
// Neighbours of a layer and a node attached beside another both take it from here.

import { ROUTE, STEP } from "../base/sizes.ts";
import type { PlaceText } from "./across.ts";
import type { SideSlot } from "./sideways.ts";

/**
 * What each side of a sideways edge's label keeps from its node: the seat's pad, or more where the longer
 * arrowhead and its clear ask it. The label stands in the middle, so both sides keep it.
 */
function labelPad(slot: SideSlot, head: number): number {
  return slot.label === "on"
    ? ROUTE.onLabelPad
    : Math.max(ROUTE.sideLabelPad, head + STEP.arrowClear);
}

/** The room the label of sideways edge `id` takes between its two nodes, or undefined for an edge with no label. */
export function labelRoom(text: PlaceText, id: string, slot: SideSlot): number | undefined {
  const w = text.edgeLabelW(id);
  if (slot.label === undefined || w === undefined) return undefined;
  const pad = labelPad(slot, text.sideHead?.(id) ?? 0);
  return Math.max(w + 2 * pad, text.sideRoom?.(id) ?? 0);
}

/** The least room between the boxes of `left` and `right`, side by side in a row with `facing` margins between them. */
export type Beside = (left: string, right: string, facing: number) => number;

/** The least room between two boxes side by side in a row: the column gap and the facing margins, or a label's room. */
export function besideRoom(text: PlaceText, columnGap: number): Beside {
  const labels = new Map<string, number>();
  for (const [id, slot] of text.sideways) {
    const room = labelRoom(text, id, slot);
    if (room === undefined) continue;
    const key = `${slot.left}\u0000${slot.right}`;
    labels.set(key, Math.max(labels.get(key) ?? 0, room));
  }
  return (left, right, facing) =>
    Math.max(columnGap + facing, labels.get(`${left}\u0000${right}`) ?? 0);
}
