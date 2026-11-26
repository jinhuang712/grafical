import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { LabelAlign } from "../../objects/file/fields.ts";
import { closest } from "../../objects/file/suggest.ts";
import { RESET } from "../../objects/file/words.ts";
import type { Note } from "../../objects/note.ts";
import { noteTargets } from "../checks/notes.ts";
import type { OpOf } from "../ops.ts";
import { badValue, firstRefusal, missingField, type Run, type State, touch } from "./shared.ts";

// --- Notes (specs/decisions, "Notes as callouts or footnotes"): a note is named by its target, which has one at most. ---

/** The refusal of a note the diagram does not hold, with the targets nearest to it. */
function unknownNote(d: Diagram, on: string, i: number): OpError {
  return {
    code: "unknown-note",
    index: i,
    field: "id",
    found: on,
    facts: {
      near: closest(
        on,
        (d.notes ?? []).map((x) => x.on),
      ),
    },
  };
}

/** A note's words, and whether it is drawn as a footnote rather than a card. */
interface NoteWords {
  text: string;
  footnote: boolean;
}

/** Puts a note on its target, or replaces the one there; a card keeps how its text lines up. */
function setNote(s: State, on: string, words: NoteWords, i: number): OpError[] {
  const d = s.d;
  const targets = noteTargets(d);
  if (!targets.includes(on)) {
    return [
      {
        code: "unknown-node",
        index: i,
        field: "id",
        found: on,
        facts: { near: closest(on, targets) },
      },
    ];
  }
  const notes = d.notes ?? [];
  const at = notes.findIndex((x) => x.on === on);
  const x: Note = { on, text: words.text };
  if (words.footnote) x.footnote = true;
  const stated = notes[at]?.labelAlign;
  if (stated !== undefined && !words.footnote) x.labelAlign = stated;
  if (at >= 0) notes[at] = x;
  else notes.push(x);
  d.notes = notes;
  touch(s, on);
  return [];
}

/** How a card's text lines up; a footnote takes none. */
function alignNote(s: State, on: string, align: LabelAlign, i: number): OpError[] {
  const x = s.d.notes?.find((y) => y.on === on);
  if (x === undefined) return [unknownNote(s.d, on, i)];
  if (x.footnote === true) return [badValue("id", on, ["a note drawn as a card"], i)];
  if (align === "left") delete x.labelAlign;
  else x.labelAlign = align;
  touch(s, on);
  return [];
}

/** Removes the note on a target, and the list of notes when it empties. */
export function removeNote(s: State, on: string, i: number): OpError[] {
  const notes = s.d.notes ?? [];
  const at = notes.findIndex((x) => x.on === on);
  if (at < 0) return [unknownNote(s.d, on, i)];
  notes.splice(at, 1);
  if (notes.length > 0) s.d.notes = notes;
  else delete s.d.notes;
  touch(s, on);
  return [];
}

/** Sets the note on each target `note --set` names: its words, whether it is a footnote, and how a card lines up. */
export const noteSet: Run<"note.set"> = (s, op, i) => {
  for (const on of op.ids) {
    const errors = firstRefusal([
      () => noteWords(s, op, on, i),
      () => {
        if (op.align === undefined) return [];
        return alignNote(s, on, (op.align === RESET ? "left" : op.align) as LabelAlign, i);
      },
    ]);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Puts the note on `on` again when it is new, its text changes or it turns between a card and a footnote. */
function noteWords(s: State, op: OpOf<"note.set">, on: string, i: number): OpError[] {
  const n = s.d.notes?.find((x) => x.on === on);
  const foot = op.footnote === undefined ? undefined : op.footnote === "on";
  const was = n?.footnote === true;
  if (n !== undefined && !rewrites(n, op.text, foot)) return [];
  const text = op.text ?? n?.text;
  if (text === undefined) return [missingField("text", i)];
  return setNote(s, on, { text, footnote: foot ?? was }, i);
}

/** Whether an operation changes a note that exists: a new text, or a turn between a card and a footnote. */
function rewrites(n: Note, text: string | undefined, foot: boolean | undefined): boolean {
  return text !== undefined || (foot !== undefined && foot !== (n.footnote === true));
}
