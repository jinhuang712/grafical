import { RESET } from "../file/words.ts";
import { MARK_SLOTS, type Mark } from "../objects/mark.ts";
import type { DiagramNode } from "../objects/node.ts";
import type { Op } from "../ops.ts";

/** The command that puts a mark in a slot, with a reset for each style the mark there before had and this one lacks. */
function markSet(id: string, now: Mark, before: Mark | undefined): Op {
  const fields = (m: Mark | undefined): Record<string, unknown> =>
    m === undefined || typeof m === "string" ? {} : { ...m };
  const was = fields(before);
  const given = fields(now);
  const style: Record<string, string> = {};
  for (const f of ["bg", "fg", "border", "shape", "size"] as const) {
    if (given[f] !== undefined) style[f] = given[f] as string;
    else if (was[f] !== undefined) style[f] = RESET;
  }
  const what =
    typeof now === "string"
      ? { text: now }
      : "file" in now
        ? { file: now.file, sha256: now.sha256 }
        : { text: now.text };
  return { op: "mark.set", ids: [id], ...what, ...style };
}
/** The commands for the marks of one node that differ from those it had. */
export function marksOf(ops: Op[], id: string, n: DiagramNode, was: DiagramNode | undefined): void {
  for (const slot of MARK_SLOTS) {
    const now = n.marks?.[slot];
    const before = was?.marks?.[slot];
    if (JSON.stringify(now) === JSON.stringify(before)) continue;
    if (now === undefined) ops.push({ op: "mark.remove", ids: [`${id}:${slot}`] });
    else ops.push(markSet(`${id}:${slot}`, now, before));
  }
}
