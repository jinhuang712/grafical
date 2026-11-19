// Shorthand for writing fixture diagrams. Fixtures use fictional systems only.

import type { Diagram } from "../../src/model/objects/diagram.ts";
import type { Edge, EdgeKind } from "../../src/model/objects/edge.ts";
import type { DiagramNode, NodeKind } from "../../src/model/objects/node.ts";
import type { SizeStep } from "../../src/model/objects/style.ts";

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

/** A diagram titled T of two layers, top and low, holding the nodes and the edges given. */
export function twoRows(top: DiagramNode[], low: DiagramNode[], edges: Edge[]): Diagram {
  return {
    grafical: 1,
    title: "T",
    layers: [
      { id: "top", label: "Top", nodes: top },
      { id: "low", label: "Low", nodes: low },
    ],
    edges,
  };
}
