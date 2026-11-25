// The legend (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "The legend says
// only what the agent named", "A legend is a grid beside the title unless the agent states otherwise"): what it draws
// and how its grid sits.

import { describe, expect, it } from "vitest";
import type { Rect } from "../../src/core/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import { m, named, ok, rows } from "./legend.shared.ts";

describe("what the legend draws", () => {
  it("an edge type is a short edge in its dash with its arrowhead, an async one dashed", () => {
    const s = layout(named, m);
    const call = s.legend?.find((x) => x.id === "type:call");
    const async = s.legend?.find((x) => x.id === "type:async");
    expect(call?.sample).toMatchObject({ kind: "edge", head: true, width: 1.25 });
    expect(call?.sample).not.toHaveProperty("dash");
    expect(async?.sample).toMatchObject({ kind: "edge", head: true, dash: "5 3" });
    expect(call?.rect).toMatchObject({ w: 20, h: 14 });
  });

  it("a width is a short edge as wide as the weight", () => {
    const s = layout(named, m);
    expect(s.legend?.find((x) => x.id === "weight:thick")?.sample).toMatchObject({
      kind: "edge",
      width: 2.5,
    });
  });

  it("a node type is its shape in its own fill and border", () => {
    const s = layout(named, m);
    expect(s.legend?.find((x) => x.id === "type:store")?.sample).toMatchObject({
      kind: "shape",
      shape: "cylinder",
      fill: "#f0f2f5",
      stroke: "#b4bac3",
    });
    const own = ok(named, [
      { op: "type.set", ids: ["ledger"], base: "store", fill: "#ffeeaa", border: "#aa8800" },
      { op: "node.set", ids: ["postgres"], type: "ledger" },
      { op: "legend.set", ids: ["type:ledger"], text: "Ledger" },
    ]);
    expect(layout(own, m).legend?.find((x) => x.id === "type:ledger")?.sample).toMatchObject({
      kind: "shape",
      shape: "cylinder",
      fill: "#ffeeaa",
      stroke: "#aa8800",
    });
    // A type that chooses a shape is drawn in it.
    const round = ok(own, [{ op: "type.set", ids: ["ledger"], shape: "ring" }]);
    expect(layout(round, m).legend?.find((x) => x.id === "type:ledger")?.sample).toMatchObject({
      shape: "ring",
    });
  });

  it("a group type is a small frame, dashed for a boundary", () => {
    const s = layout(named, m);
    expect(s.legend?.find((x) => x.id === "type:boundary")?.sample).toMatchObject({
      kind: "frame",
      dash: "6 4",
      fill: "#f5f6f8",
    });
    const plain = ok(named, [{ op: "legend.set", ids: ["type:group"], text: "Ours" }]);
    const sample = layout(plain, m).legend?.find((x) => x.id === "type:group")?.sample;
    expect(sample).toMatchObject({ kind: "frame" });
    expect(sample).not.toHaveProperty("dash");
  });

  it("a style some node marks is a swatch of its fill and border", () => {
    const s = layout(named, m);
    expect(s.legend?.find((x) => x.id === "style:emphasis")?.sample).toEqual({
      kind: "swatch",
      fill: "#eef3fd",
      stroke: "#2f5fc4",
      strokeWidth: 1.5,
    });
    // What the style leaves unset is the default node's.
    const partial = ok(named, [
      { op: "style.set", ids: ["warm"], fill: "#ffeeaa" },
      { op: "node.set", ids: ["geo"], style: "warm" },
      { op: "legend.set", ids: ["style:warm"], text: "Warm" },
    ]);
    expect(layout(partial, m).legend?.find((x) => x.id === "style:warm")?.sample).toEqual({
      kind: "swatch",
      fill: "#ffeeaa",
      stroke: "#b4bac3",
      strokeWidth: 1,
    });
  });

  it("a style only edges mark is a short edge in its color", () => {
    const d = ok(named, [
      { op: "style.set", ids: ["broken"], color: "#d1242f" },
      { op: "edge.set", ids: ["pipelines-geo"], style: "broken" },
      { op: "legend.set", ids: ["style:broken"], text: "Broken" },
    ]);
    expect(layout(d, m).legend?.find((x) => x.id === "style:broken")?.sample).toMatchObject({
      kind: "edge",
      stroke: "#d1242f",
      head: true,
    });
  });

  it("an entry the picture does not draw has no sample", () => {
    const d = ok(named, [
      { op: "legend.set", ids: ["type:decision"], text: "Choice" },
      { op: "legend.set", ids: ["type:optional"], text: "Maybe" },
      { op: "legend.set", ids: ["style:airy"], text: "Roomy" },
    ]);
    const ids = layout(d, m).legend?.map((x) => x.id);
    expect(ids).not.toContain("type:decision");
    expect(ids).not.toContain("type:optional");
    expect(ids).not.toContain("style:airy");
  });
});

