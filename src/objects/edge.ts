// An edge: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/edge.ts and its difference in operations/diff/edge.ts.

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
import { EDGE_SIDES, nodeId, STEP_NUMBER, styleNames, text, WEIGHT } from "./file/fields.ts";
import { type Read, take, value } from "./file/read.ts";
import { ID, many, ON_OFF, resettable } from "./file/words.ts";
import { block, ref } from "./file/write.ts";
import type { LabelAlign } from "./label.ts";
import { LABEL_ALIGNS, named } from "./label.ts";
import { everyNode } from "./node.ts";
import type { Own } from "./style.ts";
import { copyOwn, LIKE, ownFields, ownTable, STYLE_MARKS, takeOwn } from "./style.ts";

export const EDGE_KINDS = ["call", "async", "data", "link", "optional"] as const;
export type EdgeKind = (typeof EDGE_KINDS)[number];

/**
 * The edge styles an edge is drawn in (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "Edges meet any side"): call and data are solid, async dashed,
 * optional dotted, and a link is a plain edge with no arrowhead. The legend explains each through its edge type.
 */
export type EdgeStyleName = "solid" | "dashed" | "dotted" | "plain";

export interface Edge extends Held<typeof EDGE_FIELDS> {
  id: string;
  from: string;
  to: string;
  kind: EdgeKind;
  label?: string;
  /** The styles its label marks (specs/decisions, "An object names the styles it uses"). */
  labelStyle?: string[];
  /** The look its label holds itself, over the styles it marks (specs/decisions, "Every attribute of a style may be set on the object itself"). */
  labelLook?: Own<"label">;
  /** Absent: centred. */
  labelAlign?: LabelAlign;
  /** Its label sits beside it, where the agent took it off the edge. Absent: on the edge. */
  seat?: "beside";
  /** The type it is, when an agent defined it. */
  type?: string;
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

/** The edge's attributes after its ends and its type, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const EDGE_FIELDS = {
  /** The side it leaves by, where the agent states one. Absent: the router's. */
  out: attribute({ value: z.enum(EDGE_SIDES) }),
  /** The side it enters by, where the agent states one. Absent: the router's. */
  in: attribute({ value: z.enum(EDGE_SIDES) }),
  /** A weight level the stylesheet names, or a width in pixels (specs/decisions, "Edge weights"). Absent: thin. */
  weight: attribute({ value: weightValue, number: true }),
  /** true: an arrowhead at both ends. A link has none (specs/decisions, "Edges meet any side"). */
  both: attribute({ value: z.literal(true), words: ON_OFF, write: () => "true" }),
  /** true: the edge may pass the layers with no node between its ends (specs/decisions, "A layer with no node as one bar"). */
  pass: attribute({ value: z.literal(true), words: ON_OFF, write: () => "true" }),
  /** Its number in a process, drawn as a badge on the edge (specs/decisions, "Step badges ride the edge"). Absent: none. */
  step: attribute({ value: stepNumber, name: "number", number: true }),
  /** The object it passes and on which side (specs/decisions, "An edge is steered by facts and never by coordinates"). */
  via: attribute({
    value: z.strictObject({ object: nodeId, side: z.enum(VIA_SIDES) }),
    words: resettable(text),
    write: (v) => `${ref(v.object)} ${v.side}`,
    read: (raw) => {
      if (typeof raw !== "string") return undefined;
      const [object, side] = raw.split(" ");
      return { object: value(object as string), side };
    },
  }),
  /** true: an edge with no bend, or the write is refused. */
  straight: attribute({ value: z.literal(true), words: ON_OFF, write: () => "true" }),
  /** The edge whose trunk it runs along, which shares one of its ends. */
  with: attribute({ value: nodeId, write: ref }),
  /** Where between its neighbours its longest inner run sits. */
  bendAt: attribute({ value: z.literal(EDGE_BENDS), number: true }),
  /** How many times its default a detour reaches. */
  stretch: attribute({ value: z.literal(EDGE_STRETCHES), number: true }),
  ...ownTable("edge"),
  like: LIKE,
  /** The styles it marks. */
  style: STYLE_MARKS,
};

export const edgeSchema = z.strictObject({
  id: nodeId,
  from: nodeId,
  to: nodeId,
  kind: z.enum(EDGE_KINDS).default(DEFAULT_EDGE_KIND),
  label: text.optional(),
  labelAlign: z.enum(LABEL_ALIGNS).optional(),
  labelStyle: styleNames,
  labelLook: z.strictObject(ownFields("label")).optional(),
  seat: z.enum(["beside"]).optional(),
  type: nodeId.optional(),
  ...attributeFields(EDGE_FIELDS),
});

