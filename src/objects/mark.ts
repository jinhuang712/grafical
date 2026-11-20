// A mark: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/mark.ts and its difference in operations/diff/mark.ts.

import { z } from "zod";
import {
  attribute,
  attributeFields,
  attributeNames,
  attributeWords,
  type Held,
  takeAttributes,
  writeAttributes,
} from "./file/attribute.ts";
import { text } from "./file/fields.ts";
import { type Read, take, value } from "./file/read.ts";
import { many, resettable, TEXT, words } from "./file/words.ts";
import { type Attr, block, quote, ref } from "./file/write.ts";
import type { DiagramNode, NodeKind } from "./node.ts";

/**
 * Where a mark sits on a node (specs/decisions, "Marks of any kind"): over one of its four corners, or in a column
 * inside the box, left of the text.
 */
export const MARK_SLOTS = ["top-left", "top-right", "bottom-left", "bottom-right", "left"] as const;
export type MarkSlot = (typeof MARK_SLOTS)[number];

/** The kinds of node whose shape has no left slot for a mark: a diamond, a small diamond, a dot and a ring. */
const NO_LEFT_SLOT: ReadonlySet<NodeKind> = new Set(["decision", "choice", "initial", "final"]);

/** Whether a node of this kind has a slot for a mark left of its text (specs/decisions, "Marks of any kind"). */
export function hasLeftSlot(kind: NodeKind): boolean {
  return !NO_LEFT_SLOT.has(kind);
}

/**
 * A mark: an emoji or a short text, or an SVG or PNG file next to the diagram file.
 * A file is kept with its SHA-256, so a changed file is caught (DESIGNS.md, "The same file gives the same picture on any machine", specs/decisions, "Marks of any kind").
 */
export type Mark =
  | string
  | { file: string; sha256: string; size?: MarkSize }
  | ({ text: string } & MarkStyle);

export const MARK_SIZES = ["s", "m", "l"] as const;
export type MarkSize = (typeof MARK_SIZES)[number];

/** The outline of a text mark's badge: square corners, slightly rounded ones, or a pill. */
export const MARK_SHAPES = ["square", "rounded", "pill"] as const;
export type MarkShape = (typeof MARK_SHAPES)[number];

const hexColor = z.string().regex(/^#[0-9a-f]{6}$/);

/**
 * What a text mark may set beyond its text, in the order of its block (specs/decisions, "Marks of any kind").
 * Colors are `#rrggbb`, kept as hex.
 */
const MARK_FIELDS = {
  bg: attribute({ value: hexColor, words: resettable(text), write: quote }),
  border: attribute({ value: hexColor, words: resettable(text), write: quote }),
  fg: attribute({ value: hexColor, words: resettable(text), write: quote }),
  shape: attribute({ value: z.enum(MARK_SHAPES), write: quote }),
  size: attribute({ value: z.enum(MARK_SIZES), write: quote }),
};

/**
 * What a text mark may set beyond its text (specs/decisions, "Marks of any kind").
 * Every field is absent when it holds its default: a dark badge, light or dark text
 * that reads on it, no border, a rounded shape, the medium size.
 */
export interface MarkStyle extends Held<typeof MARK_FIELDS> {}

export const DEFAULT_MARK_SIZE: MarkSize = "m";

export const DEFAULT_MARK_SHAPE: MarkShape = "rounded";

/** A mark's style: the size of a file, and everything a text mark sets. */
export function markStyle(m: Mark): MarkStyle {
  if (typeof m === "string") return {};
  if ("file" in m) return m.size === undefined ? {} : { size: m.size };
  const { text: _text, ...style } = m;
  return style;
}

/**
 * The colors a text mark's background may be named by. Any `#rrggbb` is allowed too.
 * A name is turned into its hex when the mark is set, so a change here never
 * changes a file that already exists (DESIGNS.md, "The same file gives the same picture on any machine").
 */
export const MARK_COLORS = {
  red: "#d1242f",
  amber: "#bf8700",
  green: "#1a7f37",
  blue: "#0969da",
  purple: "#8250df",
  gray: "#57606a",
  dark: "#1f2328",
} as const;

/** The text of a text or emoji mark, with or without a background. A file has none. */
export function markText(m: Mark): string | undefined {
  if (typeof m === "string") return m;
  return "text" in m ? m.text : undefined;
}

/** What the legend names a mark by: its emoji or text, or its file's name (specs/decisions, "The legend says only what the agent named"). */
export function markName(m: Mark): string {
  return markText(m) ?? (m as { file: string }).file;
}

/** The most characters a text mark may hold; a longer text belongs in the label (specs/decisions, "Marks of any kind"). */
export const MARK_TEXT_MAX = 6;

/** The characters a person sees, so that one emoji counts as one. */
export function graphemes(s: string): string[] {
  return [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(s)].map(
    (x) => x.segment,
  );
}

/** A parsed mark without its absent fields, which the types do not allow to be undefined. */
export function compactMark(m: z.output<typeof markSchema>): Mark {
  if (typeof m === "string") return m;
  return Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)) as Mark;
}

