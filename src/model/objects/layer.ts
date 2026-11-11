// A layer: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/layer.ts and its difference in diff/layer.ts.

import { z } from "zod";
import { nodeId, styleNames, text } from "../fields.ts";
import { list, type Read, styles, take, value } from "../file/read.ts";
import { block, marks, opt, ref } from "../file/write.ts";
import { ID, many, one, PLACE, resettable, STYLE, TEXT } from "../words.ts";
import type { Diagram } from "./diagram.ts";
import { along, named } from "./label.ts";
import type { DiagramNode } from "./node.ts";
import { buildNode, nodeSchema, readNode } from "./node.ts";
import type { Own } from "./style.ts";
import { copyOwn, own, ownAttrs, ownFields, ownWords, takeOwn } from "./style.ts";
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
  /** Its name, drawn only when the layer is drawn (specs/decisions, "Layers unseen, groups as systems"). */
  label?: string;
  /** The lane this layer lies in, when lanes run as layers (specs/decisions, "Lanes run one way"). */
  lane?: string;
  /** How the layer is drawn; a layer with a look is drawn though no edge ends at it. Absent: the layer is drawn only once an edge ends at it, a node with no node in it and a band with nodes (specs/decisions, "A layer with no node as one bar", "Layers unseen, groups as systems"). */
  look?: LayerLook;
  /** The styles it marks (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style?: string[];
  /** Ordered: list order is the order within the layer. */
  nodes: DiagramNode[];
  /**
   * The ids of its members in order across, nodes and texts both, kept only while a text sits in the layer (specs/decisions, "A text is the picture's own words, and a note is words about one object",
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

export const LAYER_ATTRS = ["lane", "look", "style", ...ownAttrs("layer")];

/** The `<order>` blocks' attributes: the layers top to bottom, and the members of each layer across. */
export const ORDER_ATTRS = ["of", "axis", "items"];

export function writeLayers(d: Diagram): string[] {
  return d.layers.map((l) =>
    block("layer", l.id, [
      ["lane", opt(l.lane)],
      ["look", l.look],
      ...own("layer", l),
      ["style", marks(l.style)],
    ]),
  );
}

/** The order of the layers, then the order of each layer's members. */
export function writeOrders(d: Diagram): string[] {
  const blocks: string[] = [];
  if (d.layers.length > 0) {
    blocks.push(
      block("order", "layers", [
        ["of", "@diagram"],
        ["axis", "down"],
        ["items", d.layers.map((l) => ref(l.id))],
      ]),
    );
  }
  for (const l of d.layers) {
    if (members(l).length === 0) continue;
    blocks.push(
      block("order", `${l.id}-order`, [
        ["of", ref(l.id)],
        ["axis", "across"],
        ["items", members(l).map(ref)],
      ]),
    );
  }
  return blocks;
}

/** Each order's items, by the ID of what it orders: `diagram` for the layers. */
export function readOrders(r: Read): Map<string, string[]> {
  return new Map(
    r
      .of("order")
      .map((b) => [value(b.attrs.get("of") as string) as string, list(b.attrs.get("items")) ?? []]),
  );
}

/** The layers, in the diagram's order, each with the nodes its order lists. */
export function readLayers(
  r: Read,
  orders: Map<string, string[]>,
  marksOn: Map<string, Record<string, unknown>>,
): Record<string, unknown>[] {
  const byId = new Map(r.of("node").map((b) => [b.id as string, b]));
  const textBlocks = new Map(r.of("text").map((b) => [b.id as string, b]));
  const layerBlocks = new Map(r.of("layer").map((b) => [b.id as string, b]));
  const ids = orders.get("diagram") ?? [];
  return ids.map((id) => {
    const b = layerBlocks.get(id);
    const o: Record<string, unknown> = { id };
    if (b !== undefined) {
      take(b, { lane: "lane", look: "look" }, o);
      takeOwn(b, "layer", o);
      styles(b, o);
    }
    named(r, id, o);
    along(r, id, o);
    const items = orders.get(id) ?? [];
    // A text in a cell is a member of the order too (specs/decisions, "A text is the picture's own words, and a note is words about one object").
    if (items.some((n) => textBlocks.has(n))) o.order = items;
    o.nodes = items
      .filter((n) => !textBlocks.has(n))
      .map((n) => {
        const nb = byId.get(n);
        return nb === undefined ? { id: n } : readNode(r, marksOn, nb);
      });
    return o;
  });
}

/** The line of the first order that disagrees with the layers its members name, or undefined. */
export function badOrder(r: Read, orders: Map<string, string[]>): number | undefined {
  const byId = new Map(r.of("node").map((b) => [b.id as string, b]));
  const textBlocks = new Map(r.of("text").map((b) => [b.id as string, b]));
  // An order names every member of its region and nothing else (specs/grafical-file.md, "Position as a relation").
  for (const b of [...r.of("node"), ...textBlocks.values()]) {
    const layer = b.attrs.get("layer");
    if (typeof layer !== "string") continue;
    const items = orders.get(value(layer) as string) ?? [];
    if (!items.includes(b.id as string)) return b.line;
  }
  for (const [id, items] of orders) {
    if (id === "diagram") continue;
    for (const item of items) {
      const b = byId.get(item) ?? textBlocks.get(item);
      const layer = b?.attrs.get("layer");
      if (typeof layer !== "string" || value(layer) !== id) return 1;
    }
  }
  return undefined;
}

/** The operations on a layer, by name, as the command line takes them. */
export const LAYER_OPS = {
  "layer.set": many(ID, {
    label: resettable(text),
    look: resettable(z.enum(LAYER_LOOKS)),
    lane: resettable(nodeId),
    style: STYLE,
    ...ownWords("layer"),
    ...PLACE,
  }),
  "layer.move": many(ID, PLACE),
  "layer.split": one({ id: ID, into: ID, label: TEXT, from: ID }, ["id", "into"]),
  "layer.remove": many(ID, {}),
};
