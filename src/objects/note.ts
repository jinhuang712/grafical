// A note: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/note.ts and its difference in operations/diff/note.ts.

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
import { text } from "./file/fields.ts";
import { type Read, take } from "./file/read.ts";
import { closest } from "./file/suggest.ts";
import { ID, many, ON_OFF, TEXT } from "./file/words.ts";
import { block, quote, ref } from "./file/write.ts";
import { LABEL_ALIGNS } from "./label.ts";
import { everyNode } from "./node.ts";

/** The note's attributes after what it is on and its text, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const NOTE_FIELDS = {
  /** How a card's lines line up. Absent: left. */
  labelAlign: attribute({ value: z.enum(LABEL_ALIGNS), name: "align" }),
  /**
   * true: a footnote, a number on its target and its text in a list at the bottom. Absent: a card
   * beside its target, refused where there is no room for one (specs/decisions, "Notes as callouts or footnotes").
   */
  footnote: attribute({ value: z.literal(true), words: ON_OFF, write: () => "true" }),
};

/** A note (specs/decisions, "Notes as callouts or footnotes"): a short text about a node, a group or an edge, drawn as a callout or a footnote. */
export interface Note extends Held<typeof NOTE_FIELDS> {
  /** The id of the node, group or edge it is about. */
  on: string;
  text: string;
}

/** Note rules (specs/decisions, "Notes as callouts or footnotes"): a note is about a node, a group or an edge that exists, one note each. */
export function checkNotes(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  const targets = noteTargets(d);
  const seen = new Set<string>();
  (d.notes ?? []).forEach((x, i) => {
    if (!targets.includes(x.on)) {
      errors.push({
        code: "unknown-node",
        index,
        field: `notes[${i}].on`,
        found: x.on,
        facts: { near: closest(x.on, targets) },
      });
    } else if (seen.has(x.on)) {
      errors.push({
        code: "duplicate-id",
        index,
        field: `notes[${i}].on`,
        found: x.on,
        facts: { is: "note" },
      });
    }
    seen.add(x.on);
  });
  return errors;
}

export const noteSchema = z.strictObject({
  on: z.string().min(1),
  text,
  ...attributeFields(NOTE_FIELDS),
});

/** A note of a parsed file, as the model holds it. */
export function buildNote(x: z.output<typeof noteSchema>): Note {
  const n: Note = { on: x.on, text: x.text };
  copyAttributes(NOTE_FIELDS, x, n);
  return n;
}

// Notes (specs/decisions, "Notes as callouts or footnotes"): a short text about a node, a group or an edge. The agent
// states only what it is about and its words; the layout draws it as a callout
// beside its target, or as a numbered footnote.

/** Every id a note may be about: nodes, groups and edges. */
export function noteTargets(d: Diagram): string[] {
  return [
    ...everyNode(d).map((n) => n.id),
    ...(d.groups ?? []).map((g) => g.id),
    ...d.edges.map((e) => e.id),
  ];
}

/** After an operation removed nodes, groups or edges, their notes go too. Returns their ids. */
export function pruneNotes(d: Diagram, gone: ReadonlySet<string>): string[] {
  if (gone.size === 0 || d.notes === undefined) return [];
  const left = d.notes.filter((x) => !gone.has(x.on));
  const removed = d.notes.filter((x) => gone.has(x.on)).map((x) => x.on);
  if (left.length > 0) d.notes = left;
  else delete d.notes;
  return removed;
}

/** The attribute names a note block takes in the file. */
export const NOTE_ATTRS = ["on", "text", ...attributeNames(NOTE_FIELDS)];

/** The note blocks of the file, numbered in the diagram's order of notes. */
export function writeNotes(d: Diagram): string[] {
  return (d.notes ?? []).map((n, i) =>
    block("note", `note-${i + 1}`, [
      ["on", ref(n.on)],
      ["text", quote(n.text)],
      ...writeAttributes(NOTE_FIELDS, n),
    ]),
  );
}

/** The notes of a file, as raw objects for the schema to check. */
export function readNotes(r: Read): Record<string, unknown>[] {
  return r.of("note").map((b) => {
    const o: Record<string, unknown> = {};
    take(b, { on: "on", text: "text" }, o);
    takeAttributes(b, NOTE_FIELDS, o);
    return o;
  });
}

/** The operations on a note, by name, as the command line takes them. */
export const NOTE_OPS = {
  "note.set": many(ID, { text: TEXT, ...attributeWords(NOTE_FIELDS) }),
  "note.remove": many(ID, {}),
};
