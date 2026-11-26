// A node: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/node.ts, its difference in operations/diff/node.ts
// and its rules over the whole diagram in operations/checks/aligns.ts, sizes.ts and steps.ts.

import { z } from "zod";
import { attribute, type Held, table } from "./file/attribute.ts";
import type { LabelAlign } from "./file/fields.ts";
import { LABEL_ALIGNS, nodeId, text } from "./file/fields.ts";
import { type Block, type Read, take } from "./file/read.ts";
import { LIKE, ownTable, SIZE_TABLE, STYLE_MARKS } from "./file/style-attributes.ts";
import { ID, many, one, PLACE, resettable, TEXT, words } from "./file/words.ts";
import { type Attr, block, num, opt, quote, ref } from "./file/write.ts";
import type { Mark, MarkSlot } from "./mark.ts";
import { compactMark, iconsSchema, MARK_SLOTS } from "./mark.ts";

/** A built-in type of node: a type the theme declares, which the operations judge with the theme they are handed. */
export type NodeKind = string;

export interface DiagramNode extends Held<typeof NODE_FIELDS> {
  id: string;
  label: string;
  /** Absent: centred. */
  labelAlign?: LabelAlign;
  kind: NodeKind;
  /** The layer it lies in. Absent: it is placed by steps from the node `from` names (specs/decisions, "Steps from another node"). */
  layer?: string;
  /** A second, smaller edge, such as a port or a topic name. */
  sublabel?: string;
  /** The id of the group (system) this node belongs to (specs/decisions, "Layers unseen, groups as systems"). */
  group?: string;
  /** The type it is, when an agent defined it. `kind` then holds the kind that draws it. */
  type?: string;
  /** Marks in fixed slots, such as a warning at the top-left (specs/decisions, "Marks of any kind"). */
  marks?: Partial<Record<MarkSlot, Mark>>;
  /** The node a node in no layer is placed from, by the steps below (specs/decisions, "Steps from another node"). */
  from?: string;
  /** Steps down, up, left or right from `from`, each a cell of the column grid (specs/decisions, "Steps from another node"). */
  down?: number;
  up?: number;
  left?: number;
  right?: number;
  /** Layout only, never in a file: a text of a cell, laid out as a node of this box (specs/decisions, "A text is the picture's own words, and a note is words about one object"). */
  box?: { w: number; h: number };
}

/** The type a node takes when it states none. */
export const DEFAULT_NODE_KIND: NodeKind = "service";

/** The most cells one step option may move a node. */
export const MAX_STEPS = 10;

/** The step options, in the order the file writes them. */
export const STEP_KEYS = ["down", "up", "left", "right"] as const;

/**
 * The node's attributes after its group and its steps, in the order of its block (specs/decisions, "An attribute is
 * declared once, and its order is its block's"). Its group and its steps stay out: the steps sit between its group and
 * its size in the block, and only a node placed by steps holds them.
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
  label: text,
  kind: z.string().default(DEFAULT_NODE_KIND),
  sublabel: text.optional(),
  labelAlign: z.enum(LABEL_ALIGNS).optional(),
  group: nodeId.optional(),
  type: nodeId.optional(),
  ...NODE_ATTRIBUTES.schema,
  marks: iconsSchema.optional(),
});

/** A whole number of steps (specs/decisions, "Steps from another node"). */
export const steps = z.number().int().min(1).max(MAX_STEPS);

/** A node in no layer, placed by steps from another node (specs/decisions, "Steps from another node"). It has no layer, alignment, column or lane. */
export const stepNodeSchema = nodeSchema.omit({ align: true, lane: true, column: true }).extend({
  from: nodeId,
  down: steps.optional(),
  up: steps.optional(),
  left: steps.optional(),
  right: steps.optional(),
});

/** A node in a layer, which names it: the layer's own schema checks its id. */
const layerNodeSchema = nodeSchema.extend({ layer: z.string() });

/**
 * A node of a parsed file: one that names its layer, or one placed by steps. Each is checked by its own schema, so that
 * a refusal names the attributes the node takes.
 */
export const anyNodeSchema = z.unknown().transform((v, ctx) => {
  const inLayer = v !== null && typeof v === "object" && "layer" in v;
  const r = (inLayer ? layerNodeSchema : stepNodeSchema).safeParse(v);
  if (r.success) return r.data;
  for (const issue of r.error.issues) ctx.addIssue(issue as Parameters<typeof ctx.addIssue>[0]);
  return z.NEVER;
});

