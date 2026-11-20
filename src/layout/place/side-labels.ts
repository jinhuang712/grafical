// Where the label of an edge that runs sideways between neighbours sits across (specs/labels.md): in the middle of
// the room placement left it between the two nodes, or between a node and a lane's side.

import { ROUTE } from "../../style/geometry.ts";
import type { PGroup, PLane, PlaceText, PNode } from "./across.ts";
import type { GroupTree } from "./group-tree.ts";
import type { LaneBlocks } from "./lane-blocks.ts";
import type { SideSlot } from "./sideways.ts";

/** What seating a sideways label reads: the placed nodes, groups and lanes. */
export interface Placed {
  nodes: Map<string, PNode>;
  tree: GroupTree;
  lanes: LaneBlocks;
  groups: PGroup[];
  sides: PLane[];
}

/** The room between a sideways edge's two ends: past each node, or the box it is in that the other is not in. */
function roomBetween(p: Placed, a: PNode, b: PNode): { left: number; right: number } {
  const byId = new Map(p.groups.map((g) => [g.id, g]));
  const ga = p.tree.outerOf(a, b);
  const gb = p.tree.outerOf(b, a);
  return {
    left: ga !== undefined ? (byId.get(ga)?.x1 ?? a.x + a.w) : a.x + a.w,
    right: gb !== undefined ? (byId.get(gb)?.x0 ?? b.x) : b.x,
  };
}

/** Between a node and a lane it meets beside it, the label sits between the node and the lane's side. */
function besideLane(
  p: Placed,
  text: PlaceText,
  id: string,
  slot: SideSlot,
  room: { left: number; right: number },
): { left: number; right: number } {
  const end = text.laneEnds?.get(id);
  const lane = p.sides.find((l) => l.id === end?.lane);
  if (lane === undefined) return room;
  return {
    left: end?.node === slot.right ? lane.x1 : room.left,
    right: end?.node === slot.left ? lane.x0 : room.right,
  };
}

/** Across a lane's side, the label sits past the side. */
function pastCrossedSide(
  p: Placed,
  slot: SideSlot,
  room: { left: number; right: number },
): { left: number; right: number } {
  const cross = p.lanes.crossed(slot);
  const side =
    cross === undefined ? undefined : p.sides.find((l) => l.id === p.lanes.ids[cross.lane]);
  if (side === undefined) return room;
  return {
    left: cross?.side === "x1" ? side.x1 : room.left,
    right: cross?.side === "x0" ? side.x0 : room.right,
  };
}

/**
 * The centre of a label w wide between left and right. Lanes between, which hold nodes in other layers, have sides
 * across the edge too: the label then sits in the widest stretch between them.
 */
function centreBetween(sides: PLane[], left: number, right: number, w: number): number {
  const cuts = sides.flatMap((l) => [l.x0, l.x1]).filter((x) => x > left && x < right);
  const at = (left + right) / 2;
  if (!cuts.some((x) => Math.abs(x - at) < w / 2 + ROUTE.sideLabelPad)) return at;
  const ends = [left, ...cuts.sort((p, q) => p - q), right];
  let wide = 0;
  let middle = at;
  for (let k = 1; k < ends.length; k++) {
    const span = (ends[k] as number) - (ends[k - 1] as number);
    if (span > wide) {
      wide = span;
      middle = ((ends[k] as number) + (ends[k - 1] as number)) / 2;
    }
  }
  return middle;
}

/** The left end of the label of each edge that runs sideways with a label. */
export function seatSideLabels(p: Placed, text: PlaceText): Map<string, number> {
  const out = new Map<string, number>();
  for (const [id, slot] of text.sideways) {
    if (slot.label === undefined) continue;
    const a = p.nodes.get(slot.left);
    const b = p.nodes.get(slot.right);
    const w = text.edgeLabelW(id);
    if (a === undefined || b === undefined || w === undefined) continue;
    const { left, right } = pastCrossedSide(
      p,
      slot,
      besideLane(p, text, id, slot, roomBetween(p, a, b)),
    );
    out.set(id, centreBetween(p.sides, left, right, w) - w / 2);
  }
  return out;
}
