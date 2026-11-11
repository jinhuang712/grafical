// Texts in the picture (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot", "A text is the picture's own words, and a note is words
// about one object"): words alone in a cell, at a side or at the foot, clear of every node and edge, the picture growing to hold them.

import { beforeAll, describe, expect, it } from "vitest";
import { drawing, drawingText, warningsOf } from "../../src/check/drawing.ts";
import { segmentCrossesRect, segmentsOf } from "../../src/check/geometry.ts";
import { check } from "../../src/check/index.ts";
import { layout, layoutFramed } from "../../src/layout/index.ts";
import { applyOps, type Diagram, type Op } from "../../src/model/index.ts";
import { renderSvg } from "../../src/render/svg.ts";
import type { Rect, Scene, SceneText } from "../../src/scene.ts";
import { createMeasurer } from "../../src/text/index.ts";
import type { Measurer } from "../../src/text/types.ts";
import { TEXT } from "../../src/theme/geometry.ts";
import { THEMES } from "../../src/theme/themes.ts";
import { catalogSync } from "../fixtures/catalog-sync.ts";
import { catalogSyncGrouped } from "../fixtures/catalog-sync-grouped.ts";
import { nested } from "../fixtures/nested.ts";
import { d10 } from "./stability.ts";

let m: Measurer;
beforeAll(async () => {
  m = await createMeasurer();
});

function ok(d: Diagram | null, ops: Op[]): Diagram {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}

/** Four layers: two callers, a service, a store, and one edge that runs past the middle layers. */
const base = ok(null, [
  { op: "diagram.set", title: "Checkout", subtitle: "What broke, and what is fixed." },
  { op: "layer.set", ids: ["edge", "app", "data"] },
  { op: "node.set", ids: ["web"], label: "Web shop", layer: "edge" },
  { op: "node.set", ids: ["mobile"], label: "Mobile app", layer: "edge", last: true },
  { op: "node.set", ids: ["cart"], label: "Cart", layer: "app" },
  { op: "node.set", ids: ["pay"], label: "Payments", layer: "app", last: true },
  { op: "node.set", ids: ["db"], label: "Orders DB", type: "store", layer: "data" },
  { op: "edge.set", ids: ["web-cart"], from: "web", to: "cart" },
  { op: "edge.set", ids: ["mobile-cart"], from: "mobile", to: "cart" },
  { op: "edge.set", ids: ["cart-pay"], from: "cart", to: "pay" },
  { op: "edge.set", ids: ["cart-db"], from: "cart", to: "db" },
  { op: "edge.set", ids: ["web-db"], from: "web", to: "db", label: "reads" },
]);

const words = "All times are UTC. Retries were off during the outage.";
const text = (place: Record<string, unknown>, id = "utc"): Op =>
  ({ op: "text.set", ids: [id], text: words, ...place }) as Op;

const overlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const inside = (r: Rect, s: Scene) =>
  r.x >= 0 && r.y >= 0 && r.x + r.w <= s.width + 1e-6 && r.y + r.h <= s.height + 1e-6;
const only = (s: Scene, id = "utc") => s.texts?.find((t) => t.id === id) as SceneText;

/** Nothing in the scene shares room with a text: no node, no other text, no title, subtitle, caption or label. */
function clear(s: Scene, id: string): void {
  const x = only(s, id);
  expect(inside(x.rect, s)).toBe(true);
  for (const n of s.nodes) expect(overlap(n.rect, x.rect)).toBe(false);
  for (const o of s.texts ?? []) if (o.id !== id) expect(overlap(o.rect, x.rect)).toBe(false);
  for (const t of [s.title, s.subtitle, s.note]) {
    if (t !== undefined) expect(overlap(t.bbox, x.rect)).toBe(false);
  }
  for (const e of s.edges) {
    expect(segmentsOf(e.points).some((g) => segmentCrossesRect(g, x.rect))).toBe(false);
    if (e.label !== undefined) expect(overlap(e.label.bbox, x.rect)).toBe(false);
  }
}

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
    expect(svg).toContain('fill="#4b525c"');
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

