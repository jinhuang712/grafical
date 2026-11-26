import { describe, expect, it } from "vitest";
import type { Diagram } from "../../../src/objects/diagram.ts";
import type { Edge } from "../../../src/objects/edges/edge.ts";
import { checkEnds } from "../../../src/operations/checks/ends.ts";
import { e, labels, layered, n } from "../../fixtures/build.ts";

/** Three layers: a and b in group g on top, an empty layer in the middle, c below. */
const ends = (...edges: Edge[]): Diagram => ({
  format: 1,
  title: "T",
  ...layered([
    {
      id: "top",
      nodes: [
        n("a", "A", "service", "m", { group: "g" }),
        n("b", "B", "service", "m", { group: "g" }),
      ],
    },
    { id: "mid", nodes: [] },
    { id: "low", nodes: [n("c", "C", "service", "m")] },
  ]),
  labels: labels({ top: "Top", mid: "Mid", low: "Low", g: "G", none: "None" }),
  groups: [{ id: "g" }, { id: "none" }],
  edges,
});

describe("checkEnds", () => {
  it("takes an edge between nodes, and one from a node to a group beside it", () => {
    expect(checkEnds(ends(e("a", "b", "call"), e("c", "g", "call")), 0)).toEqual([]);
  });

  it("refuses an end that is not there, and a group that holds no node", () => {
    const errors = checkEnds(ends(e("a", "zzz", "call"), e("c", "none", "call")), 4);
    expect(errors.map((x) => [x.code, x.index, x.field, x.found])).toEqual([
      ["unknown-node", 4, "edge a-zzz.to", "zzz"],
      ["empty-container", 4, "edge c-none.to", "none"],
    ]);
    expect(errors[1]?.facts).toEqual({ is: "group", count: 0, min: 1, edge: "c-none" });
  });

  it("refuses an end inside the other, and an edge that passes a bar", () => {
    const bar = ends(e("a", "g", "call"), e("a", "c", "call"), e("b", "mid", "call"));
    expect(checkEnds(bar, 0).map((x) => [x.code, x.field, x.facts])).toEqual([
      ["edge-inside", "edge a-g", { ends: ["a", "g"], nodes: ["a"] }],
      ["bar-crossed", "edge a-c", { ends: ["a", "c"], layer: "mid" }],
    ]);
    const passing = ends({ ...e("a", "c", "call"), pass: true }, e("b", "mid", "call"));
    expect(checkEnds(passing, 0)).toEqual([]);
  });
});
