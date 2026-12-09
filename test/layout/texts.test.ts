// Texts in the picture (DECISIONS.md, "A text is the picture's own words, and a note is words about one object"):
// words alone in a cell, at a side or at the foot, clear of every node and edge, the picture growing to hold them.

import { beforeAll, describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import type { Rect } from "../../src/core/geometry.ts";
import { TEXT } from "../../src/layout/base/sizes.ts";
import { layout } from "../../src/layout/index.ts";
import type { Scene } from "../../src/layout/scene/scene.ts";
import { renderSvg } from "../../src/render/svg.ts";
import { PAINT } from "../../src/theme/themes.ts";
import { base, clear, m, ok, only, overlap, text } from "./texts.shared.ts";

describe("a text in a cell", () => {
  const d = ok(base, [text({ layer: "app", after: "cart" })]);
  let s: Scene;
  beforeAll(() => {
    s = layout(d, m);
  });

  it("sits between the nodes its place names, in the order of the layer, and is no node of the scene", () => {
    const x = only(s);
    expect(x.place).toBe("cell");
    const cart = s.nodes.find((n) => n.id === "cart") as (typeof s.nodes)[number];
    const pay = s.nodes.find((n) => n.id === "pay") as (typeof s.nodes)[number];
    expect(x.rect.x).toBeGreaterThanOrEqual(cart.rect.x + cart.rect.w);
    expect(x.rect.x + x.rect.w).toBeLessThanOrEqual(pay.rect.x);
    expect(s.nodes.map((n) => n.id)).not.toContain("utc");
    expect(s.edges.map((e) => e.id)).toEqual(layout(base, m).edges.map((e) => e.id));
    clear(s, "utc");
    expect(check(d, s, m)).toEqual([]);
  });

  it("wraps at 160 px, its lines start left, and it draws words alone", () => {
    const x = only(s);
    expect(x.rect.w).toBeLessThanOrEqual(TEXT.wrap + 8);
    expect(x.boxed).toBeUndefined();
    const lines = [...new Set(x.text.runs.map((r) => r.y))];
    expect(lines.length).toBeGreaterThan(1);
    expect(
      new Set(x.text.runs.filter((r) => r.y === lines[0] || r.y === lines[1]).map((r) => r.size)),
    ).toEqual(new Set([12]));
    const firsts = lines.map((y) =>
      Math.min(...x.text.runs.filter((r) => r.y === y).map((r) => r.x)),
    );
    expect(new Set(firsts).size).toBe(1);
    const svg = renderSvg(s);
    expect(svg).toContain('font-size="12"');
    expect(svg).toContain(`fill="${PAINT.text.text}"`);
    expect(svg).not.toContain(`rx="${TEXT.radius}"`);
  });

  it("takes room as a node does: the nodes of its layer keep their gaps, and edges run round it", () => {
    // An edge past the layer must not run through the text where it sits between the edge's neighbours.
    const through = ok(base, [text({ layer: "app", first: true })]);
    const sc = layout(through, m);
    clear(sc, "utc");
    expect(check(through, sc, m)).toEqual([]);
    const wide = ok(base, [
      text({ layer: "app", before: "pay" }, "a"),
      text({ layer: "app", last: true }, "b"),
      text({ layer: "edge", first: true }, "c"),
    ]);
    const sw = layout(wide, m);
    for (const id of ["a", "b", "c"]) clear(sw, id);
    expect(check(wide, sw, m)).toEqual([]);
    const row = [
      ...sw.nodes.filter((n) => n.layer === "app"),
      ...(sw.texts ?? []).filter((t) => t.id !== "c"),
    ]
      .map((n) => n.rect)
      .sort((p, q) => p.x - q.x);
    for (let i = 1; i < row.length; i++) {
      expect(
        (row[i] as Rect).x - ((row[i - 1] as Rect).x + (row[i - 1] as Rect).w),
      ).toBeGreaterThanOrEqual(32 - 1e-6);
    }
  });

  it("keeps the edges that pass its layer clear of it", () => {
    const pass = ok(base, [
      { op: "layer.set", ids: ["mid"], after: "edge" },
      { op: "node.set", ids: ["m1"], label: "One", layer: "mid" },
      text({ layer: "mid", before: "m1" }),
    ]);
    const sc = layout(pass, m);
    clear(sc, "utc");
    expect(check(pass, sc, m)).toEqual([]);
  });

  it("makes the picture's layer as tall as it needs, and moves no other layer's order", () => {
    const before = layout(base, m);
    expect(s.height).toBeGreaterThanOrEqual(before.height);
    const order = (sc: Scene, layer: string) =>
      sc.nodes
        .filter((n) => n.layer === layer)
        .sort((a, b) => a.rect.x - b.rect.x)
        .map((n) => n.id);
    for (const l of ["edge", "app", "data"]) expect(order(s, l)).toEqual(order(before, l));
  });

  it("is drawn in a box of 8 px of room inside, with the radius 4, when a fill or a border is its own", () => {
    const plain = only(s);
    const boxed = ok(base, [text({ layer: "app", after: "cart", fill: "#fbf6e6" })]);
    const sb = layout(boxed, m);
    const x = only(sb);
    expect(x.boxed).toBe(true);
    expect(x.look).toEqual({ fill: "#fbf6e6" });
    expect(x.rect.w).toBeGreaterThanOrEqual(plain.rect.w);
    // The words lie 8 px inside the box on every side.
    expect(x.text.bbox.x).toBeCloseTo(x.rect.x + TEXT.pad, 1);
    expect(x.text.bbox.x + x.text.bbox.w).toBeLessThanOrEqual(
      x.rect.x + x.rect.w - TEXT.pad + 1e-6,
    );
    expect(x.text.bbox.y).toBeGreaterThanOrEqual(x.rect.y + TEXT.pad - 4);
    clear(sb, "utc");
    expect(check(boxed, sb, m)).toEqual([]);
    const svg = renderSvg(sb);
    expect(svg).toContain(`rx="${TEXT.radius}" fill="#fbf6e6"/>`);
    const bordered = ok(base, [
      text({ layer: "app", after: "cart", border: "#d6c58f", borderWidth: "2" }),
    ]);
    const sd = renderSvg(layout(bordered, m));
    expect(sd).toContain(`fill="none" stroke="#d6c58f" stroke-width="2"`);
    // A color of its own is the ink and draws no box.
    const inked = ok(base, [text({ layer: "app", after: "cart", color: "#aa2222" })]);
    expect(only(layout(inked, m)).boxed).toBeUndefined();
    expect(renderSvg(layout(inked, m))).toContain('fill="#aa2222"');
  });
});

describe("a text at a side of the picture", () => {
  let before: Scene;
  beforeAll(() => {
    before = layout(base, m);
  });

  it("at the top sits under the header and above the drawing, along its side by its fraction", () => {
    for (const at of [0, 0.5, 1]) {
      const d = ok(base, [text({ side: "top", at: String(at) })]);
      const s = layout(d, m);
      const x = only(s);
      expect(x.place).toBe("side");
      clear(s, "utc");
      expect(x.rect.y).toBeGreaterThanOrEqual(
        (s.subtitle as { bbox: Rect }).bbox.y + (s.subtitle as { bbox: Rect }).bbox.h,
      );
      const top = Math.min(...s.nodes.map((n) => n.rect.y));
      expect(x.rect.y + x.rect.h).toBeLessThanOrEqual(top);
      // Its own point at the fraction meets the side's: the ends meet the margins.
      const room = s.width - 64;
      expect(x.rect.x).toBeCloseTo(32 + at * (room - x.rect.w), 0);
      expect(s.height).toBeGreaterThan(before.height);
      expect(check(d, s, m)).toEqual([]);
    }
  });

  it("at the top keeps below a legend beside the title", () => {
    const d = ok(base, [
      { op: "legend.set", ids: ["type:call"], text: "Call" },
      text({ side: "top", at: "1" }),
    ]);
    const s = layout(d, m);
    for (const it of s.legend ?? []) expect(overlap(it.rect, only(s).rect)).toBe(false);
    expect(check(d, s, m)).toEqual([]);
  });

  it("at the bottom sits right under the drawing", () => {
    const d = ok(base, [text({ side: "bottom", at: "1" })]);
    const s = layout(d, m);
    clear(s, "utc");
    const x = only(s);
    expect(x.rect.y).toBeGreaterThan(Math.max(...s.nodes.map((n) => n.rect.y + n.rect.h)));
    expect(x.rect.x + x.rect.w).toBeCloseTo(s.width - 32, 0);
    expect(s.height).toBeGreaterThan(before.height);
    expect(check(d, s, m)).toEqual([]);
  });

  it("at the left and the right grows the picture's width, between the drawing and the margin", () => {
    for (const side of ["left", "right"] as const) {
      for (const at of [0, 0.5, 1]) {
        const d = ok(base, [text({ side, at: String(at) })]);
        const s = layout(d, m);
        const x = only(s);
        clear(s, "utc");
        expect(s.width).toBeGreaterThan(before.width);
        if (side === "left") {
          expect(x.rect.x + x.rect.w + TEXT.gap).toBeLessThanOrEqual(
            Math.min(...s.nodes.map((n) => n.rect.x)) + 1e-6,
          );
        } else {
          expect(x.rect.x - TEXT.gap).toBeGreaterThanOrEqual(
            Math.max(...s.nodes.map((n) => n.rect.x + n.rect.w)) - 1e-6,
          );
        }
        expect(check(d, s, m)).toEqual([]);
      }
    }
  });

  it("several at one side stay apart, and a boxed one keeps its room", () => {
    const d = ok(base, [
      text({ side: "left", at: "0" }, "a"),
      text({ side: "left", at: "0" }, "b"),
      text({ side: "right", at: "0.5", fill: "#fbf6e6" }, "c"),
      text({ side: "top", at: "0" }, "d"),
      text({ side: "top", at: "0" }, "e"),
      text({ side: "bottom", at: "0.5" }, "f"),
    ]);
    const s = layout(d, m);
    for (const id of ["a", "b", "c", "d", "e", "f"]) clear(s, id);
    expect(check(d, s, m)).toEqual([]);
  });
});

describe("a text at the foot", () => {
  it("is a line below the picture, after the footnote list and before the caption, in the order made", () => {
    const d = ok(base, [
      { op: "diagram.set", caption: "Not shown: the mailer." },
      { op: "note.set", ids: ["cart"], text: "Holds the basket", footnote: "on" },
      text({ foot: "on" }, "second"),
      { op: "text.set", ids: ["first"], text: "First, though made later.", foot: "on" },
    ]);
    const s = layout(d, m);
    const [a, b] = [only(s, "second"), only(s, "first")];
    clear(s, "second");
    clear(s, "first");
    expect(a.place).toBe("foot");
    expect(b.rect.y).toBeGreaterThan(a.rect.y + a.rect.h - 1e-6);
    expect(a.rect.x).toBe(32);
    const list = (s.notes ?? []).find((x) => x.as === "footnote") as NonNullable<
      Scene["notes"]
    >[number];
    expect(a.rect.y).toBeGreaterThan(list.text.bbox.y + list.text.bbox.h);
    expect((s.note as { bbox: Rect }).bbox.y).toBeGreaterThan(b.rect.y + b.rect.h - 1e-6);
    expect(s.texts?.map((t) => t.id)).toEqual(["second", "first"]);
    expect(check(d, s, m)).toEqual([]);
  });

  it("wraps at the picture's width, which is more than 160 px", () => {
    const long = "The picture's own words, a line below it, that run on past a card's width.";
    const d = ok(base, [{ op: "text.set", ids: ["f"], text: long, foot: "on" }]);
    const s = layout(d, m);
    expect(only(s, "f").rect.w).toBeGreaterThan(TEXT.wrap);
    expect(new Set(only(s, "f").text.runs.map((r) => r.y)).size).toBe(1);
  });

  it("goes below a title that sits at the bottom, which follows the caption", () => {
    const d = ok(base, [
      { op: "diagram.set", titleAt: "0", titleSide: "bottom" },
      text({ foot: "on" }),
    ]);
    const s = layout(d, m);
    expect(only(s).rect.y + only(s).rect.h).toBeLessThanOrEqual(s.title.bbox.y + 1e-6);
    expect(check(d, s, m)).toEqual([]);
  });
});
