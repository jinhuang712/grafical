import type { ErrorCode, Facts, OpError } from "../../core/errors.ts";
import { closest } from "../../objects/file/suggest.ts";
import { RESET } from "../../objects/file/words.ts";
import {
  DEFAULT_MARK_SHAPE,
  DEFAULT_MARK_SIZE,
  graphemes,
  isEmoji,
  isMarkFile,
  MARK_COLORS,
  MARK_SLOTS,
  MARK_TEXT_MAX,
  type Mark,
  type MarkShape,
  type MarkSize,
  type MarkSlot,
  type MarkStyle,
  markColor,
} from "../../objects/mark.ts";
import type { DiagramNode } from "../../objects/node.ts";
import { findNode } from "../../objects/places.ts";
import type { ShapeDef } from "../../shapes/index.ts";
import { shapeOf } from "../../theme/paint.ts";
import type { OpOf } from "../ops.ts";
import { paintOf, unknownNode } from "./find.ts";
import { badValue, type Run, type State, touch } from "./shared.ts";

/** A mark's node and slot from its address, `<node>:<slot>`. */
function markAddress(id: string, i: number): { node: string; slot: MarkSlot } | OpError {
  const cut = id.lastIndexOf(":");
  if (cut <= 0) return badValue("id", id, ["<node>:<slot>"], i);
  const slot = id.slice(cut + 1);
  if (!(MARK_SLOTS as readonly string[]).includes(slot)) {
    return {
      code: "bad-value",
      index: i,
      field: "id",
      found: slot,
      facts: { allowed: [...MARK_SLOTS], likely: closest(slot, [...MARK_SLOTS], 1) },
    };
  }
  return { node: id.slice(0, cut), slot: slot as MarkSlot };
}

/** Whether a value is an operation's error. */
const isError = (x: unknown): x is OpError =>
  typeof x === "object" && x !== null && "code" in x && "index" in x;

