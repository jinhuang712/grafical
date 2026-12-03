// A text in a cell is no node (specs/decisions, "A text is the picture's own words, and a note is words about one
// object"): an edge that ends at a layer or a lane never stands in by one, and a text between two members keeps no
// edge from being drawn.

import { describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import { layout } from "../../src/layout/index.ts";
import { land } from "../../src/layout/stages/land.ts";
import { measure, sides } from "../../src/layout/stages/measure.ts";
import type { Diagram } from "../../src/objects/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { base, m, ok, text } from "./texts.shared.ts";

/** The node edge `id` is routed to at its end, before placement and after it. */
function standIns(d: Diagram, id: string): string[] {
  const landed = land(d);
  const refined = sides(measure({ landed, m, withText: true })).refined;
  return [landed.ends.edges, refined].map((es) => es.find((e) => e.id === id)?.to as string);
}

describe("an edge that ends where a text sits in a cell", () => {
  it("to a layer stands in by a node of the layer, never by its text", () => {
    const d = ok(base, [
      text({ layer: "app", after: "cart" }),
      { op: "edge.set", ids: ["x-app"], from: "mobile", to: "app" },
    ]);
    for (const to of standIns(d, "x-app")) expect(["cart", "pay"]).toContain(to);
  });

  it("to a lane stands in by a node of the lane, never by its text", () => {
    const d = ok(base, [
      { op: "lane.set", ids: ["team"], label: "Team" },
      { op: "layer.set", ids: ["app"], lane: "team" },
      text({ layer: "app", after: "cart" }),
      { op: "edge.set", ids: ["x-team"], from: "mobile", to: "team" },
    ] as Op[]);
    for (const to of standIns(d, "x-team")) expect(["cart", "pay"]).toContain(to);
  });

  it("to a lane beside it is drawn when a text stands between", () => {
    const d = ok(base, [
      { op: "lane.set", ids: ["q"], label: "Q" },
      { op: "node.set", ids: ["pay"], lane: "q" },
      text({ layer: "app", after: "cart" }),
      { op: "edge.set", ids: ["cart-q"], from: "cart", to: "q" },
    ] as Op[]);
    const s = layout(d, m);
    expect(s.edges.map((e) => e.id)).toContain("cart-q");
    expect(check(d, s, m)).toEqual([]);
  });
});