/** Does this text hold one emoji? Anything else short is drawn as text (specs/decisions, "Marks of any kind"). */
export function isEmoji(text: string): boolean {
  return /^\p{Extended_Pictographic}/u.test(text) && graphemes(text).length === 1;
}

/** The `#rrggbb` a color name or a hex value means, or undefined when it means none. */
export function markColor(v: string): string | undefined {
  const named = (MARK_COLORS as Record<string, string>)[v.toLowerCase()];
  if (named !== undefined) return named;
  return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : undefined;
}

/** Does a mark value name an image file rather than hold a text? */
export function isMarkFile(v: string): boolean {
  return /\.(svg|png)$/i.test(v);
}

/** Is this longer than any mark can be, so that no mark is named by it (specs/decisions, "The legend says only what the agent named")? */
export function markNameTooLong(name: string): boolean {
  return !isMarkFile(name) && graphemes(name).length > MARK_TEXT_MAX;
}

const markText1 = z
  .string()
  .min(1)
  .refine((v) => graphemes(v).length <= MARK_TEXT_MAX, { message: "mark-too-long" });

const markSchema = z.union([
  markText1,
  z.strictObject({
    file: text,
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    size: z.enum(MARK_SIZES).optional(),
  }),
  z.strictObject({
    text: markText1,
    ...attributeFields(MARK_FIELDS),
  }),
]);

export const iconsSchema = z.strictObject({
  "top-left": markSchema.optional(),
  "top-right": markSchema.optional(),
  "bottom-left": markSchema.optional(),
  "bottom-right": markSchema.optional(),
  left: markSchema.optional(),
});

export const MARK_ATTRS = ["on", "slot", "file", "hash", ...attributeNames(MARK_FIELDS), "text"];

function markAttrs(m: Mark): Attr[] {
  if (typeof m === "string") return [["text", quote(m)]];
  if ("file" in m) {
    return [
      ["file", quote(m.file)],
      ["hash", quote(m.sha256)],
      ["size", m.size],
    ];
  }
  return [...writeAttributes(MARK_FIELDS, m), ["text", quote(m.text)]];
}

/** The marks of the nodes, each node's in the order of its slots. */
export function writeMarks(nodes: readonly DiagramNode[]): string[] {
  const blocks: string[] = [];
  for (const n of nodes) {
    for (const slot of MARK_SLOTS) {
      const m = n.marks?.[slot];
      if (m === undefined) continue;
      blocks.push(
        block("mark", `${n.id}-${slot}`, [["on", ref(n.id)], ["slot", slot], ...markAttrs(m)]),
      );
    }
  }
  return blocks;
}

/** The marks of each node, by its ID, in the slots they name. */
export function readMarks(r: Read): Map<string, Record<string, unknown>> {
  const marksOn = new Map<string, Record<string, unknown>>();
  for (const b of r.of("mark")) {
    const on = value(b.attrs.get("on") as string) as string;
    const slot = b.attrs.get("slot") as string;
    const o: Record<string, unknown> = {};
    take(b, { file: "file", hash: "sha256" }, o);
    takeAttributes(b, MARK_FIELDS, o);
    take(b, { text: "text" }, o);
    const keys = Object.keys(o);
    const onNode = marksOn.get(on) ?? {};
    onNode[slot] = keys.length === 1 && keys[0] === "text" ? o.text : o;
    marksOn.set(on, onNode);
  }
  return marksOn;
}

/** The operations on a mark, by name, as the command line takes them. */
export const MARK_OPS = {
  "mark.set": many(TEXT, {
    text: TEXT,
    file: TEXT,
    ...attributeWords(MARK_FIELDS),
    /** The file's hash, which the command line reads before the operation is applied. */
    sha256: words(z.string().regex(/^[0-9a-f]{64}$/)),
  }),
  "mark.remove": many(TEXT, {}),
};
