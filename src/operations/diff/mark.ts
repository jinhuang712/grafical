import { RESET } from "../../objects/file/words.ts";
import type { Marks } from "../../objects/marks.ts";
import { MARK_SLOTS, type Mark } from "../../objects/nodes/mark.ts";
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
  return { op: "mark.set", ids: [id], ...markWhat(now), ...style };
}
/** What a mark shows, as `mark --set` takes it: its text, or its picture's file and checksum. */
function markWhat(now: Mark): Record<string, string> {
  if (typeof now === "string") return { text: now };
  if ("file" in now) return { file: now.file, hash: now.hash };
  return { text: now.text };
}
/** The commands for the marks of one node that differ from those it had. */
export function marksOf(
  ops: Op[],
  id: string,
  marks: { now: Marks | undefined; was: Marks | undefined },
): void {
  for (const slot of MARK_SLOTS) {
    const now = marks.now?.[slot];
    const before = marks.was?.[slot];
    if (JSON.stringify(now) === JSON.stringify(before)) continue;
    if (now === undefined) ops.push({ op: "mark.remove", ids: [`${id}:${slot}`] });
    else ops.push(markSet(`${id}:${slot}`, now, before));
  }
}
