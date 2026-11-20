// Operations applied for a test: the result, the diagram, or the errors that refused them.

import { expect } from "vitest";
import type { OpError } from "../../src/core/errors.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeGrafical } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";

/** The diagram the operations make and the ids they changed; a refusal fails the test. */
export function applied(d: Diagram | null, ops: Op[]) {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r;
}

/** The diagram the operations make; a refusal fails the test. */
export function ok(d: Diagram | null, ops: Op[]): Diagram {
  return applied(d, ops).diagram;
}

/** The errors that refuse the operations; being allowed fails the test. */
export function fail(d: Diagram | null, ops: Op[]): OpError[] {
  const r = applyOps(d, ops);
  if (!("errors" in r)) throw new Error("expected errors");
  return r.errors;
}

/** The diagram the operations make, as operations a test writes as plain objects; a refusal fails the test. */
export const go = (d: Diagram | null, ...ops: object[]): Diagram => ok(d, ops as Op[]);

/** The errors that refuse the operations, written as plain objects; none when they are allowed. */
export const refused = (d: Diagram, ...ops: object[]) => {
  const r = applyOps(d, ops as Op[]);
  return "errors" in r ? r.errors : [];
};

/**
 * Checks that the commands `diffDiagrams` gives for each way between `base` and `full` (from nothing,
 * forward and back) build the file of the diagram they lead to.
 */
export function expectDiffsReplay(base: Diagram, full: Diagram): void {
  for (const [before, after] of [
    [null, full],
    [base, full],
    [full, base],
  ] as const) {
    let d: Diagram | null = before;
    for (const op of diffDiagrams(before, after)) d = go(d, op);
    expect(writeGrafical(d as Diagram)).toBe(writeGrafical(after));
  }
}
