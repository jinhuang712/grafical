import { describe, expect, it } from "vitest";
import type { Wall } from "../../../src/objects/regions/wall.ts";
import { checkWalls } from "../../../src/operations/checks/walls.ts";
import { e, n, twoRows } from "../../fixtures/build.ts";

const walled = (wall: Wall) => ({
  ...twoRows(
    [n("a", "A", "service", "m"), n("b", "B", "service", "m")],
    [n("c", "C", "service", "m")],
    [e("a", "c", "call")],
  ),
  walls: [wall],
});

describe("checkWalls", () => {
  it("refuses an edge from one side to the other unless the wall allows it", () => {
    expect(checkWalls(walled({ id: "w", between: ["a"], and: ["c"] }), 1)).toEqual([
      { code: "wall-crossed", index: 1, field: "edge a-c", found: "a-c", facts: { wall: "w" } },
    ]);
    expect(checkWalls(walled({ id: "w", between: ["a"], and: ["c"], allow: ["a-c"] }), 1)).toEqual(
      [],
    );
  });

  it("refuses an id that is not there, and a node on both sides", () => {
    const unknown = walled({ id: "w", between: ["zzz"], and: ["c"], allow: ["nope"] });
    expect(checkWalls(unknown, 0).map((x) => [x.code, x.field, x.found])).toEqual([
      ["unknown-node", "wall w.between", "zzz"],
      ["unknown-node", "wall w.allow", "nope"],
    ]);
    expect(checkWalls(walled({ id: "w", between: ["a", "b"], and: ["b"] }), 0)).toEqual([
      { code: "wall-sides", index: 0, field: "wall w", found: "w", facts: { nodes: ["b"] } },
    ]);
  });
});
