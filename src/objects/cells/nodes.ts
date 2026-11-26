import type { Diagram } from "../diagram.ts";
import type { DiagramNode } from "../nodes/node.ts";
import { nodesIn } from "../places.ts";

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
  /** Each node's steps across from the node it steps from. */
  stepsAcross: Map<DiagramNode, number>;
  /** Each node's lane rank, when lanes run as columns. */
  laneRanks: Map<string, number> | undefined;
  /** Each column's rank. */
  columnRanks: Map<string, number>;
  wallSides: WallSides[];
}

/** The groups around group g, itself first; none for no group. */
export const groupsAround = (chains: Map<string, string[]>, g: string | undefined): string[] =>
  g === undefined ? [] : (chains.get(g) ?? []);

/** A node placed by steps: the node, the node it steps from, its steps across. */
export interface StepFact {
  s: number;
  a: number;
  dx: number;
}

/**
 * The facts about the nodes that the grid reads and never changes. Nodes are numbered in
 * row-major order, and every list below is read by that number.
 */
export interface GridNodes {
  ids: string[];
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
  /** Nodes placed by steps, in layer order (specs/decisions, "Steps from another node"). */
  steps: StepFact[];
  /** The nodes each node connects to, in any layer. */
  links: number[][];
}

/** Reads the nodes of a diagram, their groups, alignments, steps and edges. */
export function readNodes(d: Diagram, model: ModelFacts): GridNodes {
  const nodes = layerNodes(d);
  readNodeFacts(d, model, nodes);
  nodes.links = edgeLinks(d, nodes);
  return nodes;
}

/** Numbers the nodes in row-major order. A repeated id keeps its first place. */
function layerNodes(d: Diagram): GridNodes {
  const nodes: GridNodes = {
    ids: [],
    row: [],
    ord: [],
    index: new Map(),
    rows: [],
    chainOf: [],
    alignOf: [],
    steps: [],
    links: [],
  };
  d.layers.forEach((l, r) => {
    const list: number[] = [];
    for (const n of nodesIn(d, l)) {
      if (nodes.index.has(n.id)) continue;
      const i = nodes.ids.length;
      nodes.index.set(n.id, i);
      nodes.ids.push(n.id);
      nodes.row.push(r);
      nodes.ord.push(list.length);
      list.push(i);
    }
    nodes.rows.push(list);
  });
  nodes.chainOf = Array.from({ length: nodes.ids.length }, () => []);
  return nodes;
}

/** Reads each node's groups, alignment and steps, from the first of its places that states any. */
function readNodeFacts(d: Diagram, model: ModelFacts, nodes: GridNodes): void {
  const { index, chainOf, alignOf } = nodes;
  for (const n of d.layers.flatMap((l) => nodesIn(d, l))) {
    const i = index.get(n.id);
    if (i === undefined || (chainOf[i] ?? []).length > 0 || alignOf[i] !== undefined) continue;
    chainOf[i] = groupsAround(model.chains, n.group);
    alignOf[i] = n.align;
    readStep(model, nodes, n, i);
  }
}

/** Records node n, numbered i, as placed by steps when it steps from another node, once. */
function readStep(model: ModelFacts, nodes: GridNodes, n: DiagramNode, i: number): void {
  const a = n.from === undefined ? undefined : nodes.index.get(n.from);
  if (a === undefined || a === i || nodes.steps.some((x) => x.s === i)) return;
  nodes.steps.push({ s: i, a, dx: model.stepsAcross.get(n) ?? 0 });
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
