import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/diagram.ts";
import { slotMark } from "../../src/objects/mark.ts";
import { markAt, marksByNode, marksOf, putMark, takeMark } from "../../src/objects/marks.ts";
import { layered } from "../fixtures/build.ts";

/** A layer of three nodes, two with marks, and a node placed by steps with one. */
function sample(): Diagram {
  return {
    grafical: 1,
    title: "T",
    ...layered(
      [
        {
          id: "top",
          nodes: [
            { id: "a", label: "A", kind: "service" },
            { id: "b", label: "B", kind: "service" },
            { id: "c", label: "C", kind: "service" },
          ],
        },
      ],
      [{ id: "s", label: "S", kind: "service", from: "a", right: 1 }],
    ),
    marks: [
      slotMark("a", "top-left", "!"),
      slotMark("a", "left", "🔥"),
      slotMark("c", "bottom-right", { text: "v2", bg: "#d1242f" }),
      slotMark("s", "top-right", "?"),
    ],
    edges: [],
  };
}

describe("the questions of a mark", () => {
  it("gives a node's marks by their slots, and nothing for a node with none or an unknown id", () => {
    const d = sample();
    expect(marksOf(d, "a")).toEqual({ "top-left": "!", left: "🔥" });
    expect(marksOf(d, "s")).toEqual({ "top-right": "?" });
    expect(marksOf(d, "b")).toBeUndefined();
    expect(marksOf(d, "zz")).toBeUndefined();
  });

  it("gives the mark in one slot, and nothing for an empty slot", () => {
    const d = sample();
    expect(markAt(d, "c", "bottom-right")).toEqual({ text: "v2", bg: "#d1242f" });
    expect(markAt(d, "a", "bottom-right")).toBeUndefined();
    expect(markAt(d, "b", "left")).toBeUndefined();
  });

  it("gives every node's marks by its id, layers first and then the nodes placed by steps", () => {
    expect([...marksByNode(sample()).keys()]).toEqual(["a", "c", "s"]);
  });
});

describe("the changes of a mark", () => {
  it("puts a mark in a slot, over the one it held, and keeps the node's other marks", () => {
    const d = sample();
    putMark(d, "a", "top-left", "x");
    putMark(d, "b", "left", "y");
    expect(marksOf(d, "a")).toEqual({ "top-left": "x", left: "🔥" });
    expect(marksOf(d, "b")).toEqual({ left: "y" });
  });

  it("takes a mark out of its slot, and the node's marks once none is left", () => {
    const d = sample();
    takeMark(d, "a", "left");
    takeMark(d, "s", "top-right");
    takeMark(d, "b", "left");
    expect(marksOf(d, "a")).toEqual({ "top-left": "!" });
    expect(marksOf(d, "s")).toBeUndefined();
    expect([...marksByNode(d).keys()]).toEqual(["a", "c"]);
  });
});
