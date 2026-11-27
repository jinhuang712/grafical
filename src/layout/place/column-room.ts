// The room between the columns of the grid (specs/placement.md, "The column grid"): every fact that keeps two things
// apart across asks a least distance between two columns, and each column takes the leftmost x that keeps them all.

import type { Grid } from "../../objects/cells/index.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { Edge } from "../../objects/edges/edge.ts";
import type { Wall } from "../../objects/regions/wall.ts";
import { wallRun, wallSplit } from "../../objects/runs.ts";
import { GROUP, LANE, ROUTE, WALL } from "../base/sizes.ts";
import { ceilTo, GRID } from "../base/snap.ts";
import type { PLayer, PlaceText, PNode } from "./across.ts";
import type { Reach } from "./attach.ts";
import { type Beside, labelRoom } from "./beside.ts";
import type { Spaces } from "./column-spaces.ts";
import type { GroupTree } from "./group-tree.ts";
import type { LaneBlocks } from "./lane-blocks.ts";
import type { SideSlot } from "./sideways.ts";

/** The room a group's label takes past its members (specs/decisions, "A region's label sits at a fraction of a side"). */
export interface TitleRoom {
  /** The strip a label beside a group's layers takes inside its box, clear of every member. */
  strip: (g: string) => { left: number; right: number };
  /** The room a label outside a group's left or right side takes past its box. */
  outRoom: (g: string) => { left: number; right: number };
  /** The width a label above or below the layers takes; one beside them takes none. */
  labelSpan: (g: string) => number;
  /** Whether a group, or one inside it, takes room past its members for its label. */
  grows: (g: string) => boolean;
}

/** What placement across knows before any column has an x. */
export interface Across {
  d: Diagram;
  text: PlaceText;
  grid: Grid;
  nodes: Map<string, PNode>;
  layers: PLayer[];
  tree: GroupTree;
  lanes: LaneBlocks;
  /** The nodes of each column that holds one, columns left to right. */
  columnOrder: PNode[][];
  title: TitleRoom;
  spaces: Spaces;
  /** How far each node reaches across from its column's x: a root with what is attached to it (attach.ts). */
  reach: (n: PNode) => Reach;
  /** The least room between two boxes side by side in a row (beside.ts). */
  beside: Beside;
  /** The node at one end of what a node of the grid puts in its own row: itself, or the outermost node attached beside it. */
  rowEnd: (n: PNode, side: "left" | "right") => string;
  /** The node of the grid a node's anchors lead back to: itself for a node of the grid. */
  rootOf: (id: string) => string;
}

/** Asks column j to lie at least dist right of column i. */
type Add = (i: number, j: number, dist: number) => void;

/** A side of a node or a box as the x of a column plus d. */
interface Term {
  col: number;
  d: number;
}

/** The sides of what lies either side of a gap, and how far apart they keep. */
interface Borders {
  /** The left side of a group's box, as terms x - d from each member. */
  leftEdge: (g: string) => Term[];
  /** The right side of a group's box, as terms x + d. */
  rightEdge: (g: string) => Term[];
  /** The right side of what lies left of a gap beside `other`: the node, or its outermost box `other` is not in. */
  rightTerms: (n: PNode, other: PNode) => Term[];
  /** The left side of what lies right of a gap beside `other`. */
  leftTerms: (n: PNode, other: PNode) => Term[];
  /** The space between two groups, or between a group and a node, with their margins. */
  room: (x: string | undefined, y: string | undefined) => number;
  /** Keeps every right side in `rights` `space` left of every left side in `lefts`. */
  keep: (rights: Term[], lefts: Term[], space: number) => void;
  /** Keeps what lies right of a, and the box it is in, `space` left of what lies left of b. */
  keepApart: (a: PNode, b: PNode, space: number) => void;
}

