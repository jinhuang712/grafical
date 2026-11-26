// A mark: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// The diagram holds its marks as the file does, each naming its node and its slot; objects/marks.ts asks and changes
// them. Its operations run in operations/apply/mark.ts and its difference in operations/diff/mark.ts.

import { z } from "zod";
import type { OpError } from "../core/errors.ts";
import { attribute, type Held, table } from "./file/attribute.ts";
import { text } from "./file/fields.ts";
import { type Read, take, value } from "./file/read.ts";
import { many, resettable, TEXT, words } from "./file/words.ts";
import { type Attr, block, opt, quote, ref } from "./file/write.ts";

/**
 * Where a mark sits on a node (specs/decisions, "Marks of any kind"): over one of its four corners, or in a column
 * inside the box, left of the text.
 */
export const MARK_SLOTS = ["top-left", "top-right", "bottom-left", "bottom-right", "left"] as const;
export type MarkSlot = (typeof MARK_SLOTS)[number];

/**
 * A mark: an emoji or a short text, or an SVG or PNG file next to the diagram file.
 * A file is kept with its SHA-256, so a changed file is caught (DESIGNS.md, "The same file gives the same picture on any machine", specs/decisions, "Marks of any kind").
 */
export type Mark =
  | string
  | { file: string; hash: string; size?: MarkSize }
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

const MARK_ATTRIBUTES = table(MARK_FIELDS);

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
    hash: z.string().regex(/^[0-9a-f]{64}$/),
    size: z.enum(MARK_SIZES).optional(),
  }),
  z.strictObject({
    text: markText1,
    ...MARK_ATTRIBUTES.schema,
  }),
]);

/** The attribute names a mark block takes in the file. */
export const MARK_ATTRS = ["on", "slot", "file", "hash", ...MARK_ATTRIBUTES.names, "text"];

/**
 * A mark as the diagram holds it, in the words of the `<mark>` block: the node it is on and its slot, then what it is,
 * in the order of the block (specs/grafical-file.md, "`<mark>`"). A mark of a file says its file and its hash; a mark
 * of a text says its text and, over it, what a badge sets.
 */
export interface SlotMark extends MarkStyle {
  readonly on: string;
  readonly slot: MarkSlot;
  readonly file?: string;
  readonly hash?: string;
  readonly text?: string;
}

/** The words of a mark after its `on` and its `slot`, in the order of its block. */
const SLOT_WORDS = ["file", "hash", ...MARK_ATTRIBUTES.names, "text"] as const;

/** The mark `mark` in a slot of the node `on`, as the diagram holds it. */
export function slotMark(on: string, slot: MarkSlot, mark: Mark): SlotMark {
  if (typeof mark === "string") return { on, slot, text: mark };
  if ("file" in mark) {
    const { file, hash, size } = mark;
    return { on, slot, file, hash, ...(size === undefined ? {} : { size }) };
  }
  const { text: words, ...style } = mark;
  const out: Record<string, unknown> = { on, slot };
  for (const name of SLOT_WORDS) {
    const v = name === "text" ? words : (style as Record<string, unknown>)[name];
    if (v !== undefined) out[name] = v;
  }
  return out as unknown as SlotMark;
}

/** The mark a slot holds, as a value: a text alone is the text, a file is its file and its hash. */
export function markOf(m: SlotMark): Mark {
  if (m.file !== undefined) {
    return {
      file: m.file,
      hash: m.hash as string,
      ...(m.size === undefined ? {} : { size: m.size }),
    };
  }
  const style: Record<string, unknown> = {};
  for (const name of MARK_ATTRIBUTES.names) {
    const v = (m as unknown as Record<string, unknown>)[name];
    if (v !== undefined) style[name] = v;
  }
  if (Object.keys(style).length === 0) return m.text as string;
  return { text: m.text as string, ...style } as Mark;
}

/**
 * A mark of a parsed file as the value its schema checks: its words but its node and its slot, and a text alone as
 * the text. What a refusal shows of a mark is this value.
 */
export function markValue(raw: unknown): unknown {
  if (raw === null || typeof raw !== "object") return raw;
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === "on" || k === "slot") continue;
    o[k] = v;
  }
  const keys = Object.keys(o);
  return keys.length === 1 && keys[0] === "text" ? o.text : o;
}

/**
 * What a refusal shows at `path` of a file whose list of marks is `raw.marks`: the mark as its value, and its words
 * inside it. A path that is none of a mark's is shown as it is.
 */
