// An edge: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/edge.ts, its difference in operations/diff/edge.ts
// and its rules over the whole diagram in operations/checks/steer.ts.

import { z } from "zod";
import { attribute, type Held, reference, table } from "../file/attribute.ts";
import { EDGE_SIDES, nodeId, STEP_NUMBER, text, WEIGHT } from "../file/fields.ts";
import { labelText } from "../file/label-text.ts";
import { type Read, value } from "../file/read.ts";
import { likeOf, own, STYLE_MARKS } from "../file/style-attributes.ts";
import { ID, many, ON_OFF, resettable } from "../file/words.ts";
import { block, ref } from "../file/write.ts";

/** A built-in type of edge: a type the theme declares, which the operations judge with the theme they are handed. */
export type EdgeKind = string;

export interface Edge extends Held<typeof HEAD_FIELDS>, Held<typeof EDGE_FIELDS> {
  id: string;
}

/** The highest step number: two digits fit the badge (specs/decisions, "Step badges ride the edge"). */
export const STEP_NUMBER_MAX = 99;

/** The sides an edge may pass an object by. */
export const VIA_SIDES = ["left", "right"] as const;
export type ViaSide = (typeof VIA_SIDES)[number];

export interface EdgeVia {
  object: string;
  side: ViaSide;
}

/** A quarter of the way between an edge's neighbours, where its longest inner run may sit. */
const BEND_QUARTER = 0.25;
/** Half of that way. */
const BEND_HALF = 0.5;
/** Three quarters of that way. */
const BEND_THREE_QUARTERS = 0.75;

/** Where between its neighbours an edge's longest inner run may sit (specs/decisions, "An edge is steered by facts and never by coordinates"). */
export const EDGE_BENDS = [BEND_QUARTER, BEND_HALF, BEND_THREE_QUARTERS] as const;
export type EdgeBend = (typeof EDGE_BENDS)[number];

/** A detour that reaches a quarter further than its default. */
const STRETCH_A_QUARTER_MORE = 1.25;
/** A detour that reaches half again as far as its default. */
const STRETCH_A_HALF_MORE = 1.5;

/** How many times its default an edge's detour may reach (specs/decisions, "An edge is steered by facts and never by coordinates"). */
export const EDGE_STRETCHES = [STRETCH_A_QUARTER_MORE, STRETCH_A_HALF_MORE, 2] as const;
export type EdgeStretch = (typeof EDGE_STRETCHES)[number];

/** The type an edge takes when it states none. */
export const DEFAULT_EDGE_KIND: EdgeKind = "call";

/** The narrowest and widest width of one edge, in pixels (specs/decisions, "Edge weights"). */
export const WEIGHT_MIN = 0.5;
export const WEIGHT_MAX = 8;
/** A weight level's name (specs/decisions, "Edge weights"). */
export const WEIGHT_LEVEL = /^[a-z][a-z0-9-]*$/;

/** Whether a stylesheet with these levels beyond thin and thick has the level `weight` (specs/decisions, "Edge weights"). */
export function hasLevel(weight: string, levels: readonly string[]): boolean {
  return weight === "thin" || weight === "thick" || levels.includes(weight);
}

/** An edge weight: a level name, or a width in pixels (specs/decisions, "Edge weights"). Whether the level exists is checked once the stylesheet is read. */
export const weightValue = z.union([
  z.string().regex(WEIGHT_LEVEL, { message: WEIGHT }),
  z.number().min(WEIGHT_MIN, { message: WEIGHT }).max(WEIGHT_MAX, { message: WEIGHT }),
]);

/** An edge's step number (specs/decisions, "Step badges ride the edge"): a whole number from 1 to STEP_NUMBER_MAX. */
export const stepNumber = z
  .number()
  .int({ message: STEP_NUMBER })
  .min(1, { message: STEP_NUMBER })
  .max(STEP_NUMBER_MAX, { message: STEP_NUMBER });

/**
 * The edge's first attributes, in the order of its block: its ends (specs/decisions, "Edges that end at containers"),
 * each of which names a node, a group, a layer or a lane, and an edge whose end goes goes with it; its label's words;
 * and its type.
 */
const HEAD_FIELDS = {
  from: {
    ...reference({
      to: ["node", "group", "layer", "lane"],
      required: true,
      noun: "end",
      about: "where it starts: a node, a group, a layer or a lane",
    }),
    head: "from" as const,
  },
  to: {
    ...reference({
      to: ["node", "group", "layer", "lane"],
      required: true,
      noun: "end",
      about: "where it ends",
    }),
    head: "to" as const,
  },
  /** Its label's words, at the end of its line in `show`. */
  text: { ...labelText("the words on it; - clears them", { reset: true }), head: "word" as const },
  /** The type it is: a built-in type or one of the diagram's own. */
  type: {
    ...attribute({
      value: z.string().default(DEFAULT_EDGE_KIND),
      words: resettable(nodeId),
      write: ref,
      head: "tag",
      help: { words: "type", about: "a built-in type or one of your own; - call" },
    }),
    required: true as const,
  },
};

