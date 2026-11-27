// Placement across (specs/decisions, "Layers unseen, groups as systems", "Layout computed again on every change"): every node sits on a column of one grid
// shared by all layers (src/objects/cells/). Each column gets an x from the room its nodes need:
// box widths and the gap between neighbours, group boxes and the space between a
// node and the nodes outside it, the space between column lanes (specs/decisions, "Lanes run one way"), labels of
// edges that run sideways between neighbours, and edges that pass a layer through
// an empty column. Columns are
// packed from the left, as close as that room allows, and the picture is centred
// on one centre line. Every x here is relative to that line. A node attached to another takes no column: it sits by
// its anchor, and its root's column takes its room (attach.ts).

import { withoutAttached } from "../../objects/attached.ts";
import type { AlignmentProblem } from "../../objects/cells/align.ts";
import { buildGrid, type Grid, type GroupProblem } from "../../objects/cells/index.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { labelOf, labelsOf, titleOf as titleIn } from "../../objects/labels.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { nodesIn } from "../../objects/places.ts";
import type { GroupTitle } from "../../objects/texts/label.ts";
import { BOX } from "../../shapes/index.ts";
import { GROUP } from "../base/sizes.ts";
import { ceilTo, GRID } from "../base/snap.ts";
import { marginOf, spacingOf } from "../base/space.ts";
import { type Reach, rowEnds, type Units, unitsOf } from "./attach.ts";
import { besideRoom } from "./beside.ts";
import { type Across, columnXs, type TitleRoom } from "./column-room.ts";
import { spacesOf } from "./column-spaces.ts";
import { type GroupTree, groupTree } from "./group-tree.ts";
import { columnBlocks, keptClose, laneBlocks, laneSides } from "./lane-blocks.ts";
import { seatSideLabels } from "./side-labels.ts";
import type { SideSlot } from "./sideways.ts";
import { boxOf, layerHeights, shapesOf } from "./size.ts";

export interface PNode {
  id: string;
  node: DiagramNode;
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
  /** The boxed group this one sits in (specs/decisions, "Every layered diagram type"). */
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
  /** Where the agent said the label sits (specs/decisions, "A region's label sits at a fraction of a side"). */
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
  /** The least room between its neighbours a sideways edge needs past its label's, such as for step badges (specs/decisions, "Step badges ride the edge"). */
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
  /** The space a wall that runs up and down keeps between its sides (specs/decisions, "Walls as space"). */
  wallSpace?: (id: string) => number;
}

const NO_TEXT: PlaceText = {
  sideways: new Map(),
  edgeLabelW: () => undefined,
  groupLabelW: () => 0,
};

/** Whether `id` is a group of the diagram. */
const isGroup = (d: Diagram, id: string) => d.groups?.some((x) => x.id === id) === true;

/** The nodes and layers placed across. */
interface Placed {
  nodes: Map<string, PNode>;
  layers: PLayer[];
}

/** Every node of the diagram in its layer, as `make` gives it with its layer and order, and each layer's height. */
function placeNodes(d: Diagram, make: (node: DiagramNode) => PNode | undefined): Placed {
  const nodes = new Map<string, PNode>();
  const labels = labelsOf(d);
  const layers: PLayer[] = d.layers.map((layer, index) => {
    const placed: PNode[] = [];
    for (const node of nodesIn(d, layer)) {
      const pn = nodes.has(node.id) ? undefined : make(node);
      if (pn === undefined) continue;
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

/**
 * The room each group's label takes past its members. A stated label place takes only its own room
 * (specs/decisions, "A region's label sits at a fraction of a side"): a strip inside the box beside its layers, or
 * room past its left or right side. Where an edge runs under it, the write is refused as title-blocked; no node
 * moves for it (specs/decisions, "A label moves no node and no edge").
 */
function titleRoom(d: Diagram, text: PlaceText, tree: GroupTree): TitleRoom {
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
function frameGroups(a: Across): PGroup[] {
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
function acrossOf(
  d: Diagram,
  text: PlaceText,
  grid: Grid,
  placed: Placed,
  rooms: Pick<Across, "reach" | "beside" | "rowEnd" | "rootOf">,
): Across {
  const { nodes, layers } = placed;
  const tree = groupTree(d, grid.groupProblems, layers);
  const lanes = laneBlocks(d, nodes);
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
    spaces: spacesOf(d, nodes, layers, lanes.ranks, rooms.reach),
    ...rooms,
  };
}

/** How far a node reaches across from its centre: with what is attached to it for a root, its own box for any other. */
function reachOf(d: Diagram, units: Units): (n: PNode) => Reach {
  return (n) =>
    units.reach.get(n.id) ?? { left: n.w / 2, right: n.w / 2, margin: marginOf(d, n.node) };
}

/** An attached node, beside its root as the units put it; none when its anchors lead to no node of a layer. */
function besideRoot(
  node: DiagramNode,
  box: PNode,
  units: Units,
  roots: Map<string, PNode>,
): PNode | undefined {
  const root = roots.get(units.root.get(node.id) ?? "");
  if (root === undefined) return undefined;
  const x = root.x + root.w / 2 + (units.offset.get(node.id) ?? 0) - box.w / 2;
  return { ...box, col: root.col, x };
}

/** Places every node, group and column lane across, centred on one line. */
export function placeAcross(d: Diagram, text: PlaceText = NO_TEXT): Placement {
  const base = withoutAttached(d);
  const grid = buildGrid(base);
  const heights = layerHeights(d);
  const shape = shapesOf(d);
  // compute() has sized every node (size.ts).
  const sized = (node: DiagramNode): PNode => {
    const box = boxOf(node, shape(node));
    const h = heights.get(node.id) ?? box.h;
    return {
      id: node.id,
      node,
      layer: 0,
      order: 0,
      col: grid.col.get(node.id) ?? 0,
      x: 0,
      w: box.w,
      h,
    };
  };
  const beside = besideRoom(text, spacingOf(d).columnGap);
  const units = unitsOf(d, (n) => sized(n).w, beside);
  const ends = rowEnds(d, units);
  const roots = placeNodes(base, sized);
  const across = acrossOf(base, text, grid, roots, {
    reach: reachOf(d, units),
    beside,
    rowEnd: (n, side) => ends.get(n.id)?.[side] ?? n.id,
    rootOf: (id) => units.root.get(id) ?? id,
  });
  const xs = columnXs(across);
  for (const n of roots.nodes.values()) n.x = (xs[n.col] ?? 0) - n.w / 2;
  const all = placeNodes(
    d,
    (node) => roots.nodes.get(node.id) ?? besideRoot(node, sized(node), units, roots.nodes),
  );
  return framed(d, text, grid, all, across);
}

/** Frames the groups and column lanes around every node, attached ones too, and centres the picture on one line. */
function framed(d: Diagram, text: PlaceText, grid: Grid, all: Placed, across: Across): Placement {
  const { nodes, layers } = all;
  const tree = groupTree(d, grid.groupProblems, layers);
  const lanes = laneBlocks(d, nodes);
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
