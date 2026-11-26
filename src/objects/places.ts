// Where each node is (specs/decisions, "A sort's file reads no other sort, and what links two sorts lies with the whole
// diagram"): which nodes a layer holds and in what order, the order across its nodes and texts, the nodes placed by
// steps, and the changes that put a node in a place or take it out. The file says the same in a node's layer and a
// layer's order, so every question about a node's place, and every change of one, asks here and nowhere else, which
// is what lets the model in memory hold its objects as the file does. A question hands out no list for its caller to
// change: a change is asked for by name.

import type { Diagram } from "./diagram.ts";
import { labelled } from "./labels.ts";
import type { Layer } from "./layer.ts";
import type { DiagramNode } from "./node.ts";
import { cellTexts } from "./text.ts";

/** Where a node is: its layer, or none for a node placed by steps (specs/decisions, "Steps from another node"). */
export interface Found {
  layer?: Layer;
  node: DiagramNode;
}

/** A layer of a derived diagram with the nodes it holds, in order across. */
export interface Row {
  layer: Layer;
  nodes: readonly DiagramNode[];
}

// --- The questions ---

/** Every node: each layer's, in order, then the nodes placed by steps. */
export function everyNode(d: Diagram): DiagramNode[] {
  const allNodes = d.layers.flatMap((l) => l.nodes);
  return d.nodes === undefined || d.nodes.length === 0 ? allNodes : [...allNodes, ...d.nodes];
}

/** The nodes of a layer, in order across. It is a view for reading: it may change with the diagram. */
export function nodesIn(_d: Diagram, layer: Layer): readonly DiagramNode[] {
  return layer.nodes;
}

/** The nodes in no layer, each placed by steps from another node, in creation order. */
export function steppedNodes(d: Diagram): readonly DiagramNode[] {
  return d.nodes ?? [];
}

/** Where the node `id` is, or nothing when the diagram has no such node. */
export function findNode(d: Diagram, id: string): Found | undefined {
  for (const layer of d.layers) {
    const node = layer.nodes.find((n) => n.id === id);
    if (node) return { layer, node };
  }
  const node = d.nodes?.find((n) => n.id === id);
  return node ? { node } : undefined;
}

/** The ids of a layer's members in order across: its nodes and the texts that sit in its cells. */
export function membersIn(_d: Diagram, layer: Layer): readonly string[] {
  return layer.order ?? layer.nodes.map((n) => n.id);
}

/**
 * The order across that a layer keeps while a text sits in it, nodes and texts both, or undefined when it keeps none
 * (specs/decisions, "A text is the picture's own words, and a note is words about one object").
 */
export function orderIn(_d: Diagram, layer: Layer): readonly string[] | undefined {
  return layer.order;
}

// --- The changes ---

/**
 * Puts a node at `at` among a layer's members, the nodes after the ones it passes. The layer's order is written
 * only while a text sits in the layer.
 */
export function putNode(d: Diagram, node: DiagramNode, layer: Layer, at: number): void {
  const ids = layer.order ?? layer.nodes.map((n) => n.id);
  const before = ids.slice(0, at);
  const index = before.filter((id) => layer.nodes.some((n) => n.id === id)).length;
  layer.nodes.splice(index, 0, node);
  ids.splice(at, 0, node.id);
  if (cellTexts(d.texts, layer.id).length > 0) layer.order = ids;
}

/** Puts a node last among the nodes placed by steps. */
export function putStepped(d: Diagram, node: DiagramNode): void {
  d.nodes = [...(d.nodes ?? []), node];
}

/**
 * Takes the node `id` out of its place: out of its layer, or out of the nodes placed by steps, whose list goes when it
 * empties. A layer's order across keeps the id until syncOrders mends it, or dropMember takes it out. Returns where
 * the node was, or nothing when the diagram has no such node.
 */
export function takeNode(d: Diagram, id: string): Found | undefined {
  const at = findNode(d, id);
  if (at === undefined) return undefined;
  const list = at.layer === undefined ? (d.nodes ?? []) : at.layer.nodes;
  list.splice(list.indexOf(at.node), 1);
  if (d.nodes !== undefined && d.nodes.length === 0) delete d.nodes;
  return at;
}

/** Gives a layer these nodes, in this order across: a new order of its nodes, or a new list. */
export function orderNodes(_d: Diagram, layer: Layer, nodes: readonly DiagramNode[]): void {
  layer.nodes = [...nodes];
}

/** Gives a layer this order across of its nodes and texts, or takes its order off with undefined. */
export function orderMembers(_d: Diagram, layer: Layer, ids: readonly string[] | undefined): void {
  if (ids === undefined) delete layer.order;
  else layer.order = [...ids];
}

/** Takes an id out of a layer's order across, when the layer keeps one. */
export function dropMember(_d: Diagram, layer: Layer, id: string): void {
  if (layer.order !== undefined) layer.order = layer.order.filter((x) => x !== id);
}

// --- The derived diagrams ---

/** A new layer with no node in it, which the caller puts in a diagram. */
export function emptyLayer(id: string, label?: string): Layer {
  return { ...(label === undefined ? { id } : labelled("layer", id, { text: label })), nodes: [] };
}

/**
 * A diagram like `d` whose layers are `rows`, each holding the nodes given with it: a layer whose nodes are its own
 * stays the same object. `d` is not changed.
 */
export function withLayers(d: Diagram, rows: readonly Row[]): Diagram {
  return {
    ...d,
    layers: rows.map(({ layer, nodes }) =>
      nodes === layer.nodes ? layer : { ...layer, nodes: [...nodes] },
    ),
  };
}

/** A diagram like `d` with no node placed by steps. `d` is not changed. */
export function withoutStepped(d: Diagram): Diagram {
  const { nodes: _nodes, ...rest } = d;
  return rest;
}
