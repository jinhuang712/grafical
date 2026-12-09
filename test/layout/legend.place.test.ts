// The legend beside the title, and where it sits, how it runs and its frame (DECISIONS.md, "A legend is a grid beside the title unless the agent states otherwise").

import { describe, expect, it } from "vitest";
import type { OpError } from "../../src/core/errors.ts";
import type { Rect } from "../../src/core/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import type { Scene } from "../../src/layout/scene/scene.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram, writeGrafical } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import { type Op, parseOp } from "../../src/operations/ops.ts";
import { applyOps, readDiagram } from "../../src/pipeline/apply.ts";
import { renderSvg } from "../../src/render/svg.ts";
import { PAINT } from "../../src/theme/themes.ts";
import { base, m, named, ok, rows } from "./legend.shared.ts";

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
  const set = (d: Diagram, run: string, place: string, frame?: "on" | "off") =>
    ok(d, [
      { op: "diagram.set", legendRun: run, legendPlace: place },
      ...(frame === undefined ? [] : [{ op: "diagram.set", legendFrame: frame } as Op]),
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
      for (const frame of ["off", "on"] as const) {
        it(`${run} ${place}${frame === "on" ? " framed" : ""} overlaps nothing and stays in the picture`, () => {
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
      const framed = layout(set(withSub, "grid", place, "on"), m);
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
      const frame = `rx="8" fill="${PAINT.legend.fill}" stroke="${PAINT.legend.stroke}"`;
      expect(svg).toContain(frame);
      expect(renderSvg(bare)).not.toContain(frame);
    }
    // Beside the title the right side of the frame is at the right margin.
    const b = layout(set(withSub, "grid", "beside-title", "on"), m);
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
