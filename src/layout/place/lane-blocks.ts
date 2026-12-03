// Lanes that run as columns (specs/decisions, "Lanes run one way") and columns (specs/decisions, "Columns beside
// layers") as blocks of nodes in order across, which placement keeps apart.

import type { Diagram } from "../../objects/diagram.ts";
import { labelsOf } from "../../objects/labels.ts";
import { columnRanks } from "../../objects/regions/column.ts";
import { LANE } from "../base/sizes.ts";
import { regionMargins } from "../base/space.ts";
import { columnOf } from "../grid/cells.ts";
import type { Grid } from "../grid/index.ts";
import type { PLane, PlaceText, PNode } from "./across.ts";
import type { SideSlot } from "./sideways.ts";

/** The side of a column lane a labelled sideways edge crosses: the lane's rank, and its left or right side. */
export interface LaneCrossing {
  lane: number;
  side: "x0" | "x1";
}

/** The column lanes and the nodes outside them, as blocks in order across. */
export interface LaneBlocks {
  /** Each node's rank among the lanes, when lanes run as columns: below 0 left of every lane, past them right. */
  ranks: Map<string, number>;
  /** The lanes' ids, in order. */
  ids: string[];
  /** The nodes of each rank that holds one, left to right. */
  order: PNode[][];
  /** The lane side a labelled sideways edge crosses, if one does. */
  crossed: (slot: SideSlot) => LaneCrossing | undefined;
  /** The nodes of the lane of this rank. */
  block: (lane: number) => PNode[];
}

/** The nodes grouped by rank, ranks in order, each group in the nodes' order. */
function byRank(nodes: Iterable<PNode>, rankOf: (n: PNode) => number | undefined): PNode[][] {
  const groups = new Map<number, PNode[]>();
  for (const n of nodes) {
    const r = rankOf(n);
    if (r !== undefined) groups.set(r, [...(groups.get(r) ?? []), n]);
  }
  return [...groups.keys()].sort((a, b) => a - b).map((r) => groups.get(r) as PNode[]);
}

/** The column lanes of a diagram, and the nodes outside them, as blocks across. */
export function laneBlocks(d: Diagram, grid: Grid, nodes: Map<string, PNode>): LaneBlocks {
  const ranks = grid.laneRanks;
  const ids = (d.lanes ?? []).map((x) => x.id);
  const order = byRank(nodes.values(), (n) => ranks.get(n.id));
  const laneOf = (n: PNode): number | undefined => {
    const r = ranks.get(n.id);
    return r !== undefined && r >= 0 && r < ids.length ? r : undefined;
  };
  /**
   * Like any edge, a lane's side never runs across a label, which sits just past it, on the side away from the
   * lane. Past lanes between, that is the last side before the node the edge enters, or the first after the node
   * it leaves when that is outside every lane.
   */
  const crossed = (slot: SideSlot): LaneCrossing | undefined => {
    const a = nodes.get(slot.left);
    const b = nodes.get(slot.right);
    if (slot.label === undefined || a === undefined || b === undefined) return undefined;
    const ra = laneOf(a);
    const rb = laneOf(b);
    // Only lanes that hold nodes are drawn, so only theirs are sides.
    const held = order.map((ns) => ranks.get((ns[0] as PNode).id) as number);
    if (ra !== undefined && rb !== ra) {
      const before = held.filter((r) => r >= ra && r < (rb ?? ids.length));
      return { lane: Math.max(ra, ...before), side: "x1" };
    }
    if (ra === undefined && rb !== undefined && (ranks.get(a.id) ?? 0) < 0) {
      return { lane: Math.min(rb, ...held.filter((r) => r >= 0)), side: "x0" };
    }
    return undefined;
  };
  const block = (lane: number): PNode[] =>
    order.find((ns) => ranks.get((ns[0] as PNode).id) === lane) ?? [];
  return { ranks, ids, order, crossed, block };
}

