import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/diagram.ts";
import { markAt, marksByNode, marksOf, putMark, takeMark } from "../../src/objects/marks.ts";
import { slotMark } from "../../src/objects/nodes/mark.ts";
import { layered } from "../fixtures/build.ts";

/** A layer of three nodes, two with marks. */
function sample(): Diagram {
  return {
    format: 1,
    title: "T",
    ...layered([
      {
        id: "top",
        nodes: [
          { id: "a", text: "A", type: "service" },
          { id: "b", text: "B", type: "service" },
          { id: "c", text: "C", type: "service" },
        ],
      },
    ]),
    marks: [
      slotMark("a", "top-left", "!"),
      slotMark("a", "left", "🔥"),
      slotMark("c", "bottom-right", { text: "v2", bg: "#d1242f" }),
    ],
    edges: [],
  };
}

describe("the questions of a mark", () => {
  it("gives a node's marks by their slots, and nothing for a node with none or an unknown id", () => {
    const d = sample();
    expect(marksOf(d, "a")).toEqual({ "top-left": "!", left: "🔥" });
    expect(marksOf(d, "b")).toBeUndefined();
    expect(marksOf(d, "zz")).toBeUndefined();
  });

  it("gives the mark in one slot, and nothing for an empty slot", () => {
    const d = sample();
    expect(markAt(d, "c", "bottom-right")).toEqual({ text: "v2", bg: "#d1242f" });
    expect(markAt(d, "a", "bottom-right")).toBeUndefined();
    expect(markAt(d, "b", "left")).toBeUndefined();
  });

  it("gives every node's marks by its id, in layer order", () => {
    expect([...marksByNode(sample()).keys()]).toEqual(["a", "c"]);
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
    takeMark(d, "c", "bottom-right");
    takeMark(d, "b", "left");
    expect(marksOf(d, "a")).toEqual({ "top-left": "!" });
    expect(marksOf(d, "c")).toBeUndefined();
    expect([...marksByNode(d).keys()]).toEqual(["a"]);
  });
});
