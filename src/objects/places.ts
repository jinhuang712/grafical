// Where each node is (specs/decisions, "A sort's file reads no other sort, and what links two sorts lies with the whole
// diagram"): which nodes a layer holds and in what order, the order across its nodes and texts, the nodes in no layer,
// and the changes that put a node in a place or take it out. A diagram holds its nodes and its orders as the
// file does (specs/decisions, "The file and the model in the code are one thing in two forms"): a node names its
// layer, the diagram's nodes run in each layer in order across, and a layer's order across its members is an object
// of its own. Every question about a node's place, and every change of one, asks here and nowhere else. A question
// hands out no list for its caller to change: a change is asked for by name, and it gives the diagram new lists, so
// that a list handed out before stays as it was.

import type { Diagram } from "./diagram.ts";
import type { DiagramNode } from "./nodes/node.ts";
import type { Layer, LayerOrder } from "./regions/layer.ts";
import { cellTexts } from "./texts/text.ts";

/** Where a node is: its layer, or none for a node attached to another or placed by steps (specs/decisions, "Steps from another node"). */
export interface Found {
  layer?: Layer;
  node: DiagramNode;
}

/** A layer of a derived diagram with the nodes it holds, in order across. */
export interface Row {
  layer: Layer;
  nodes: readonly DiagramNode[];
}

// --- The index ---

/** The diagram's nodes by the layer each names, in order across, the nodes in no layer, and the nodes by ID. */
interface Index {
  rows: Map<string, DiagramNode[]>;
  free: DiagramNode[];
  byId: Map<string, DiagramNode[]>;
}

const NO_NODES: Index = { rows: new Map(), free: [], byId: new Map() };

const NO_ROW: readonly DiagramNode[] = [];

/**
 * The index of each list of nodes, made once: the layout and the column grid ask for a layer's nodes inside their
 * loops. It holds while the list does, since a change here gives the diagram a new list and never changes one.
 */
const INDEXES = new WeakMap<readonly DiagramNode[], Index>();

/** The index of the diagram's nodes. */
function indexOf(d: Diagram): Index {
  const nodes = d.nodes;
  if (nodes === undefined || nodes.length === 0) return NO_NODES;
  const known = INDEXES.get(nodes);
  if (known !== undefined) return known;
  const made: Index = { rows: new Map(), free: [], byId: new Map() };
  for (const n of nodes) {
    if (n.layer === undefined) made.free.push(n);
    else {
      const row = made.rows.get(n.layer);
      if (row === undefined) made.rows.set(n.layer, [n]);
      else row.push(n);
    }
    const same = made.byId.get(n.id);
    if (same === undefined) made.byId.set(n.id, [n]);
    else same.push(n);
  }
  INDEXES.set(nodes, made);
  return made;
}

/** The ids of a layer's nodes, in order across. */
const nodeIds = (d: Diagram, layer: string): string[] =>
  (indexOf(d).rows.get(layer) ?? NO_ROW).map((n) => n.id);

/** The order a layer's members keep, or none. */
const orderOf = (d: Diagram, layer: string): LayerOrder | undefined =>
  d.orders?.find((o) => o.of === layer);

/** Whether a text sits in a cell of the layer. */
const holdsText = (d: Diagram, layer: string): boolean => cellTexts(d.texts, layer).length > 0;

// --- The questions ---

/** Every node: each layer's, in order, then the nodes in no layer. */
export function everyNode(d: Diagram): DiagramNode[] {
  const index = indexOf(d);
  const out = d.layers.flatMap((l) => index.rows.get(l.id) ?? NO_ROW);
  return index.free.length === 0 ? out : [...out, ...index.free];
}

/** The nodes of a layer, in order across. It is a view for reading: it may change with the diagram. */
export function nodesIn(d: Diagram, layer: Layer): readonly DiagramNode[] {
  return indexOf(d).rows.get(layer.id) ?? NO_ROW;
}

/** The nodes in no layer, each attached to another node or placed by steps from one, in creation order. */
export function freeNodes(d: Diagram): readonly DiagramNode[] {
  return indexOf(d).free;
}

