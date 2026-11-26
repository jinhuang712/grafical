// A label: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// The diagram holds its labels as the file does, each naming what it is on; objects/labels.ts asks and changes them.
// Its operations run in operations/apply/label.ts and its difference in operations/diff/label.ts.

import { z } from "zod";
import type { OpError } from "../core/errors.ts";
import {
  EDGE_SIDES,
  type EdgeSide,
  LABEL_ALIGNS,
  type LabelAlign,
  styleNames,
  text,
} from "./file/fields.ts";
import { type Block, type Read, take, value } from "./file/read.ts";
import {
  copyOwn,
  type Own,
  own,
  ownAttrs,
  ownFields,
  ownWords,
  takeOwn,
} from "./file/style-attributes.ts";
import { many, resettable, resettableNumber, STYLE, TEXT } from "./file/words.ts";
import { block, marks, opt, quote, ref } from "./file/write.ts";

/**
 * Where a group's label sits, as the agent states it (specs/decisions, "A region's label sits at a fraction of a side"):
 * in the head or the foot, at the node's left, middle or right, or centred just outside its
 * top or bottom side, or beside its layers inside or outside its left or right side. Absent:
 * in the head, where the edges into the group's first layer keep their centres.
 */
export interface GroupTitle {
  /** From 0 to 1 along the side: the label's own point at this fraction meets the side's. */
  at: number;
  side: EdgeSide;
  place: LabelPlace;
}

export const LABEL_PLACES = ["inside", "outside"] as const;
export type LabelPlace = (typeof LABEL_PLACES)[number];

/** The places a blocked title is tried at: each end and the middle of the sides it reads best on. */
export const GROUP_TITLES: readonly GroupTitle[] = [
  { at: 0, side: "top", place: "inside" },
  { at: 0.5, side: "top", place: "inside" },
  { at: 1, side: "top", place: "inside" },
  { at: 0, side: "bottom", place: "inside" },
  { at: 0.5, side: "bottom", place: "inside" },
  { at: 1, side: "bottom", place: "inside" },
  { at: 0.5, side: "top", place: "outside" },
  { at: 0.5, side: "bottom", place: "outside" },
  { at: 0.5, side: "left", place: "inside" },
  { at: 0.5, side: "right", place: "inside" },
  { at: 0.5, side: "left", place: "outside" },
  { at: 0.5, side: "right", place: "outside" },
];

/**
 * A label, a `<label>` block of the file in its own words (specs/grafical-file.md, "`<label>`"): the edge or the region
 * it is on, and what it says there. Each sort's label holds only some of its words: an edge's its text, align, seat,
 * style and look · a layer's and a column's its text and at · a lane's its text, align and at · a wall's its text and
 * align · a group's its text, sublabel, and at, side and place together. A block may state no text, and then holds
 * only its other words, which the file does not write.
 */
export interface Label {
  /** The ID of the edge or the region it is on. */
  readonly on: string;
  readonly text?: string;
  /** A group's second line. */
  readonly sublabel?: string;
  /** The fraction along a layer's, a lane's or a column's head, or along the side of a group. */
  readonly at?: number;
  /** The side of a group it sits on. */
  readonly side?: EdgeSide;
  /** Whether it sits inside or outside that side. */
  readonly place?: LabelPlace;
  /** An edge's label sits beside its line. Absent: on it. */
  readonly seat?: "beside";
  /** How its lines line up. */
  readonly align?: LabelAlign;
  /** The styles an edge's label marks. */
  readonly style?: readonly string[];
  /** The look an edge's label holds itself, over the styles it marks. */
  readonly look?: Readonly<Own<"label">>;
}

/** The words of a label after its `on`, in the order of its block. */
export const LABEL_WORDS = [
  "text",
  "sublabel",
  "at",
  "side",
  "place",
  "seat",
  "align",
  "style",
  "look",
] as const satisfies readonly (keyof Label)[];

/** The sorts of object a label may be on. */
export const LABELLED_SORTS = ["layer", "group", "lane", "column", "wall", "edge"] as const;
export type LabelledSort = (typeof LABELLED_SORTS)[number];

