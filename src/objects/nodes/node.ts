// A node: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/node.ts, its difference in operations/diff/node.ts
// and its rules over the whole diagram in operations/checks/aligns.ts and sizes.ts.

import { z } from "zod";
import { attribute, type Held, reference, table } from "../file/attribute.ts";
import { LABEL_ALIGNS, nodeId, text } from "../file/fields.ts";
import { type Block, type Read, value } from "../file/read.ts";
import {
  likeOf,
  OWN_LOOK,
  OWN_MARGINS,
  SIZE_TABLE,
  STYLE_MARKS,
} from "../file/style-attributes.ts";
import { ID, many, one, PLACE, resettable, TEXT } from "../file/words.ts";
import { type Attr, block, quote, ref } from "../file/write.ts";

/** A built-in type of node: a type the theme declares, which the operations judge with the theme they are handed. */
export type NodeKind = string;

export interface DiagramNode extends Held<typeof HEAD_FIELDS>, Held<typeof NODE_FIELDS> {
  id: string;
}

/** The type a node takes when it states none. */
export const DEFAULT_NODE_KIND: NodeKind = "service";

/**
 * The node's first attributes, in the order of its block: its type, its name, which its flag calls its label, its
 * second line, how its text lines up, which `label --set` sets, and its layer, whose line lists it in `show`.
 */
const HEAD_FIELDS = {
  /** The type it is: a built-in type or one of the diagram's own. */
  type: {
    ...attribute({
      value: z.string().default(DEFAULT_NODE_KIND),
      words: resettable(nodeId),
      write: ref,
      head: "word",
      help: { words: "type", about: "a built-in type or one of your own; - its built-in type" },
    }),
    required: true as const,
  },
  /** Its name, the `text` line of its block. */
  text: {
    ...attribute({
      value: text,
      name: "label",
      reset: false,
      head: "quoted",
      lines: {
        names: ["text"],
        write: (v: string): Attr[] => [["text", quote(v)]],
        read: (b: Block) => {
          const raw = b.attrs.get("text");
          return typeof raw === "string" ? value(raw) : undefined;
        },
      },
      help: { words: "text", about: "the name, short, as a reader would say it; \\n breaks it" },
    }),
    required: true as const,
  },
  /** A second, smaller line, such as a port or a topic name. */
  sublabel: attribute({
    value: text,
    write: quote,
    head: "sub",
    help: { words: "text", about: "a second, smaller line, such as a port; - clears it" },
  }),
  /** How its text lines up, which `label --set --align` sets. Absent: centred. */
  textAlign: attribute({ value: z.enum(LABEL_ALIGNS), flags: {}, head: "label" }),
  /** The layer it lies in. */
  layer: {
    ...attribute({
      value: z.string(),
      words: ID,
      write: ref,
      head: "listed",
      help: { words: "layer", about: "the layer of a new node" },
    }),
    required: true as const,
  },
};

/** The node's first attributes with all that comes from them. */
export const NODE_HEAD = table(HEAD_FIELDS);

/**
 * The node's attributes after its layer, in the order of its block (specs/decisions, "An attribute is declared once,
 * and its order is its block's").
 */
const NODE_FIELDS = {
  /** The group (system) this node belongs to (specs/decisions, "Layers unseen, groups as systems"). */
  group: reference({
    to: ["group"],
    about: "the group it is in; - out of every group",
    member: true,
  }),
  /** The lane this node lies in, when lanes run as columns (specs/decisions, "Lanes run one way"). */
  lane: reference({
    to: ["lane"],
    about: "the lane it lies in, when lanes run as columns; - none",
    member: true,
  }),
  /** The column this node follows (specs/decisions, "Columns beside layers"). */
  column: reference({ to: ["column"], about: "the column it follows; - none", member: true }),
  /** The id of a node in another layer that this node sits directly above or below. */
  align: reference({ to: ["node"], about: "sit directly above or below this node; - lets go" }),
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
  ...NODE_HEAD.schema,
  ...NODE_ATTRIBUTES.schema,
});

/** A node of a parsed file, as the model holds it. */
export function buildNode(n: z.output<typeof nodeSchema>): DiagramNode {
  const node: DiagramNode = { id: n.id, ...NODE_HEAD.of(n) };
  NODE_ATTRIBUTES.copy(n, node);
  return node;
}

/** The attribute names a node block takes in the file. */
export const NODE_ATTRS = [...NODE_HEAD.names, ...NODE_ATTRIBUTES.names];

/** The node blocks of the file, in the order given: the layers' nodes in order. */
export function writeNodes(nodes: readonly DiagramNode[]): string[] {
  return nodes.map((n) =>
    block("node", n.id, [...NODE_HEAD.write(n), ...NODE_ATTRIBUTES.write(n)]),
  );
}

/** One node block as the plain object, with its layer. */
export function readNode(b: Block): Record<string, unknown> {
  const o: Record<string, unknown> = { id: b.id };
  NODE_HEAD.take(b, o);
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
  "node.set": many(ID, { ...NODE_HEAD.words, ...NODE_ATTRIBUTES.words, ...PLACE }),
  "node.move": many(ID, { layer: ID, ...PLACE }),
  "node.merge": one(
    { id: ID, nodes: z.array(nodeId).min(2), label: TEXT, sublabel: TEXT, type: ID },
    ["id", "nodes", "label"],
  ),
  "node.remove": many(ID, {}),
};
