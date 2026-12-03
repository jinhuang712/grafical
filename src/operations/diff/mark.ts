import type { Marks } from "../../objects/marks.ts";
import {
  MARK_ATTRIBUTES,
  MARK_SLOTS,
  type Mark,
  type MarkSlot,
  markStyle,
  slotMark,
} from "../../objects/nodes/mark.ts";
import type { Op } from "../ops.ts";

/**
 * The command that puts a mark in a slot: what it is and every style it has, with a reset for each style the mark there
 * before had and this one lacks.
 */
function markSet(id: string, slot: MarkSlot, now: Mark, before: Mark | undefined): Op {
  const was = before === undefined ? undefined : markStyle(before);
  return {
    op: "mark.set",
    ids: [`${id}:${slot}`],
    ...MARK_ATTRIBUTES.again(was, slotMark(id, slot, now)),
  };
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
    else ops.push(markSet(id, slot, now, before));
  }
}