/** The nodes of each column of a diagram that holds one, columns left to right. */
export function columnBlocks(d: Diagram, nodes: Map<string, PNode>): PNode[][] {
  const rank = columnRanks(d.columns);
  return byRank(nodes.values(), (n) => {
    const column = columnOf(n.is);
    return column === undefined ? undefined : rank.get(column);
  });
}

/**
 * The lanes that keep a side close to their content: `hug` those an edge with a label meets beside them, so that
 * the label's room lies outside them, and `close` those whose right side a labelled edge crosses, so that the label
 * lies past it.
 */
export function keptClose(
  lanes: LaneBlocks,
  text: PlaceText,
): { hug: Set<string>; close: Set<string> } {
  const hug = new Set<string>();
  for (const [id, end] of text.laneEnds ?? []) {
    if (text.sideways.get(id)?.label !== undefined) hug.add(end.lane);
  }
  const close = new Set<string>();
  for (const slot of text.sideways.values()) {
    const cross = lanes.crossed(slot);
    if (cross?.side === "x1") close.add(lanes.ids[cross.lane] as string);
  }
  return { hug, close };
}

/** The lanes that keep a side close to their content, as keptClose gives them. */
interface Kept {
  hug: Set<string>;
  close: Set<string>;
}

/** How far a block's content reaches across, nodes included: each node, or the box `reachOf` gives it. */
function extent(ns: PNode[], reachOf: Map<string, [number, number]>): { lo: number; hi: number } {
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const n of ns) {
    const [x0, x1] = reachOf.get(n.id) ?? [n.x, n.x + n.w];
    lo = Math.min(lo, x0);
    hi = Math.max(hi, x1);
  }
  return { lo, hi };
}

/**
 * The side between the k-th lane and the next: the middle of the space between their contents, unless one of them
 * hugs its content, because an edge meets it beside it, or the k-th keeps its right side close, because a labelled
 * edge crosses it.
 */
function sideBetween(
  spans: { lo: number; hi: number }[],
  ids: string[],
  kept: Kept,
): (k: number) => number {
  return (k) => {
    const a = spans[k] as { hi: number };
    const b = spans[k + 1] as { lo: number };
    const left = kept.hug.has(ids[k] as string);
    const right = kept.hug.has(ids[k + 1] as string);
    if (kept.close.has(ids[k] as string)) return a.hi + LANE.padX;
    if (left && !right) return a.hi + LANE.padX;
    if (right && !left) return b.lo - LANE.padX;
    return (a.hi + b.lo) / 2;
  };
}

/**
 * The sides of each column lane that holds a node: its content's extent, nodes included, widened by its padding,
 * or the side it shares with its neighbour. `reachOf` gives the box each member of a group reaches across. Blocks
 * of nodes outside every lane are skipped.
 */
export function laneSides(
  d: Diagram,
  lanes: LaneBlocks,
  reachOf: Map<string, [number, number]>,
  kept: Kept,
): PLane[] {
  const all = d.lanes ?? [];
  const labels = labelsOf(d);
  const rankOf = (b: PNode[]) => lanes.ranks.get((b[0] as PNode).id);
  const inLanes = lanes.order.filter((b) => {
    const r = rankOf(b) ?? -1;
    return r >= 0 && r < all.length;
  });
  const spans = inLanes.map((b) => extent(b, reachOf));
  const ids = inLanes.map((b) => (all[rankOf(b) as number] as { id: string }).id);
  const between = sideBetween(spans, ids, kept);
  // Two lanes with a margin between them each keep their own side, with the room between their bands
  // (specs/decisions, "Every attribute of a style may be set on the object itself").
  const region = regionMargins(d);
  const parted = (k: number) => region(ids[k]).right + region(ids[k + 1]).left > 0;
  return inLanes.map((b, k) => {
    const lane = all[rankOf(b) as number] as { id: string };
    const { lo, hi } = spans[k] as { lo: number; hi: number };
    return {
      id: lane.id,
      label: labels.get(lane.id)?.text as string,
      x0: k === 0 || parted(k - 1) ? lo - LANE.padX : between(k - 1),
      x1: k === inLanes.length - 1 || parted(k) ? hi + LANE.padX : between(k),
    };
  });
}
