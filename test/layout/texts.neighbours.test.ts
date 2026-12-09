// A text among the other things of the picture: nodes, cards and badges, groups, other operations and stylesheets.

import { beforeAll, describe, expect, it } from "vitest";
import { drawing, drawingText } from "../../src/check/drawing.ts";
import { check } from "../../src/check/index.ts";
import { warningsOf } from "../../src/check/warnings.ts";
import type { Rect } from "../../src/core/geometry.ts";
import { layout, layoutFramed } from "../../src/layout/index.ts";
import type { Scene } from "../../src/layout/scene/scene.ts";
import { nodesIn } from "../../src/objects/places.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { renderSvg } from "../../src/render/svg.ts";
import { THEMES } from "../../src/theme/themes.ts";
import { catalogSync, catalogSyncGrouped, nested } from "../fixtures/diagrams.ts";
import { d10 } from "./stability.ts";
import { base, m, ok, only, overlap, text } from "./texts.shared.ts";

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
    // A text in a cell is solid: an edge across it runs through it, once.
    expect(check(d, across, m).map((x) => x.code)).toContain("edge-through-node");
    expect(check(d, across, m).map((x) => x.code)).not.toContain("text-crossing");
  });

  it("an edge label does not lie on it", () => {
    const labelled = ok(base, [text({ layer: "app", after: "pay" })]);
    const sc = layout(labelled, m);
    const labels = sc.edges.flatMap((e) => (e.label === undefined ? [] : [e.label.bbox]));
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.filter((b) => overlap(b, only(sc).rect))).toEqual([]);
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
    const grouped = d.layers.find(
      (l) => nodesIn(d, l).filter((n) => n.group !== undefined).length >= 2,
    );
    const row = grouped === undefined ? [] : nodesIn(d, grouped);
    const [a, b] = row.filter((n) => n.group === row[0]?.group);
    if (grouped === undefined || a === undefined || b === undefined)
      throw new Error("no group of two");
    const between = applyOps(d, [text({ layer: grouped.id, after: a.id })]);
    // Two members that stand side by side are split by a text between them.
    const adjacent = row.indexOf(b) === row.indexOf(a) + 1;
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
        const first = nodesIn(d, l)[0];
        const last = nodesIn(d, l).at(-1);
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
