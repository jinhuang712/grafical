// A node: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/node.ts, its difference in operations/diff/node.ts
// and its rules over the whole diagram in operations/checks/aligns.ts, attached.ts and sizes.ts.

import { z } from "zod";
import { attribute, type Held, table } from "../file/attribute.ts";
import type { LabelAlign } from "../file/fields.ts";
import { LABEL_ALIGNS, nodeId, text } from "../file/fields.ts";
import { type Block, type Read, take } from "../file/read.ts";
import { LIKE, ownTable, SIZE_TABLE, STYLE_MARKS } from "../file/style-attributes.ts";
import { ID, many, one, PLACE, resettable, TEXT, words } from "../file/words.ts";
import { block, opt, quote, ref } from "../file/write.ts";

/** A built-in type of node: a type the theme declares, which the operations judge with the theme they are handed. */
export type NodeKind = string;

export interface DiagramNode extends Held<typeof NODE_FIELDS> {
  id: string;
  text: string;
  /** Absent: centred. */
  textAlign?: LabelAlign;
  /** The type it is: a built-in type or one of the diagram's own. */
  type: string;
  /** The layer it lies in. Absent: it is attached to the node `attach` names. */
  layer?: string;
  /** A second, smaller edge, such as a port or a topic name. */
  sublabel?: string;
  /** The id of the group (system) this node belongs to (specs/decisions, "Layers unseen, groups as systems"). */
  group?: string;
  /**
   * The node a node in no layer is attached to, on the side below (specs/decisions, "Where a thing sits is said by
   * eight relations, each held exactly").
   */
  attach?: string;
  side?: AttachSide;
  /** Layout only, never in a file: a text of a cell, laid out as a node of this box (specs/decisions, "A text is the picture's own words, and a note is words about one object"). */
  box?: { w: number; h: number };
}

/** The type a node takes when it states none. */
export const DEFAULT_NODE_KIND: NodeKind = "service";

/** The sides a node may be attached to, those of the screen whatever way the diagram flows. */
export const ATTACH_SIDES = [
  "top-left",
  "top",
  "top-right",
  "left",
  "right",
  "bottom-left",
  "bottom",
  "bottom-right",
] as const;
export type AttachSide = (typeof ATTACH_SIDES)[number];

/**
 * The node's attributes after its group and its attachment, in the order of its block (specs/decisions, "An attribute
 * is declared once, and its order is its block's"). Its group and its attachment stay out: the attachment sits between
 * its group and its lane in the block, and only an attached node holds it.
 */
const NODE_FIELDS = {
  /** The lane this node lies in, when lanes run as columns (specs/decisions, "Lanes run one way"). */
  lane: attribute({ value: nodeId, write: ref }),
  /** The column this node follows (specs/decisions, "Columns beside layers"). */
  column: attribute({ value: nodeId, write: ref }),
  /** The id of a node in another layer that this node sits directly above or below. */
  align: attribute({ value: nodeId, write: ref }),
  // Its size, and its width and height as multiples of those it would otherwise have, over its styles. Absent: the
  // engine sizes the node to its text, unless the diagram's sizing is fixed (specs/decisions, "Nodes sized to their text").
  ...SIZE_TABLE,
  ...ownTable("node"),
  like: LIKE,
  /** The styles it marks, a later one over an earlier one. */
  style: STYLE_MARKS,
};

const NODE_ATTRIBUTES = table(NODE_FIELDS);

export const nodeSchema = z.strictObject({
  id: nodeId,
  text,
  type: z.string().default(DEFAULT_NODE_KIND),
  sublabel: text.optional(),
  textAlign: z.enum(LABEL_ALIGNS).optional(),
  group: nodeId.optional(),
  ...NODE_ATTRIBUTES.schema,
});

/** A node in no layer, attached to a side of another node. It has no layer, alignment, column or lane. */
const attachNodeSchema = nodeSchema.omit({ align: true, lane: true, column: true }).extend({
  attach: nodeId,
  side: z.enum(ATTACH_SIDES),
});

/** A node in a layer, which names it: the layer's own schema checks its id. */
const layerNodeSchema = nodeSchema.extend({ layer: z.string() });

/**
 * A node of a parsed file: one that names its layer, or one attached to another node. Each is checked by its own
 * schema, so that a refusal names the attributes the node takes.
 */
