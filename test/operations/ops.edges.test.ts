// Edge operations, operations applied together, and the parsing of operations.

import { describe, expect, it } from "vitest";
import type { OpError } from "../../src/core/errors.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { labelOf } from "../../src/objects/labels.ts";
import { parseOp } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { fail, applied as ok } from "../fixtures/apply.ts";
import { row } from "../fixtures/build.ts";
import { base, empty } from "./ops.shared.ts";

describe("edge --set and --remove", () => {
  it("makes an edge with its id, and changes it when the id is taken by it", () => {
    const r = ok(base, [
      { op: "edge.set", ids: ["a-c"], from: "a", to: "c" },
      { op: "edge.set", ids: ["a-c"], from: "a", to: "c", label: "again" },
      { op: "edge.set", ids: ["a-c-2"], from: "a", to: "c", type: "async" },
    ]);
    expect(r.diagram.edges.map((e) => e.id)).toEqual(["a-c", "a-c-2"]);
    expect(r.diagram.edges[0]).toMatchObject({ type: "call" });
    expect(labelOf(r.diagram, "a-c")?.text).toBe("again");
    expect(r.diagram.edges[1]).toMatchObject({ type: "async" });
    expect(fail(base, [{ op: "edge.set", ids: ["a-b"], from: "a" }])).toMatchObject([
      { code: "missing-field", field: "to" },
    ]);
  });
  it("takes any id, and refuses one another object holds", () => {
    const r = ok(base, [{ op: "edge.set", ids: ["mine"], from: "a", to: "c", label: "x" }]);
    expect(r.diagram.edges[0]).toMatchObject({ id: "mine" });
    expect(labelOf(r.diagram, "mine")?.text).toBe("x");
    expect(fail(base, [{ op: "edge.set", ids: ["top"], from: "a", to: "c" }])[0]?.code).toBe(
      "duplicate-id",
    );
  });
  it("reports unknown endpoints with suggestions, one error per end", () => {
    const e = fail(base, [{ op: "edge.set", ids: ["aa-cc"], from: "aa", to: "cc" }]);
    expect(e.map((x) => x.field)).toEqual(["from", "to"]);
    expect(e[0]?.facts?.near).toEqual(["a", "b", "c"]);
  });
  it("removes an edge, and rejects an unknown one", () => {
    const d = ok(base, [{ op: "edge.set", ids: ["a-c"], from: "a", to: "c" }]).diagram;
    const r = ok(d, [{ op: "edge.remove", ids: ["a-c"] }]);
    expect(r.diagram.edges).toEqual([]);
    expect(r.changed).toEqual(["a-c"]);
    const [e] = fail(d, [{ op: "edge.remove", ids: ["a-d"] }]);
    expect(e).toMatchObject({ code: "unknown-edge", facts: { near: ["a-c"] } });
  });
});

describe("operations applied together", () => {
  it("is atomic: an error leaves the input untouched and names the operation index", () => {
    const before = writeDiagram(base);
    const r = applyOps(base, [
      { op: "node.set", ids: ["n"], layer: "top", label: "N", last: true },
      { op: "edge.set", ids: ["n-c"], from: "n", to: "c" },
      { op: "node.move", ids: ["ghost"], layer: "top", last: true },
      { op: "node.set", ids: ["z"], layer: "top", label: "Z", last: true },
    ]);
    expect(r).toHaveProperty("errors");
    expect((r as { errors: OpError[] }).errors[0]).toMatchObject({
      index: 2,
      code: "unknown-node",
    });
    expect(writeDiagram(base)).toBe(before);
  });
  it("does not change the input diagram on success", () => {
    const before = writeDiagram(base);
    ok(base, [{ op: "node.remove", ids: ["a"] }]);
    expect(writeDiagram(base)).toBe(before);
  });
  it("lists changed ids once, in order", () => {
    const r = ok(base, [
      { op: "node.set", ids: ["a"], label: "A1" },
      { op: "node.set", ids: ["b"], label: "B1" },
      { op: "node.set", ids: ["a"], label: "A2" },
    ]);
    expect(r.changed).toEqual(["a", "b"]);
  });
  it("lets a later operation use what an earlier one made", () => {
    const r = ok(empty, [
      { op: "layer.set", ids: ["l"], label: "L" },
      { op: "node.set", ids: ["x"], layer: "l", label: "X" },
      { op: "node.remove", ids: ["x"] },
    ]);
    expect(row(r.diagram, 0)).toEqual([]);
  });
});

describe("parsing operations", () => {
  it("parses an operation", () => {
    const op = { op: "node.set", ids: ["n"], layer: "l", label: "N", type: "store" };
    expect(parseOp(op, 0)).toEqual(op);
  });
  it("reports an unknown op with the closest names", () => {
    const [e] = parseOp({ op: "node.st", ids: ["n"] }, 3) as OpError[];
    expect(e).toMatchObject({ code: "unknown-op", index: 3, found: "node.st" });
    expect(e?.facts?.likely).toContain("node.set");
  });
  it("reports bad values, missing and unknown fields", () => {
    const r = [
      { op: "diagram.set", sizing: "loose" },
      { op: "node.merge", id: "n2", nodes: ["a", "b"] },
      { op: "node.remove", ids: ["n"], extra: 1 },
      { op: "edge.set", ids: ["e"], bendAt: "0.3" },
    ].flatMap((raw, i) => parseOp(raw, i) as OpError[]);
    expect(r.map((e) => [e.index, e.code, e.field])).toEqual([
      [0, "bad-value", "sizing"],
      [1, "missing-field", "label"],
      [2, "unknown-field", "extra"],
      [3, "bad-value", "bend-at"],
    ]);
  });
  it("takes an edge id by the rule of every id, and offers the plain form of an arrow", () => {
    for (const id of ["a->b", "a-b#2"]) {
      const [e] = parseOp({ op: "edge.set", ids: [id], from: "a", to: "b" }, 0) as OpError[];
      expect(e, id).toMatchObject({ code: "bad-id", field: "id", found: id });
    }
    const [arrow] = parseOp({ op: "edge.set", ids: ["a->b"] }, 0) as OpError[];
    expect(arrow?.facts?.likely).toEqual(["a-b"]);
  });
  it("rejects coordinates", () => {
    const [e] = parseOp(
      { op: "node.set", ids: ["n"], layer: "l", label: "N", x: 10 },
      0,
    ) as OpError[];
    expect(e?.code).toBe("unknown-field");
  });
});
