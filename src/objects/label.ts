// A label: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/label.ts and its difference in operations/diff/label.ts.

import { z } from "zod";
import type { Diagram } from "./diagram.ts";
import { copyAttributes, takeAttributes, writeAttributes } from "./file/attribute.ts";
import { EDGE_SIDES, type EdgeSide } from "./file/fields.ts";
import { type Read, take, value } from "./file/read.ts";
import { many, resettable, resettableNumber, STYLE, TEXT } from "./file/words.ts";
import { block, marks, opt, quote, ref } from "./file/write.ts";
import { own, ownAttrs, ownWords } from "./style.ts";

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

/** How a text's lines line up (specs/decisions, "An agent sets a label's breaks and its alignment"). */
export const LABEL_ALIGNS = ["left", "center", "right"] as const;
export type LabelAlign = (typeof LABEL_ALIGNS)[number];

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

/** What a label block holds beside its object's id and its text; each part is written when set. */
interface LabelParts {
  /** The second line. */
  sub?: string | undefined;
  /** A group's title place. */
  title?: GroupTitle | undefined;
  /** An edge's label seat. */
  seat?: string | undefined;
  align?: string | undefined;
  /** The fraction along a head, for a label that runs along one. */
  along?: number | undefined;
  style?: string[] | undefined;
  look?: object | undefined;
}

/** One label block: what an object says of its own name, and where it sits. */
function labelBlock(id: string, text: string, p: LabelParts): string {
  return block("label", `${id}-label`, [
    ["on", ref(id)],
    ["text", quote(text)],
    ["sublabel", opt(p.sub, quote)],
    ["at", labelAt(p)],
    ["side", p.title?.side],
    ["place", p.title?.place],
    ["seat", p.seat],
    ["align", p.align],
    ...own("label", p.look),
    ["style", marks(p.style)],
  ]);
}

/** A label's `at`: a group title's fraction, else the fraction along a head, if either is set. */
function labelAt(p: LabelParts): string | undefined {
  if (p.title !== undefined) return String(p.title.at);
  if (p.along !== undefined) return String(p.along);
  return undefined;
}

/** The labels of the layers, groups, lanes, columns, walls and edges, in that order. */
export function writeLabels(d: Diagram): string[] {
  const labels: (readonly [string, string | undefined, LabelParts])[] = [
    ...d.layers.map((l) => [l.id, l.label, { along: l.labelAt }] as const),
    ...(d.groups ?? []).map((g) => [g.id, g.label, { sub: g.sublabel, title: g.titleAt }] as const),
    ...(d.lanes ?? []).map(
      (l) => [l.id, l.label, { align: l.labelAlign, along: l.labelAt }] as const,
    ),
    ...(d.columns ?? []).map((c) => [c.id, c.label, { along: c.labelAt }] as const),
    ...(d.walls ?? []).map((w) => [w.id, w.label, { align: w.labelAlign }] as const),
    ...d.edges.map(
      (e) =>
        [
          e.id,
          e.label,
          { seat: e.seat, align: e.labelAlign, style: e.labelStyle, look: e.labelLook },
        ] as const,
    ),
  ];
  return labels.flatMap(([id, text, parts]) =>
    text === undefined ? [] : [labelBlock(id, text, parts)],
  );
}

/** An object's label: its text, its second line and its alignment. */
export function named(r: Read, id: string, o: Record<string, unknown>): void {
  const b = r.labels.get(id);
  if (b === undefined) return;
  take(
    b,
    {
      text: "label",
      sublabel: "sublabel",
      align: "labelAlign",
    },
    o,
  );
}

/** A label along a head, which holds only its fraction. */
export function along(r: Read, id: string, o: Record<string, unknown>): void {
  const at = r.labels.get(id)?.attrs.get("at");
  if (at !== undefined) o.labelAt = Number(at);
}

/**
 * The blocks of a sort whose label runs along its head, a column's or a lane's: what each holds of the table's
 * attributes, its label and the label's place along the head.
 */
export function readHeads(
  r: Read,
  sort: string,
  t: Parameters<typeof takeAttributes>[1],
): Record<string, unknown>[] {
  return r.of(sort).map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    takeAttributes(b, t, o);
    named(r, b.id as string, o);
    along(r, b.id as string, o);
    return o;
  });
}

/** The blocks of a sort whose label runs along its head, which hold its id and the table's attributes. */
export function writeHeads(
  sort: string,
  heads: readonly ({ id: string } & object)[],
  t: Parameters<typeof writeAttributes>[0],
): string[] {
  return heads.map((h) => block(sort, h.id, writeAttributes(t, h)));
}

/** What a head's label holds in the model: its text, its alignment and its place along the head. */
type HeadLabel = {
  id: string;
  label?: string | undefined;
  labelAlign?: LabelAlign | undefined;
  labelAt?: number | undefined;
};

/** A column or a lane of a parsed file, as the model holds it: its id, its label's facts, then the table's attributes. */
export function buildHead<H extends HeadLabel>(
  x: HeadLabel,
  t: Parameters<typeof copyAttributes>[0],
): H {
  const head: HeadLabel = { id: x.id };
  if (x.label !== undefined) head.label = x.label;
  if (x.labelAlign !== undefined) head.labelAlign = x.labelAlign;
  if (x.labelAt !== undefined) head.labelAt = x.labelAt;
  copyAttributes(t, x, head);
  return head as H;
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