/** The attribute names a label block takes in the file. */
export const LABEL_ATTRS = [
  "on",
  "text",
  "sublabel",
  "at",
  "side",
  "place",
  "seat",
  "align",
  "style",
  ...ownAttrs("label"),
];

/** The ID of the edge or the region a label is on. */
const on = z.string();
/** The fraction along a head or a side. */
const fraction = z.number().min(0).max(1);

/** What the label of each sort holds, checked in the order its words were once its owner's fields. */
const SCHEMAS = {
  edge: z.strictObject({
    on,
    text: text.optional(),
    align: z.enum(LABEL_ALIGNS).optional(),
    style: styleNames,
    look: z.strictObject(ownFields("label")).optional(),
    seat: z.enum(["beside"]).optional(),
  }),
  layer: z.strictObject({ on, text: text.optional(), at: fraction.optional() }),
  // A group's label must say something, and its place is at, side and place together.
  group: z
    .strictObject({
      on,
      text,
      sublabel: text.optional(),
      at: fraction.optional(),
      side: z.enum(EDGE_SIDES).optional(),
      place: z.enum(LABEL_PLACES).optional(),
    })
    .superRefine((l, ctx) => {
      if (l.at === undefined) return;
      const whole = { side: z.enum(EDGE_SIDES), place: z.enum(LABEL_PLACES) };
      for (const [word, schema] of Object.entries(whole)) {
        const r = schema.safeParse(l[word as keyof typeof whole]);
        for (const issue of r.error?.issues ?? []) {
          ctx.addIssue({ ...issue, path: [word, ...issue.path] } as Parameters<
            typeof ctx.addIssue
          >[0]);
        }
      }
    }),
  // A lane's label must say something.
  lane: z.strictObject({
    on,
    text,
    at: fraction.optional(),
    align: z.enum(LABEL_ALIGNS).optional(),
  }),
  column: z.strictObject({ on, text: text.optional(), at: fraction.optional() }),
  wall: z.strictObject({ on, text: text.optional(), align: z.enum(LABEL_ALIGNS).optional() }),
} satisfies Record<LabelledSort, z.ZodType>;

/** The schema of the label of an object of the sort `sort`. */
export const labelSchemaOf = (sort: LabelledSort) => SCHEMAS[sort];

/** The sorts whose label must say something: a group's and a lane's. */
const NAMED_SORTS: readonly LabelledSort[] = ["group", "lane"];

/** A label of a parsed file, as the model holds it: its words in the order of its block, a look only when it holds one. */
export function buildLabel(l: Record<string, unknown>): Label {
  const out: Record<string, unknown> = { on: l.on };
  for (const word of LABEL_WORDS) {
    const v = l[word];
    if (v === undefined) continue;
    if (word === "style") out.style = [...(v as string[])];
    else if (word === "look") {
      const look = {};
      copyOwn("label", v as object, look);
      if (Object.keys(look).length > 0) out.look = look;
    } else out[word] = v;
  }
  return out as unknown as Label;
}

/** Whether a label holds any word beside its `on`. */
export const saysAnything = (l: Label): boolean => LABEL_WORDS.some((w) => l[w] !== undefined);

/** One label block: what an object says of its own name, and where it sits. */
function labelBlock(l: Label & { text: string }): string {
  return block("label", `${l.on}-label`, [
    ["on", ref(l.on)],
    ["text", quote(l.text)],
    ["sublabel", opt(l.sublabel, quote)],
    ["at", l.at === undefined ? undefined : String(l.at)],
    ["side", l.side],
    ["place", l.place],
    ["seat", l.seat],
    ["align", l.align],
    ...own("label", l.look),
    ["style", marks(l.style === undefined ? undefined : [...l.style])],
  ]);
}

/** The label blocks, in the order given, which is the file's order of labels: those with no text are not written. */
export function writeLabels(labels: readonly Label[]): string[] {
  return labels.flatMap((l) =>
    l.text === undefined ? [] : [labelBlock(l as Label & { text: string })],
  );
}

