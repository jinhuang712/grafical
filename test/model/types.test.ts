// A type of the diagram's own is a sort of one kind of object (specs/decisions, "A type holds attributes", "A type
// may choose its shape"): it keeps the sort it was made for, and only a node's type chooses a shape.

import { describe, expect, it } from "vitest";
import { writeGrafical } from "../../src/model/grafical-format.ts";
import { applyOps, type Diagram, type Op, readDiagram } from "../../src/model/index.ts";

const go = (d: Diagram | null, ...ops: object[]) => {
  const r = applyOps(d, ops as Op[]);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
};
const refused = (d: Diagram, ...ops: object[]) => {
  const r = applyOps(d, ops as Op[]);
  return "errors" in r ? r.errors : [];
};

// A node of the type db above a node it sends an event of the type ev to.
const BASE = go(
  null,
  { op: "diagram.set", title: "t" },
  { op: "layer.set", ids: ["top", "bot"] },
  { op: "type.set", ids: ["db"], base: "store" },
  { op: "type.set", ids: ["ev"], base: "async" },
  { op: "node.set", ids: ["a"], layer: "top", label: "A", type: "db" },
  { op: "node.set", ids: ["b"], layer: "bot", label: "B" },
  { op: "edge.set", ids: ["a-b"], from: "a", to: "b", type: "ev" },
);

describe("a type of one's own", () => {
  it("keeps the sort of object it was made for", () => {
    const toEdge = refused(BASE, { op: "type.set", ids: ["db"], base: "async" });
    expect(toEdge[0]).toMatchObject({ code: "unknown-type", field: "base", found: "async" });
    const toNode = refused(BASE, { op: "type.set", ids: ["ev"], base: "store" });
    expect(toNode[0]).toMatchObject({ code: "unknown-type", field: "base", found: "store" });
    // A base of its own sort is fine.
    const d = go(BASE, { op: "type.set", ids: ["db"], base: "queue" });
    expect(d.layers[0]?.nodes[0]?.kind).toBe("queue");
  });

  it("chooses a shape only for a node", () => {
    expect(refused(BASE, { op: "type.set", ids: ["ev"], shape: "pill" })[0]).toMatchObject({
      code: "unknown-field",
      field: "shape",
    });
    expect(
      refused(BASE, { op: "type.set", ids: ["ev2"], base: "call", shape: "pill" }),
    ).toHaveLength(1);
    const d = go(BASE, { op: "type.set", ids: ["db"], shape: "pill" });
    expect(d.layers[0]?.nodes[0]?.kind).toBe("actor");
  });

  it("leaves a file that reads back as it was written", () => {
    const d = go(BASE, { op: "type.set", ids: ["db"], base: "queue" });
    const again = readDiagram(writeGrafical(d));
    expect(Array.isArray(again)).toBe(false);
  });
});
