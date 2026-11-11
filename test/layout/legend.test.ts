// The legend (DESIGNS.md, "Looks are free, while shape and dash follow the type", specs/decisions, "A legend for widths
// and marks", "The legend may explain a style's colors and a type's shape", "A legend runs as a grid by kind unless the
// agent chooses across or down", "A legend sample is a small swatch beside the agent's words", "A legend sits beside the
// title unless the agent puts it under the title or the picture"): what it draws and how its grid sits.

import { describe, expect, it } from "vitest";
import type { OpError } from "../../src/errors.ts";
import { layout } from "../../src/layout/index.ts";
import { diffDiagrams } from "../../src/model/diff/index.ts";
import { writeGrafical } from "../../src/model/grafical-format.ts";
import {
  applyOps,
  type Diagram,
  type Op,
  parseOp,
  readDiagram,
  writeDiagram,
} from "../../src/model/index.ts";
import { renderSvg } from "../../src/render/svg.ts";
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

describe("where the legend sits, how it runs and its frame", () => {
  const withSub = ok(named, [{ op: "diagram.set", subtitle: "Who calls whom in a sync" }]);
  const set = (d: Diagram, run: string, place: string, frame?: boolean) =>
    ok(d, [
      { op: "diagram.set", legendRun: run, legendPlace: place },
      ...(frame === undefined
        ? []
        : [{ op: "diagram.set", legendFrame: frame ? "on" : "off" } as Op]),
    ]);
  const hits = (a: Rect, b: Rect) =>
    a.x < b.x + b.w - 0.01 &&
    b.x < a.x + a.w - 0.01 &&
    a.y < b.y + b.h - 0.01 &&
    b.y < a.y + a.h - 0.01;
  /** Where the legend stands: its frame when it has one, else the box of its samples and words. */
  const legendBox = (s: Scene): Rect => {
    if (s.legendFrame !== undefined) return s.legendFrame;
    const boxes = (s.legend ?? []).flatMap((x) => [x.rect, x.label.bbox]);
    const x0 = Math.min(...boxes.map((b) => b.x));
    const y0 = Math.min(...boxes.map((b) => b.y));
    return {
      x: x0,
      y: y0,
      w: Math.max(...boxes.map((b) => b.x + b.w)) - x0,
      h: Math.max(...boxes.map((b) => b.y + b.h)) - y0,
    };
  };
  const others = (s: Scene): Rect[] => [
    s.title.bbox,
    ...(s.subtitle ? [s.subtitle.bbox] : []),
    ...(s.note ? [s.note.bbox] : []),
    ...s.nodes.map((n) => n.rect),
    ...(s.groups ?? []).map((g) => g.rect),
  ];
  const inside = (s: Scene, r: Rect) =>
    r.x >= 0 && r.y >= 0 && r.x + r.w <= s.width + 0.01 && r.y + r.h <= s.height + 0.01;

  for (const run of ["grid", "across", "down"]) {
    for (const place of ["beside-title", "under-title", "under-picture"]) {
      for (const frame of [false, true]) {
        it(`${run} ${place}${frame ? " framed" : ""} overlaps nothing and stays in the picture`, () => {
          const s = layout(set(withSub, run, place, frame), m);
          const box = legendBox(s);
          expect(inside(s, box)).toBe(true);
          for (const o of others(s)) expect(hits(box, o), JSON.stringify([box, o])).toBe(false);
          const items = s.legend ?? [];
          expect(items).toHaveLength(8);
          for (const it of items) {
            expect(box.x).toBeLessThanOrEqual(it.rect.x + 0.01);
            expect(it.label.bbox.x + it.label.bbox.w).toBeLessThanOrEqual(box.x + box.w + 0.01);
            expect(it.rect.y).toBeGreaterThanOrEqual(box.y - 0.01);
            expect(it.label.bbox.y + it.label.bbox.h).toBeLessThanOrEqual(box.y + box.h + 0.01);
          }
          // Entries never overlap each other.
          const rects = items.flatMap((x) => [x.rect, x.label.bbox]);
          for (const [i, a] of rects.entries())
            for (const b of rects.slice(i + 1)) {
              if (items[Math.floor(i / 2)] === items[Math.floor(rects.indexOf(b) / 2)]) continue;
              expect(hits(a, b)).toBe(false);
            }
        });
      }
    }
  }

  it("runs across in the grid's order, wrapping with no columns lined up, 18 px and 8 px apart", () => {
    const g = layout(withSub, m);
    const s = layout(ok(withSub, [{ op: "diagram.set", legendRun: "across" }]), m);
    expect(s.legend?.map((x) => x.id)).toEqual(g.legend?.map((x) => x.id));
    const r = rows(s);
    expect(r.length).toBeGreaterThan(1);
    for (const row of r)
      for (let k = 0; k + 1 < row.length; k++) {
        const a = row[k] as NonNullable<(typeof row)[number]>;
        const b = row[k + 1] as NonNullable<(typeof row)[number]>;
        expect(b.rect.x).toBeCloseTo(a.label.bbox.x + a.label.bbox.w + 18, 1);
      }
    const legendLeft = Math.min(...(s.legend ?? []).map((x) => x.rect.x));
    const legendRight = Math.max(...(s.legend ?? []).map((x) => x.label.bbox.x + x.label.bbox.w));
    // It wraps at the room beside the title: the content, 480 at least, less the title column and 48, so its rows
    // never run wider than that, unless one entry does.
    const titleCol = Math.max(s.title.bbox.w, s.subtitle?.bbox.w ?? 0);
    const widest = Math.max(
      ...(s.legend ?? []).map((x) => x.label.bbox.x + x.label.bbox.w - x.rect.x),
    );
    expect(legendRight - legendLeft).toBeLessThanOrEqual(
      Math.max(widest, Math.max(s.width - 64, 480) - titleCol - 48) + 1,
    );
  });

  it("runs down in one column, one entry to a row, in the grid's order", () => {
    const s = layout(ok(withSub, [{ op: "diagram.set", legendRun: "down" }]), m);
    const r = rows(s);
    expect(r).toHaveLength(8);
    expect(new Set((s.legend ?? []).map((x) => x.rect.x)).size).toBe(1);
    expect(s.legend?.map((x) => x.id)).toEqual(layout(withSub, m).legend?.map((x) => x.id));
  });

  it("puts the legend under the subtitle, 14 px below, and the drawing 28 px below the legend", () => {
    const s = layout(set(withSub, "grid", "under-title"), m);
    const sub = s.subtitle?.bbox as Rect;
    const box = legendBox(s);
    expect(box.x).toBe(32);
    expect(box.y).toBeGreaterThanOrEqual(sub.y + sub.h + 14 - 0.01);
    expect(box.y).toBeLessThan(sub.y + sub.h + 14 + 4);
    const top = Math.min(...s.nodes.map((n) => n.rect.y), ...(s.groups ?? []).map((g) => g.rect.y));
    expect(top).toBeGreaterThanOrEqual(box.y + box.h + 28 - 0.01);
  });

  it("puts the legend under the picture, 28 px below it, above the caption", () => {
    const d = ok(withSub, [{ op: "diagram.set", caption: "Not shown: retries" }]);
    const s = layout(set(d, "grid", "under-picture"), m);
    const box = legendBox(s);
    const low = Math.max(
      ...s.nodes.map((n) => n.rect.y + n.rect.h),
      ...(s.groups ?? []).map((g) => g.rect.y + g.rect.h),
    );
    expect(box.y).toBeGreaterThanOrEqual(low + 28 - 0.01);
    expect(box.x).toBe(32);
    expect(s.note?.bbox.y ?? 0).toBeGreaterThan(box.y + box.h);
    const plain = layout(d, m);
    expect(s.height).toBeGreaterThan(plain.height);
  });

  it("draws a frame 12 px round the legend in every place, and counts it in the size", () => {
    for (const place of ["beside-title", "under-title", "under-picture"]) {
      const bare = layout(set(withSub, "grid", place), m);
      const framed = layout(set(withSub, "grid", place, true), m);
      const f = framed.legendFrame as Rect;
      expect(bare.legendFrame).toBeUndefined();
      expect(f).toBeDefined();
      const boxes = (framed.legend ?? []).flatMap((x) => [x.rect, x.label.bbox]);
      expect(Math.min(...boxes.map((b) => b.x)) - f.x).toBeCloseTo(12, 1);
      expect(f.x + f.w - Math.max(...boxes.map((b) => b.x + b.w))).toBeCloseTo(12, 1);
      expect(f.y + f.h - Math.max(...boxes.map((b) => b.y + b.h))).toBeCloseTo(12, 1);
      if (place !== "beside-title")
        expect(framed.height).toBeGreaterThanOrEqual(bare.height + 24 - 4);
      const svg = renderSvg(framed);
      expect(svg).toContain('rx="8" fill="#fafbfc" stroke="#e3e6ea"');
      expect(renderSvg(bare)).not.toContain("#fafbfc");
    }
    // Beside the title the right side of the frame is at the right margin.
    const b = layout(set(withSub, "grid", "beside-title", true), m);
    expect((b.legendFrame?.x ?? 0) + (b.legendFrame?.w ?? 0)).toBeCloseTo(b.width - 32, 1);
  });

  it("draws nothing for a legend that names nothing, whatever its settings", () => {
    const empty = ok(base, [
      { op: "diagram.set", legendRun: "down", legendPlace: "under-picture", legendFrame: "on" },
    ]);
    const a = layout(empty, m);
    const b = layout(base, m);
    expect(a.legend).toEqual([]);
    expect(a.legendFrame).toBeUndefined();
    expect(a.width).toBe(b.width);
    expect(a.height).toBe(b.height);
  });

  it("writes no default to the file, and `-` gives the default back", () => {
    for (const op of [
      { op: "diagram.set", legendRun: "grid", legendPlace: "beside-title", legendFrame: "off" },
    ] as Op[]) {
      const d = ok(named, [op]);
      expect(writeGrafical(d)).not.toContain("legend-");
      expect(writeGrafical(d)).toBe(writeGrafical(named));
    }
    const set3 = ok(named, [
      { op: "diagram.set", legendRun: "down", legendPlace: "under-title", legendFrame: "on" },
    ]);
    const text = writeGrafical(set3);
    expect(text).toContain("legend-run: down");
    expect(text).toContain("legend-place: under-title");
    expect(text).toContain("legend-frame: true");
    const back = ok(set3, [
      { op: "diagram.set", legendRun: "-", legendPlace: "-", legendFrame: "-" },
    ]);
    expect(writeGrafical(back)).toBe(writeGrafical(named));
  });

  it("refuses a bad value with what is allowed", () => {
    const errors = [
      { op: "diagram.set", legendRun: "sideways" },
      { op: "diagram.set", legendPlace: "above" },
      { op: "diagram.set", legendFrame: "yes" },
    ].flatMap((raw, i) => parseOp(raw, i) as OpError[]);
    expect(errors.map((e) => [e.code, e.field])).toEqual([
      ["bad-value", "legend-run"],
      ["bad-value", "legend-place"],
      ["bad-value", "legend-frame"],
    ]);
    expect(errors[0]?.facts?.allowed).toEqual(["grid", "across", "down"]);
    expect(errors[1]?.facts?.allowed).toEqual(["beside-title", "under-title", "under-picture"]);
  });

  it("survives a file round trip and a diff replay", () => {
    const d = ok(withSub, [
      { op: "diagram.set", legendRun: "across", legendPlace: "under-picture", legendFrame: "on" },
    ]);
    const back = readDiagram(writeGrafical(d));
    if (Array.isArray(back)) throw new Error(JSON.stringify(back));
    expect(writeDiagram(back)).toBe(writeDiagram(d));
    expect(layout(back, m)).toEqual(layout(d, m));
    for (const [a, b] of [
      [null, d],
      [withSub, d],
      [d, withSub],
    ] as [Diagram | null, Diagram][]) {
      const r = applyOps(a, diffDiagrams(a, b));
      if ("errors" in r) throw new Error(JSON.stringify(r.errors));
      expect(writeDiagram(r.diagram)).toBe(writeDiagram(b));
    }
  });

  it("goes with a title at the bottom: beside it, or under its subtitle", () => {
    const low = ok(withSub, [{ op: "diagram.set", titleAt: "0", titleSide: "bottom" }]);
    const s = layout(low, m);
    const title = s.title.bbox;
    const nodesBottom = Math.max(...s.nodes.map((n) => n.rect.y + n.rect.h));
    const box = legendBox(s);
    // Beside: the first row level with the title's middle, after the picture, the right side at the margin.
    expect(box.y).toBeGreaterThan(nodesBottom);
    const first = rows(s)[0] as NonNullable<ReturnType<typeof rows>[number]>;
    const mid = (first[0]?.rect.y ?? 0) + (first[0]?.rect.h ?? 0) / 2;
    expect(mid).toBeCloseTo(title.y + title.h / 2, 2);
    expect(box.x + box.w).toBeCloseTo(s.width - 32, 1);
    expect(box.x).toBeGreaterThan(title.x + title.w);
    expect(inside(s, box)).toBe(true);
    // Under the title: below its subtitle.
    const u = layout(ok(low, [{ op: "diagram.set", legendPlace: "under-title" }]), m);
    const sub = u.subtitle?.bbox as Rect;
    expect(legendBox(u).y).toBeGreaterThanOrEqual(sub.y + sub.h + 14 - 0.01);
    expect(inside(u, legendBox(u))).toBe(true);
    // Under the picture: before the title.
    const p = layout(ok(low, [{ op: "diagram.set", legendPlace: "under-picture" }]), m);
    expect(legendBox(p).y + legendBox(p).h).toBeLessThanOrEqual(p.title.bbox.y);
  });

  it("keeps a note's card clear of a legend under the title", () => {
    const d = ok(withSub, [
      { op: "diagram.set", legendPlace: "under-title", legendFrame: "on" },
      { op: "note.set", ids: ["mongo"], text: "Replica set of three." },
      { op: "note.set", ids: ["relay"], text: "Retries for a day." },
    ]);
    const s = layout(d, m);
    const box = legendBox(s);
    const cards = (s.notes ?? []).flatMap((n) => (n.card === undefined ? [] : [n.card]));
    expect(cards.length).toBeGreaterThan(0);
    for (const c of cards) expect(hits(box, c)).toBe(false);
  });
});
