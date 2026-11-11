// A label: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/label.ts and its difference in diff/label.ts.

import { z } from "zod";
import { EDGE_SIDES, type EdgeSide } from "../fields.ts";
import { type Read, take, value } from "../file/read.ts";
import { block, marks, opt, quote, ref } from "../file/write.ts";
import { many, resettable, STYLE, TEXT } from "../words.ts";
import type { Diagram } from "./diagram.ts";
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

/** One label block: what an object says of its own name, and where it sits. */
function labelBlock(
  id: string,
  on: string,
  text: string,
  sub?: string,
  title?: GroupTitle,
  seat?: string,
  align?: string,
  along?: number,
  style?: string[],
  look?: object,
): string {
  return block("label", `${id}-label`, [
    ["on", ref(on)],
    ["text", quote(text)],
    ["sublabel", opt(sub, quote)],
    [
      "at",
      title !== undefined ? String(title.at) : along === undefined ? undefined : String(along),
    ],
    ["side", title?.side],
    ["place", title?.place],
    ["seat", seat],
    ["align", align],
    ...own("label", look),
    ["style", marks(style)],
  ]);
}

/** The labels of the layers, groups, lanes, columns, walls and edges, in that order. */
export function writeLabels(d: Diagram): string[] {
  const blocks: string[] = [];
  const label = labelBlock;
  for (const l of d.layers) {
    if (l.label === undefined) continue;
    const none = undefined;
    blocks.push(label(l.id, l.id, l.label, none, none, none, none, l.labelAt));
  }
  for (const g of d.groups ?? []) {
    blocks.push(label(g.id, g.id, g.label, g.sublabel, g.titleAt));
  }
  for (const l of d.lanes ?? []) {
    const none = undefined;
    blocks.push(label(l.id, l.id, l.label, none, none, none, l.labelAlign, l.labelAt));
  }
  for (const c of d.columns ?? []) {
    if (c.label === undefined) continue;
    blocks.push(label(c.id, c.id, c.label, undefined, undefined, undefined, undefined, c.labelAt));
  }
  for (const w of d.walls ?? []) {
    if (w.label === undefined) continue;
    blocks.push(label(w.id, w.id, w.label, undefined, undefined, undefined, w.labelAlign));
  }
  for (const e of d.edges) {
    if (e.label !== undefined) {
      const none = undefined;
      blocks.push(
        label(
          e.id,
          e.id,
          e.label,
          none,
          none,
          e.seat,
          e.labelAlign,
          none,
          e.labelStyle,
          e.labelLook,
        ),
      );
    }
  }
  return blocks;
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
    at: resettable(z.number().min(0).max(1), true),
    side: resettable(z.enum(EDGE_SIDES)),
    place: resettable(z.enum(LABEL_PLACES)),
    seat: resettable(z.enum(["on", "beside"])),
    ...ownWords("label"),
  }),
};
