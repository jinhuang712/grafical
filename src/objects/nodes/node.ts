// A node: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/node.ts, its difference in operations/diff/node.ts
// and its rules over the whole diagram in operations/checks/aligns.ts and sizes.ts.

import { z } from "zod";
import { attribute, type Held, table } from "../file/attribute.ts";
import type { LabelAlign } from "../file/fields.ts";
import { LABEL_ALIGNS, nodeId, text } from "../file/fields.ts";
import { type Block, type Read, take } from "../file/read.ts";
import {
  likeOf,
  OWN_LOOK,
  OWN_MARGINS,
  SIZE_TABLE,
  STYLE_MARKS,
} from "../file/style-attributes.ts";
import { ID, many, one, PLACE, resettable, TEXT } from "../file/words.ts";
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
  /** The layer it lies in. */
  layer: string;
  /** A second, smaller edge, such as a port or a topic name. */
  sublabel?: string;
  /** The id of the group (system) this node belongs to (specs/decisions, "Layers unseen, groups as systems"). */
  group?: string;
}

/** The type a node takes when it states none. */
export const DEFAULT_NODE_KIND: NodeKind = "service";

/**
 * The node's attributes after its group, in the order of its block (specs/decisions, "An attribute is declared once,
 * and its order is its block's").
 */
const NODE_FIELDS = {
  /** The lane this node lies in, when lanes run as columns (specs/decisions, "Lanes run one way"). */
  lane: attribute({
    value: nodeId,
    write: ref,
    help: { words: "lane", about: "the lane it lies in, when lanes run as columns; - none" },
  }),
  /** The column this node follows (specs/decisions, "Columns beside layers"). */
  column: attribute({
    value: nodeId,
    write: ref,
    help: { words: "column", about: "the column it follows; - none" },
  }),
  /** The id of a node in another layer that this node sits directly above or below. */
  align: attribute({
    value: nodeId,
    write: ref,
    help: { words: "node", about: "sit directly above or below this node; - lets go" },
  }),
  // Its size, and its width and height as multiples of those it would otherwise have, over its styles. Absent: the
  // engine sizes the node to its text, unless the diagram's sizing is fixed (specs/decisions, "Nodes sized to their text").
  size: { ...SIZE_TABLE.size, help: { words: "size", about: "s, m or l; - sized to its text" } },
  width: {
    ...SIZE_TABLE.width,
    help: { words: "n", about: "0.75, 1.25, 1.5 or 2 times the width it would have; - none" },
  },
  height: {
    ...SIZE_TABLE.height,
    help: { words: "n", about: "the same for its height; only this node grows" },
  },
  ...OWN_LOOK,
  ...OWN_MARGINS,
  like: likeOf("node"),
  /** The styles it marks, a later one over an earlier one. */
  style: STYLE_MARKS,
};

export const NODE_ATTRIBUTES = table(NODE_FIELDS);

export const nodeSchema = z.strictObject({
  id: nodeId,
  text,
  type: z.string().default(DEFAULT_NODE_KIND),
  layer: z.string(),
  sublabel: text.optional(),
  textAlign: z.enum(LABEL_ALIGNS).optional(),
  group: nodeId.optional(),
  ...NODE_ATTRIBUTES.schema,
});

/** A node of a parsed file, as the model holds it. */
export function buildNode(n: z.output<typeof nodeSchema>): DiagramNode {
  const node: DiagramNode = { id: n.id, text: n.text, type: n.type, layer: n.layer };
  if (n.sublabel !== undefined) node.sublabel = n.sublabel;
  if (n.textAlign !== undefined) node.textAlign = n.textAlign;
  if (n.group !== undefined) node.group = n.group;
  NODE_ATTRIBUTES.copy(n, node);
  return node;
}

/** The attribute names a node block takes in the file. */
export const NODE_ATTRS = [
  "type",
  "text",
  "sublabel",
  "text-align",
  "layer",
  "group",
  ...NODE_ATTRIBUTES.names,
];

/** The node blocks of the file, in the order given: the layers' nodes in order. */
export function writeNodes(nodes: readonly DiagramNode[]): string[] {
  return nodes.map((n) =>
    block("node", n.id, [
      ["type", ref(n.type)],
      ["text", quote(n.text)],
      ["sublabel", opt(n.sublabel, quote)],
      ["text-align", n.textAlign],
      ["layer", ref(n.layer)],
      ["group", opt(n.group)],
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
    },
    o,
  );
  NODE_ATTRIBUTES.take(b, o);
  return o;
}

/** The node blocks that name no layer, read so that the schema refuses them. */
export function readLooseNodes(r: Read): Record<string, unknown>[] {
  return r
    .of("node")
    .filter((b) => !b.attrs.has("layer"))
    .map((b) => readNode(b));
}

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
  }),
  "node.move": many(ID, { layer: ID, ...PLACE }),
  "node.merge": one(
    { id: ID, nodes: z.array(nodeId).min(2), label: TEXT, sublabel: TEXT, type: ID },
    ["id", "nodes", "label"],
  ),
  "node.remove": many(ID, {}),
};
