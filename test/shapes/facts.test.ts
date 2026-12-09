import { describe, expect, it } from "vitest";
import { SHAPES, type Shape } from "../../src/shapes/index.ts";

/** What each shape states of itself: a slot for a mark left of its text, and one size with no label drawn. */
const FACTS: Record<Shape, { leftSlot: boolean; dot: boolean }> = {
  box: { leftSlot: true, dot: false },
  pill: { leftSlot: true, dot: false },
  cylinder: { leftSlot: true, dot: false },
  pipe: { leftSlot: true, dot: false },
  document: { leftSlot: true, dot: false },
  parallelogram: { leftSlot: true, dot: false },
  hexagon: { leftSlot: true, dot: false },
  circle: { leftSlot: false, dot: false },
  diamond: { leftSlot: false, dot: false },
  "small-diamond": { leftSlot: false, dot: true },
  dot: { leftSlot: false, dot: true },
  ring: { leftSlot: false, dot: true },
};

describe("the facts a shape states of itself", () => {
  it("says for each shape whether it has a left slot and whether it is a dot", () => {
    const said = Object.fromEntries(
      Object.entries(SHAPES).map(([name, s]) => [name, { leftSlot: s.leftSlot, dot: s.dot }]),
    );
    expect(said).toEqual(FACTS);
  });
});