export function markShown(raw: unknown, path: readonly PropertyKey[]): unknown {
  const [list, k, ...rest] = path;
  const at = (v: unknown, key: PropertyKey): unknown =>
    v !== null && typeof v === "object" ? (v as Record<PropertyKey, unknown>)[key] : undefined;
  const marks = at(raw, list as PropertyKey);
  const mark = markValue(at(marks, k as PropertyKey));
  return rest.reduce(at, mark);
}

/** The refusal of a mark whose slot is none of the slots: a key its node does not take, with no slot to offer in its place. */
export function markSlotError(mark: unknown, index: number): OpError {
  const { on, slot } = (mark ?? {}) as { on?: unknown; slot?: unknown };
  return {
    code: "unknown-field",
    index,
    field: `mark ${on}-${slot}`,
    found: String(slot),
    facts: { allowed: [], likely: [] },
  };
}

/** The message of the issue of a slot that is none of the slots: a mark names its slot among the slots. */
export const MARK_SLOT_ISSUE = "mark-slot";

/**
 * A mark of a parsed file, checked as its value is, and as the diagram holds it: a slot that is none of the slots is
 * refused, as is a value the schema refuses.
 */
export const slotMarkSchema = z.unknown().transform((v, ctx) => {
  const slot = (v as { slot?: unknown } | null)?.slot;
  if (!(MARK_SLOTS as readonly unknown[]).includes(slot)) {
    ctx.addIssue({ code: "custom", message: MARK_SLOT_ISSUE, input: v });
    return z.NEVER;
  }
  const r = markSchema.safeParse(markValue(v));
  if (!r.success) {
    for (const issue of r.error.issues) ctx.addIssue(issue as Parameters<typeof ctx.addIssue>[0]);
    return z.NEVER;
  }
  const on = (v as { on?: unknown }).on;
  return slotMark(String(on), slot as MarkSlot, compactMark(r.data));
});

/** The ID the file gives the mark in the slot `slot` of the node `on`, which its writer and every refusal of it use. */
export const markId = (on: string, slot: string): string => `${on}-${slot}`;

/** One mark block: the node it is on, its slot, and what it is. */
function markBlock(m: SlotMark): string {
  const attrs: Attr[] =
    m.file === undefined
      ? [...MARK_ATTRIBUTES.write(m), ["text", opt(m.text, quote)]]
      : [
          ["file", quote(m.file)],
          ["hash", opt(m.hash, quote)],
          ["size", m.size],
        ];
  return block("mark", markId(m.on, m.slot), [["on", ref(m.on)], ["slot", m.slot], ...attrs]);
}

/** The mark blocks, in the order given, which is the file's order of marks. */
export function writeMarks(marks: readonly SlotMark[]): string[] {
  return marks.map(markBlock);
}

/**
 * The marks of a file as plain objects, in the order of their blocks: a later mark in a slot of a node is the mark the
 * slot holds, and the one before it is not read.
 */
export function readMarks(r: Read): Record<string, unknown>[] {
  const at = new Map<string, Record<string, unknown>>();
  for (const b of r.of("mark")) {
    const on = value(b.attrs.get("on") as string) as string;
    const slot = b.attrs.get("slot") as string;
    const o: Record<string, unknown> = { on, slot };
    take(b, { file: "file", hash: "hash" }, o);
    MARK_ATTRIBUTES.take(b, o);
    take(b, { text: "text" }, o);
    const key = JSON.stringify([on, slot]);
    at.delete(key);
    at.set(key, o);
  }
  return [...at.values()];
}

/**
 * The refusal of the first mark block that is on something other than a node, such as an edge or a group, which no
 * reader would take (specs/grafical-file.md, "`<mark>`"), or undefined.
 */
export function strayMark(r: Read): OpError | undefined {
  const nodes = new Set(r.of("node").map((b) => b.id));
  for (const b of r.of("mark")) {
    const id = value(b.attrs.get("on") as string) as string;
    if (nodes.has(id)) continue;
    return {
      code: "bad-value",
      index: 0,
      field: b.id === undefined ? "mark.on" : `mark ${b.id}.on`,
      found: id,
      facts: { allowed: ["a node"], line: b.at.get("on") ?? b.line },
    };
  }
  return undefined;
}

/** The operations on a mark, by name, as the command line takes them. */
export const MARK_OPS = {
  "mark.set": many(TEXT, {
    text: TEXT,
    file: TEXT,
    ...MARK_ATTRIBUTES.words,
    /** The file's hash, which the command line reads before the operation is applied. */
    hash: words(z.string().regex(/^[0-9a-f]{64}$/)),
  }),
  "mark.remove": many(TEXT, {}),
};