/** The edge's first attributes with all that comes from them. */
export const EDGE_HEAD = table(HEAD_FIELDS);

/** The edge's attributes after its ends, its label and its type, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const EDGE_FIELDS = {
  /** The side it leaves by, where the agent states one. Absent: the router's. */
  out: attribute({
    value: z.enum(EDGE_SIDES),
    help: {
      words: "side",
      about: "top, bottom, left or right: the side it leaves by; - the engine's",
    },
  }),
  /** The side it enters by, where the agent states one. Absent: the router's. */
  in: attribute({
    value: z.enum(EDGE_SIDES),
    help: { words: "side", about: "the side it enters by; - the engine's" },
  }),
  /** A weight level the stylesheet names, or a width in pixels (specs/decisions, "Edge weights"). Absent: thin. */
  weight: attribute({
    value: weightValue,
    number: true,
    help: { words: "weight", about: "a level, such as thick, or a width from 0.5 to 8; - thin" },
  }),
  /** true: an arrowhead at both ends. A link has none (specs/decisions, "Edges meet any side"). */
  both: attribute({
    value: z.literal(true),
    words: ON_OFF,
    write: () => "true",
    help: { words: "on|off", about: "arrowheads at both ends" },
  }),
  /** true: the edge may pass the layers with no node between its ends (specs/decisions, "A layer with no node as one bar"). */
  pass: attribute({
    value: z.literal(true),
    words: ON_OFF,
    write: () => "true",
    help: { words: "on|off", about: "may pass the bars between its ends" },
  }),
  /** Its number in a process, drawn as a badge on the edge (specs/decisions, "Step badges ride the edge"). Absent: none. */
  number: attribute({
    value: stepNumber,
    number: true,
    help: { words: "n", about: `a step number from 1 to ${STEP_NUMBER_MAX}; - none` },
  }),
  /** The object it passes and on which side (specs/decisions, "An edge is steered by facts and never by coordinates"). */
  via: attribute({
    value: z.strictObject({ object: nodeId, side: z.enum(VIA_SIDES) }),
    words: resettable(text),
    write: (v) => `${ref(v.object)} ${v.side}`,
    say: (v) => `${v.object}:${v.side}`,
    help: {
      words: "object:side",
      about: "pass a node or a group on its left or right, as db:left; - the engine's",
    },
    read: (raw) => {
      if (typeof raw !== "string") return undefined;
      const [object, side] = raw.split(" ");
      return { object: value(object as string), side };
    },
  }),
  /** true: an edge with no bend, or the write is refused. */
  straight: attribute({
    value: z.literal(true),
    words: ON_OFF,
    write: () => "true",
    help: { words: "on|off", about: "no bend, or the write is refused" },
  }),
  /** The edge whose trunk it runs along, which shares one of its ends. */
  with: reference({ to: ["edge"], about: "run along this edge's trunk; - its own way" }),
  /** Where between its neighbours its longest inner run sits. */
  bendAt: attribute({
    value: z.literal(EDGE_BENDS),
    number: true,
    help: {
      words: "at",
      about: "0.25, 0.5 or 0.75: where its longest inner run sits; - the engine's",
    },
  }),
  /** How many times its default a detour reaches. */
  stretch: attribute({
    value: z.literal(EDGE_STRETCHES),
    number: true,
    help: { words: "n", about: "1.25, 1.5 or 2: how far a detour reaches; - the engine's" },
  }),
  ...own("color"),
  like: likeOf("edge"),
  /** The styles it marks. */
  style: STYLE_MARKS,
};

export const EDGE_ATTRIBUTES = table(EDGE_FIELDS);

export const edgeSchema = z.strictObject({
  id: nodeId,
  ...EDGE_HEAD.schema,
  ...EDGE_ATTRIBUTES.schema,
});

/** An edge of a parsed file, as the model holds it. */
export function buildEdge(e: z.output<typeof edgeSchema>): Edge {
  const edge: Edge = { id: e.id, ...EDGE_HEAD.of(e) };
  EDGE_ATTRIBUTES.copy(e, edge);
  return edge;
}

/** The attribute names an edge block takes in the file. */
export const EDGE_ATTRS = [...EDGE_HEAD.names, ...EDGE_ATTRIBUTES.names];

/** The edge blocks of the file, in the diagram's order of edges. */
export function writeEdges(edges: readonly Edge[]): string[] {
  return edges.map((e) =>
    block("edge", e.id, [...EDGE_HEAD.write(e), ...EDGE_ATTRIBUTES.write(e)]),
  );
}

/** The edges of a file, as raw objects for the schema to check. */
export function readEdges(r: Read): Record<string, unknown>[] {
  return r.of("edge").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    EDGE_HEAD.take(b, o);
    EDGE_ATTRIBUTES.take(b, o);
    return o;
  });
}

/** The operations on a edge, by name, as the command line takes them. */
export const EDGE_OPS = {
  "edge.set": many(ID, { ...EDGE_HEAD.words, ...EDGE_ATTRIBUTES.words }),
  "edge.remove": many(ID, {}),
};