export const anyNodeSchema = z.unknown().transform((v, ctx) => {
  const inLayer = v !== null && typeof v === "object" && "layer" in v;
  const r = (inLayer ? layerNodeSchema : attachNodeSchema).safeParse(v);
  if (r.success) return r.data;
  for (const issue of r.error.issues) ctx.addIssue(issue as Parameters<typeof ctx.addIssue>[0]);
  return z.NEVER;
});

/** A node of a parsed file, as the model holds it: one in a layer, or one attached to another node. */
export function buildNode(n: z.output<typeof anyNodeSchema>): DiagramNode {
  const node: DiagramNode = { id: n.id, text: n.text, type: n.type };
  if ("layer" in n) node.layer = n.layer;
  if (n.sublabel !== undefined) node.sublabel = n.sublabel;
  if (n.textAlign !== undefined) node.textAlign = n.textAlign;
  if (n.group !== undefined) node.group = n.group;
  NODE_ATTRIBUTES.copy(n, node);
  if ("attach" in n) {
    node.attach = n.attach;
    node.side = n.side;
  }
  return node;
}

/**
 * The nodes a node's attachment leads back through, nearest first: the node it is attached to, the node that one is
 * attached to, and on. Stops at a node attached to nothing, an unknown id, or a node seen before, so a node attached to
 * itself through others ends its own chain.
 */
export function attachChain(nodes: readonly DiagramNode[], id: string): string[] {
  const anchor = new Map(nodes.map((n) => [n.id, n.attach]));
  const out: string[] = [];
  for (let at = anchor.get(id); at !== undefined && !out.includes(at); at = anchor.get(at)) {
    out.push(at);
  }
  return out;
}

/** The attached node among `nodes` that holds a side of a node, other than node `id`; none when the side is free. */
export function sideHolder(
  nodes: readonly DiagramNode[],
  place: { attach: string; side: AttachSide },
  id: string,
): DiagramNode | undefined {
  return nodes.find((n) => n.id !== id && n.attach === place.attach && n.side === place.side);
}

/** The attribute names a node block takes in the file. */
export const NODE_ATTRS = [
  "type",
  "text",
  "sublabel",
  "text-align",
  "layer",
  "group",
  "attach",
  "side",
  ...NODE_ATTRIBUTES.names,
];

/** The node blocks of the file, in the order given: the layers' nodes in order, then the attached nodes. */
export function writeNodes(nodes: readonly DiagramNode[]): string[] {
  return nodes.map((n) =>
    block("node", n.id, [
      ["type", ref(n.type)],
      ["text", quote(n.text)],
      ["sublabel", opt(n.sublabel, quote)],
      ["text-align", n.textAlign],
      ["layer", opt(n.layer)],
      ["group", opt(n.group)],
      ["attach", opt(n.attach, ref)],
      ["side", n.side],
      ...NODE_ATTRIBUTES.write(n),
    ]),
  );
}

/** One node block as the plain object, with its layer. */
export function readNode(b: Block): Record<string, unknown> {
  const o: Record<string, unknown> = { id: b.id };
  take(
    b,
    {
      type: "type",
      text: "text",
      sublabel: "sublabel",
      "text-align": "textAlign",
      layer: "layer",
      group: "group",
      attach: "attach",
      side: "side",
    },
    o,
  );
  NODE_ATTRIBUTES.take(b, o);
  return o;
}

/** The nodes in no layer, each attached to another node. */
export function readPlacedNodes(r: Read): Record<string, unknown>[] {
  return r
    .of("node")
    .filter((b) => !b.attrs.has("layer"))
    .map((b) => readNode(b));
}

/** The node a node is attached to and the side, which the command line takes together. */
const ATTACH = { attach: ID, side: words(z.enum(ATTACH_SIDES)) };

/** The operations on a node, by name, as the command line takes them. */
export const NODE_OPS = {
  "node.set": many(ID, {
    label: TEXT,
    sublabel: resettable(text),
    type: resettable(nodeId),
    group: resettable(nodeId),
    ...NODE_ATTRIBUTES.words,
    layer: ID,
    ...PLACE,
    ...ATTACH,
  }),
  "node.move": many(ID, { layer: ID, ...PLACE, ...ATTACH }),
  "node.merge": one(
    { id: ID, nodes: z.array(nodeId).min(2), label: TEXT, sublabel: TEXT, type: ID },
    ["id", "nodes", "label"],
  ),
  "node.remove": many(ID, {}),
};