/** A node of a parsed file, as the model holds it: one in a layer or one placed by steps. */
export function buildNode(n: z.output<typeof anyNodeSchema>): DiagramNode {
  const node: DiagramNode = { id: n.id, label: n.label, kind: n.kind };
  if ("layer" in n) node.layer = n.layer;
  if (n.sublabel !== undefined) node.sublabel = n.sublabel;
  if (n.labelAlign !== undefined) node.labelAlign = n.labelAlign;
  if (n.group !== undefined) node.group = n.group;
  if (n.marks !== undefined) setMarks(node, n.marks);
  if (n.type !== undefined) node.type = n.type;
  NODE_ATTRIBUTES.copy(n, node);
  if ("from" in n) {
    node.from = n.from;
    for (const k of STEP_KEYS) if (n[k] !== undefined) node[k] = n[k];
  }
  return node;
}

/** Gives a node the marks of a parsed file, each made compact, when it has any. */
function setMarks(node: DiagramNode, parsed: z.output<typeof iconsSchema>): void {
  const marks: NonNullable<DiagramNode["marks"]> = {};
  for (const slot of MARK_SLOTS) {
    if (parsed[slot] !== undefined) marks[slot] = compactMark(parsed[slot]);
  }
  if (Object.keys(marks).length > 0) node.marks = marks;
}

// Nodes placed by steps (specs/decisions, "Steps from another node"): a node in no layer, placed some cells of the
// column grid from another node, which it moves with. The agent states the steps; the
// engine puts the node in its cell, and the nodes of the layer it lands in stand aside.

/** A node's steps as cells across and down: right less left, down less up. */
export function stepOf(n: DiagramNode): { dx: number; dy: number } {
  return { dx: (n.right ?? 0) - (n.left ?? 0), dy: (n.down ?? 0) - (n.up ?? 0) };
}

/**
 * The nodes a node's steps lead back through, nearest first: the node it steps from,
 * the node that one steps from, and on. Stops at a node in a layer, an unknown id, or a
 * node seen before, so a node that steps from itself through others ends its own chain.
 */
export function stepChain(nodes: readonly DiagramNode[] | undefined, id: string): string[] {
  const from = new Map((nodes ?? []).map((n) => [n.id, n.from]));
  const out: string[] = [];
  for (let at = from.get(id); at !== undefined && !out.includes(at); at = from.get(at)) {
    out.push(at);
  }
  return out;
}

/** The nodes that step from a node. */
export function steppedFrom(nodes: readonly DiagramNode[] | undefined, id: string): string[] {
  return (nodes ?? []).filter((n) => n.from === id).map((n) => n.id);
}

/** The attribute names a node block takes in the file. */
export const NODE_ATTRS = [
  "type",
  "text",
  "sublabel",
  "text-align",
  "layer",
  "group",
  "from",
  ...STEP_KEYS,
  ...NODE_ATTRIBUTES.names,
];

/** The node blocks of the file, in the order given: the layers' nodes in order, then the nodes placed by steps. */
export function writeNodes(nodes: readonly DiagramNode[]): string[] {
  return nodes.map((n) =>
    block("node", n.id, [
      ["type", ref(n.type ?? n.kind)],
      ["text", quote(n.label)],
      ["sublabel", opt(n.sublabel, quote)],
      ["text-align", n.labelAlign],
      ["layer", opt(n.layer)],
      ["group", opt(n.group)],
      ["from", opt(n.from)],
      ...STEP_KEYS.map((k): Attr => [k, num(n[k])]),
      ...NODE_ATTRIBUTES.write(n),
    ]),
  );
}

/** One node block as the plain object, with its layer and the marks that name it. */
export function readNode(
  r: Read,
  marksOn: Map<string, Record<string, unknown>>,
  b: Block,
): Record<string, unknown> {
  const o: Record<string, unknown> = { id: b.id };
  take(
    b,
    {
      text: "label",
      sublabel: "sublabel",
      "text-align": "labelAlign",
      layer: "layer",
      group: "group",
      from: "from",
      ...Object.fromEntries(STEP_KEYS.map((k) => [k, k])),
    },
    o,
  );
  NODE_ATTRIBUTES.take(b, o);
  r.typed(b, o);
  const onNode = marksOn.get(b.id as string);
  if (onNode !== undefined) o.marks = onNode;
  return o;
}

/** The nodes in no layer, placed by steps. */
export function readPlacedNodes(
  r: Read,
  marksOn: Map<string, Record<string, unknown>>,
): Record<string, unknown>[] {
  return r
    .of("node")
    .filter((b) => !b.attrs.has("layer"))
    .map((b) => readNode(r, marksOn, b));
}

const STEP = words(steps, { number: true });

const STEPS = { from: ID, down: STEP, up: STEP, left: STEP, right: STEP };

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
    ...STEPS,
  }),
  "node.move": many(ID, { layer: ID, ...PLACE, ...STEPS }),
  "node.merge": one(
    { id: ID, nodes: z.array(nodeId).min(2), label: TEXT, sublabel: TEXT, type: ID },
    ["id", "nodes", "label"],
  ),
  "node.remove": many(ID, {}),
};