/** An edge of a parsed file, as the model holds it. */
export function buildEdge(e: z.output<typeof edgeSchema>): Edge {
  const edge: Edge = { id: e.id, from: e.from, to: e.to, kind: e.kind };
  if (e.label !== undefined) edge.label = e.label;
  if (e.labelAlign !== undefined) edge.labelAlign = e.labelAlign;
  if (e.labelStyle !== undefined) edge.labelStyle = [...e.labelStyle];
  if (e.labelLook !== undefined) {
    const look = {};
    copyOwn("label", e.labelLook, look);
    if (Object.keys(look).length > 0) edge.labelLook = look;
  }
  if (e.seat !== undefined) edge.seat = e.seat;
  if (e.type !== undefined) edge.type = e.type;
  copyAttributes(EDGE_FIELDS, e, edge);
  return edge;
}

// What an edge states to steer its edge (specs/decisions, "An edge is steered by facts and never by coordinates").

/** A node or a group an edge may pass. */
export function passable(d: Diagram, id: string): boolean {
  return everyNode(d).some((n) => n.id === id) || (d.groups ?? []).some((g) => g.id === id);
}

/** Two edges that may share a trunk: they share a start or an end. */
export function shareEnd(a: Edge, b: Edge): boolean {
  return a.from === b.from || a.to === b.to;
}

/** The trunks an edge runs along, itself first, and whether they close a circle. */
function trunkChain(d: Diagram, e: Edge): { chain: string[]; circle: boolean } {
  const chain = [e.id];
  for (let at = e.with; at !== undefined; ) {
    if (chain.includes(at)) return { chain: [...chain, at], circle: true };
    chain.push(at);
    const here: string = at;
    at = d.edges.find((x) => x.id === here)?.with;
  }
  return { chain, circle: false };
}

/** What a diagram's steering breaks: a name nothing holds, a circle, or a trunk that shares no end. */
export function steerProblems(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  for (const e of d.edges) {
    if (e.via !== undefined && !passable(d, e.via.object)) {
      errors.push({ code: "unknown-node", index, field: "via", found: e.via.object, facts: {} });
    }
    if (e.with === undefined) continue;
    const other = d.edges.find((x) => x.id === e.with);
    if (other === undefined) {
      errors.push({ code: "unknown-edge", index, field: "with", found: e.with, facts: {} });
    } else if (!shareEnd(e, other) || trunkChain(d, e).circle) {
      const { chain } = trunkChain(d, e);
      errors.push({ code: "no-trunk", index, field: "with", found: e.id, facts: { chain } });
    }
  }
  return errors;
}

/** After operations removed an object, the edges that named it let go. Returns who let go. */
export function pruneSteer(d: Diagram): string[] {
  const gone: string[] = [];
  const edges = new Set(d.edges.map((e) => e.id));
  for (const e of d.edges) {
    if (e.via !== undefined && !passable(d, e.via.object)) {
      delete e.via;
      gone.push(e.id);
    }
    if (e.with !== undefined && !edges.has(e.with)) {
      delete e.with;
      gone.push(e.id);
    }
  }
  return gone;
}

/** The attribute names an edge block takes in the file. */
export const EDGE_ATTRS = ["from", "to", "type", ...attributeNames(EDGE_FIELDS)];

/** The edge blocks of the file, in the diagram's order of edges. */
export function writeEdges(d: Diagram): string[] {
  return d.edges.map((e) =>
    block("edge", e.id, [
      ["from", ref(e.from)],
      ["to", ref(e.to)],
      ["type", ref(e.type ?? e.kind)],
      ...writeAttributes(EDGE_FIELDS, e),
    ]),
  );
}

/** The edges of a file, as raw objects for the schema to check, with their labels. */
export function readEdges(r: Read): Record<string, unknown>[] {
  return r.of("edge").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(b, { from: "from", to: "to" }, o);
    r.typed(b, o);
    takeAttributes(b, EDGE_FIELDS, o);
    named(r, b.id as string, o);
    const tag = r.labels.get(b.id as string);
    if (tag !== undefined) {
      const look: Record<string, unknown> = {};
      takeOwn(tag, "label", look);
      if (Object.keys(look).length > 0) o.labelLook = look;
    }
    const seat = r.labels.get(b.id as string)?.attrs.get("seat");
    if (seat !== undefined) o.seat = seat;
    const look = r.labels.get(b.id as string)?.attrs.get("style");
    if (typeof look === "string") o.labelStyle = look.split(" ").map((x) => x.slice(1));
    return o;
  });
}

/** The operations on a edge, by name, as the command line takes them. */
export const EDGE_OPS = {
  "edge.set": many(ID, {
    from: ID,
    to: ID,
    label: resettable(text),
    type: resettable(nodeId),
    ...attributeWords(EDGE_FIELDS),
  }),
  "edge.remove": many(ID, {}),
};