describe("a text is no node", () => {
  const d = ok(base, [text({ layer: "app", after: "cart" }), text({ foot: "on" }, "f")]);
  let s: Scene;
  beforeAll(() => {
    s = layout(d, m);
  });

  it("brings no lonely-node, and is no node of the drawing's counts", () => {
    const dr = drawing(d, s);
    expect(
      warningsOf(dr, d)
        .map((w) => JSON.stringify(w.facts))
        .join(),
    ).not.toContain("utc");
    expect(dr.counts.nodes).toBe(5);
    expect(dr.nodes.map((n) => n.id)).not.toContain("utc");
  });

  it("is a record of its own in show --drawn", () => {
    const dr = drawing(d, s);
    expect(dr.texts.map((x) => [x.id, x.place, x.in, x.at])).toEqual([
      ["utc", "cell", "app", null],
      ["f", "foot", null, null],
    ]);
    const lines = drawingText(dr)
      .split("\n")
      .filter((l) => l.startsWith("text "));
    expect(lines).toEqual([
      expect.stringMatching(/^text id=utc place=cell in=app at=- width=\d+ height=\d+ lines=\d+$/),
      expect.stringMatching(/^text id=f place=foot in=- at=- width=\d+ height=\d+ lines=1$/),
    ]);
    const side = ok(base, [text({ side: "left", at: "0.5" })]);
    expect(drawing(side, layout(side, m)).texts[0]).toMatchObject({
      place: "side",
      in: "left",
      at: 0.5,
    });
  });

  it("is checked: an edge across a text, or two texts on each other, would be a defect", () => {
    // A hand-moved text on a node is caught by the overlap check.
    const bad: Scene = {
      ...s,
      texts: (s.texts ?? []).map((t) =>
        t.id === "utc" ? { ...t, rect: { ...(s.nodes[0] as { rect: Rect }).rect } } : t,
      ),
    };
    const codes = check(d, bad, m).map((x) => x.code);
    expect(codes).toContain("node-overlap");
    const across: Scene = {
      ...s,
      texts: (s.texts ?? []).map((t) => {
        const e = s.edges[0]?.points[0] as { x: number; y: number };
        return t.id === "utc"
          ? {
              ...t,
              rect: { x: e.x - 20, y: e.y - 2, w: 40, h: 40 },
              text: { ...t.text, bbox: { x: e.x - 20, y: e.y - 2, w: 40, h: 40 } },
            }
          : t;
      }),
    };
    expect(check(d, across, m).map((x) => x.code)).toEqual(
      expect.arrayContaining(["edge-through-node", "text-crossing"]),
    );
  });

  it("an edge label does not lie on it", () => {
    const labelled = ok(base, [text({ layer: "app", after: "pay" })]);
    const sc = layout(labelled, m);
    for (const e of sc.edges) if (e.label) expect(overlap(e.label.bbox, only(sc).rect)).toBe(false);
  });
});

describe("a card and a badge keep clear of a text", () => {
  const first = catalogSyncGrouped.layers[0]?.id as string;

  it("a note's card keeps off the texts of the drawing", () => {
    const d = ok(catalogSyncGrouped, [
      { op: "note.set", ids: ["catalog-api"], text: "owned by the storefront team" },
      text({ side: "right", at: "0.5" }, "r"),
      text({ side: "left", at: "0.5" }, "l"),
      text({ layer: first, last: true }),
    ]);
    const s = layout(d, m);
    const note = (s.notes ?? [])[0];
    expect(note?.card).toBeDefined();
    if (note?.blocked !== true) {
      for (const t of s.texts ?? []) expect(overlap(note?.card as Rect, t.rect)).toBe(false);
    }
    expect(check(d, s, m).filter((x) => x.owner === "engine")).toEqual([]);
  });

  it("a step's badge keeps off the texts of the drawing", () => {
    const d = ok(catalogSyncGrouped, [
      { op: "edge.set", ids: ["relay-line_topics"], number: "1" },
      text({ layer: first, last: true }),
    ]);
    const s = layout(d, m);
    for (const e of s.edges) {
      if (e.step === undefined) continue;
      const r = {
        x: e.step.x - e.step.r,
        y: e.step.y - e.step.r,
        w: 2 * e.step.r,
        h: 2 * e.step.r,
      };
      for (const t of s.texts ?? []) expect(overlap(r, t.rect)).toBe(false);
    }
    expect(check(d, s, m).filter((x) => x.owner === "engine")).toEqual([]);
  });

  it("a footnote's list lies below a text at the bottom", () => {
    const d = ok(base, [
      { op: "note.set", ids: ["cart"], text: "Holds the basket", footnote: "on" },
      text({ side: "bottom", at: "0" }),
    ]);
    const s = layout(d, m);
    const list = (s.notes ?? [])[0]?.text.bbox as Rect;
    expect(list.y).toBeGreaterThan(only(s).rect.y + only(s).rect.h - 1e-6);
    expect(check(d, s, m)).toEqual([]);
  });
});

