import { describe, expect, it } from "vitest";
import { steerProblems } from "../../../src/operations/checks/steer.ts";
import { e, n, twoRows } from "../../fixtures/build.ts";

const nodes = [n("a", "A", "service", "m"), n("b", "B", "service", "m")];
const low = [n("c", "C", "service", "m"), n("d", "D", "service", "m")];

describe("steerProblems", () => {
  it("takes an edge along a trunk that shares its start", () => {
    const d = twoRows(nodes, low, [e("a", "c", "call"), { ...e("a", "d", "call"), with: "a-c" }]);
    expect(steerProblems(d, 0)).toEqual([]);
  });

  it("refuses a trunk with no end in common, and one that is not there", () => {
    const d = twoRows(nodes, low, [
      e("a", "c", "call"),
      { ...e("b", "d", "call"), with: "a-c" },
      { ...e("a", "d", "call"), with: "nope" },
    ]);
    expect(steerProblems(d, 0)).toEqual([
      { code: "no-trunk", index: 0, field: "with", found: "b-d", facts: { chain: ["b-d", "a-c"] } },
      {
        code: "unknown-edge",
        index: 0,
        field: "with",
        found: "nope",
        facts: { near: ["a-c", "b-d", "a-d"] },
      },
    ]);
  });
});
