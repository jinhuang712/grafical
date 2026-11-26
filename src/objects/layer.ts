// A layer: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/layer.ts and its difference in operations/diff/layer.ts.

import { z } from "zod";
import type { Diagram } from "./diagram.ts";
import { attribute, type Held, table } from "./file/attribute.ts";
import { nodeId, text } from "./file/fields.ts";
import { type Block, list, type Read, value } from "./file/read.ts";
import { ID, many, one, PLACE, resettable, TEXT } from "./file/words.ts";
import { block, ref } from "./file/write.ts";
import { along, named } from "./label.ts";
import type { DiagramNode } from "./node.ts";
import { buildNode, nodeSchema, readNode } from "./node.ts";
import { ownTable, STYLE_MARKS } from "./style.ts";
import { cellTexts } from "./text.ts";

/**
 * How a layer is drawn once an edge ends at it (specs/decisions, "A layer with no node as one bar"): as a box, with a box's
 * paint and a dark label, or as a band, with the band's light fill and muted label.
 */
export const LAYER_LOOKS = ["box", "band"] as const;
export type LayerLook = (typeof LAYER_LOOKS)[number];

/** The layer's attributes after its id, its label and its label's place, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const LAYER_FIELDS = {
  /** The lane this layer lies in, when lanes run as layers (specs/decisions, "Lanes run one way"). */
  lane: attribute({ value: nodeId, write: ref }),
  /** How the layer is drawn; a layer with a look is drawn though no edge ends at it. Absent: the layer is drawn only once an edge ends at it, a box with no node in it and a band with nodes (specs/decisions, "A layer with no node as one bar", "Layers unseen, groups as systems"). */
  look: attribute({ value: z.enum(LAYER_LOOKS) }),
  ...ownTable("layer"),
  /** The styles it marks (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style: STYLE_MARKS,
};

const LAYER_ATTRIBUTES = table(LAYER_FIELDS);

export interface Layer extends Held<typeof LAYER_FIELDS> {
  id: string;
  /** Where its label sits, from 0 to 1 along its head (specs/decisions, "A region's label sits at a fraction of a side"). */
  labelAt?: number;
  /** Its name, drawn only when the layer is drawn (specs/decisions, "Layers unseen, groups as systems"). */
  label?: string;
  /** Ordered: list order is the order within the layer. */
  nodes: DiagramNode[];
  /**
   * The ids of its members in order across, nodes and texts both, kept only while a text sits in the layer (specs/decisions, "A text is the picture's own words, and a note is words about one object",
   * specs/grafical-file.md, "A place as a relation"). Its nodes run in the order of `nodes`.
   */
  order?: string[];
}

export const layerSchema = z.strictObject({
  id: nodeId,
  label: text.optional(),
  labelAt: z.number().min(0).max(1).optional(),
  ...LAYER_ATTRIBUTES.schema,
  nodes: z.array(nodeSchema).default([]),
  order: z.array(nodeId).optional(),
});

/** A layer of a parsed file, as the model holds it. */
export function buildLayer(l: z.output<typeof layerSchema>): Layer {
  const layer: Layer = {
    id: l.id,
    ...(l.label === undefined ? {} : { label: l.label }),
    ...(l.labelAt === undefined ? {} : { labelAt: l.labelAt }),
    nodes: [],
  };
  LAYER_ATTRIBUTES.copy(l, layer);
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

/** The attribute names a layer block takes in the file. */
export const LAYER_ATTRS = LAYER_ATTRIBUTES.names;

/** The `<order>` blocks' attributes: the layers top to bottom, and the members of each layer across. */
export const ORDER_ATTRS = ["of", "axis", "items"];

/** The layer blocks of the file, top to bottom. */
export function writeLayers(d: Diagram): string[] {
  return d.layers.map((l) => block("layer", l.id, LAYER_ATTRIBUTES.write(l)));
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
      LAYER_ATTRIBUTES.take(b, o);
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
  const nodeBlocks = new Map(r.of("node").map((b) => [b.id as string, b]));
  const textBlocks = new Map(r.of("text").map((b) => [b.id as string, b]));
  // An order names every member of its region and nothing else (specs/grafical-file.md, "A place as a relation").
  const members = [...r.of("node"), ...textBlocks.values()];
  return unlisted(members, orders) ?? strangers(nodeBlocks, textBlocks, orders);
}

/** The line of the first node or text block whose layer's order does not list it, or undefined. */
function unlisted(members: Block[], orders: Map<string, string[]>): number | undefined {
  for (const b of members) {
    const layer = b.attrs.get("layer");
    if (typeof layer !== "string") continue;
    const items = orders.get(value(layer) as string) ?? [];
    if (!items.includes(b.id as string)) return b.line;
  }
  return undefined;
}

/** Line 1 when a layer's order lists an item, a node before a text, that does not name that layer, or undefined. */
function strangers(
  nodeBlocks: Map<string, Block>,
  textBlocks: Map<string, Block>,
  orders: Map<string, string[]>,
): number | undefined {
  for (const [id, items] of orders) {
    if (id === "diagram") continue;
    for (const item of items) {
      const b = nodeBlocks.get(item) ?? textBlocks.get(item);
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
    ...LAYER_ATTRIBUTES.words,
    ...PLACE,
  }),
  "layer.move": many(ID, PLACE),
  "layer.split": one({ id: ID, into: ID, label: TEXT, from: ID }, ["id", "into"]),
  "layer.remove": many(ID, {}),
};

/** A layer with no node: an edge that ends at it draws it as a bar. */
export function isBar(d: Diagram, id: string): boolean {
  return d.layers.some((l) => l.id === id && l.nodes.length === 0);
}

/**
 * The layers drawn as bars: those with no node that an edge ends at or that have a look
 * (specs/decisions, "A layer with no node as one bar", "Layers unseen, groups as systems").
 */
export function barLayers(d: Diagram): Set<string> {
  const ends = new Set(d.edges.flatMap((e) => [e.from, e.to]));
  return new Set(
    d.layers
      .filter((l) => l.nodes.length === 0 && (ends.has(l.id) || l.look !== undefined))
      .map((l) => l.id),
  );
}
