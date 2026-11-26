import type { Diagram } from "../../src/objects/index.ts";
import { orderIn } from "../../src/objects/places.ts";
import type { OpOf } from "../../src/operations/ops.ts";
import { applied as ok } from "../fixtures/apply.ts";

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
export const order = (d: Diagram, layer = "top") => {
  const l = d.layers.find((x) => x.id === layer);
  return l === undefined ? undefined : orderIn(d, l);
};
