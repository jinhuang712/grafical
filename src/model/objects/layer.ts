import { z } from "zod";
import { nodeId, styleNames, text } from "../fields.ts";
import type { Diagram } from "./diagram.ts";
import type { DiagramNode } from "./node.ts";
import { buildNode, nodeSchema } from "./node.ts";
import type { Own } from "./style.ts";
import { copyOwn, ownFields } from "./style.ts";
import { cellTexts } from "./text.ts";

/**
 * How a layer is drawn once an edge ends at it (specs/decisions, "A layer with no node as one bar"): as a node, with a node's
 * paint and a dark label, or as a band, with the band's light fill and muted label.
 */
export const LAYER_LOOKS = ["box", "band"] as const;
export type LayerLook = (typeof LAYER_LOOKS)[number];

export interface Layer extends Own<"layer"> {
  id: string;
  /** Where its label sits, from 0 to 1 along its head (specs/decisions, "A region's label sits at a fraction of a side"). */
  labelAt?: number;
  /** Its name, drawn only when the layer is drawn (specs/decisions, "A layer with a look is drawn"). */
  label?: string;
  /** The lane this layer lies in, when lanes run as layers (specs/decisions, "Lanes run one way"). */
  lane?: string;
  /** How the layer is drawn; a layer with a look is drawn though no edge ends at it. Absent: the layer is drawn only once an edge ends at it, a node with no node in it and a band with nodes (specs/decisions, "A layer with no node as one bar", "A layer with a look is drawn"). */
  look?: LayerLook;
  /** The styles it marks (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style?: string[];
  /** Ordered: list order is the order within the layer. */
  nodes: DiagramNode[];
  /**
   * The ids of its members in order across, nodes and texts both, kept only while a text sits in the layer (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot",
   * specs/grafical-file.md, "Position as a relation"). Its nodes run in the order of `nodes`.
   */
  order?: string[];
}

export const layerSchema = z.strictObject({
  id: nodeId,
  label: text.optional(),
  labelAt: z.number().min(0).max(1).optional(),
  lane: nodeId.optional(),
  look: z.enum(LAYER_LOOKS).optional(),
  ...ownFields("layer"),
  style: styleNames,
  nodes: z.array(nodeSchema).default([]),
  order: z.array(nodeId).optional(),
});

/** A layer of a parsed file, as the model holds it. */
export function buildLayer(l: z.output<typeof layerSchema>): Layer {
  const layer: Layer = {
    id: l.id,
    ...(l.label === undefined ? {} : { label: l.label }),
    ...(l.lane === undefined ? {} : { lane: l.lane }),
    ...(l.look === undefined ? {} : { look: l.look }),
    ...(l.labelAt === undefined ? {} : { labelAt: l.labelAt }),
    nodes: [],
  };
  copyOwn("layer", l, layer);
  if (l.style !== undefined) layer.style = [...l.style];
  layer.nodes = l.nodes.map(buildNode);
  if (l.order !== undefined) layer.order = [...l.order];
  return layer;
}

/** A layer's members in order across: nodes and the texts that sit in its cells. */
export function members(l: Layer): string[] {
  return l.order ?? l.nodes.map((n) => n.id);
}

/**
 * Keeps each layer's order whole: it lists exactly the layer's nodes and the texts that sit in it, its nodes in the order
 * of `nodes`, and it is kept only while a text sits in the layer. A text keeps its slot among the members; a node
 * new to the layer takes the slot after the node before it, and the nodes fill their slots in the order of `nodes`.
 */
export function syncOrders(d: Diagram): void {
  for (const l of d.layers) {
    const texts = cellTexts(d, l.id).map((t) => t.id);
    if (texts.length === 0) {
      delete l.order;
      continue;
    }
    const nodes = l.nodes.map((n) => n.id);
    const live = new Set([...nodes, ...texts]);
    const order = [...new Set(l.order ?? [])].filter((id) => live.has(id));
    for (const [k, id] of nodes.entries()) {
      if (order.includes(id)) continue;
      const before = nodes[k - 1];
      order.splice(before === undefined ? 0 : order.indexOf(before) + 1, 0, id);
    }
    for (const id of texts) if (!order.includes(id)) order.push(id);
    const isNode = new Set(nodes);
    let next = 0;
    l.order = order.map((id) => (isNode.has(id) ? (nodes[next++] as string) : id));
  }
}

/**
 * Puts a node at `at` among a layer's members, the nodes after the ones it passes. The layer's order is written
 * only while a text sits in the layer.
 */
export function insertMember(d: Diagram, l: Layer, node: Layer["nodes"][number], at: number): void {
  const ids = members(l);
  const before = ids.slice(0, at);
  const index = before.filter((id) => l.nodes.some((n) => n.id === id)).length;
  l.nodes.splice(index, 0, node);
  ids.splice(at, 0, node.id);
  if (cellTexts(d, l.id).length > 0) l.order = ids;
}
