import type { Diagram } from "../../src/objects/index.ts";
import { applied as ok } from "../fixtures/apply.ts";

export const empty: Diagram = { grafical: 1, title: "T", layers: [], edges: [] };

export const base: Diagram = ok(empty, [
  { op: "layer.set", ids: ["top"], label: "Top" },
  { op: "layer.set", ids: ["bottom"], label: "Bottom" },
  { op: "node.set", ids: ["a"], layer: "top", label: "A", last: true },
  { op: "node.set", ids: ["b"], layer: "top", label: "B", last: true },
  { op: "node.set", ids: ["c"], layer: "bottom", label: "C", type: "store" },
]).diagram;