describe("a text and the groups", () => {
  it("between the members of a group splits it, and is refused", () => {
    const d = catalogSyncGrouped;
    const grouped = d.layers.find((l) => l.nodes.filter((n) => n.group !== undefined).length >= 2);
    const [a, b] = grouped?.nodes.filter((n) => n.group === grouped.nodes[0]?.group) ?? [];
    if (grouped === undefined || a === undefined || b === undefined)
      throw new Error("no group of two");
    const between = applyOps(d, [text({ layer: grouped.id, after: a.id })]);
    // Two members that stand side by side are split by a text between them.
    const adjacent = grouped.nodes.indexOf(b) === grouped.nodes.indexOf(a) + 1;
    expect("errors" in between).toBe(adjacent);
    if ("errors" in between) {
      expect(between.errors[0]?.code).toBe("group-split");
      // A text is no node, so the refusal names it as a text.
      expect(between.errors[0]?.facts?.text).toBe("utc");
      expect(between.errors[0]?.facts?.node).toBeUndefined();
    }
  });
});

describe("stability: a text adds no fact to the others", () => {
  for (const [name, d] of [
    ["catalog-sync", catalogSync],
    ["catalog-sync-grouped", catalogSyncGrouped],
    ["nested", nested],
  ] as const) {
    it(`${name}: a text in one layer keeps every other node's layer, order, group, lane and alignment`, () => {
      const out: string[] = [];
      for (const l of d.layers) {
        const first = l.nodes[0];
        const last = l.nodes[l.nodes.length - 1];
        for (const place of [{ first: true }, { last: true }]) {
          const r = applyOps(d, [text({ layer: l.id, ...place })]);
          // A text a group would not hold is refused, as the model does for a node.
          if ("errors" in r || first === undefined || last === undefined) continue;
          const report = d10(layoutFramed(d, m), layoutFramed(r.diagram, m), d, r.diagram, {
            nodes: [],
            edges: [],
          });
          out.push(...report.violations.map((v) => `${l.id}: ${v}`));
          expect(
            check(r.diagram, layout(r.diagram, m), m).filter((x) => x.owner === "engine"),
          ).toEqual([]);
        }
      }
      expect(out).toEqual([]);
    });
  }

  it("a diagram that never had a text, or lost its texts, is laid out as it was", () => {
    const s = layout(base, m);
    const d = ok(base, [text({ layer: "app", after: "cart" }), text({ foot: "on" }, "f")]);
    const gone = ok(d, [{ op: "text.remove", ids: ["utc", "f"] }]);
    expect(JSON.stringify(layout(gone, m))).toBe(JSON.stringify(s));
    expect(s.texts).toBeUndefined();
  });
});

describe("a text in every stylesheet", () => {
  it("is drawn in the colour of a group's label", () => {
    const d = ok(base, [text({ foot: "on" })]);
    for (const [name, theme] of Object.entries(THEMES)) {
      expect(theme.paint.text.text).toBe(theme.paint.text.groupLabel);
      const svg = renderSvg(layout({ ...d, stylesheet: name }, m));
      expect(svg).toContain(`fill="${theme.paint.text.text}" xml:space="preserve">All times`);
    }
  });
});
