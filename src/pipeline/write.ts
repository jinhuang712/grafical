// A write carried to its end (DECISIONS.md, "An answer says what happened, and a write reports only what it
// changed"): what src/pipeline/pipeline.ts planned is written, or only measured with --try, and handed back as plain
// data for the command line to answer with.

import { delta, drawing } from "../check/drawing.ts";
import type { Counts } from "../check/drawn.ts";
import { warningsOf } from "../check/warnings.ts";
import type { Warning } from "../core/errors.ts";
import { layout } from "../layout/index.ts";
import type { Diagram } from "../objects/diagram.ts";
import { writeDiagram } from "../objects/io.ts";
import type { Op } from "../operations/ops.ts";
import type { Disk } from "./disk.ts";
import { isReport, plan, type Report, type WriteMode } from "./pipeline.ts";
import type { Origin } from "./source.ts";

/**
 * What a write did: nothing, when the file would stay byte for byte as it is, or the file written, with the diagram
 * before and after it and the warnings of each.
 */
export type Written =
  | { outcome: "UNCHANGED" }
  | {
      outcome: "WRITTEN";
      base: Diagram | null;
      next: Diagram;
      before: Warning[];
      after: Warning[];
    };

/** What a write would do, with nothing written: the diagram before and after it, and the counts of each drawing. */
export interface Tried {
  base: Diagram;
  next: Diagram;
  before: Counts;
  after: Counts;
  delta: Record<string, number>;
}

/**
 * Applies an operation to the file's diagram and writes it, or refuses and writes nothing. A file it would leave byte
 * for byte as it is stays unwritten.
 */
export async function write(
  disk: Disk,
  file: string,
  op: Op,
  origin: Origin,
  mode: WriteMode = "change",
): Promise<Report | Written> {
  const p = await plan(disk, file, op, mode, origin);
  if (isReport(p)) return p;
  const text = writeDiagram(p.next);
  if (p.base !== null && disk.readText(file) === text) return { outcome: "UNCHANGED" };
  disk.write(file, text);
  const after = warningsOf(drawing(p.next, p.scene), p.next);
  // The file's own warnings, which the diagram before the write is laid out for.
  const before = p.base === null ? [] : warningsOf(drawing(p.base, layout(p.base, p.m)), p.base);
  return { outcome: "WRITTEN", base: p.base, next: p.next, before, after };
}

/** Measures what an operation would do to the file's drawing, writing nothing, or what it would be refused for. */
export async function tryOp(
  disk: Disk,
  file: string,
  op: Op,
  origin: Origin,
): Promise<Report | Tried> {
  const p = await plan(disk, file, op, "change", origin);
  if (isReport(p)) return p;
  const base = p.base as Diagram;
  const before = drawing(base, layout(base, p.m)).counts;
  const after = drawing(p.next, p.scene).counts;
  return { base, next: p.next, before, after, delta: delta(before, after) };
}
