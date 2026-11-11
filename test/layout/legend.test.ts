// The legend (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "A legend for widths
// and marks", "The legend may explain a style's colors and a type's shape", "A legend runs as a grid by kind unless the
// agent chooses across or down", "A legend sample is a small swatch beside the agent's words", "A legend sits beside the
// title unless the agent puts it under the title or the picture"): what it draws and how its grid sits.

import { describe, expect, it } from "vitest";
import { layout } from "../../src/layout/index.ts";
import { applyOps, type Diagram, type Op } from "../../src/model/index.ts";
import type { Rect, Scene } from "../../src/scene.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { catalogSyncGrouped } from "../fixtures/catalog-sync-grouped.ts";

const m = createStubMeasurer();

function ok(d: Diagram, ops: Op[]): Diagram {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}

/** A group that is a boundary, a style on a node, a thick edge and a mark, so that every sort of entry has something to draw. */
const base = ok(catalogSyncGrouped, [
  { op: "group.set", ids: ["catalog-api"], type: "boundary" },
  { op: "edge.set", ids: ["pipelines-mongo"], weight: "thick" },
  { op: "mark.set", ids: ["mongo:top-right"], text: "P0" },
]);

/** Each entry named, in the order of the rows: lines, colors, shapes, marks. */
const named = ok(base, [
  { op: "legend.set", ids: ["type:async"], text: "Message" },
  { op: "legend.set", ids: ["type:call"], text: "Call" },
  { op: "legend.set", ids: ["weight:thick"], text: "Main path" },
  { op: "legend.set", ids: ["style:emphasis"], text: "Hot" },
  { op: "legend.set", ids: ["type:store"], text: "Database" },
  { op: "legend.set", ids: ["type:queue"], text: "Topic" },
  { op: "legend.set", ids: ["type:boundary"], text: "Run by others" },
  { op: "legend.set", ids: ["mark:P0"], text: "Paged" },
]);

/** The legend's rows, top to bottom, each as its items from left to right. */
function rows(s: Scene) {
  const items = s.legend ?? [];
  const ys = [...new Set(items.map((x) => x.rect.y + x.rect.h / 2))].sort((a, b) => a - b);
  return ys.map((y) =>
    items.filter((x) => x.rect.y + x.rect.h / 2 === y).sort((a, b) => a.rect.x - b.rect.x),
  );
}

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
      shape: "store",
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
      shape: "store",
      fill: "#ffeeaa",
      stroke: "#aa8800",
    });
    // A type that chooses a shape is drawn in it.
    const round = ok(own, [{ op: "type.set", ids: ["ledger"], shape: "ring" }]);
    expect(layout(round, m).legend?.find((x) => x.id === "type:ledger")?.sample).toMatchObject({
      shape: "final",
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

describe("beside the title", () => {
  const s = layout(named, m);
  const title = s.title.bbox;
  const grid = rows(s);

  it("has its first row's middle level with the title's, and its right side at the right margin", () => {
    const first = grid[0] as NonNullable<(typeof grid)[number]>;
    const mid = (first[0]?.rect.y ?? 0) + (first[0]?.rect.h ?? 0) / 2;
    expect(mid).toBeCloseTo(title.y + title.h / 2, 2);
    const right = Math.max(...(s.legend ?? []).map((x) => x.label.bbox.x + x.label.bbox.w));
    expect(right).toBeCloseTo(s.width - 32, 1);
  });

  it("leaves the subtitle under the title, never below the legend", () => {
    const sub = s.subtitle?.bbox as Rect;
    expect(sub.x).toBe(title.x);
    // It follows the title as it would with no legend.
    expect(layout(base, m).subtitle?.bbox.y).toBeCloseTo(sub.y, 2);
    expect(sub.y).toBeGreaterThanOrEqual(title.y + title.h);
    expect(sub.y).toBeLessThan(title.y + title.h + 12);
    const legendBottom = Math.max(...(s.legend ?? []).map((x) => x.label.bbox.y + x.label.bbox.h));
    // Four rows are taller than the title and its one line of subtitle.
    expect(legendBottom).toBeGreaterThan(sub.y);
    const left = Math.min(...(s.legend ?? []).map((x) => x.rect.x));
    expect(sub.x + sub.w + 48).toBeLessThanOrEqual(left + 0.01);
  });

  it("starts the drawing below the lower of the subtitle and the legend", () => {
    const legendBottom = Math.max(...(s.legend ?? []).map((x) => x.label.bbox.y + x.label.bbox.h));
    const sub = s.subtitle?.bbox as Rect;
    const top = Math.min(...s.nodes.map((n) => n.rect.y), ...(s.groups ?? []).map((g) => g.rect.y));
    expect(top).toBeGreaterThanOrEqual(Math.max(legendBottom, sub.y + sub.h) + 28 - 0.01);
  });

  it("makes the picture wide enough for the title column, 48 px and the legend", () => {
    const wide = ok(named, [
      {
        op: "legend.set",
        ids: ["type:call"],
        text: "A call over HTTPS or gRPC, or a read from the catalog database",
      },
    ]);
    const sc = layout(wide, m);
    const legendW =
      Math.max(...(sc.legend ?? []).map((x) => x.label.bbox.x + x.label.bbox.w)) -
      Math.min(...(sc.legend ?? []).map((x) => x.rect.x));
    expect(sc.width).toBeGreaterThanOrEqual(
      64 + Math.max(sc.title.bbox.w, sc.subtitle?.bbox.w ?? 0) + 48 + legendW,
    );
    expect(sc.width % 8).toBe(0);
  });
});