/** The nodes in no layer placed by steps from another node, in creation order. */
export function steppedNodes(d: Diagram): readonly DiagramNode[] {
  return indexOf(d).free.filter((n) => n.attach === undefined);
}

/** The nodes in no layer attached to another node (specs/decisions, "Where a thing sits is said by eight relations, each held exactly"), in creation order. */
export function attachedNodes(d: Diagram): readonly DiagramNode[] {
  return indexOf(d).free.filter((n) => n.attach !== undefined);
}

/** Where the node `id` is, or nothing when the diagram has no such node: the first of each layer's in order, then of those in no layer. */
export function findNode(d: Diagram, id: string): Found | undefined {
  const same = indexOf(d).byId.get(id);
  if (same === undefined) return undefined;
  const [only] = same;
  if (same.length === 1 && only !== undefined) {
    if (only.layer === undefined) return { node: only };
    const layer = d.layers.find((l) => l.id === only.layer);
    return layer === undefined ? undefined : { layer, node: only };
  }
  for (const layer of d.layers) {
    const node = same.find((n) => n.layer === layer.id);
    if (node !== undefined) return { layer, node };
  }
  const node = same.find((n) => n.layer === undefined);
  return node === undefined ? undefined : { node };
}

/** The ids of a layer's members in order across: its nodes and the texts that sit in its cells. */
export function membersIn(d: Diagram, layer: Layer): readonly string[] {
  return orderIn(d, layer) ?? nodeIds(d, layer.id);
}

/**
 * The order across that a layer keeps while a text sits in it, nodes and texts both, or undefined when it keeps none
 * (specs/decisions, "A text is the picture's own words, and a note is words about one object"). A layer with no text
 * keeps its order in its nodes alone.
 */
export function orderIn(d: Diagram, layer: Layer): readonly string[] | undefined {
  if (!holdsText(d, layer.id)) return undefined;
  return orderOf(d, layer.id)?.items;
}

// --- The changes ---

/** Gives the diagram this list of nodes, or none when it is empty. */
function setNodes(d: Diagram, nodes: DiagramNode[]): void {
  if (nodes.length === 0) delete d.nodes;
  else d.nodes = nodes;
}

/** Gives a layer this order of its members, or takes it off when it is empty. The other layers' orders stay. */
function setOrder(d: Diagram, layer: string, items: readonly string[]): void {
  const orders = d.orders ?? [];
  const at = orders.findIndex((o) => o.of === layer);
  const next = orders.filter((o) => o.of !== layer);
  if (items.length > 0) next.splice(at < 0 ? next.length : at, 0, { of: layer, items: [...items] });
  if (next.length === 0) delete d.orders;
  else d.orders = next;
}

/** A layer with no text keeps its order in its nodes alone: its order lists them as they now are. */
function followNodes(d: Diagram, layer: string): void {
  if (!holdsText(d, layer)) setOrder(d, layer, nodeIds(d, layer));
}

/**
 * Puts a node at `at` among a layer's members, the nodes after the ones it passes. The layer's order across nodes and
 * texts is written only while a text sits in the layer.
 */
export function putNode(d: Diagram, node: DiagramNode, layer: Layer, at: number): void {
  const ids = [...membersIn(d, layer)];
  const row = nodesIn(d, layer);
  const index = ids.slice(0, at).filter((id) => row.some((n) => n.id === id)).length;
  orderNodes(d, layer, [...row.slice(0, index), node, ...row.slice(index)]);
  ids.splice(at, 0, node.id);
  if (holdsText(d, layer.id)) setOrder(d, layer.id, ids);
}

/** Puts a node last among the nodes in no layer. */
export function putFree(d: Diagram, node: DiagramNode): void {
  delete node.layer;
  setNodes(d, [...(d.nodes ?? []).filter((n) => n !== node), node]);
}

/**
 * Takes the node `id` out of its place: out of its layer, or out of the nodes in no layer. A layer's order across
 * nodes and texts keeps the id until syncOrders mends it, or dropMember takes it out. Returns where the node was, or
 * nothing when the diagram has no such node.
 */
