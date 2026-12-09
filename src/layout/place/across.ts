// Placement across (DECISIONS.md, "Layers unseen, groups as systems", "Layout computed again on every change"): every node sits on a column of one grid
// shared by all layers (src/layout/grid/). Each column gets an x from the room its nodes need:
// box widths and the gap between neighbours, group boxes and the space between a
// node and the nodes outside it, the space between column lanes (DECISIONS.md, "Lanes run one way"), labels of
// edges that run sideways between neighbours, and edges that pass a layer through
// an empty column. Columns are
// packed from the left, as close as that room allows, and the picture is centred
// on one centre line. Every x here is relative to that line.

import { GRID } from "../../core/geometry.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { labelsOf } from "../../objects/labels.ts";
import type { GroupTitle } from "../../objects/texts/label.ts";
import { BOX } from "../../shapes/index.ts";
import type { AlignmentProblem } from "../grid/align.ts";
import type { BarEnd, Occupant, Rows } from "../grid/cells.ts";
import type { Grid, GroupProblem } from "../grid/index.ts";
import type { Across } from "./column-facts.ts";
import { columnXs } from "./column-room.ts";
import { spacesOf } from "./column-spaces.ts";
import { frameGroups, reach, titleRoom } from "./group-frames.ts";
import { groupTree } from "./group-tree.ts";
import { columnBlocks, keptClose, laneBlocks, laneSides } from "./lane-blocks.ts";
import { seatSideLabels } from "./side-labels.ts";
import type { SideSlot } from "./sideways.ts";
import { cellBox, layerHeights, shapesOf } from "./size.ts";

export interface PNode {
  id: string;
  /** What it is: a node or a text that takes a cell, or an edge's end at a bar. */
  is: Occupant | BarEnd;
  /** Index of the node's layer, top to bottom. */
  layer: number;
  /** Index within the layer. */
  order: number;
  /** Column of the grid. */
  col: number;
  /** Left edge, relative to the centre line. */
  x: number;
  w: number;
  h: number;
}

export interface PLayer {
  index: number;
  id: string;
  label?: string;
  nodes: PNode[];
  /** Height of the tallest node in the layer, or of a medium box if it is empty. */
  layerH: number;
}

/** A group's border across, and its label. */
export interface PGroup {
  id: string;
  label: string;
  /** The boxed group this one sits in (DECISIONS.md, "Every layered diagram type"). */
  parent?: string;
  /** Member ids, its inner groups' included, layer by layer, in order. */
  members: string[];
  /** First and last layer of its members. */
  top: number;
  bottom: number;
  /** Left and right side of the node. */
  x0: number;
  x1: number;
  /** Left end of the label. */
  labelX: number;
  labelW: number;
  /** Where the agent said the label sits (DECISIONS.md, "A region's label sits at a fraction of a side"). */
  titleAt?: GroupTitle;
}

/** A lane that runs as a column: its sides across. Lanes side by side share a side. */
export interface PLane {
  id: string;
  label: string;
  x0: number;
  x1: number;
}

export interface Placement {
  layers: PLayer[];
  nodes: Map<string, PNode>;
  groups: PGroup[];
  /** Column lanes that hold a node, left to right. Empty when lanes run as layers. */
  lanes: PLane[];
  /** Left end of the label of each edge that runs sideways with a label. */
  sideLabels: Map<string, number>;
  problems: AlignmentProblem[];
  groupProblems: GroupProblem[];
}

/** What placement needs to know about text, measured beforehand. */
export interface PlaceText {
  sideways: Map<string, SideSlot>;
  /** One-line width of an edge's label, or undefined for none. */
  edgeLabelW: (id: string) => number | undefined;
  /** The least room between its neighbours a sideways edge needs past its label's, such as for step badges (DECISIONS.md, "Step badges ride the edge"). */
  sideRoom?: (id: string) => number;
  /** How far the longer arrowhead of a sideways edge reaches along it, 0 where it has none: its label keeps clear of the head, at each end. */
  sideHead?: (id: string) => number;
  /** Width of a group's label. */
  groupLabelW: (id: string) => number;
  /**
   * Edges that meet a column lane beside it, by edge id: the lane, and the node
   * that stands for the other end. The label sits between that node and the lane.
   */
  laneEnds?: Map<string, { lane: string; node: string }>;
  /** The space a wall that runs up and down keeps between its sides (DECISIONS.md, "Walls as space"). */
  wallSpace?: (id: string) => number;
}

const NO_TEXT: PlaceText = {
  sideways: new Map(),
  edgeLabelW: () => undefined,
  groupLabelW: () => 0,
};

/** The nodes and layers placed across. */
interface Placed {
  nodes: Map<string, PNode>;
  layers: PLayer[];
}

