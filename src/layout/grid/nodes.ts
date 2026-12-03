import type { Diagram } from "../../objects/diagram.ts";
import { groupOf, nodeOf, type Occupant, type Rows } from "./cells.ts";

/** The nodes left and right of a wall that runs beside layers. */
export interface WallSides {
  wall: string;
  left: string[];
  right: string[];
}

/** What the grid reads of the model's rules, read once as plain data by buildGrid. */
export interface ModelFacts {
  /** The groups around each group a node or the diagram names, itself first. */
  chains: Map<string, string[]>;
  /** Each node's lane rank, when lanes run as columns. */
  laneRanks: Map<string, number> | undefined;
  /** Each column's rank. */
  columnRanks: Map<string, number>;
  wallSides: WallSides[];
}

/** The groups around group g, itself first; none for no group. */
export const groupsAround = (chains: Map<string, string[]>, g: string | undefined): string[] =>
  g === undefined ? [] : (chains.get(g) ?? []);

/**
 * The facts about the nodes that the grid reads and never changes. Nodes are numbered in
 * row-major order, and every list below is read by that number.
 */
export interface GridNodes {
  ids: string[];
  /** What each one is: a node or a text of a cell. */
  kind: Occupant["kind"][];
  /** The layer of each node. */
  row: number[];
  /** The place of each node in its layer. */
  ord: number[];
  index: Map<string, number>;
  /** Each layer's nodes, left to right. */
  rows: number[][];
  /** The groups around each node, innermost first (specs/decisions, "Every layered diagram type"). */
  chainOf: string[][];
  /** The node each node aligns to, if any. */
  alignOf: (string | undefined)[];
  /** The nodes each node connects to, in any layer. */
  links: number[][];
}

/** Reads what takes each cell, the groups and alignments of the nodes, and the diagram's edges. */
export function readNodes(d: Diagram, rows: Rows, model: ModelFacts): GridNodes {
  const nodes = layerNodes(rows);
  readNodeFacts(rows, model, nodes);
  nodes.links = edgeLinks(d, nodes);
  return nodes;
}

/** Numbers the cells' occupants in row-major order. A repeated id keeps its first place. */
function layerNodes(rows: Rows): GridNodes {
  const nodes: GridNodes = {
    ids: [],
    kind: [],
    row: [],
    ord: [],
    index: new Map(),
    rows: [],
    chainOf: [],
    alignOf: [],
    links: [],
  };
  rows.forEach((row, r) => {
    const list: number[] = [];
    for (const n of row) {
      if (nodes.index.has(n.id)) continue;
      const i = nodes.ids.length;
      nodes.index.set(n.id, i);
      nodes.ids.push(n.id);
      nodes.kind.push(n.kind);
      nodes.row.push(r);
      nodes.ord.push(list.length);
      list.push(i);
    }
    nodes.rows.push(list);
  });
  nodes.chainOf = Array.from({ length: nodes.ids.length }, () => []);
  return nodes;
}

/** Reads each node's groups and alignment, from the first of its places that states any. A text states neither. */
function readNodeFacts(rows: Rows, model: ModelFacts, nodes: GridNodes): void {
  const { index, chainOf, alignOf } = nodes;
  for (const n of rows.flat()) {
    const i = index.get(n.id);
    if (i === undefined || (chainOf[i] ?? []).length > 0 || alignOf[i] !== undefined) continue;
    chainOf[i] = groupsAround(model.chains, groupOf(n));
    alignOf[i] = nodeOf(n)?.align;
  }
}

/** The nodes each node connects to by an edge, in any layer. */
function edgeLinks(d: Diagram, nodes: GridNodes): number[][] {
  const links: number[][] = Array.from({ length: nodes.ids.length }, () => []);
  for (const e of d.edges) {
    const u = nodes.index.get(e.from);
    const v = nodes.index.get(e.to);
    if (u === undefined || v === undefined || u === v) continue;
    links[u]?.push(v);
    links[v]?.push(u);
  }
  return links;
}

/** The id of node i. */
export const idOf = (nodes: GridNodes, i: number): string => nodes.ids[i] as string;

/** The layer of node i. */
export const rowOf = (nodes: GridNodes, i: number): number => nodes.row[i] as number;

/** The outermost group around node i. */
export const outerOf = (nodes: GridNodes, i: number): string | undefined =>
  nodes.chainOf[i]?.at(-1);

/** Whether node i is inside group g, at any depth. */
export const inGroup = (nodes: GridNodes, i: number, g: string): boolean =>
  nodes.chainOf[i]?.includes(g) === true;

/** The id of the layer a node sits in, or "" for none. */
export const layerIdOf = (d: Diagram, nodes: GridNodes, i: number): string =>
  d.layers[rowOf(nodes, i)]?.id ?? "";
