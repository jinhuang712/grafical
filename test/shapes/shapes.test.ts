import { describe, expect, it } from "vitest";
import { DIAMOND } from "../../src/shapes/diamond.ts";
import { portInset, portReach } from "../../src/shapes/index.ts";
import { shapeOf as drawnShape } from "../../src/theme/paint.ts";
import { PAINT } from "../../src/theme/themes.ts";

/** The shape a type of node draws in the default theme. */
const shapeOf = (kind: string) => drawnShape(PAINT, undefined, kind);

describe('node shapes (DECISIONS.md, "Every layered diagram type")', () => {
  const r = { x: 0, y: 0, w: 184, h: 80 };

  it("lays a decision out in a larger box than a plain node", () => {
    expect(shapeOf("decision").box("m")).toEqual(DIAMOND.m);
    expect(shapeOf("decision").box("m").w).toBeGreaterThan(shapeOf("service").box("m").w);
  });

  it("narrows a diamond's lines as its text block grows, and never a box's", () => {
    expect(shapeOf("decision").lineRoom(184, 80, 17)).toBeGreaterThan(
      shapeOf("decision").lineRoom(184, 80, 34),
    );
    expect(shapeOf("service").lineRoom(136, 56, 17)).toBe(shapeOf("service").lineRoom(136, 56, 34));
  });

  it("keeps a decision's text inside the diamond, not merely inside its box", () => {
    expect(shapeOf("decision").textInside(r, { x: 52, y: 32, w: 80, h: 16 })).toBe(true);
    expect(shapeOf("decision").textInside(r, { x: 10, y: 6, w: 40, h: 16 })).toBe(false);
    expect(shapeOf("service").textInside(r, { x: 10, y: 6, w: 40, h: 16 })).toBe(true);
  });

  it("gives a choice one small diamond whatever the step, with its ports at its centre", () => {
    expect(shapeOf("choice").box("l")).toEqual({ w: 28, h: 28 });
    expect(shapeOf("choice").box("s")).toEqual({ w: 28, h: 28 });
    expect(shapeOf("choice").dot).toBe(true);
  });

  it("gives a start and an end one small size, whatever the step", () => {
    expect(shapeOf("initial").box("l")).toEqual({ w: 24, h: 24 });
    expect(shapeOf("final").box("s")).toEqual({ w: 24, h: 24 });
    // A dot's single port sits at its centre; its several ports may spread over it.
    expect(portInset(24)).toBe(12);
    expect(portReach(24)).toBe(0);
    expect(portInset(136)).toBe(portReach(136));
  });

  it("moves an edge's end onto a dot's round outline", () => {
    const dot = { x: 0, y: 0, w: 24, h: 24 };
    expect(shapeOf("final").meet(dot, { x: 12, y: 0 }, { x: 12, y: -30 })).toEqual({
      x: 12,
      y: 0,
    });
    const off = shapeOf("final").meet(dot, { x: 4, y: 0 }, { x: 4, y: -30 });
    expect(off.y).toBeCloseTo(12 - Math.sqrt(144 - 64), 6);
  });

  it("moves an edge's end from the box onto the diamond's slanted side", () => {
    // Straight down into the top tip: the box and the diamond meet there.
    expect(shapeOf("decision").meet(r, { x: 92, y: 0 }, { x: 92, y: -40 })).toEqual({
      x: 92,
      y: 0,
    });
    // Halfway out from the middle, the outline is a quarter of the height in.
    expect(shapeOf("decision").meet(r, { x: 46, y: 0 }, { x: 46, y: -40 })).toEqual({
      x: 46,
      y: 20,
    });
    // Into the right tip from the side.
    expect(shapeOf("decision").meet(r, { x: 184, y: 40 }, { x: 240, y: 40 })).toEqual({
      x: 184,
      y: 40,
    });
    expect(shapeOf("service").meet(r, { x: 46, y: 0 }, { x: 46, y: -40 })).toEqual({
      x: 46,
      y: 0,
    });
  });
});

