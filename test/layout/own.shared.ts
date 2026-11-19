// What the tests of one subject share, split from one long file.

import { layout } from "../../src/layout/index.ts";
import { applyOps, type Diagram, type Op } from "../../src/model/index.ts";
import { createMeasurer } from "../../src/text/index.ts";

export const m = await createMeasurer();

export const go = (d: Diagram | null, ...ops: object[]) => {
  const r = applyOps(d, ops as Op[]);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
};
export const refused = (d: Diagram, ...ops: object[]) => {
  const r = applyOps(d, ops as Op[]);
  return "errors" in r ? r.errors : [];
};

export const BASE = go(
  null,
  { op: "diagram.set", title: "t" },
  { op: "layer.set", ids: ["a"] },
  { op: "layer.set", ids: ["b"] },
  { op: "node.set", ids: ["x"], layer: "a", label: "x" },
  { op: "node.set", ids: ["w"], layer: "a", label: "w", after: "x" },
  { op: "node.set", ids: ["y"], layer: "b", label: "y" },
  { op: "edge.set", ids: ["x-y"], from: "x", to: "y", label: "reads" },
  { op: "group.set", ids: ["g"], label: "G" },
  { op: "node.set", ids: ["y"], group: "g" },
  { op: "style.set", ids: ["blue"], fill: "#0000ff", color: "#0000ff", marginLeft: "40" },
);

export const scene = (d: Diagram) => layout(d, m);
export const node = (d: Diagram, id: string) => {
  const n = scene(d).nodes.find((x) => x.id === id);
  if (n === undefined) throw new Error(`no node ${id}`);
  return n;
};
