// Operations applied for a test: the result, the diagram, or the errors that refused them.

import type { OpError } from "../../src/errors.ts";
import { applyOps, type Diagram, type Op } from "../../src/model/index.ts";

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
