// What the tests of one subject share, split from one long file.

import type { OpError } from "../../src/errors.ts";
import { applyOps, type Diagram, type Op } from "../../src/model/index.ts";
import type { OpOf } from "../../src/model/ops.ts";

export function ok(d: Diagram | null, ops: Op[]) {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r;
}
export function fail(d: Diagram, ops: Op[]): OpError[] {
  const r = applyOps(d, ops);
  if (!("errors" in r)) throw new Error("expected errors");
  return r.errors;
}

/** Three layers of two nodes, one edge each way down. */
export const base = ok(null, [
  { op: "diagram.set", title: "Texts" },
  { op: "layer.set", ids: ["top", "mid", "low"] },
  { op: "node.set", ids: ["a"], label: "A", layer: "top" },
  { op: "node.set", ids: ["b"], label: "B", layer: "top", last: true },
  { op: "node.set", ids: ["c"], label: "C", layer: "mid" },
  { op: "node.set", ids: ["d"], label: "D", layer: "low" },
  { op: "edge.set", ids: ["a-c"], from: "a", to: "c" },
  { op: "edge.set", ids: ["c-d"], from: "c", to: "d" },
]).diagram;

export const words = "All times are UTC. Retries were off during the outage.";
export const utc: OpOf<"text.set"> = {
  op: "text.set",
  ids: ["utc"],
  text: words,
  layer: "top",
  after: "a",
};
export const order = (d: Diagram, layer = "top") => d.layers.find((l) => l.id === layer)?.order;
