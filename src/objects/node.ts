// A node: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/node.ts and its difference in operations/diff/node.ts.

import { z } from "zod";
import type { OpError } from "../core/errors.ts";
import type { Diagram } from "./diagram.ts";
import {
  attribute,
  attributeFields,
  attributeNames,
  attributeWords,
  copyAttributes,
  type Held,
  takeAttributes,
  writeAttributes,
} from "./file/attribute.ts";
import { nodeId, text } from "./file/fields.ts";
import { type Block, type Read, take } from "./file/read.ts";
import { closest } from "./file/suggest.ts";
import { ID, many, one, PLACE, resettable, TEXT, words } from "./file/words.ts";
import { type Attr, block, num, opt, quote, ref } from "./file/write.ts";
import type { LabelAlign } from "./label.ts";
import { LABEL_ALIGNS } from "./label.ts";
import type { Mark, MarkSlot } from "./mark.ts";
import { compactMark, iconsSchema, MARK_SLOTS } from "./mark.ts";
import { LIKE, ownTable, SIZE_TABLE, STYLE_MARKS } from "./style.ts";

export const NODE_KINDS = [
  "service",
  "store",
  "queue",
  "external",
  "actor",
  "state",
  "terminal",
  "decision",
  "initial",
  "final",
  "choice",
] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export interface DiagramNode extends Held<typeof NODE_FIELDS> {
  id: string;
  label: string;
  /** Absent: centred. */
  labelAlign?: LabelAlign;
  kind: NodeKind;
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

export const nodeSchema = z.strictObject({
  id: nodeId,
  label: text,
  kind: z.enum(NODE_KINDS).default(DEFAULT_NODE_KIND),
  sublabel: text.optional(),
  labelAlign: z.enum(LABEL_ALIGNS).optional(),
  group: nodeId.optional(),
  type: nodeId.optional(),
  ...attributeFields(NODE_FIELDS),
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

/** The kinds with one size: a state machine's dots and a choice (FEATURES.md, "Types and shapes"). */
export const FIXED_SIZE = new Set<string>(["initial", "final", "choice"]);

/**
 * A dot or a choice holds no multiple of its width or height, since it has one size (specs/decisions, "A node's width
 * and height take a multiple of its size"). One from a style leaves it as it is.
 */
export function fixedSizeProblems(d: Diagram, index: number): OpError[] {
  const out: OpError[] = [];
  const check = (n: DiagramNode, at: string) => {
    if (!FIXED_SIZE.has(n.kind)) return;
    for (const k of ["width", "height"] as const) {
      const v = n[k];
      if (v === undefined) continue;
      out.push({
        code: "fixed-size",
        index,
        field: `${at}.${k}`,
        found: String(v),
        facts: { kind: n.kind, node: n.id },
      });
    }
  };
  for (const [li, l] of d.layers.entries()) {
    for (const [ni, n] of l.nodes.entries()) check(n, `layers[${li}].nodes[${ni}]`);
  }
  for (const [ni, n] of (d.nodes ?? []).entries()) check(n, `nodes[${ni}]`);
  return out;
}

/** A node of a parsed file, as the model holds it: one in a layer or one placed by steps. */
export function buildNode(
  n: z.output<typeof nodeSchema> | z.output<typeof stepNodeSchema>,
): DiagramNode {
  const node: DiagramNode = { id: n.id, label: n.label, kind: n.kind };
  if (n.sublabel !== undefined) node.sublabel = n.sublabel;
  if (n.labelAlign !== undefined) node.labelAlign = n.labelAlign;
  if (n.group !== undefined) node.group = n.group;
  if (n.marks !== undefined) setMarks(node, n.marks);
  if (n.type !== undefined) node.type = n.type;
  copyAttributes(NODE_FIELDS, n, node);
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

/** A node's `align` names a node that exists, in a layer other than its own. */
export function checkAligns(
  d: Diagram,
  index: number,
  layerOf: ReadonlyMap<string, string>,
  nodeIds: readonly string[],
): OpError[] {
  const errors: OpError[] = [];
  d.layers.forEach((l, li) => {
    l.nodes.forEach((n, ni) => {
      if (n.align === undefined) return;
      const field = `layers[${li}].nodes[${ni}].align`;
      const other = layerOf.get(n.align);
      if (other === undefined) {
        errors.push({
          code: "unknown-node",
          index,
          field,
          found: n.align,
          facts: { near: closest(n.align, nodeIds) },
        });
      } else if (other === l.id) {
        errors.push({
          code: "align-same-layer",
          index,
          field,
          found: n.align,
          facts: { node: n.id, layer: l.id },
        });
      }
    });
  });
  return errors;
}

// Nodes placed by steps (specs/decisions, "Steps from another node"): a node in no layer, placed some cells of the
// column grid from another node, which it moves with. The agent states the steps; the
// engine puts the node in its cell, and the nodes of the layer it lands in stand aside.

/** Every node: each layer's, in order, then the nodes placed by steps. */
export function everyNode(d: Diagram): DiagramNode[] {
  const allNodes = d.layers.flatMap((l) => l.nodes);
  return d.nodes === undefined || d.nodes.length === 0 ? allNodes : [...allNodes, ...d.nodes];
}

/** A node's steps as cells across and down: right less left, down less up. */
export function stepOf(n: DiagramNode): { dx: number; dy: number } {
  return { dx: (n.right ?? 0) - (n.left ?? 0), dy: (n.down ?? 0) - (n.up ?? 0) };
}

/**
 * The nodes a node's steps lead back through, nearest first: the node it steps from,
 * the node that one steps from, and on. Stops at a node in a layer, an unknown id, or a
 * node seen before, so a node that steps from itself through others ends its own chain.
 */
export function stepChain(d: Diagram, id: string): string[] {
  const from = new Map((d.nodes ?? []).map((n) => [n.id, n.from]));
  const out: string[] = [];
  for (let at = from.get(id); at !== undefined && !out.includes(at); at = from.get(at)) {
    out.push(at);
  }
  return out;
}

/** The nodes that step from a node. */
export function steppedFrom(d: Diagram, id: string): string[] {
  return (d.nodes ?? []).filter((n) => n.from === id).map((n) => n.id);
}

/**
 * Step rules: each node in no layer steps from a node that exists, never from itself
 * through others, by at least one step, and not both ways at once.
 */
export function checkSteps(d: Diagram, index: number): OpError[] {
  const ids = everyNode(d).map((n) => n.id);
  return (d.nodes ?? []).flatMap(
    (n, ni) => fromError(d, n, `nodes[${ni}].from`, ids, index) ?? amountErrors(n, index),
  );
}

/** The error of a placed node's `from`, if any: missing, unknown, or leading back to the node itself. */
function fromError(
  d: Diagram,
  n: DiagramNode,
  field: string,
  ids: readonly string[],
  index: number,
): OpError[] | undefined {
  const from = n.from;
  if (from === undefined) return [{ code: "missing-field", index, field, found: "" }];
  if (!ids.includes(from)) {
    return [
      { code: "unknown-node", index, field, found: from, facts: { near: closest(from, ids) } },
    ];
  }
  const chain = stepChain(d, n.id);
  if (!chain.includes(n.id)) return undefined;
  return [{ code: "step-cycle", index, field, found: from, facts: { chain: [n.id, ...chain] } }];
}

/** The errors of a placed node's steps: none at all, or both ways along one axis. */
function amountErrors(n: DiagramNode, index: number): OpError[] {
  const errors: OpError[] = [];
  if (STEP_KEYS.every((k) => n[k] === undefined)) {
    errors.push({
      code: "missing-field",
      index,
      field: STEP_KEYS.join(","),
      found: "",
      facts: { node: n.id },
    });
  }
  for (const pair of [["down", "up"] as const, ["left", "right"] as const]) {
    if (n[pair[0]] === undefined || n[pair[1]] === undefined) continue;
    errors.push({
      code: "conflicting-position",
      index,
      field: pair.join(","),
      found: pair.join(","),
      facts: { node: n.id, max: 1 },
    });
  }
  return errors;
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
  ...attributeNames(NODE_FIELDS),
];

/** Every node with the layer it sits in, if any: the layers' nodes in order, then the nodes placed by steps. */
export function listedNodes(d: Diagram): { n: DiagramNode; layer: string | undefined }[] {
  return [
    ...d.layers.flatMap((l) => l.nodes.map((n) => ({ n, layer: l.id as string | undefined }))),
    ...(d.nodes ?? []).map((n) => ({ n, layer: undefined })),
  ];
}

/** The node blocks of the file: the layers' nodes in order, then the nodes placed by steps. */
export function writeNodes(d: Diagram): string[] {
  return listedNodes(d).map(({ n, layer }) =>
    block("node", n.id, [
      ["type", ref(n.type ?? n.kind)],
      ["text", quote(n.label)],
      ["sublabel", opt(n.sublabel, quote)],
      ["text-align", n.labelAlign],
      ["layer", opt(layer)],
      ["group", opt(n.group)],
      ["from", opt(n.from)],
      ...STEP_KEYS.map((k): Attr => [k, num(n[k])]),
      ...writeAttributes(NODE_FIELDS, n),
    ]),
  );
}

/** One node block as the plain object, with the marks that name it. */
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
      group: "group",
      from: "from",
      ...Object.fromEntries(STEP_KEYS.map((k) => [k, k])),
    },
    o,
  );
  takeAttributes(b, NODE_FIELDS, o);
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
    ...attributeWords(NODE_FIELDS),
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