/** What takes each cell of the diagram in its layer, as `make` gives it with its layer and order, and each layer's height. */
function placeNodes(d: Diagram, rows: Rows, make: (o: Occupant) => PNode): Placed {
  const nodes = new Map<string, PNode>();
  const labels = labelsOf(d);
  const layers: PLayer[] = d.layers.map((layer, index) => {
    const placed: PNode[] = [];
    for (const node of rows[index] ?? []) {
      if (nodes.has(node.id)) continue;
      const pn = make(node);
      pn.layer = index;
      pn.order = placed.length;
      nodes.set(node.id, pn);
      placed.push(pn);
    }
    const layerH = placed.length === 0 ? BOX.m.h : Math.max(...placed.map((n) => n.h));
    const label = labels.get(layer.id)?.text;
    return {
      index,
      id: layer.id,
      ...(label === undefined ? {} : { label }),
      nodes: placed,
      layerH,
    };
  });
  return { nodes, layers };
}

/** Moves every x by `by`: nodes, group boxes and their labels, and lanes. */
function shift(nodes: Map<string, PNode>, groups: PGroup[], lanes: PLane[], by: number): void {
  for (const n of nodes.values()) n.x -= by;
  for (const g of groups) {
    g.x0 -= by;
    g.x1 -= by;
    g.labelX -= by;
  }
  for (const l of lanes) {
    l.x0 -= by;
    l.x1 -= by;
  }
}

/** The centre line of what is placed, on the grid's step: the middle of its nodes', groups' and lanes' extent. */
function centreOf(nodes: Map<string, PNode>, groups: PGroup[], lanes: PLane[]): number {
  const spans = [
    ...[...nodes.values()].map((n) => [n.x, n.x + n.w]),
    ...groups.map((g) => [g.x0, g.x1]),
    ...lanes.map((l) => [l.x0, l.x1]),
  ];
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  for (const [x0, x1] of spans) {
    lo = Math.min(lo, x0 as number);
    hi = Math.max(hi, x1 as number);
  }
  return Number.isFinite(lo) ? Math.floor((lo + hi) / 2 / GRID) * GRID : 0;
}

/** What placement across knows of the grid's nodes and their rooms, before any column has an x. */
function acrossOf(d: Diagram, text: PlaceText, grid: Grid, placed: Placed): Across {
  const { nodes, layers } = placed;
  const tree = groupTree(d, grid.groupProblems, layers);
  const lanes = laneBlocks(d, grid, nodes);
  return {
    d,
    text,
    grid,
    nodes,
    layers,
    tree,
    lanes,
    columnOrder: columnBlocks(d, nodes),
    title: titleRoom(d, text, tree),
    spaces: spacesOf(d, nodes, layers, lanes.ranks),
  };
}

/** Places what takes each cell of `rows`, every group and column lane across, centred on one line, using the solved column `grid`. */
export function placeAcross(
  d: Diagram,
  rows: Rows,
  grid: Grid,
  text: PlaceText = NO_TEXT,
): Placement {
  const heights = layerHeights(d, rows);
  const shape = shapesOf(d);
  // compute() has sized every node (size.ts) and every text of a cell (measure.ts).
  const sized = (o: Occupant): PNode => {
    const box = cellBox(o, shape);
    const h = heights.get(o.id) ?? box.h;
    return {
      id: o.id,
      is: o,
      layer: 0,
      order: 0,
      col: grid.col.get(o.id) ?? 0,
      x: 0,
      w: box.w,
      h,
    };
  };
  const all = placeNodes(d, rows, sized);
  const across = acrossOf(d, text, grid, all);
  const xs = columnXs(across);
  for (const n of all.nodes.values()) n.x = (xs[n.col] ?? 0) - n.w / 2;
  return framed(d, text, grid, all, across);
}

/** Frames the groups and column lanes around every node, and centres the picture on one line. */
function framed(d: Diagram, text: PlaceText, grid: Grid, all: Placed, across: Across): Placement {
  const { nodes, layers } = all;
  const tree = groupTree(d, grid.groupProblems, layers);
  const lanes = laneBlocks(d, grid, nodes);
  const groups = frameGroups({ ...across, d, tree, nodes, layers });
  const sides = laneSides(d, lanes, reachOfMembers(groups), keptClose(lanes, text));
  shift(nodes, groups, sides, centreOf(nodes, groups, sides));
  return {
    layers,
    nodes,
    groups,
    lanes: sides,
    sideLabels: seatSideLabels({ nodes, tree, lanes, groups, sides }, text),
    problems: grid.alignProblems,
    groupProblems: grid.groupProblems,
  };
}

/** How far across the outermost box of each member of a group reaches, by the member's id. */
function reachOfMembers(groups: PGroup[]): Map<string, [number, number]> {
  return new Map(
    groups
      .filter((g) => g.parent === undefined)
      .flatMap((g) => g.members.map((m) => [m, reach(g)] as const)),
  );
}

/** The x of a node's centre. */
export const centreX = (n: PNode): number => n.x + n.w / 2;
