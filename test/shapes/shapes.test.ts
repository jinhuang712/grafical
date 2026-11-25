import { describe, expect, it } from "vitest";
import { shapeOfKind } from "../../src/objects/type.ts";
import { DIAMOND } from "../../src/shapes/diamond.ts";
import { portInset, portReach } from "../../src/shapes/index.ts";

describe('node shapes (specs/decisions, "Every layered diagram type")', () => {
  const r = { x: 0, y: 0, w: 184, h: 80 };

  it("lays a decision out in a larger box than a plain node", () => {
    expect(shapeOfKind("decision").box("m")).toEqual(DIAMOND.m);
    expect(shapeOfKind("decision").box("m").w).toBeGreaterThan(shapeOfKind("service").box("m").w);
  });

  it("narrows a diamond's lines as its text block grows, and never a box's", () => {
    expect(shapeOfKind("decision").lineRoom(184, 80, 17)).toBeGreaterThan(
      shapeOfKind("decision").lineRoom(184, 80, 34),
    );
    expect(shapeOfKind("service").lineRoom(136, 56, 17)).toBe(
      shapeOfKind("service").lineRoom(136, 56, 34),
    );
  });

  it("keeps a decision's text inside the diamond, not merely inside its box", () => {
    expect(shapeOfKind("decision").textInside(r, { x: 52, y: 32, w: 80, h: 16 })).toBe(true);
    expect(shapeOfKind("decision").textInside(r, { x: 10, y: 6, w: 40, h: 16 })).toBe(false);
    expect(shapeOfKind("service").textInside(r, { x: 10, y: 6, w: 40, h: 16 })).toBe(true);
  });

  it("gives a choice one small diamond whatever the step, with its ports at its centre", () => {
    expect(shapeOfKind("choice").box("l")).toEqual({ w: 28, h: 28 });
    expect(shapeOfKind("choice").box("s")).toEqual({ w: 28, h: 28 });
    expect(shapeOfKind("choice").dot).toBe(true);
  });

  it("gives a start and an end one small size, whatever the step", () => {
    expect(shapeOfKind("initial").box("l")).toEqual({ w: 24, h: 24 });
    expect(shapeOfKind("final").box("s")).toEqual({ w: 24, h: 24 });
    // A dot's single port sits at its centre; its several ports may spread over it.
    expect(portInset(24)).toBe(12);
    expect(portReach(24)).toBe(0);
    expect(portInset(136)).toBe(portReach(136));
  });

  it("moves an edge's end onto a dot's round outline", () => {
    const dot = { x: 0, y: 0, w: 24, h: 24 };
    expect(shapeOfKind("final").meet(dot, { x: 12, y: 0 }, { x: 12, y: -30 })).toEqual({
      x: 12,
      y: 0,
    });
    const off = shapeOfKind("final").meet(dot, { x: 4, y: 0 }, { x: 4, y: -30 });
    expect(off.y).toBeCloseTo(12 - Math.sqrt(144 - 64), 6);
  });

  it("moves an edge's end from the box onto the diamond's slanted side", () => {
    // Straight down into the top tip: the box and the diamond meet there.
    expect(shapeOfKind("decision").meet(r, { x: 92, y: 0 }, { x: 92, y: -40 })).toEqual({
      x: 92,
      y: 0,
    });
    // Halfway out from the middle, the outline is a quarter of the height in.
    expect(shapeOfKind("decision").meet(r, { x: 46, y: 0 }, { x: 46, y: -40 })).toEqual({
      x: 46,
      y: 20,
    });
    // Into the right tip from the side.
    expect(shapeOfKind("decision").meet(r, { x: 184, y: 40 }, { x: 240, y: 40 })).toEqual({
      x: 184,
      y: 40,
    });
    expect(shapeOfKind("service").meet(r, { x: 46, y: 0 }, { x: 46, y: -40 })).toEqual({
      x: 46,
      y: 0,
    });
  });
});
