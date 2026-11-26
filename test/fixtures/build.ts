// Shorthand for writing fixture diagrams. Fixtures use fictional systems only.

import type { Diagram } from "../../src/objects/diagram.ts";
import type { Edge, EdgeKind } from "../../src/objects/edge.ts";
import type { Layer } from "../../src/objects/layer.ts";
import type { DiagramNode, NodeKind } from "../../src/objects/node.ts";
import { nodesIn } from "../../src/objects/places.ts";
import type { SizeStep } from "../../src/shapes/sizes.ts";

/** An edge with the id `<from>-<to>`, as the fixtures name their edges. */
export function e(from: string, to: string, kind: EdgeKind, label?: string): Edge {
  const edge: Edge = { id: `${from}-${to}`, from, to, kind };
  if (label !== undefined) edge.label = label;
  return edge;
}

export function n(
  id: string,
  label: string,
  kind: NodeKind,
  size: SizeStep,
  extra: { sublabel?: string; style?: string[]; align?: string; group?: string } = {},
): DiagramNode {
  const node: DiagramNode = { id, label, kind, size };
  if (extra.sublabel !== undefined) node.sublabel = extra.sublabel;
  if (extra.style !== undefined) node.style = extra.style;
  if (extra.align !== undefined) node.align = extra.align;
  if (extra.group !== undefined) node.group = extra.group;
  return node;
}

/** A layer with the nodes it holds in order across, which `layered` turns into a diagram's layers and nodes. */
export type LayerOf = Layer & { nodes: DiagramNode[] };

/**
 * A diagram's layers and its nodes, from each layer with the nodes it holds in order across: each node names its
 * layer, as the file holds them, and the nodes placed by steps `stepped` come after.
 */
export function layered(
  rows: readonly LayerOf[],
  stepped: readonly DiagramNode[] = [],
): Pick<Diagram, "layers" | "nodes"> {
  const layers = rows.map(({ nodes: _nodes, ...layer }) => layer);
  for (const { id, nodes } of rows) for (const node of nodes) node.layer = id;
  const nodes = [...rows.flatMap((r) => r.nodes), ...stepped];
  return nodes.length === 0 ? { layers } : { layers, nodes };
}

/** A diagram titled T of two layers, top and low, holding the nodes and the edges given. */
export function twoRows(top: DiagramNode[], low: DiagramNode[], edges: Edge[]): Diagram {
  return {
    grafical: 1,
    title: "T",
    ...layered([
      { id: "top", label: "Top", nodes: top },
      { id: "low", label: "Low", nodes: low },
    ]),
    edges,
  };
}

/** Gives `d` the layers, the nodes and the orders of `from`, as a test that changes a copy keeps what the copy holds. */
export function keepPlaces(d: Diagram, from: Diagram): void {
  d.layers = from.layers;
  if (from.nodes === undefined) delete d.nodes;
  else d.nodes = from.nodes;
  if (from.orders === undefined) delete d.orders;
  else d.orders = from.orders;
}

/** The nodes of the layer at `at`, its place top to bottom or its id, in order across; none where no layer is. */
export function row(d: Diagram, at: number | string): readonly DiagramNode[] {
  const layer = typeof at === "number" ? d.layers[at] : d.layers.find((l) => l.id === at);
  return layer === undefined ? [] : nodesIn(d, layer);
}
