import type { Diagram } from "../../objects/diagram.ts";
import type { Ctx } from "./context.ts";
import { keptStart } from "./shared.ts";

/** Removes every note that does not keep its entry. */
export function notesGo(cx: Ctx): void {
  const { b, ops, keptNotes } = cx;
  for (const x of b.notes ?? [])
    if (!keptNotes.has(x.on)) ops.push({ op: "note.remove", ids: [x.on] });
}

/** Says the notes again that did not keep their entry. */
function notesMade(cx: Ctx): void {
  const { a, ops, keptNotes } = cx;
  for (const x of a.notes ?? []) {
    if (keptNotes.has(x.on)) continue;
    ops.push({
      op: "note.set",
      ids: [x.on],
      text: x.text,
      ...(x.footnote === true ? { footnote: "on" } : {}),
    });
  }
}

/** Makes the notes that come, then says how each note's words line up where that changed. */
export function notesCome(cx: Ctx): void {
  const { b, a, ops, keptNotes } = cx;
  notesMade(cx);
  for (const x of a.notes ?? []) {
    const was = keptNotes.has(x.on)
      ? (b.notes ?? []).find((y) => y.on === x.on)?.labelAlign
      : undefined;
    if (was !== x.labelAlign) {
      ops.push({ op: "note.set", ids: [x.on], align: x.labelAlign ?? "left" });
    }
  }
}

/**
 * The notes that keep their entry (specs/decisions, "Notes as callouts or footnotes"), the way walls do: one that
 * changes, or whose target is removed and added again, goes first and comes back last.
 */
export function keptNotesOf(b: Diagram, a: Diagram, removed: ReadonlySet<string>): Set<string> {
  const aNotes = new Map((a.notes ?? []).map((x) => [x.on, x]));
  return keptStart(
    (b.notes ?? [])
      .filter(
        (x) =>
          aNotes.get(x.on)?.text === x.text &&
          aNotes.get(x.on)?.footnote === x.footnote &&
          !removed.has(x.on),
      )
      .map((x) => x.on),
    (a.notes ?? []).map((x) => x.on),
  );
}