/** The x of every column, relative to column 0, packed from the left as close as every fact allows. */
export function columnXs(a: Across): number[] {
  const columns = Math.max(1, a.grid.columns);
  // Room between columns: x[j] >= x[i] + d for i < j.
  const need: { i: number; d: number }[][] = Array.from({ length: columns }, () => []);
  const add: Add = (i, j, dist) => {
    if (i >= j || j >= columns) return;
    need[j]?.push({ i, d: ceilTo(dist, GRID) });
  };
  const borders = bordersOf(a, add);
  neighbourRoom(a, add);
  stepRoom(a, add);
  groupGapRoom(a, borders);
  groupSpanRoom(a, borders);
  columnOrderRoom(a, add);
  laneRoom(a, borders);
  wallRoom(a, borders);
  sideLabelRoom(a, borders);
  sharedRoom(a, add);
  corridorRoom(a, add);
  const xs: number[] = [];
  for (let j = 0; j < columns; j++) {
    let x = j === 0 ? 0 : (xs[j - 1] as number);
    for (const { i, d: dist } of need[j] ?? []) x = Math.max(x, (xs[i] as number) + dist);
    xs.push(x);
  }
  return xs;
}

/** The sides of nodes and group boxes, as terms of their columns. */
function bordersOf(a: Across, add: Add): Borders {
  const { tree, title } = a;
  const leftEdge = (g: string): Term[] => {
    // The room its label takes, past its members and past its inner boxes alike.
    const room = title.strip(g).left + title.outRoom(g).left;
    return [
      ...(tree.membersOf.get(g) ?? []).map((m) => ({
        col: m.col,
        d: a.reach(m).left + GROUP.pad * tree.levels(m, g) + room,
      })),
      ...tree
        .innerOf(g)
        .filter(title.grows)
        .flatMap((c) => leftEdge(c).map((t) => ({ col: t.col, d: t.d + GROUP.pad + room }))),
    ];
  };
  // Past each member by a box's padding per level, and past the label of the group and of each inner group.
  const rightEdge = (g: string): Term[] => {
    const room = title.strip(g).right + title.outRoom(g).right;
    return [
      ...(tree.membersOf.get(g) ?? []).flatMap((m) => [
        { col: m.col, d: a.reach(m).right + GROUP.pad * tree.levels(m, g) + room },
        { col: m.col, d: -a.reach(m).left - GROUP.pad * tree.levels(m, g) + title.labelSpan(g) },
      ]),
      ...tree
        .innerOf(g)
        .flatMap((c) => rightEdge(c).map((t) => ({ col: t.col, d: t.d + GROUP.pad + room }))),
    ];
  };
  const rightTerms = (n: PNode, other: PNode): Term[] => {
    const g = tree.outerOf(n, other);
    return g === undefined ? [{ col: n.col, d: a.reach(n).right }] : rightEdge(g);
  };
  const leftTerms = (n: PNode, other: PNode): Term[] => {
    const g = tree.outerOf(n, other);
    return g === undefined ? [{ col: n.col, d: a.reach(n).left }] : leftEdge(g);
  };
  const room = (x: string | undefined, y: string | undefined): number =>
    (x !== undefined && y !== undefined ? GROUP.gap : GROUP.clear) +
    (x === undefined ? 0 : a.spaces.group(x).right) +
    (y === undefined ? 0 : a.spaces.group(y).left);
  const keep = (rights: Term[], lefts: Term[], space: number) => {
    for (const r of rights) for (const s of lefts) add(r.col, s.col, r.d + space + s.d);
  };
  const keepApart = (p: PNode, q: PNode, space: number) =>
    keep(rightTerms(p, q), leftTerms(q, p), space);
  return { leftEdge, rightEdge, rightTerms, leftTerms, room, keep, keepApart };
}

/**
 * Neighbours in a layer keep the room between two boxes side by side (beside.ts) between the ends of what they put in
 * their row: the column gap and their margins, or a sideways label's room.
 */
function neighbourRoom(a: Across, add: Add): void {
  for (const l of a.layers) {
    for (let k = 1; k < l.nodes.length; k++) {
      const p = l.nodes[k - 1] as PNode;
      const q = l.nodes[k] as PNode;
      const room = a.beside(a.rowEnd(p, "right"), a.rowEnd(q, "left"), a.spaces.facing(p, q));
      add(p.col, q.col, a.reach(p).right + room + a.reach(q).left);
    }
  }
}

/**
 * A node placed by steps (specs/decisions, "Steps from another node"): each step across keeps a medium box and a
 * gap, so that two steps never look like one.
 */
function stepRoom(a: Across, add: Add): void {
  for (const n of a.nodes.values()) {
    const from = n.node.from === undefined ? undefined : a.nodes.get(n.node.from);
    if (from === undefined) continue;
    for (let c = Math.min(from.col, n.col); c < Math.max(from.col, n.col); c++) {
      add(c, c + 1, a.spaces.step(c));
    }
  }
}

