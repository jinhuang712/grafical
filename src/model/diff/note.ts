import type { Ctx } from "./context.ts";

export function notesGo(cx: Ctx): void {
  const { b, ops, keptNotes } = cx;
  for (const x of b.notes ?? [])
    if (!keptNotes.has(x.on)) ops.push({ op: "note.remove", ids: [x.on] });
}

export function notesCome(cx: Ctx): void {
  const { b, a, ops, keptNotes } = cx;
  for (const x of a.notes ?? []) {
    if (keptNotes.has(x.on)) continue;
    ops.push({
      op: "note.set",
      ids: [x.on],
      text: x.text,
      ...(x.footnote === true ? { footnote: "on" } : {}),
    });
  }
  for (const x of a.notes ?? []) {
    const was = keptNotes.has(x.on)
      ? (b.notes ?? []).find((y) => y.on === x.on)?.labelAlign
      : undefined;
    if (was !== x.labelAlign) {
      ops.push({ op: "note.set", ids: [x.on], align: x.labelAlign ?? "left" });
    }
  }
}
