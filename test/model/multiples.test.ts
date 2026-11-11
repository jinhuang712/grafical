// A node's width and height take a multiple of its size (specs/decisions, "A node's width and height take a multiple of
// its size"): 0.75, 1.25, 1.5 or 2 of the size the node would otherwise have, on the node itself or from a style it
// marks, never through `like`, never on a region, and never on a dot or a choice. Only the node named grows.

import { beforeAll, describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import { layout } from "../../src/layout/index.ts";
import { diffDiagrams } from "../../src/model/diff/index.ts";
import { writeGrafical } from "../../src/model/grafical-format.ts";
import { applyOps, type Diagram, type Op, parseOp, readDiagram } from "../../src/model/index.ts";
import { createMeasurer } from "../../src/text/index.ts";
import type { Measurer } from "../../src/text/types.ts";
import { BOX } from "../../src/theme/geometry.ts";
import { DIAMOND } from "../../src/theme/shapes/diamond.ts";

let m: Measurer;
beforeAll(async () => {
  m = await createMeasurer();
});

const go = (d: Diagram | null, ...ops: object[]) => {
  const r = applyOps(d, ops as Op[]);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
};
const refused = (d: Diagram, ...ops: object[]) => {
  const r = applyOps(d, ops as Op[]);
  return "errors" in r ? r.errors : [];
};

// Two layers: a, b and c side by side above y, which sits under b.
const BASE = go(
  null,
  { op: "diagram.set", title: "t" },
  { op: "layer.set", ids: ["top", "bot"] },
  { op: "node.set", ids: ["a"], layer: "top", label: "A" },
  { op: "node.set", ids: ["b"], layer: "top", label: "B", after: "a" },
  { op: "node.set", ids: ["c"], layer: "top", label: "C", after: "b" },
  { op: "node.set", ids: ["y"], layer: "bot", label: "Y" },
  { op: "node.set", ids: ["y"], align: "b" },
  { op: "edge.set", ids: ["b-y"], from: "b", to: "y" },
);

const rect = (d: Diagram, id: string) => {
  const n = layout(d, m).nodes.find((x) => x.id === id);
  if (n === undefined) throw new Error(`no node ${id}`);
  return n.rect;
};
const mid = (r: { x: number; w: number }) => r.x + r.w / 2;

describe("a node's multiples", () => {
  it("multiply the size it would otherwise have, rounded up to 8 px across and 4 px down", () => {
    const d = go(BASE, { op: "node.set", ids: ["b"], width: "1.5", height: "1.25" });
    expect(rect(d, "b").w).toBe(Math.ceil((BOX.m.w * 1.5) / 8) * 8);
    expect(rect(d, "b").h).toBe(Math.ceil((BOX.m.h * 1.25) / 4) * 4);
    const l = go(BASE, { op: "node.set", ids: ["b"], size: "l", width: "2" });
    expect(rect(l, "b").w).toBe(BOX.l.w * 2);
    const diamond = go(BASE, { op: "node.set", ids: ["b"], type: "decision", height: "2" });
    expect(rect(diamond, "b").h).toBe(DIAMOND.m.h * 2);
  });

  it("take only the four values, and `-` gives the node its size back", () => {
    const bad = parseOp({ op: "node.set", ids: ["b"], width: "3" }, 0);
    expect(Array.isArray(bad) && bad[0]?.code).toBe("bad-value");
    expect(Array.isArray(bad) && bad[0]?.facts?.allowed).toEqual(["0.75", "1.25", "1.5", "2"]);
    const d = go(BASE, { op: "node.set", ids: ["b"], width: "2" });
    const back = go(d, { op: "node.set", ids: ["b"], width: "-" });
    expect(back.layers[0]?.nodes[1]?.width).toBeUndefined();
    expect(rect(back, "b").w).toBe(BOX.m.w);
  });

  it("come from the node itself over a style it marks, a later style over an earlier one", () => {
    const styled = go(
      BASE,
      { op: "style.set", ids: ["wide"], width: "2", size: "s" },
      { op: "style.set", ids: ["wider"], width: "1.25" },
      { op: "node.set", ids: ["b"], style: "wide,wider" },
    );
    expect(rect(styled, "b").w).toBe(Math.ceil((BOX.s.w * 1.25) / 8) * 8);
    const own = go(styled, { op: "node.set", ids: ["b"], width: "1.5", size: "l" });
    expect(rect(own, "b").w).toBe(Math.ceil((BOX.l.w * 1.5) / 8) * 8);
  });

  it("never come through `like`", () => {
    const d = go(
      BASE,
      { op: "node.set", ids: ["a"], width: "2" },
      { op: "node.set", ids: ["c"], like: "a" },
    );
    expect(rect(d, "c").w).toBe(BOX.m.w);
  });

  it("are a node's alone: a region or an edge takes none, and a style on a region leaves them out", () => {
    for (const op of [
      { op: "layer.set", ids: ["top"], height: "2" },
      { op: "group.set", ids: ["g"], width: "2" },
      { op: "lane.set", ids: ["l"], width: "2" },
      { op: "column.set", ids: ["k"], width: "2" },
      { op: "diagram.set", width: "2" },
      { op: "edge.set", ids: ["b-y"], height: "2" },
    ]) {
      const r = parseOp(op, 0);
      expect(Array.isArray(r) && r[0]?.code, op.op).toBe("unknown-field");
    }
    const d = go(
      BASE,
      { op: "style.set", ids: ["tall"], height: "2" },
      { op: "layer.set", ids: ["top"], style: "tall" },
    );
    expect(rect(d, "b").h).toBe(BOX.m.h);
  });

  it("are refused on a dot or a choice, and one from a style leaves it as it is", () => {
    const dot = go(BASE, {
      op: "node.set",
      ids: ["s"],
      label: "S",
      type: "initial",
      layer: "bot",
      after: "y",
    });
    const own = refused(dot, { op: "node.set", ids: ["s"], width: "2" });
    expect(own[0]).toMatchObject({
      code: "fixed-size",
      field: "width",
      found: "2",
      facts: { kind: "initial", node: "s" },
    });
    // A type that would make a node with a multiple a dot or a choice.
    const wide = go(BASE, { op: "node.set", ids: ["c"], width: "2" });
    expect(refused(wide, { op: "node.set", ids: ["c"], type: "choice" })[0]).toMatchObject({
      code: "fixed-size",
      field: "type",
    });
    // A type of one's own whose shape becomes a dot.
    const typed = go(
      BASE,
      { op: "type.set", ids: ["round"], base: "service" },
      { op: "node.set", ids: ["c"], type: "round", width: "2" },
    );
    expect(refused(typed, { op: "type.set", ids: ["round"], shape: "dot" })[0]?.code).toBe(
      "fixed-size",
    );
    const styled = go(
      dot,
      { op: "style.set", ids: ["big"], width: "2", height: "2" },
      { op: "node.set", ids: ["s"], style: "big" },
    );
    const before = rect(dot, "s");
    expect(rect(styled, "s")).toEqual(before);
  });

  it("leave text that no longer fits to the overflow check", () => {
    const d = go(BASE, {
      op: "node.set",
      ids: ["a"],
      label: "upstream catalog projection",
      width: "0.75",
    });
    const found = check(d, layout(d, m), m).filter((x) => x.code === "overflow");
    expect(found.map((x) => x.elements[0])).toEqual(["a"]);
    const roomy = go(d, { op: "node.set", ids: ["a"], width: "-" });
    expect(check(roomy, layout(roomy, m), m).filter((x) => x.code === "overflow")).toEqual([]);
  });
});

describe("only the node named grows", () => {
  it("keeps its layer's other nodes at their height, centred in the taller layer", () => {
    const d = go(BASE, { op: "node.set", ids: ["b"], height: "2" });
    const a = rect(d, "a");
    const b = rect(d, "b");
    const c = rect(d, "c");
    expect(b.h).toBe(BOX.m.h * 2);
    expect(a.h).toBe(BOX.m.h);
    expect(c.h).toBe(BOX.m.h);
    expect(a.y + a.h / 2).toBe(b.y + b.h / 2);
    expect(c.y).toBe(a.y);
    // The plain nodes still share the tallest height among themselves.
    const big = go(d, { op: "node.set", ids: ["c"], size: "l" });
    expect(rect(big, "a").h).toBe(BOX.l.h);
    expect(rect(big, "b").h).toBe(BOX.m.h * 2);
  });

  it("widens its column in every layer", () => {
    const d = go(BASE, { op: "node.set", ids: ["b"], width: "2" });
    expect(rect(d, "b").w).toBe(BOX.m.w * 2);
    expect(mid(rect(d, "y"))).toBe(mid(rect(d, "b")));
    expect(rect(d, "c").x - rect(BASE, "c").x).toBeGreaterThanOrEqual(BOX.m.w / 2);
  });

  it("changes no fact but the multiple", () => {
    const d = go(BASE, { op: "node.set", ids: ["b"], width: "1.5", height: "1.5" });
    expect(diffDiagrams(BASE, d)).toEqual([
      { op: "node.set", ids: ["b"], width: "1.5", height: "1.5" },
    ]);
    const order = (x: Diagram) => x.layers.map((l) => l.nodes.map((n) => n.id));
    expect(order(d)).toEqual(order(BASE));
  });
});

describe("the file", () => {
  const full = go(
    BASE,
    { op: "node.set", ids: ["b"], size: "l", width: "1.25", height: "0.75" },
    { op: "style.set", ids: ["wide"], fill: "#eeeeee", columnGap: "40", size: "s", width: "2" },
    { op: "node.set", ids: ["c"], style: "wide" },
  );

  it("writes a node's multiples after its size and a style's after its gaps, and reads them back byte for byte", () => {
    const text = writeGrafical(full);
    expect(text).toMatch(/<node> b \{[^}]*size: l\n {2}width: 1\.25\n {2}height: 0\.75\n\}/);
    expect(text).toMatch(/<style> wide \{[^}]*column-gap: 40\n {2}size: s\n {2}width: 2\n\}/);
    const back = readDiagram(text);
    if (Array.isArray(back)) throw new Error(JSON.stringify(back));
    expect(writeGrafical(back)).toBe(text);
  });

  it("refuses a multiple that is not one of the four, and one on a region or a dot", () => {
    const text = writeGrafical(full);
    const odd = readDiagram(text.replace("width: 1.25", "width: 1.3"));
    expect(Array.isArray(odd)).toBe(true);
    const layer = readDiagram(text.replace("<layer> top {\n", "<layer> top {\n  width: 2\n"));
    expect(Array.isArray(layer) && layer[0]?.code).toBe("unknown-field");
    const dot = readDiagram(
      text.replace('type: @service\n  text: "B"', 'type: @initial\n  text: "B"'),
    );
    expect(Array.isArray(dot) && dot[0]?.code).toBe("fixed-size");
  });

  it("diff says them as commands, and the commands give the file again", () => {
    for (const [before, after] of [
      [null, full],
      [BASE, full],
      [full, BASE],
    ] as const) {
      const ops = diffDiagrams(before, after);
      let d: Diagram | null = before;
      for (const op of ops) d = go(d, op);
      expect(writeGrafical(d as Diagram)).toBe(writeGrafical(after));
    }
  });
});