/** Small marks on a node (specs/decisions, "Marks of any kind"): a mark keeps what the operation does not name. */
export const markSet: Run<"mark.set"> = (s, op, i) => {
  for (const id of op.ids) {
    const errors = setMark(s, op, id, i);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Sets the mark at the address `id` from what the operation names and what the mark had. */
function setMark(s: State, op: OpOf<"mark.set">, id: string, i: number): OpError[] {
  const target = markTarget(s, op, id, i);
  if (isError(target)) return [target];
  const { a, n } = target;
  const spec = specGiven(op, specOf(n.marks?.[a.slot]));
  if (spec.mark === undefined) {
    return [
      {
        code: "missing-field",
        index: i,
        field: "text",
        found: "",
        facts: { allowed: ["text", "file"] },
      },
    ];
  }
  const slotError = leftSlotError({ n, shape: shapeOf(paintOf(s), s.d, n) }, a.slot, i);
  if (slotError !== undefined) return [slotError];
  const mark = buildMark(spec, spec.mark, op.file !== undefined ? "file" : "text", i);
  if (Array.isArray(mark)) return mark;
  n.marks = { ...n.marks, [a.slot]: mark };
  touch(s, a.node);
  return [];
}

/** The address `id` and the node it names, or the refusal of an address, of both a text and a file, or of no node. */
function markTarget(
  s: State,
  op: OpOf<"mark.set">,
  id: string,
  i: number,
): { a: { node: string; slot: MarkSlot }; n: DiagramNode } | OpError {
  const a = markAddress(id, i);
  if (isError(a)) return a;
  if (op.text !== undefined && op.file !== undefined) {
    return { code: "conflicting-fields", index: i, field: "text,file", found: op.text };
  }
  const n = findNode(s.d, a.node)?.node;
  if (n === undefined) return unknownNode(s.d, a.node, i, "id");
  return { a, n };
}

/** A spec with its mark: what an operation builds a mark from. */
type MarkDraft = MarkSpec & { mark?: string };

/** The spec of the mark a slot holds now, or an empty one when it holds none. */
function specOf(now: Mark | undefined): MarkDraft {
  if (now === undefined) return {};
  if (typeof now === "string") return { mark: now };
  if ("file" in now) {
    return {
      mark: now.file,
      sha256: now.sha256,
      ...(now.size === undefined ? {} : { size: now.size }),
    };
  }
  return { ...withoutText(now), mark: now.text };
}

/** The spec after what the operation names: a new text or file, and each style it sets or resets with `-`. */
function specGiven(op: OpOf<"mark.set">, spec: MarkDraft): MarkDraft {
  const given = op.text ?? op.file;
  if (given !== undefined) {
    spec.mark = given;
    delete spec.sha256;
    if (op.sha256 !== undefined) spec.sha256 = op.sha256;
  }
  for (const field of ["bg", "fg", "border", "shape", "size"] as const) {
    const v = op[field];
    if (v === undefined) continue;
    if (v === RESET) delete spec[field];
    else spec[field] = v;
  }
  return spec;
}

/** The refusal of a mark in the left slot of a node whose shape has none. */
function leftSlotError(
  { n, shape }: { n: DiagramNode; shape: ShapeDef },
  slot: MarkSlot,
  i: number,
): OpError | undefined {
  if (slot !== "left" || shape.leftSlot) return undefined;
  return {
    code: "bad-value",
    index: i,
    field: "id",
    found: slot,
    facts: { kind: n.type ?? n.kind, allowed: MARK_SLOTS.filter((x) => x !== "left") },
  };
}

/** A text mark's fields but its text. */
function withoutText<T extends { text: string }>(m: T): Omit<T, "text"> {
  const { text: _text, ...rest } = m;
  return rest;
}

/** Takes the marks at the addresses the operation names off their nodes. */
export const markRemove: Run<"mark.remove"> = (s, op, i) => {
  for (const id of op.ids) {
    const a = markAddress(id, i);
    if (isError(a)) return [a];
    const n = findNode(s.d, a.node)?.node;
    if (n === undefined) return [unknownNode(s.d, a.node, i, "id")];
    if (n.marks !== undefined) delete n.marks[a.slot];
    if (n.marks !== undefined && Object.keys(n.marks).length === 0) delete n.marks;
    touch(s, a.node);
  }
  return [];
};

/** The style fields of a text mark, in the order errors name them. */
const MARK_STYLE_FIELDS = ["bg", "fg", "border", "shape"] as const;

/** What a mark is made of, before it is checked. */
export interface MarkSpec {
  sha256?: string | undefined;
  bg?: string | undefined;
  fg?: string | undefined;
  border?: string | undefined;
  shape?: string | undefined;
  size?: string | undefined;
}

/** One error of building a mark, with its facts when it has any. */
function markError(
  code: ErrorCode,
  i: number,
  at: string,
  found: string,
  facts?: Facts,
): OpError[] {
  return [{ code, index: i, field: at, found, ...(facts === undefined ? {} : { facts }) }];
}

/**
 * The mark a spec makes, or its errors (specs/decisions, "Marks of any kind"). A style that holds its default is
 * left out, so the file shows only what was chosen. A picture, that is an emoji or a file, takes a size and nothing
 * else: it has its own colors and outline. `field` is the flag the mark came from.
 */
export function buildMark(
  spec: MarkSpec,
  mark: string,
  field: string,
  i: number,
): Mark | OpError[] {
  if (spec.sha256 === undefined && isMarkFile(mark)) {
    // The command line reads the file and fills in its hash before the operation gets here.
    return markError("mark-file-unread", i, field, mark);
  }
  if (spec.sha256 === undefined && graphemes(mark).length > MARK_TEXT_MAX) {
    return markError("mark-too-long", i, field, mark, { max: MARK_TEXT_MAX });
  }
  const size =
    spec.size === undefined || spec.size === DEFAULT_MARK_SIZE
      ? undefined
      : (spec.size as MarkSize);
  const picture = spec.sha256 !== undefined || isEmoji(mark);
  return picture ? pictureMark(spec, mark, size, i) : textMark(spec, mark, size, i);
}

/** The mark of a picture, an emoji or a file, which takes a size and refuses every other style. */
function pictureMark(
  spec: MarkSpec,
  mark: string,
  size: MarkSize | undefined,
  i: number,
): Mark | OpError[] {
  for (const f of MARK_STYLE_FIELDS) {
    const v = spec[f];
    if (v !== undefined) return markError("mark-style-on-picture", i, f, v, { allowed: ["size"] });
  }
  if (spec.sha256 !== undefined) {
    return { file: mark, sha256: spec.sha256, ...(size === undefined ? {} : { size }) };
  }
  return size === undefined ? mark : { text: mark, size };
}

/** The mark of a text, with the styles that differ from their defaults; a color must be one of the mark colors or hex. */
function textMark(
  spec: MarkSpec,
  mark: string,
  size: MarkSize | undefined,
  i: number,
): Mark | OpError[] {
  const style: MarkStyle = {};
  for (const f of ["bg", "fg", "border"] as const) {
    const v = spec[f];
    if (v === undefined) continue;
    const hex = markColor(v);
    if (hex === undefined) {
      return markError("bad-value", i, f, v, { allowed: [...Object.keys(MARK_COLORS), "#rrggbb"] });
    }
    style[f] = hex;
  }
  if (spec.shape !== undefined && spec.shape !== DEFAULT_MARK_SHAPE)
    style.shape = spec.shape as MarkShape;
  if (size !== undefined) style.size = size;
  return Object.keys(style).length === 0 ? mark : { text: mark, ...style };
}