describe('the shapes past the box (DECISIONS.md, "A type sets a shape and a dash, and one object cannot change them")', () => {
  const r = { x: 0, y: 0, w: 136, h: 56 };

  it("draws each new type in its shape", () => {
    expect(["queue", "document", "io", "preparation", "event"].map((t) => shapeOf(t).name)).toEqual(
      ["pipe", "document", "parallelogram", "hexagon", "circle"],
    );
  });

  it("meets an edge from beside where a leaning or a round side lies at its height", () => {
    // A parallelogram leans right: at its top its left side is 14 px in, at its foot its right side.
    expect(shapeOf("io").meet(r, { x: 0, y: 0 }, { x: -40, y: 0 })).toEqual({ x: 14, y: 0 });
    expect(shapeOf("io").meet(r, { x: 136, y: 56 }, { x: 180, y: 56 })).toEqual({ x: 122, y: 56 });
    expect(shapeOf("io").meet(r, { x: 0, y: 28 }, { x: -40, y: 28 })).toEqual({ x: 7, y: 28 });
    // A hexagon's tips reach the box at the middle, and a pipe's ends too.
    expect(shapeOf("preparation").meet(r, { x: 136, y: 28 }, { x: 180, y: 28 })).toEqual({
      x: 136,
      y: 28,
    });
    expect(shapeOf("queue").meet(r, { x: 0, y: 28 }, { x: -40, y: 28 })).toEqual({ x: 0, y: 28 });
    // From above, each meets its flat top, and near a corner the side that leans or curves there.
    expect(shapeOf("io").meet(r, { x: 30, y: 0 }, { x: 30, y: -40 })).toEqual({ x: 30, y: 0 });
    expect(shapeOf("io").meet(r, { x: 7, y: 0 }, { x: 7, y: -40 })).toEqual({ x: 7, y: 28 });
    expect(shapeOf("io").meet(r, { x: 7, y: 56 }, { x: 7, y: 90 })).toEqual({ x: 7, y: 56 });
    expect(shapeOf("preparation").meet(r, { x: 129, y: 56 }, { x: 129, y: 90 })).toEqual({
      x: 129,
      y: 42,
    });
    expect(shapeOf("queue").meet(r, { x: 4, y: 0 }, { x: 4, y: -40 }).y).toBeCloseTo(
      28 - 28 * Math.sqrt(1 - (2 / 6) ** 2),
      6,
    );
    expect(shapeOf("queue").meet(r, { x: 6, y: 0 }, { x: 6, y: -40 })).toEqual({ x: 6, y: 0 });
  });

  it("meets an edge from below on a document's wave, low on the left and high on the right", () => {
    const at = (x: number) => shapeOf("document").meet(r, { x, y: 56 }, { x, y: 90 }).y;
    expect(at(68)).toBeCloseTo(51, 6);
    expect(at(30)).toBeGreaterThan(51);
    expect(at(106)).toBeLessThan(51);
    // From above it meets the top of the sheet.
    expect(shapeOf("document").meet(r, { x: 68, y: 0 }, { x: 68, y: -40 })).toEqual({
      x: 68,
      y: 0,
    });
  });

  it("keeps a circle's text inside the circle, and narrows its lines as the block grows", () => {
    const c = { x: 0, y: 0, w: 88, h: 88 };
    expect(shapeOf("event").box("m")).toEqual({ w: 88, h: 88 });
    expect(shapeOf("event").lineRoom(88, 88, 17)).toBeGreaterThan(
      shapeOf("event").lineRoom(88, 88, 34),
    );
    expect(shapeOf("event").textInside(c, { x: 14, y: 36, w: 60, h: 16 })).toBe(true);
    expect(shapeOf("event").textInside(c, { x: 4, y: 4, w: 30, h: 16 })).toBe(false);
  });

  it("puts a corner mark on the outline's corner, not the box's", () => {
    expect(shapeOf("io").corner(r, "top-left")).toEqual({ x: 14, y: 0 });
    expect(shapeOf("io").corner(r, "top-right")).toEqual({ x: 136, y: 0 });
    expect(shapeOf("preparation").corner(r, "bottom-right")).toEqual({ x: 122, y: 56 });
    expect(shapeOf("document").corner(r, "bottom-left")).toEqual({ x: 0, y: 51 });
    expect(shapeOf("event").corner({ x: 0, y: 0, w: 88, h: 88 }, "top-left").x).toBeCloseTo(
      44 - 44 * Math.SQRT1_2,
      6,
    );
    expect(shapeOf("service").corner(r, "bottom-right")).toEqual({ x: 136, y: 56 });
  });
});