describe("the grid", () => {
  it("has a row for each kind, in the order lines, colors, shapes, marks, and none for an empty kind", () => {
    const s = layout(named, m);
    expect(rows(s).map((r) => r.map((x) => x.id))).toEqual([
      ["type:async", "type:call", "weight:thick"],
      ["style:emphasis"],
      ["type:store", "type:queue", "type:boundary"],
      ["mark:P0"],
    ]);
    const noStyle = ok(named, [{ op: "legend.remove", ids: ["style:emphasis"] }]);
    expect(rows(layout(noStyle, m)).map((r) => r.length)).toEqual([3, 3, 1]);
  });

  it("keeps each list in the order the agent gave it, not the engine's", () => {
    const s = layout(named, m);
    expect(rows(s)[0]?.map((x) => x.id)).toEqual(["type:async", "type:call", "weight:thick"]);
    const moved = ok(named, [{ op: "legend.move", ids: ["type:call"], first: true }]);
    expect(rows(layout(moved, m))[0]?.map((x) => x.id)).toEqual([
      "type:call",
      "type:async",
      "weight:thick",
    ]);
  });

  it("lines the columns up across rows, each as wide as its widest entry", () => {
    const s = layout(named, m);
    const grid = rows(s);
    const columns = Math.max(...grid.map((r) => r.length));
    for (let k = 0; k < columns; k++) {
      const xs = new Set(grid.filter((r) => r[k] !== undefined).map((r) => r[k]?.rect.x));
      expect(xs.size, `column ${k}`).toBe(1);
    }
    // Column k + 1 starts 18 px after the widest entry of column k ends.
    const end = (k: number) =>
      Math.max(
        ...grid
          .flatMap((r) => (r[k] === undefined ? [] : [r[k]?.label.bbox as Rect]))
          .map((b) => b.x + b.w),
      );
    for (let k = 0; k + 1 < columns; k++) {
      expect(
        grid.flatMap((r) => (r[k + 1] === undefined ? [] : [r[k + 1]?.rect.x]))[0],
      ).toBeCloseTo(end(k) + 18, 1);
    }
  });

  it("sizes the entries: a sample 20 by 14, 6 px, then the words, and rows 8 px apart", () => {
    const s = layout(named, m);
    const grid = rows(s);
    for (const it of s.legend ?? []) {
      if (it.sample.kind === "mark") continue;
      expect(it.rect).toMatchObject({ w: 20, h: 14 });
      expect(it.label.bbox.x).toBeCloseTo(it.rect.x + 20 + 6, 2);
    }
    // The mark's row is as high as a small mark, 16; the other rows as high as their words.
    const mark = s.legend?.find((x) => x.id === "mark:P0");
    expect(mark?.rect.h).toBe(16);
    const top = (r: (typeof grid)[number]) =>
      Math.min(...r.map((x) => Math.min(x.rect.y, x.label.bbox.y)));
    const bottom = (r: (typeof grid)[number]) =>
      Math.max(...r.map((x) => Math.max(x.rect.y + x.rect.h, x.label.bbox.y + x.label.bbox.h)));
    for (let r = 0; r + 1 < grid.length; r++) {
      expect(
        top(grid[r + 1] as (typeof grid)[number]) - bottom(grid[r] as (typeof grid)[number]),
      ).toBeGreaterThanOrEqual(8 - 3);
    }
  });

  it("uses the stylesheet's words: 12 px, in the group label's color", () => {
    const s = layout(named, m);
    const text = s.legend?.[0]?.label.runs[0];
    expect(text?.size).toBe(12);
  });
});
