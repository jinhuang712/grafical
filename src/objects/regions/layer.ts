// A layer: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/layer.ts and its difference in operations/diff/layer.ts.

import { z } from "zod";
import { attribute, type Held, reference, table } from "../file/attribute.ts";
import { nodeId } from "../file/fields.ts";
import { labelText } from "../file/label-text.ts";
import { type Block, list, type Read, value } from "../file/read.ts";
import { OWN_LOOK, OWN_MARGINS, STYLE_MARKS } from "../file/style-attributes.ts";
import { ID, many, one, PLACE, TEXT } from "../file/words.ts";
import { block, ref } from "../file/write.ts";

/**
 * How a layer is drawn once an edge ends at it (specs/decisions, "A layer with no node as one bar"): as a box, with a box's
 * paint and a dark label, or as a band, with the band's light fill and muted label.
 */
export const LAYER_LOOKS = ["box", "band"] as const;
export type LayerLook = (typeof LAYER_LOOKS)[number];

/** The layer's attributes after its id, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const LAYER_FIELDS = {
  /** Its label's words. */
  text: {
    ...labelText("its name, drawn only when the layer is drawn; - none", { reset: true }),
    head: "quoted" as const,
  },
  /** The lane this layer lies in, when lanes run as layers (specs/decisions, "Lanes run one way"). */
  lane: reference({
    to: ["lane"],
    about: "the lane it lies in, when lanes run as layers; - none",
    member: true,
  }),
  /** How the layer is drawn; a layer with a look is drawn though no edge ends at it. Absent: the layer is drawn only once an edge ends at it, a box with no node in it and a band with nodes (specs/decisions, "A layer with no node as one bar", "Layers unseen, groups as systems"). */
  look: attribute({
    value: z.enum(LAYER_LOOKS),
    help: { words: "look", about: "box or band: draw it though no edge ends at it; - not drawn" },
  }),
  ...OWN_LOOK,
  ...OWN_MARGINS,
  /** The styles it marks (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style: STYLE_MARKS,
};

export const LAYER_ATTRIBUTES = table(LAYER_FIELDS);

export interface Layer extends Held<typeof LAYER_FIELDS> {
  id: string;
}

/**
 * The order across a layer's members, an `<order>` of the file (specs/grafical-file.md, "A place as a relation"): the
 * ids of its nodes and of the texts that sit in its cells (specs/decisions, "A text is the picture's own words, and a
 * note is words about one object").
 */
export interface LayerOrder {
  /** The layer whose members it orders. */
  of: string;
  items: string[];
}

export const layerSchema = z.strictObject({
  id: nodeId,
  ...LAYER_ATTRIBUTES.schema,
});

/** The order across a layer's members, as a parsed file holds it where the order lists a text. */
export const layerOrderSchema = z.strictObject({ of: z.string(), items: z.array(nodeId) });

/** A layer of a parsed file, as the model holds it. */
export function buildLayer(l: z.output<typeof layerSchema>): Layer {
  const layer: Layer = { id: l.id };
  LAYER_ATTRIBUTES.copy(l, layer);
  return layer;
}

/** The attribute names a layer block takes in the file. */
export const LAYER_ATTRS = LAYER_ATTRIBUTES.names;

/** The `<order>` blocks' attributes: the layers top to bottom, and the members of each layer across. */
export const ORDER_ATTRS = ["of", "axis", "items"];

/** The layer blocks of the file, top to bottom. */
export function writeLayers(layers: readonly Layer[]): string[] {
  return layers.map((l) => block("layer", l.id, LAYER_ATTRIBUTES.write(l)));
}

/**
 * The ID the file gives the order of what `of` names, which its writer and every refusal of it use: `layers` for the
 * order of the layers, which is of the diagram, and `<layer>-order` for a layer's.
 */
export const orderId = (of: string): string => (of === "diagram" ? "layers" : `${of}-order`);

/** The order of the layers, then the order of each layer's members across, as `members` gives them. */
export function writeOrders(
  layers: readonly Layer[],
  members: (l: Layer) => readonly string[],
): string[] {
  const blocks: string[] = [];
  if (layers.length > 0) {
    blocks.push(
      block("order", orderId("diagram"), [
        ["of", "@diagram"],
        ["axis", "down"],
        ["items", layers.map((l) => ref(l.id))],
      ]),
    );
  }
  for (const l of layers) {
    const ids = members(l);
    if (ids.length === 0) continue;
    blocks.push(
      block("order", orderId(l.id), [
        ["of", ref(l.id)],
        ["axis", "across"],
        ["items", ids.map(ref)],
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

/** The layers, in the diagram's order. */
export function readLayers(r: Read, orders: Map<string, string[]>): Record<string, unknown>[] {
  const layerBlocks = new Map(r.of("layer").map((b) => [b.id as string, b]));
  return (orders.get("diagram") ?? []).map((id) => {
    const b = layerBlocks.get(id);
    const o: Record<string, unknown> = { id };
    if (b !== undefined) LAYER_ATTRIBUTES.take(b, o);
    return o;
  });
}

/**
 * The line of the first order that disagrees with what it orders, or undefined: the order of the layers with the
 * layer blocks, or a layer's order with the layers its members name.
 */
export function badOrder(r: Read, orders: Map<string, string[]>): number | undefined {
  const nodeBlocks = new Map(r.of("node").map((b) => [b.id as string, b]));
  const textBlocks = new Map(r.of("text").map((b) => [b.id as string, b]));
  // An order names every member of its region and nothing else (specs/grafical-file.md, "A place as a relation").
  const members = [...r.of("node"), ...textBlocks.values()];
  return (
    badLayers(r.of("layer"), orders.get("diagram") ?? []) ??
    unlisted(members, orders) ??
    strangers(nodeBlocks, textBlocks, orders)
  );
}

/**
 * The line of the first layer block that the order of the layers `items` leaves out, or line 1 when it names a layer
 * twice or one that no block is, as a layer's order is refused; or undefined.
 */
function badLayers(blocks: Block[], items: readonly string[]): number | undefined {
  const left = blocks.find((b) => !items.includes(b.id as string));
  if (left !== undefined) return left.line;
  const ids = new Set(blocks.map((b) => b.id));
  return new Set(items).size !== items.length || items.some((id) => !ids.has(id)) ? 1 : undefined;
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
    ...LAYER_ATTRIBUTES.words,
    ...PLACE,
  }),
  "layer.move": many(ID, PLACE),
  "layer.split": one({ id: ID, into: ID, label: TEXT, from: ID }, ["id", "into"]),
  "layer.remove": many(ID, {}),
};
