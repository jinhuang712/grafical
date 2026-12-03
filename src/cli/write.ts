// The answers of a write (specs/decisions, "An answer says what happened, and a write reports only what it changed"):
// what the pipeline did (src/pipeline/write.ts) is said back as the outcome, the changes and the warnings that moved.
// A refusal becomes a block for each problem.

import type { Op } from "../operations/ops.ts";
import type { Disk } from "../pipeline/disk.ts";
import { isReport, type Report, type WriteMode } from "../pipeline/pipeline.ts";
import { IN_FILE, type Origin } from "../pipeline/source.ts";
import { tryOp, write } from "../pipeline/write.ts";
import { type Answer, changesOf, warningMoves } from "./answer.ts";
import { type Block, defectBlock, errorBlock, warningBlock } from "./problems.ts";

/** The report's problems as blocks: its errors, then its defects, then its warnings, which the file has. */
export function blocks(r: Report): Block[] {
  const kinds = r.kinds ?? new Map<string, string>();
  return [
    ...r.errors.map(errorBlock),
    ...r.defects.map((d) => defectBlock(d, kinds)),
    ...(r.warnings ?? []).map((w) => warningBlock(w, IN_FILE)),
  ];
}

/** A refused command's answer: refused, and a block for each problem. Nothing is written. */
export function refused(r: Report): Answer {
  return { outcome: "REFUSED", problems: blocks(r) };
}

/**
 * Applies an operation to the file's diagram and writes it, or refuses and writes nothing
 * (specs/decisions, "An answer says what happened, and a write reports only what it changed"). It answers what it did
 * to each object, found by comparing the diagram before and after, and how the warnings moved: the ones it brought,
 * with the command as their source, and the ones it cleared. A file it would leave byte for byte as it is stays
 * unwritten.
 */
export async function runWrite(
  disk: Disk,
  file: string,
  op: Op,
  origin: Origin,
  mode: WriteMode = "change",
): Promise<Answer> {
  const w = await write(disk, file, op, origin, mode);
  if (isReport(w)) return refused(w);
  if (w.outcome === "UNCHANGED") return { outcome: "UNCHANGED" };
  const { added, moves } = warningMoves(w.before, w.after);
  return {
    outcome: "WRITTEN",
    changes: changesOf(w.base, w.next, op),
    warnings: moves,
    problems: added.map((x) => warningBlock(x, origin.command)),
  };
}

/**
 * What a command would do, with --try (specs/decisions, "Records over prose"): what it would do to each object, and
 * the counts of the drawing before and after it, with nothing written. The agent decides what to try; grafical
 * measures.
 */
export async function tryWrite(disk: Disk, file: string, op: Op, origin: Origin): Promise<Answer> {
  const t = await tryOp(disk, file, op, origin);
  if (isReport(t)) return refused(t);
  return {
    outcome: "TRIED",
    changes: changesOf(t.base, t.next, op),
    before: t.before,
    after: t.after,
    delta: t.delta,
  };
}
