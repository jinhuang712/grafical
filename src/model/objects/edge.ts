// An edge: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/edge.ts and its difference in diff/edge.ts.

import { z } from "zod";
import type { OpError } from "../../errors.ts";
import { WEIGHT_LEVEL, WEIGHT_MAX, WEIGHT_MIN } from "../../theme/paint.ts";
import {
  EDGE_SIDES,
  type EdgeSide,
  nodeId,
  STEP_NUMBER,
  styleNames,
  text,
  WEIGHT,
} from "../fields.ts";
import { type Read, styles, take, value } from "../file/read.ts";
import { block, flag, marks, num, opt, ref } from "../file/write.ts";
import { ID, many, ON_OFF, resettable, STYLE } from "../words.ts";
import type { Diagram } from "./diagram.ts";
import type { LabelAlign } from "./label.ts";
import { LABEL_ALIGNS, named } from "./label.ts";
import { everyNode } from "./node.ts";
import type { Own } from "./style.ts";
import { copyOwn, own, ownAttrs, ownFields, ownWords, takeOwn } from "./style.ts";

export const EDGE_KINDS = ["call", "async", "data", "link", "optional"] as const;
export type EdgeKind = (typeof EDGE_KINDS)[number];

/**
 * The edge styles an edge is drawn in (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "Edges meet any side"): call and data are solid, async dashed,
 * optional dotted, and a link is a plain edge with no arrowhead. The legend explains each through its edge type.
 */
export type EdgeStyleName = "solid" | "dashed" | "dotted" | "plain";

