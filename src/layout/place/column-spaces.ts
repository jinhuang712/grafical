// The room placement keeps between neighbours across (specs/placement.md, "The column grid", "Layers down the
// page"): the diagram's column gap, and the margins of nodes, layers, columns, lanes and groups.

import type { Diagram } from "../../objects/diagram.ts";
import {
  layerSides,
  type Margin,
  marginOf,
  NO_MARGIN,
  regionMargins,
  spacingOf,
  widest,
} from "../base/space.ts";
import { columnOf, laneOf, nodeOf } from "../grid/cells.ts";
import type { PLayer, PNode } from "./across.ts";

/** The room placement keeps between neighbours across: the column gap, and the margins of nodes and regions. */
export interface Spaces {
  /** The least distance between the centres of two neighbours in a layer, or of two neighbouring columns' nodes. */
  between: (a: PNode, b: PNode) => number;
  /** The margins of the columns and lanes two nodes lie in that face each other, where these differ. */
  apart: (a: PNode, b: PNode) => number;
  /** A group's margins. */
  group: (g: string) => Margin;
}

/**
 * The margins of each grid column. A node's margin widens its whole column in every layer (specs/decisions, "Styles
 * set spacing as CSS does, and a later style wins"): each column keeps the largest left and right margin of the
 * nodes in it. A layer's left and right margins are room outside its content (specs/decisions, "Every attribute of a
 * style may be set on the object itself"): its first node's column takes the left one and its last node's the right
 * one, as a node's own margin does; the layout keeps them from the canvas side too.
 */
function columnMargins(
  d: Diagram,
  nodes: Map<string, PNode>,
  layers: PLayer[],
): Map<number, Margin> {
  const colMargin = new Map<number, Margin>();
  const widen = (col: number, m: Margin) =>
    colMargin.set(col, widest(colMargin.get(col) ?? NO_MARGIN, m));
  for (const n of nodes.values()) widen(n.col, marginOf(d, nodeOf(n.is)));
  const sideOf = layerSides(d);
  for (const l of layers) {
    const m = sideOf(l.id);
    const first = l.nodes[0];
    const last = l.nodes[l.nodes.length - 1];
    if (first !== undefined && m.left > 0) widen(first.col, { ...NO_MARGIN, left: m.left });
    if (last !== undefined && m.right > 0) widen(last.col, { ...NO_MARGIN, right: m.right });
  }
  return colMargin;
}

/** The room between neighbours across, from the diagram's facts; `laneRanks` holds a rank when lanes run as columns. */
export function spacesOf(
  d: Diagram,
  nodes: Map<string, PNode>,
  layers: PLayer[],
  laneRanks: Map<string, number>,
): Spaces {
  const byLane = laneRanks.size > 0;
  const columnGap = spacingOf(d).columnGap;
  const colMargin = columnMargins(d, nodes, layers);
  const left = (c: number) => colMargin.get(c)?.left ?? 0;
  const right = (c: number) => colMargin.get(c)?.right ?? 0;
  // A column's and a lane's margins are room outside its strip or its band: they part it from the column, the lane
  // or the content beside it, and reach no member.
  const region = regionMargins(d);
  const apart = (a: PNode, b: PNode): number => {
    let room = 0;
    const [ca, cb] = [columnOf(a.is), columnOf(b.is)];
    if (ca !== cb) room += region(ca).right + region(cb).left;
    const [la, lb] = [laneOf(a.is), laneOf(b.is)];
    if (byLane && la !== lb) room += region(la).right + region(lb).left;
    return room;
  };
  const between = (a: PNode, b: PNode) =>
    a.w / 2 + right(a.col) + columnGap + apart(a, b) + left(b.col) + b.w / 2;
  const groupById = new Map((d.groups ?? []).map((g) => [g.id, g]));
  return {
    between,
    apart,
    group: (g) => marginOf(d, groupById.get(g)),
  };
}
