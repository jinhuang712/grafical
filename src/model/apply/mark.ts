import type { ErrorCode, Facts, OpError } from "../../errors.ts";
import { shapeOf } from "../../theme/shapes/index.ts";
import { closest } from "../file/suggest.ts";
import { RESET } from "../file/words.ts";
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
} from "../objects/mark.ts";
import { findNode, unknownNode } from "./find.ts";
import { badValue, type Run, touch } from "./shared.ts";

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

const isError = (x: unknown): x is OpError =>
  typeof x === "object" && x !== null && "code" in x && "index" in x;

/** Small marks on a node (specs/decisions, "Marks of any kind"): a mark keeps what the operation does not name. */
export const markSet: Run<"mark.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const a = markAddress(id, i);
    if (isError(a)) return [a];
    if (op.text !== undefined && op.file !== undefined) {
      return [{ code: "conflicting-fields", index: i, field: "text,file", found: op.text }];
    }
    const n = findNode(d, a.node)?.node;
    if (n === undefined) return [unknownNode(d, a.node, i, "id")];
    const now = n.marks?.[a.slot];
    const spec: MarkSpec & { mark?: string } =
      now === undefined
        ? {}
        : typeof now === "string"
          ? { mark: now }
          : "file" in now
            ? {
                mark: now.file,
                sha256: now.sha256,
                ...(now.size === undefined ? {} : { size: now.size }),
              }
            : { ...withoutText(now), mark: now.text };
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
    if (a.slot === "left" && !shapeOf(n.kind).leftSlot) {
      return [
        {
          code: "bad-value",
          index: i,
          field: "id",
          found: a.slot,
          facts: { kind: n.kind, allowed: MARK_SLOTS.filter((x) => x !== "left") },
        },
      ];
    }
    const mark = buildMark(spec, spec.mark, op.file !== undefined ? "file" : "text", i);
    if (Array.isArray(mark)) return mark;
    n.marks = { ...n.marks, [a.slot]: mark };
    touch(s, a.node);
  }
  return [];
};

function withoutText<T extends { text: string }>(m: T): Omit<T, "text"> {
  const { text: _text, ...rest } = m;
  return rest;
}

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
  const bad = (code: ErrorCode, at: string, found: string, facts?: Facts): OpError[] => [
    { code, index: i, field: at, found, ...(facts === undefined ? {} : { facts }) },
  ];
  const size =
    spec.size === undefined || spec.size === DEFAULT_MARK_SIZE
      ? undefined
      : (spec.size as MarkSize);
  const picture = spec.sha256 !== undefined || isEmoji(mark);
  if (spec.sha256 === undefined && isMarkFile(mark)) {
    // The command line reads the file and fills in its hash before the operation gets here.
    return bad("mark-file-unread", field, mark);
  }
  if (spec.sha256 === undefined && graphemes(mark).length > MARK_TEXT_MAX) {
    return bad("mark-too-long", field, mark, { max: MARK_TEXT_MAX });
  }
  if (picture) {
    for (const f of MARK_STYLE_FIELDS) {
      const v = spec[f];
      if (v !== undefined) {
        return bad("mark-style-on-picture", f, v, { allowed: ["size"] });
      }
    }
    if (spec.sha256 !== undefined) {
      return { file: mark, sha256: spec.sha256, ...(size === undefined ? {} : { size }) };
    }
    return size === undefined ? mark : { text: mark, size };
  }
  const style: MarkStyle = {};
  for (const f of ["bg", "fg", "border"] as const) {
    const v = spec[f];
    if (v === undefined) continue;
    const hex = markColor(v);
    if (hex === undefined) {
      return bad("bad-value", f, v, { allowed: [...Object.keys(MARK_COLORS), "#rrggbb"] });
    }
    style[f] = hex;
  }
  if (spec.shape !== undefined && spec.shape !== DEFAULT_MARK_SHAPE)
    style.shape = spec.shape as MarkShape;
  if (size !== undefined) style.size = size;
  return Object.keys(style).length === 0 ? mark : { text: mark, ...style };
}