/** Every node beside a group's members in a layer keeps clear of its box, and so does every other group's box. */
function groupGapRoom(a: Across, b: Borders): void {
  for (const l of a.layers) {
    for (let k = 1; k < l.nodes.length; k++) {
      const p = l.nodes[k - 1] as PNode;
      const q = l.nodes[k] as PNode;
      const gp = a.tree.outerOf(p, q);
      const gq = a.tree.outerOf(q, p);
      if (gp === undefined && gq === undefined) continue;
      b.keepApart(p, q, b.room(gp, gq));
    }
  }
}

/**
 * The nodes beside a group's box in one layer of its span: beside its members there, or, in a layer the box spans
 * with no member, as the grid put them: the last one left of its columns and the first one right of them.
 */
function besideBox(
  a: Across,
  g: string,
  layer: number,
  cols: { lo: number; hi: number },
): { left?: PNode | undefined; right?: PNode | undefined } {
  const list = a.layers[layer]?.nodes ?? [];
  const at = list.map((n, k) => (a.tree.chainOf(n).includes(g) ? k : -1)).filter((k) => k >= 0);
  if (at.length > 0) {
    return { left: list[(at[0] as number) - 1], right: list[(at[at.length - 1] as number) + 1] };
  }
  return {
    left: list.filter((n) => n.col < cols.lo).pop(),
    right: list.find((n) => n.col > cols.hi),
  };
}

/** A group with members in several layers keeps clear of a node beside it in any of its layers. */
function groupSpanRoom(a: Across, b: Borders): void {
  for (const [g, ms] of a.tree.membersOf) {
    const top = Math.min(...ms.map((m) => m.layer));
    const bottom = Math.max(...ms.map((m) => m.layer));
    const cols = { lo: Math.min(...ms.map((m) => m.col)), hi: Math.max(...ms.map((m) => m.col)) };
    const anyMember = ms[0] as PNode;
    for (let r = top; r <= bottom; r++) {
      const { left, right } = besideBox(a, g, r, cols);
      if (left !== undefined) {
        b.keep(
          b.rightTerms(left, anyMember),
          b.leftEdge(g),
          b.room(a.tree.outerOf(left, anyMember), g),
        );
      }
      if (right !== undefined) {
        b.keep(
          b.rightEdge(g),
          b.leftTerms(right, anyMember),
          b.room(g, a.tree.outerOf(right, anyMember)),
        );
      }
    }
  }
}

/**
 * Columns: every node of a column keeps a layer's gap from every node of the next, in any layer, so that a
 * column's nodes never stand over the column before.
 */
function columnOrderRoom(a: Across, add: Add): void {
  for (let k = 1; k < a.columnOrder.length; k++) {
    for (const p of a.columnOrder[k - 1] as PNode[]) {
      for (const q of a.columnOrder[k] as PNode[]) add(p.col, q.col, a.spaces.between(p, q));
    }
  }
}

/** The content of neighbouring column lanes, nodes included, keeps twice a lane's padding apart, so that the side they share runs between. */
function laneRoom(a: Across, b: Borders): void {
  const order = a.lanes.order;
  for (let k = 1; k < order.length; k++) {
    for (const p of order[k - 1] as PNode[]) {
      for (const q of order[k] as PNode[]) b.keepApart(p, q, 2 * LANE.padX + a.spaces.apart(p, q));
    }
  }
}

/** The nodes left and right of a wall that runs up and down, or undefined for a wall across. */
function wallSides(a: Across, w: Wall): { left: PNode[]; right: PNode[] } | undefined {
  const way = wallRun(a.d, w);
  const split = way?.run === "beside" ? wallSplit(a.d, way) : undefined;
  if (split === undefined || "layer" in split) return undefined;
  const side = (ids: string[]) => ids.flatMap((id) => a.nodes.get(id) ?? []);
  return { left: side(split.left), right: side(split.right) };
}

/**
 * Walls up and down (specs/decisions, "Walls as space"): what lies left of a wall in its layers, nodes included,
 * keeps the wall's space from what lies right of it.
 */
function wallRoom(a: Across, b: Borders): void {
  for (const w of a.d.walls ?? []) {
    const sides = wallSides(a, w);
    if (sides === undefined) continue;
    const space = a.text.wallSpace?.(w.id) ?? WALL.space;
    for (const p of sides.left) {
      for (const q of sides.right) b.keepApart(p, q, space);
    }
  }
}

