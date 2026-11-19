// What the tests of one subject share, split from one long file.

import type { OpError } from "../../src/errors.ts";
import { applyOps, type Diagram, type Op } from "../../src/model/index.ts";

export const empty: Diagram = { grafical: 1, title: "T", layers: [], edges: [] };

export function ok(d: Diagram | null, ops: Op[]) {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r;
}
export function fail(d: Diagram | null, ops: Op[]): OpError[] {
  const r = applyOps(d, ops);
  if (!("errors" in r)) throw new Error("expected errors");
  return r.errors;
}

export const base: Diagram = ok(empty, [
  { op: "layer.set", ids: ["top"], label: "Top" },
  { op: "layer.set", ids: ["bottom"], label: "Bottom" },
  { op: "node.set", ids: ["a"], layer: "top", label: "A", last: true },
  { op: "node.set", ids: ["b"], layer: "top", label: "B", last: true },
  { op: "node.set", ids: ["c"], layer: "bottom", label: "C", type: "store" },
]).diagram;