/**
 * One label block as the plain object, with the words its owner's sort reads: every sort its text, sublabel and
 * align, which the schema refuses where the sort takes none; a head's and a group's its at, a group's its side and
 * place only with an at; an edge's its seat, style and look.
 */
function readLabel(b: Block, id: string, sort: LabelledSort): Record<string, unknown> {
  const o: Record<string, unknown> = { on: id };
  take(b, { text: "text", sublabel: "sublabel", align: "align" }, o);
  const at = b.attrs.get("at");
  if (at !== undefined && sort !== "edge" && sort !== "wall") {
    o.at = Number(at);
    if (sort === "group")
      Object.assign(o, { side: b.attrs.get("side"), place: b.attrs.get("place") });
  }
  if (sort !== "edge") return o;
  const seat = b.attrs.get("seat");
  if (seat !== undefined) o.seat = seat;
  const style = b.attrs.get("style");
  if (typeof style === "string") o.style = style.split(" ").map((x) => x.slice(1));
  const look: Record<string, unknown> = {};
  takeOwn(b, "label", look);
  if (Object.keys(look).length > 0) o.look = look;
  return o;
}

/**
 * The labels of a file as plain objects, in the file's order of labels: those of the layers in the order `layers`
 * gives, then of the groups, lanes, columns, walls and edges in the order of their blocks. A group or a lane with no
 * label block is given an empty one, which the schema refuses, since its label must say something.
 */
export function readLabels(r: Read, layers: readonly string[]): Record<string, unknown>[] {
  const ids = (sort: LabelledSort) =>
    sort === "layer" ? layers : r.of(sort).map((b) => b.id as string);
  return LABELLED_SORTS.flatMap((sort) =>
    ids(sort).flatMap((id) => {
      const b = r.labels.get(id);
      if (b !== undefined) return [readLabel(b, id, sort)];
      return NAMED_SORTS.includes(sort) ? [{ on: id }] : [];
    }),
  );
}

/**
 * The refusal of the first label block that is on something other than an edge or a region, such as a node or a
 * mark, which no reader would take (specs/grafical-file.md, "`<label>`"), or undefined.
 */
export function strayLabel(r: Read): OpError | undefined {
  const owners = new Set(LABELLED_SORTS.flatMap((sort) => r.of(sort).map((b) => b.id)));
  for (const b of r.of("label")) {
    const id = value(b.attrs.get("on") as string) as string;
    if (owners.has(id)) continue;
    return {
      code: "bad-value",
      index: 0,
      field: b.id === undefined ? "label.on" : `label ${b.id}.on`,
      found: id,
      facts: { allowed: ["an edge or a region"], line: b.at.get("on") ?? b.line },
    };
  }
  return undefined;
}

/** The line of the first label with a look of its own that is not an edge's, or undefined (specs/decisions, "An object names the styles it uses"). */
export function strayLook(r: Read): { name: string; line: number } | undefined {
  // Only an edge's label holds a look of its own (specs/decisions, "An object names the styles it uses").
  const edgeIds = new Set(r.of("edge").map((b) => b.id));
  for (const b of r.of("label")) {
    const on = b.attrs.get("on");
    if (typeof on !== "string" || edgeIds.has(value(on) as string)) continue;
    for (const name of [...ownAttrs("label"), "style"]) {
      const line = b.at.get(name);
      if (line !== undefined) return { name, line };
    }
  }
  return undefined;
}

/** The operations on a label, by name, as the command line takes them. */
export const LABEL_OPS = {
  "label.set": many(TEXT, {
    style: STYLE,
    align: resettable(z.enum(LABEL_ALIGNS)),
    at: resettableNumber(z.number().min(0).max(1)),
    side: resettable(z.enum(EDGE_SIDES)),
    place: resettable(z.enum(LABEL_PLACES)),
    seat: resettable(z.enum(["on", "beside"])),
    ...ownWords("label"),
  }),
};
