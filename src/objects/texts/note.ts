// A note: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/note.ts, its difference in operations/diff/note.ts
// and its rules over the whole diagram in operations/checks/notes.ts.

import { z } from "zod";
import { attribute, type Held, table } from "../file/attribute.ts";
import { LABEL_ALIGNS, text } from "../file/fields.ts";
import { type Read, take } from "../file/read.ts";
import { ID, many, ON_OFF } from "../file/words.ts";
import { block, quote, ref } from "../file/write.ts";

/** The note's attributes after what it is on, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const NOTE_FIELDS = {
  /** Its words. */
  text: {
    ...attribute({
      value: text,
      reset: false,
      write: quote,
      help: { words: "text", about: "a sentence or two" },
    }),
    required: true as const,
  },
  /** How a card's lines line up. Absent: left. */
  align: attribute({
    value: z.enum(LABEL_ALIGNS),
    help: { words: "align", about: "left, center or right, for a card; - left" },
  }),
  /**
   * true: a footnote, a number on its target and its text in a list at the bottom. Absent: a card
   * beside its target, refused where there is no room for one (specs/decisions, "Notes as callouts or footnotes").
   */
  footnote: attribute({
    value: z.literal(true),
    words: ON_OFF,
    write: () => "true",
    help: {
      words: "on|off",
      about: "a number on it and the text at the bottom, rather than a card",
    },
  }),
};

export const NOTE_ATTRIBUTES = table(NOTE_FIELDS);

/** A note (specs/decisions, "Notes as callouts or footnotes"): a short text about a node, a group or an edge, drawn as a callout or a footnote. */
export interface Note extends Held<typeof NOTE_FIELDS> {
  /** The id of the node, group or edge it is about. */
  on: string;
}

export const noteSchema = z.strictObject({
  on: z.string().min(1),
  ...NOTE_ATTRIBUTES.schema,
});

/** A note of a parsed file, as the model holds it. */
export function buildNote(x: z.output<typeof noteSchema>): Note {
  return { on: x.on, ...NOTE_ATTRIBUTES.of(x) };
}

// Notes (specs/decisions, "Notes as callouts or footnotes"): a short text about a node, a group or an edge. The agent
// states only what it is about and its words; the layout draws it as a callout
// beside its target, or as a numbered footnote.

/** The attribute names a note block takes in the file. */
export const NOTE_ATTRS = ["on", ...NOTE_ATTRIBUTES.names];

/** The ID the file gives the note at `k` in the diagram's order of notes, which its writer and every refusal of it use. */
export const noteId = (k: number): string => `note-${k + 1}`;

/** The note blocks of the file, numbered in the diagram's order of notes. */
export function writeNotes(notes: readonly Note[] | undefined): string[] {
  return (notes ?? []).map((n, i) =>
    block("note", noteId(i), [["on", ref(n.on)], ...NOTE_ATTRIBUTES.write(n)]),
  );
}

/** The notes of a file, as raw objects for the schema to check. */
export function readNotes(r: Read): Record<string, unknown>[] {
  return r.of("note").map((b) => {
    const o: Record<string, unknown> = {};
    take(b, { on: "on" }, o);
    NOTE_ATTRIBUTES.take(b, o);
    return o;
  });
}

/** The operations on a note, by name, as the command line takes them. */
export const NOTE_OPS = {
  "note.set": many(ID, NOTE_ATTRIBUTES.words),
  "note.remove": many(ID, {}),
};
