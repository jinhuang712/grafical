// Shorthand for writing fixture diagrams. Fixtures use fictional systems only.

import type { Diagram } from "../../src/objects/diagram.ts";
import type { Edge, EdgeKind } from "../../src/objects/edges/edge.ts";
import { withLabel } from "../../src/objects/labels.ts";
import type { DiagramNode, NodeKind } from "../../src/objects/nodes/node.ts";
import { nodesIn } from "../../src/objects/places.ts";
import type { Layer } from "../../src/objects/regions/layer.ts";
import type { Label } from "../../src/objects/texts/label.ts";
import type { SizeStep } from "../../src/shapes/sizes.ts";

/** An edge with the id `<from>-<to>`, as the fixtures name their edges. */
export function e(from: string, to: string, kind: EdgeKind): Edge {
  return { id: `${from}-${to}`, from, to, type: kind };
}

/** The labels of a diagram, each the text on the object whose id it is given under. */
export function labels(texts: Record<string, string>): Label[] {
  return Object.entries(texts).map(([on, text]) => ({ on, text }));
}

export function n(
  id: string,
  label: string,
  kind: NodeKind,
  size: SizeStep,
  extra: { sublabel?: string; style?: string[]; align?: string; group?: string } = {},
): NodeOf {
  const node: NodeOf = { id, text: label, type: kind, size };
  if (extra.sublabel !== undefined) node.sublabel = extra.sublabel;
  if (extra.style !== undefined) node.style = extra.style;
  if (extra.align !== undefined) node.align = extra.align;
  if (extra.group !== undefined) node.group = extra.group;
  return node;
}

/** A node's facts as a fixture writes it inside its layer, which gives it its layer. */
export type NodeOf = Omit<DiagramNode, "layer">;

/** A layer with the nodes it holds in order across, which `layered` turns into a diagram's layers and nodes. */
export type LayerOf = Layer & { nodes: NodeOf[] };

/**
 * A diagram's layers and its nodes, from each layer with the nodes it holds in order across: each node is the object
 * given, now naming its layer, as the file holds them.
 */
export function layered(rows: readonly LayerOf[]): Pick<Diagram, "layers" | "nodes"> {
  const layers = rows.map(({ nodes: _nodes, ...layer }) => layer);
  const nodes = rows.flatMap(({ id, nodes }) =>
    nodes.map((node): DiagramNode => Object.assign(node, { layer: id })),
  );
  return nodes.length === 0 ? { layers } : { layers, nodes };
}

/** A diagram titled T of two layers, top and low, holding the nodes and the edges given. */
export function twoRows(top: NodeOf[], low: NodeOf[], edges: Edge[]): Diagram {
  return {
    format: 1,
    title: "T",
    ...layered([
      { id: "top", nodes: top },
      { id: "low", nodes: low },
    ]),
    edges,
    labels: labels({ top: "Top", low: "Low" }),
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

/** Gives `d` the labels of `from`, as a test that changes a copy keeps what the copy holds. */
export function keepLabels(d: Diagram, from: Diagram): void {
  if (from.labels === undefined) delete d.labels;
  else d.labels = from.labels;
}

/** A diagram like `d` whose object `id` says `text`, or `d` itself when `text` is undefined. */
export function withText(d: Diagram, id: string, text: string | undefined): Diagram {
  return text === undefined ? d : withLabel(d, id, { text });
}

/** The nodes of the layer at `at`, its place top to bottom or its id, in order across; none where no layer is. */
export function row(d: Diagram, at: number | string): readonly DiagramNode[] {
  const layer = typeof at === "number" ? d.layers[at] : d.layers.find((l) => l.id === at);
  return layer === undefined ? [] : nodesIn(d, layer);
}