export interface Edge extends Own<"edge"> {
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
  /** true: an arrowhead at both ends. A link has none (specs/decisions, "Edges meet any side"). */
  both?: boolean;
  /** true: the edge may pass the layers with no node between its ends (specs/decisions, "A layer with no node as one bar"). */
  pass?: boolean;
  /** A weight level the stylesheet names, or a width in pixels (specs/decisions, "Edge weights"). Absent: thin. */
  weight?: string | number;
  /** The side it leaves by, where the agent states one. Absent: the router's. */
  out?: EdgeSide;
  /** The side it enters by, where the agent states one. Absent: the router's. */
  in?: EdgeSide;
  /** Its label sits beside it, where the agent took it off the edge. Absent: on the edge. */
  seat?: "beside";
  /** The type it is, when an agent defined it. */
  type?: string;
  /** The object of its own sort whose look it follows (specs/decisions, "`like` follows an object's look and nothing else"). */
  like?: string;
  /** The styles it marks. */
  style?: string[];
  /** Its number in a process, drawn as a badge on the edge (specs/decisions, "Step badges ride the edge"). Absent: none. */
  step?: number;
  /** The object it passes and on which side (specs/decisions, "An edge is steered by facts and never by coordinates"). */
  via?: EdgeVia;
  /** true: an edge with no bend, or the write is refused. */
  straight?: boolean;
  /** The edge whose trunk it runs along, which shares one of its ends. */
  with?: string;
  /** Where between its neighbours its longest inner run sits. */
  bendAt?: EdgeBend;
  /** How many times its default a detour reaches. */
  stretch?: EdgeStretch;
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

export const EDGE_BENDS = [0.25, 0.5, 0.75] as const;
export type EdgeBend = (typeof EDGE_BENDS)[number];

export const EDGE_STRETCHES = [1.25, 1.5, 2] as const;
export type EdgeStretch = (typeof EDGE_STRETCHES)[number];

export const DEFAULT_EDGE_KIND: EdgeKind = "call";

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

export const edgeSchema = z.strictObject({
  id: nodeId,
  from: nodeId,
  to: nodeId,
  kind: z.enum(EDGE_KINDS).default(DEFAULT_EDGE_KIND),
  label: text.optional(),
  labelAlign: z.enum(LABEL_ALIGNS).optional(),
  labelStyle: styleNames,
  labelLook: z.strictObject(ownFields("label")).optional(),
  both: z.boolean().optional(),
  pass: z.boolean().optional(),
  seat: z.enum(["beside"]).optional(),
  out: z.enum(EDGE_SIDES).optional(),
  in: z.enum(EDGE_SIDES).optional(),
  weight: weightValue.optional(),
  step: stepNumber.optional(),
  via: z.strictObject({ object: nodeId, side: z.enum(VIA_SIDES) }).optional(),
  straight: z.boolean().optional(),
  with: nodeId.optional(),
  bendAt: z.literal(EDGE_BENDS).optional(),
  stretch: z.literal(EDGE_STRETCHES).optional(),
  type: nodeId.optional(),
  ...ownFields("edge"),
  like: nodeId.optional(),
  style: styleNames,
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
  if (e.both === true) edge.both = true;
  if (e.pass === true) edge.pass = true;
  if (e.seat !== undefined) edge.seat = e.seat;
  if (e.out !== undefined) edge.out = e.out;
  if (e.in !== undefined) edge.in = e.in;
  if (e.weight !== undefined) edge.weight = e.weight;
  if (e.step !== undefined) edge.step = e.step;
  if (e.via !== undefined) edge.via = { ...e.via };
  if (e.straight === true) edge.straight = true;
  if (e.with !== undefined) edge.with = e.with;
  if (e.bendAt !== undefined) edge.bendAt = e.bendAt;
  if (e.stretch !== undefined) edge.stretch = e.stretch;
  if (e.type !== undefined) edge.type = e.type;
  copyOwn("edge", e, edge);
  if (e.like !== undefined) edge.like = e.like;
  if (e.style !== undefined) edge.style = [...e.style];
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

export const EDGE_ATTRS = [
  "from",
  "to",
  "type",
  "out",
  "in",
  "weight",
  "both",
  "pass",
  "number",
  "via",
  "straight",
  "with",
  "bend-at",
  "stretch",
  "like",
  "style",
  ...ownAttrs("edge"),
];

export function writeEdges(d: Diagram): string[] {
  return d.edges.map((e) =>
    block("edge", e.id, [
      ["from", ref(e.from)],
      ["to", ref(e.to)],
      ["type", ref(e.type ?? e.kind)],
      ["out", e.out],
      ["in", e.in],
      ["weight", e.weight === undefined ? undefined : String(e.weight)],
      ["both", flag(e.both)],
      ["pass", flag(e.pass)],
      ["number", num(e.step)],
      ["via", e.via === undefined ? undefined : `${ref(e.via.object)} ${e.via.side}`],
      ["straight", flag(e.straight)],
      ["with", opt(e.with)],
      ["bend-at", num(e.bendAt)],
      ["stretch", num(e.stretch)],
      ...own("edge", e),
      ["like", opt(e.like)],
      ["style", marks(e.style)],
    ]),
  );
}

export function readEdges(r: Read): Record<string, unknown>[] {
  return r.of("edge").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(
      b,
      {
        from: "from",
        to: "to",
        weight: "weight",
        both: "both",
        pass: "pass",
        number: "step",
        straight: "straight",
        with: "with",
        "bend-at": "bendAt",
        stretch: "stretch",
        like: "like",
        out: "out",
        in: "in",
      },
      o,
    );
    const via = b.attrs.get("via");
    if (typeof via === "string") {
      const [object, side] = via.split(" ");
      o.via = { object: value(object as string), side };
    }
    takeOwn(b, "edge", o);
    r.typed(b, o);
    styles(b, o);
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
    weight: resettable(weightValue, true),
    both: ON_OFF,
    pass: ON_OFF,
    out: resettable(z.enum(EDGE_SIDES)),
    in: resettable(z.enum(EDGE_SIDES)),
    via: resettable(text),
    straight: ON_OFF,
    with: resettable(nodeId),
    bendAt: resettable(z.literal(EDGE_BENDS), true),
    stretch: resettable(z.literal(EDGE_STRETCHES), true),
    number: resettable(stepNumber, true),
    style: STYLE,
    like: resettable(nodeId),
    ...ownWords("edge"),
  }),
  "edge.remove": many(ID, {}),
};
