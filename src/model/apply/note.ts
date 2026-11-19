import type { OpError } from "../../errors.ts";
import { closest } from "../file/suggest.ts";
import { RESET } from "../file/words.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { LabelAlign } from "../objects/label.ts";
import type { Note } from "../objects/note.ts";
import { noteTargets } from "../objects/note.ts";
import { badValue, missingField, type Run, type State, touch } from "./shared.ts";

// --- Notes (specs/decisions, "Notes as callouts or footnotes"): a note is named by its target, which has one at most. ---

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

/** Puts a note on its target, or replaces the one there; a card keeps how its text lines up. */
export function setNote(
  s: State,
  on: string,
  text: string,
  footnote: boolean,
  i: number,
): OpError[] {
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
  const x: Note = { on, text };
  if (footnote) x.footnote = true;
  const stated = notes[at]?.labelAlign;
  if (stated !== undefined && !footnote) x.labelAlign = stated;
  if (at >= 0) notes[at] = x;
  else notes.push(x);
  d.notes = notes;
  touch(s, on);
  return [];
}

export function alignNote(s: State, on: string, align: LabelAlign, i: number): OpError[] {
  const x = s.d.notes?.find((y) => y.on === on);
  if (x === undefined) return [unknownNote(s.d, on, i)];
  if (x.footnote === true) return [badValue("id", on, ["a note drawn as a card"], i)];
  if (align === "left") delete x.labelAlign;
  else x.labelAlign = align;
  touch(s, on);
  return [];
}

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

export const noteSet: Run<"note.set"> = (s, op, i) => {
  for (const on of op.ids) {
    const n = s.d.notes?.find((x) => x.on === on);
    const foot = op.footnote === undefined ? undefined : op.footnote === "on";
    if (
      n === undefined ||
      op.text !== undefined ||
      (foot !== undefined && foot !== (n.footnote === true))
    ) {
      const text = op.text ?? n?.text;
      if (text === undefined) return [missingField("text", i)];
      const errors = setNote(s, on, text, foot ?? n?.footnote === true, i);
      if (errors.length > 0) return errors;
    }
    if (op.align !== undefined) {
      const align = (op.align === RESET ? "left" : op.align) as LabelAlign;
      const errors = alignNote(s, on, align, i);
      if (errors.length > 0) return errors;
    }
  }
  return [];
};
