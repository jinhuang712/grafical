// The answers of a write (specs/decisions, "An answer says what happened, and a write reports only what it changed"):
// what the engine planned (src/pipeline/pipeline.ts) is written, and said back as the outcome, the changes and the
// warnings that moved. A refusal becomes a block for each problem.

import { readFileSync } from "node:fs";
import { delta, drawing, warningsOf } from "../check/drawing.ts";
import { layout } from "../layout/index.ts";
import type { Diagram } from "../objects/diagram.ts";
import { writeDiagram } from "../objects/io.ts";
import type { Op } from "../operations/ops.ts";
import { isReport, plan, type Report, type WriteMode, writeAtomic } from "../pipeline/pipeline.ts";
import { IN_FILE, type Origin } from "../pipeline/source.ts";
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
  file: string,
  op: Op,
  origin: Origin,
  mode: WriteMode = "change",
): Promise<Answer> {
  const p = await plan(file, op, mode, origin);
  if (isReport(p)) return refused(p);
  const text = writeDiagram(p.next);
  if (p.base !== null && readFileSync(file, "utf8") === text) return { outcome: "UNCHANGED" };
  writeAtomic(file, text);
  const after = warningsOf(drawing(p.next, p.scene), p.next);
  // The file's own warnings, which the diagram before the write is laid out for.
  const before = p.base === null ? [] : warningsOf(drawing(p.base, layout(p.base, p.m)), p.base);
  const { added, moves } = warningMoves(before, after);
  return {
    outcome: "WRITTEN",
    changes: changesOf(p.base, p.next, op),
    warnings: moves,
    problems: added.map((w) => warningBlock(w, origin.command)),
  };
}

/**
 * What a command would do, with --try (specs/decisions, "Records over prose"): what it would do to each object, and
 * the counts of the drawing before and after it, with nothing written. The agent decides what to try; grafical
 * measures.
 */
export async function tryWrite(file: string, op: Op, origin: Origin): Promise<Answer> {
  const p = await plan(file, op, "change", origin);
  if (isReport(p)) return refused(p);
  const base = p.base as Diagram;
  const before = drawing(base, layout(base, p.m)).counts;
  const after = drawing(p.next, p.scene).counts;
  return {
    outcome: "TRIED",
    changes: changesOf(base, p.next, op),
    before,
    after,
    delta: delta(before, after),
  };
}
