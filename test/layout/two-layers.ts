// A diagram of two layers, a and b, built by operations: what the tests of an edge's label and sides share.

import type { Diagram } from "../../src/objects/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";

/** The operation that sets node `id` in `layer`, labelled by its id, with the fields in `more`. */
export const node = (id: string, layer: string, more: object = {}): Op =>
  ({ op: "node.set", ids: [id], layer, label: id, ...more }) as Op;

/** The diagram the operations make after the title and the two layers, a and b. */
export function build(ops: Op[]): Diagram {
  const r = applyOps(null, [
    { op: "diagram.set", title: "t" },
    { op: "layer.set", ids: ["a"] },
    { op: "layer.set", ids: ["b"] },
    ...ops,
  ] as Op[]);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}
