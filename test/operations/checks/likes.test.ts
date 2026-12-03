import { describe, expect, it } from "vitest";
import { likeProblems } from "../../../src/operations/checks/likes.ts";
import { e, n, twoRows } from "../../fixtures/build.ts";

describe("likeProblems", () => {
  it("takes an object that follows one of its own sort", () => {
    const d = twoRows(
      [{ ...n("a", "A", "service", "m"), like: "b" }, n("b", "B", "service", "m")],
      [],
      [],
    );
    expect(likeProblems(d, 0)).toEqual([]);
  });

  it("refuses a circle, and a name nothing of the sort holds", () => {
    const d = twoRows(
      [
        { ...n("a", "A", "service", "m"), like: "b" },
        { ...n("b", "B", "service", "m"), like: "a" },
        { ...n("c", "C", "service", "m"), like: "nope" },
      ],
      [],
      [{ ...e("a", "b", "call"), like: "c" }],
    );
    expect(likeProblems(d, 2)).toEqual([
      {
        code: "like-cycle",
        index: 2,
        field: "like",
        found: "a",
        facts: { chain: ["a", "b", "a"] },
      },
      {
        code: "like-cycle",
        index: 2,
        field: "like",
        found: "b",
        facts: { chain: ["b", "a", "b"] },
      },
      {
        code: "unknown-node",
        index: 2,
        field: "like",
        found: "nope",
        facts: { near: ["a", "b", "c"] },
      },
      { code: "unknown-edge", index: 2, field: "like", found: "c", facts: { near: ["a-b"] } },
    ]);
  });
});
