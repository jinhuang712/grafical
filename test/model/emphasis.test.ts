// Emphasis is a built-in style that any node may mark (specs/decisions, "Built-in styles name colors by hue, and
// each stylesheet draws them its own way"): every built-in stylesheet holds it, any number of nodes mark it, and a node holds no flag of its own.

import { beforeAll, describe, expect, it } from "vitest";
import { layout } from "../../src/layout/index.ts";
import { applyOps, type Diagram, type Op, readDiagram } from "../../src/model/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import type { Measurer } from "../../src/text/types.ts";
import { THEMES } from "../../src/theme/themes.ts";

let m: Measurer;
beforeAll(async () => {
  m = await createMeasurer();
});

const go = (...ops: object[]): Diagram => {
  const r = applyOps(null, ops as Op[]);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
};

describe("emphasis", () => {
  it("is a style of every built-in stylesheet, with a fill, a border and a border width", () => {
    for (const [name, theme] of Object.entries(THEMES)) {
      const st = theme.styles.find((s) => s.id === "emphasis");
      expect(st, name).toBeDefined();
      expect(st?.fill, name).toMatch(/^#/);
      expect(st?.border, name).toMatch(/^#/);
      expect(st?.borderWidth, name).toBeGreaterThan(0);
    }
  });

  it("may be marked by any number of nodes, each drawn in its look", () => {
    const d = go(
      { op: "diagram.set", title: "t" },
      { op: "layer.set", ids: ["l"] },
      { op: "node.set", ids: ["a"], layer: "l", label: "A" },
      { op: "node.set", ids: ["b"], layer: "l", label: "B", after: "a" },
      { op: "node.set", ids: ["c"], layer: "l", label: "C", after: "b" },
      { op: "node.set", ids: ["a", "b", "c"], style: "+emphasis" },
    );
    const want = THEMES.default?.styles.find((s) => s.id === "emphasis");
    for (const n of layout(d, m).nodes) {
      expect(n.look).toEqual({
        fill: want?.fill,
        border: want?.border,
        borderWidth: want?.borderWidth,
      });
    }
  });

  it("is no attribute of a node in the file", () => {
    const file = [
      "<diagram> {",
      "  format: 1",
      '  title: "t"',
      "}",
      "",
      "<layer> l {",
      "}",
      "",
      "<node> a {",
      "  type: @service",
      '  text: "A"',
      "  layer: @l",
      "  emphasis: true",
      "}",
      "",
    ].join("\n");
    const r = readDiagram(file);
    expect(Array.isArray(r)).toBe(true);
    expect((r as { code: string; found?: string }[])[0]).toMatchObject({ code: "unknown-field" });
  });
});