/**
 * Labels of edges that run sideways between neighbours keep their room between them, past the boxes of the groups
 * and the lanes they lie in: an attached node's by its root's, and between a node and what is attached to it in the
 * place the root's room gives it (attach.ts).
 */
function sideLabelRoom(a: Across, b: Borders): void {
  for (const [id, slot] of a.text.sideways) {
    const p = a.nodes.get(a.rootOf(slot.left));
    const q = a.nodes.get(a.rootOf(slot.right));
    const room = labelRoom(a.text, id, slot);
    if (p === undefined || q === undefined || p === q || room === undefined) continue;
    b.keepApart(p, q, room);
    acrossLaneSide(a, b, { ...slot, left: p.id, right: q.id }, room);
    besideLaneEnd(a, b, id, room);
  }
}

/** Across a lane's side, a sideways label's room lies between the side and the node past it. */
function acrossLaneSide(a: Across, b: Borders, slot: SideSlot, room: number): void {
  const cross = a.lanes.crossed(slot);
  if (cross === undefined) return;
  const p = a.nodes.get(slot.left) as PNode;
  const q = a.nodes.get(slot.right) as PNode;
  for (const m of a.lanes.block(cross.lane)) {
    if (cross.side === "x1") b.keepApart(m, q, LANE.padX + room);
    else b.keepApart(p, m, room + LANE.padX);
  }
}

/**
 * An edge that meets a lane beside it is drawn from the lane's side: its label's room lies between the node and
 * every node of the lane.
 */
function besideLaneEnd(a: Across, b: Borders, id: string, room: number): void {
  const end = a.text.laneEnds?.get(id);
  const x = end === undefined ? undefined : a.nodes.get(a.rootOf(end.node));
  const lane = end === undefined ? -1 : a.lanes.ids.indexOf(end.lane);
  if (x === undefined || lane < 0) return;
  for (const m of a.lanes.block(lane)) {
    if (m.col < x.col) b.keepApart(m, x, LANE.padX + room);
    else b.keepApart(x, m, room + LANE.padX);
  }
}

/** The other end of an edge at node id, or undefined when the edge does not end at it. */
function otherEnd(e: Edge, id: string): string | undefined {
  if (e.from === id) return e.to;
  if (e.to === id) return e.from;
  return undefined;
}

/** The outermost boxes of the nodes a node's edges reach, which use it. */
function usersOf(a: Across, id: string): Set<string> {
  const users = new Set<string>();
  for (const e of a.d.edges) {
    const other = otherEnd(e, id);
    const o = other === undefined ? undefined : a.nodes.get(other);
    const g = o === undefined ? undefined : a.tree.outerOf(o);
    if (g !== undefined) users.add(g);
  }
  return users;
}

/**
 * A node two groups share sits in the gap between their nodes: its column's centre is half a node gap past the node
 * on each side (the grid puts its column between theirs), so that both reach it alike and the picture grows no wider.
 */
function sharedRoom(a: Across, add: Add): void {
  for (const id of a.grid.shared) {
    const n = a.nodes.get(id);
    if (n === undefined) continue;
    for (const g of usersOf(a, id)) {
      const ms = a.tree.membersOf.get(g) ?? [];
      const pad = (m: PNode) => GROUP.pad * a.tree.levels(m, g);
      if (ms.every((m) => m.col < n.col)) {
        for (const m of ms) add(m.col, n.col, a.reach(m).right + pad(m) + GROUP.gap / 2);
      } else if (ms.every((m) => m.col > n.col)) {
        for (const m of ms) add(n.col, m.col, GROUP.gap / 2 + pad(m) + a.reach(m).left);
      }
    }
  }
}

/** An edge that runs straight through a layer where its column is empty keeps a corridor there. */
function corridorRoom(a: Across, add: Add): void {
  for (const [c, rows] of a.grid.reserved) {
    for (const r of rows) {
      const list = a.layers[r]?.nodes ?? [];
      const left = list.filter((n) => n.col < c).pop();
      const right = list.find((n) => n.col > c);
      if (left !== undefined) add(left.col, c, a.reach(left).right + ROUTE.corridorPad);
      if (right !== undefined) add(c, right.col, ROUTE.corridorPad + a.reach(right).left);
    }
  }
}