export function takeNode(d: Diagram, id: string): Found | undefined {
  const at = findNode(d, id);
  if (at === undefined) return undefined;
  setNodes(
    d,
    (d.nodes ?? []).filter((n) => n !== at.node),
  );
  delete at.node.layer;
  if (at.layer !== undefined) followNodes(d, at.layer.id);
  return at;
}

/**
 * Gives a layer these nodes, in this order across: a new order of its nodes, or a new list, whose nodes leave the
 * place they had. A node of the layer the list leaves out leaves the diagram.
 */
export function orderNodes(d: Diagram, layer: Layer, nodes: readonly DiagramNode[]): void {
  const all = d.nodes ?? [];
  const first = all.findIndex((n) => n.layer === layer.id);
  const given = new Set(nodes);
  const before = all.slice(0, first < 0 ? all.length : first).filter((n) => !given.has(n));
  const after = all
    .slice(first < 0 ? all.length : first)
    .filter((n) => n.layer !== layer.id && !given.has(n));
  for (const n of nodes) n.layer = layer.id;
  setNodes(d, [...before, ...nodes, ...after]);
  followNodes(d, layer.id);
}

/**
 * Gives a layer this order across of its nodes and texts, or takes its order off with undefined: a layer that holds a
 * text then keeps none until it is given one, and a layer with no text keeps its order in its nodes alone.
 */
export function orderMembers(d: Diagram, layer: Layer, ids: readonly string[] | undefined): void {
  if (ids !== undefined) setOrder(d, layer.id, ids);
  else setOrder(d, layer.id, holdsText(d, layer.id) ? [] : nodeIds(d, layer.id));
}

/** Takes an id out of a layer's order across. */
export function dropMember(d: Diagram, layer: Layer, id: string): void {
  const order = orderOf(d, layer.id);
  if (order !== undefined)
    setOrder(
      d,
      layer.id,
      order.items.filter((x) => x !== id),
    );
}

/**
 * Puts the diagram's nodes and orders in the order the file writes them, so that one file is one diagram: each
 * layer's nodes in order across, the layers top to bottom, then the rest, the nodes in no layer in creation order;
 * and each layer's order in the order of the layers.
 */
export function inFileOrder(d: Diagram): void {
  const index = indexOf(d);
  const placed = d.layers.flatMap((l) => index.rows.get(l.id) ?? NO_ROW);
  const seen = new Set(placed);
  const nodes = [...placed, ...(d.nodes ?? []).filter((n) => !seen.has(n))];
  if (nodes.some((n, k) => n !== d.nodes?.[k])) setNodes(d, nodes);
  const rank = new Map(d.layers.map((l, k) => [l.id, k]));
  const at = (o: LayerOrder) => rank.get(o.of) ?? d.layers.length;
  const orders = [...(d.orders ?? [])].sort((a, b) => at(a) - at(b));
  if (orders.some((o, k) => o !== d.orders?.[k])) d.orders = orders;
}

// --- The derived diagrams ---

/** A new layer with no node in it, which the caller puts in a diagram. */
export function emptyLayer(id: string): Layer {
  return { id };
}

/**
 * A diagram like `d` whose layers are `rows`, each holding the nodes given with it, and whose nodes in no layer are
 * those of `d` whose id no row holds. A node given in a row it does not name is a copy that names it. Each layer
 * keeps the order across that it keeps in `d`. `d` is not changed.
 */
export function withLayers(d: Diagram, rows: readonly Row[]): Diagram {
  const held = new Set(rows.flatMap((r) => r.nodes.map((n) => n.id)));
  const nodes = rows.flatMap(({ layer, nodes }) =>
    nodes.map((n) => (n.layer === layer.id ? n : { ...n, layer: layer.id })),
  );
  const out: Diagram = { ...d, layers: rows.map((r) => r.layer) };
  setNodes(out, [...nodes, ...freeNodes(d).filter((n) => !held.has(n.id))]);
  return out;
}

/** A diagram like `d` with no node in no layer, attached or placed by steps. `d` is not changed. */
export function withoutFree(d: Diagram): Diagram {
  const out: Diagram = { ...d };
  setNodes(
    out,
    (d.nodes ?? []).filter((n) => n.layer !== undefined),
  );
  return out;
}
