// Reading the pictures behind marks (DESIGNS.md, "The same file gives the same picture on any machine", DECISIONS.md, "Marks of any kind"). Node only: the engine
// stays pure, so the command line reads each file and each emoji here and hands the
// bytes to the SVG writer with provideMarkImage(), the way it hands in stylesheets.

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, normalize } from "node:path";
import type { ErrorCode } from "../core/error-codes.ts";
import type { OpError } from "../core/errors.ts";
import type { Diagram } from "../objects/diagram.ts";
import { marksByNode } from "../objects/marks.ts";
import {
  isEmoji,
  isMarkFile,
  MARK_SLOTS,
  type Mark,
  type MarkSlot,
  markText,
} from "../objects/nodes/mark.ts";
import type { Op } from "../operations/ops.ts";
import { markKey, provideMarkImage } from "../render/mark.ts";
import type { Disk } from "./disk.ts";

const require = createRequire(import.meta.url);

/** The variation selector that asks for an emoji's picture: a Twemoji name leaves it out. */
const VARIATION_SELECTOR = 0xfe0f;
/** Code points are written in hex in a Twemoji name. */
const HEX = 16;

/** The Twemoji file name of an emoji: its code points in hex, joined by hyphens. */
export function twemojiName(emoji: string): string {
  // The variation selector is dropped unless a joiner holds the sequence together.
  const zwj = emoji.includes("‍");
  const points = [...emoji]
    .map((c) => c.codePointAt(0) as number)
    .filter((p) => zwj || p !== VARIATION_SELECTOR);
  return points.map((p) => p.toString(HEX)).join("-");
}

/** The bundled Twemoji picture of an emoji. */
function emojiPath(emoji: string): string {
  return join(dirname(require.resolve("@twemoji/svg/package.json")), `${twemojiName(emoji)}.svg`);
}

/** The eight bytes every PNG file begins with. */
const PNG_SIGNATURE = Buffer.from("\x89PNG\r\n\x1a\n", "latin1");

/** What makes an SVG file unsafe to embed: code, or a reference to something outside it. */
function svgProblem(svg: string): string | undefined {
  if (!/<svg[\s>]/.test(svg)) return "not-svg";
  if (/<script|<foreignObject|\son[a-z]+\s*=/i.test(svg)) return "script";
  if (/(?:href|src)\s*=\s*["'](?!#|data:)/i.test(svg) || /url\(\s*["']?(?!#|data:)/i.test(svg)) {
    return "external-reference";
  }
  return undefined;
}

/** A mark's error, with the operation's index and what was found. */
function problem(code: ErrorCode, index: number, found: string): OpError {
  return { code, index, field: "mark", found };
}

/** The SHA-256 of a file, in hex. */
export function fileHash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

/** A mark's text, or undefined for a mark that is a file. */
function textOf(mark: string | Mark): string | undefined {
  if (typeof mark !== "string") return markText(mark);
  return isMarkFile(mark) ? undefined : mark;
}

/** Reads a text mark's picture: none for a plain text, which the SVG writer draws; an emoji's from the bundle. */
function prepareText(mark: string | Mark, text: string, index: number): { error?: OpError } {
  // A plain text is drawn by the SVG writer, with no picture to read. An emoji is a picture.
  if (!isEmoji(text)) return {};
  const path = emojiPath(text);
  if (!existsSync(path)) {
    return { error: problem("mark-not-drawn", index, text) };
  }
  provideMarkImage(markKey(mark), {
    mime: "image/svg+xml",
    base64: readFileSync(path).toString("base64"),
  });
  return {};
}

/** Hands a file mark's picture to the SVG writer, when it is a PNG or an SVG safe to embed. */
function providePicture(
  file: string,
  bytes: Buffer,
  hash: string,
  index: number,
): { hash?: string; error?: OpError } {
  if (/\.png$/i.test(file)) {
    if (!bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) {
      return { error: problem("mark-file-unreadable", index, file) };
    }
    provideMarkImage(`f:${hash}`, { mime: "image/png", base64: bytes.toString("base64") });
    return { hash };
  }
  const bad = svgProblem(bytes.toString("utf8"));
  if (bad !== undefined) {
    return { error: { ...problem("mark-file-unsafe", index, file), facts: { allowed: [bad] } } };
  }
  provideMarkImage(`f:${hash}`, { mime: "image/svg+xml", base64: bytes.toString("base64") });
  return { hash };
}

/**
 * Reads a mark's picture and hands it to the SVG writer. A text that is not an emoji
 * has no picture. Returns the file's hash for a file, so that a caller can bind it.
 */
function prepare(
  disk: Disk,
  folder: string,
  mark: string | Mark,
  index: number,
): { hash?: string; error?: OpError } {
  const text = textOf(mark);
  if (text !== undefined) return prepareText(mark, text, index);
  const file = typeof mark === "string" ? mark : (mark as { file: string }).file;
  if (isAbsolute(file) || normalize(file).startsWith("..")) {
    return {
      error: problem("mark-file-outside", index, file),
    };
  }
  const path = join(folder, file);
  if (!disk.exists(path)) return { error: problem("mark-file-not-found", index, path) };
  const bytes = disk.readBytes(path);
  const hash = fileHash(bytes);
  if (typeof mark !== "string" && "hash" in mark && mark.hash !== hash) {
    return {
      error: problem("mark-file-changed", index, file),
    };
  }
  return providePicture(file, bytes, hash, index);
}

/**
 * Reads every mark of a diagram. Returns the errors of the ones that cannot be
 * drawn: a missing or changed file, an unsafe SVG, an emoji with no picture.
 */
export function loadMarks(
  disk: Disk,
  file: string,
  d: Diagram,
  setting: Set<string> = new Set(),
): OpError[] {
  const folder = dirname(file);
  const errors: OpError[] = [];
  for (const [node, marks] of marksByNode(d)) {
    for (const slot of MARK_SLOTS) {
      const mark = marks[slot];
      if (mark === undefined) continue;
      // A mark that an operation sets or clears is read again by that operation, so it
      // may be the one that fixes a changed or missing file.
      if (setting.has(markSlotKey(node, slot))) continue;
      const { error } = prepare(disk, folder, mark, 0);
      if (error !== undefined) errors.push({ ...error, field: `mark ${node}-${slot}` });
    }
  }
  return errors;
}

/** Names one slot of one node, for the marks that operations are about to set. */
export function markSlotKey(node: string, slot: MarkSlot): string {
  return `${node}:${slot}`;
}

/** The slots the operations set or clear: a mark's address is its node and its slot. */
export function settingSlots(ops: Op[]): Set<string> {
  const out = new Set<string>();
  for (const op of ops)
    if (op.op === "mark.set" || op.op === "mark.remove") for (const id of op.ids) out.add(id);
  return out;
}

/**
 * Fills in the hash of each file mark an operation sets, and reads its picture, so
 * that applying the operation stays pure. Returns the errors of the ones it cannot read.
 */
export function bindMarkOps(disk: Disk, file: string, ops: Op[]): { ops: Op[]; errors: OpError[] } {
  const folder = dirname(file);
  const errors: OpError[] = [];
  const bound = ops.map((op, i) => {
    if (op.op !== "mark.set") return op;
    const mark = op.file ?? op.text;
    if (mark === undefined) return op;
    const { hash, error } = prepare(disk, folder, mark, i);
    if (error !== undefined) {
      errors.push(error);
      return op;
    }
    return hash === undefined ? op : { ...op, hash };
  });
  return { ops: bound, errors };
}
