// A column may carry a heading (specs/decisions, "A column may carry a heading"): text above the first layer.

import { beforeAll, describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import { showDiagram } from "../../src/cli/show.ts";
import type { OpError } from "../../src/errors.ts";
import { layout } from "../../src/layout/index.ts";
import { diffDiagrams } from "../../src/model/diff/index.ts";
import { writeGrafical } from "../../src/model/grafical-format.ts";
import {
  applyOps,
  type Diagram,
  type Op,
  readDiagram,
  writeDiagram,
} from "../../src/model/index.ts";
import { renderSvg } from "../../src/render/index.ts";
import type { Rect } from "../../src/scene.ts";
import { createMeasurer } from "../../src/text/index.ts";
import type { Measurer } from "../../src/text/types.ts";
import { e, n } from "../fixtures/build.ts";

let m: Measurer;
beforeAll(async () => {
  m = await createMeasurer();
});

function ok(d: Diagram, ops: Op[]): Diagram {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}
function fail(d: Diagram, ops: Op[]): OpError[] {
  const r = applyOps(d, ops);
  if (!("errors" in r)) throw new Error("expected errors");
  return r.errors;
}

/** Two layers, two columns: web and the cache on the left, api and the db on the right. */
const base: Diagram = {
  grafical: 1,
  title: "T",
  layers: [
    { id: "top", nodes: [n("web", "Web", "service", "m"), n("api", "API", "service", "m")] },
    { id: "low", nodes: [n("cache", "Cache", "store", "m"), n("db", "DB", "store", "m")] },
  ],
  edges: [e("web", "cache", "call"), e("api", "db", "call")],
};

const columned = ok(base, [
  { op: "column.set", ids: ["left"] },
  { op: "node.set", ids: ["web", "cache"], column: "left" },
  { op: "column.set", ids: ["right"] },
  { op: "node.set", ids: ["api", "db"], column: "right" },
]);

const headed = (extra: Op[] = []) =>
  ok(columned, [
    { op: "column.set", ids: ["left"], label: "Now" },
    { op: "column.set", ids: ["right"], label: "Later" },
    ...extra,
  ]);

describe("a column's heading in the model", () => {
  it("is set, changed and cleared, and its fraction goes with it", () => {
    const d = headed();
    expect(d.columns).toEqual([
      { id: "left", label: "Now" },
      { id: "right", label: "Later" },
    ]);
    const at = ok(d, [{ op: "label.set", ids: ["left"], at: "0.25" }]);
    expect(at.columns?.[0]).toEqual({ id: "left", label: "Now", labelAt: 0.25 });
    expect(ok(at, [{ op: "column.set", ids: ["left"], label: "Soon" }]).columns?.[0]).toEqual({
      id: "left",
      label: "Soon",
      labelAt: 0.25,
    });
    expect(ok(at, [{ op: "column.set", ids: ["left"], label: "-" }]).columns?.[0]).toEqual({
      id: "left",
    });
    expect(ok(at, [{ op: "label.set", ids: ["left"], at: "-" }]).columns?.[0]).toEqual({
      id: "left",
      label: "Now",
    });
  });

  it("takes a fraction and no side or place", () => {
    const d = headed();
    expect(fail(d, [{ op: "label.set", ids: ["left"], side: "top" }])[0]?.code).toBe("bad-value");
    expect(fail(d, [{ op: "label.set", ids: ["left"], place: "outside" }])[0]?.code).toBe(
      "bad-value",
    );
  });

  it("is written as a label block and read back byte for byte", () => {
    const d = ok(headed(), [{ op: "label.set", ids: ["right"], at: "1" }]);
    const text = writeGrafical(d);
    expect(text).toContain("<label> left-label {");
    expect(text).toContain('text: "Now"');
    const back = readDiagram(text);
    expect(Array.isArray(back) ? undefined : back).toEqual(d);
    expect(writeGrafical(back as Diagram)).toBe(text);
    expect(writeDiagram(back as Diagram)).toBe(writeDiagram(d));
    expect(showDiagram(d)).toContain('column left "Now"');
  });

  it("writes nothing new for a column with no heading", () => {
    const text = writeGrafical(columned);
    expect(text).not.toContain("<label> left-label");
    expect(text).not.toContain("<label> right-label");
    expect(
      writeGrafical(ok(headed(), [{ op: "column.set", ids: ["left", "right"], label: "-" }])),
    ).toBe(text);
  });
});

describe("a column's heading in the layout", () => {
  it("lies above the first layer, centred on its column's span", () => {
    const s = layout(headed(), m);
    const left = s.headings?.find((h) => h.id === "left")?.label.bbox as NonNullable<
      typeof s.headings
    >[number]["label"]["bbox"];
    const web = s.nodes.find((x) => x.id === "web")?.rect as { x: number; y: number; w: number };
    const cache = s.nodes.find((x) => x.id === "cache")?.rect as { x: number; w: number };
    const span = {
      x0: Math.min(web.x, cache.x),
      x1: Math.max(web.x + web.w, cache.x + cache.w),
    };
    expect(left.y + left.h).toBeLessThanOrEqual(web.y - 16 + 1);
    expect(left.x + left.w / 2).toBeCloseTo((span.x0 + span.x1) / 2, 0);
    // Below the title.
    expect(left.y).toBeGreaterThan(s.title.bbox.y + s.title.bbox.h);
    expect(s.headings?.map((h) => h.id)).toEqual(["left", "right"]);
  });

  it("lies above a group's head at the first layer", () => {
    const d = ok(headed(), [
      { op: "group.set", ids: ["sys"], label: "System" },
      { op: "node.set", ids: ["web", "api"], group: "sys" },
    ]);
    const s = layout(d, m);
    const g = s.groups?.find((x) => x.id === "sys");
    const h = s.headings?.[0]?.label.bbox;
    expect(g).toBeDefined();
    expect((h?.y ?? 0) + (h?.h ?? 0)).toBeLessThanOrEqual(g?.rect.y ?? 0);
  });

  it("puts the heading where its fraction says", () => {
    const at = (f: string) =>
      layout(ok(headed(), [{ op: "label.set", ids: ["left"], at: f }]), m).headings?.[0]?.label
        .bbox as { x: number; w: number };
    const web = layout(headed(), m).nodes.find((x) => x.id === "web")?.rect as { x: number };
    expect(at("0").x).toBeCloseTo(web.x, 0);
    expect(at("1").x + at("1").w).toBeGreaterThan(at("0").x + at("0").w);
  });

  it("wraps a long heading at its column's width", () => {
    const d = ok(headed(), [
      { op: "column.set", ids: ["left"], label: "Planning, build and the launch of it all" },
    ]);
    const s = layout(d, m);
    const h = s.headings?.[0]?.label;
    expect(new Set(h?.runs.map((r) => r.y)).size).toBeGreaterThan(1);
    const web = s.nodes.find((x) => x.id === "web")?.rect as { x: number; w: number };
    expect(h?.bbox.w).toBeLessThanOrEqual(web.w + 1);
  });

  it("changes nothing when no column has a heading", () => {
    const s = layout(columned, m);
    expect(s.headings).toBeUndefined();
    const cleared = ok(headed(), [{ op: "column.set", ids: ["left", "right"], label: "-" }]);
    expect(layout(cleared, m)).toEqual(s);
    const h = layout(headed(), m);
    expect(h.nodes[0]?.rect.y).toBeGreaterThan(s.nodes[0]?.rect.y as number);
  });

  it("draws no heading for a column with no node", () => {
    const d = ok(headed(), [{ op: "column.set", ids: ["empty"], label: "Nobody" }]);
    expect(layout(d, m).headings?.map((x) => x.id)).toEqual(["left", "right"]);
  });
});

describe("an edge near a column's heading", () => {
  /**
   * No route the engine draws runs above the first layer, so an edge is put near the heading in the scene itself:
   * the check reads the scene, and the heading is the agent's to move.
   */
  const near = (dy: number) => {
    const d = headed();
    const s = layout(d, m);
    const h = s.headings?.[0]?.label.bbox as { x: number; y: number; w: number; h: number };
    const edge = s.edges[0] as (typeof s.edges)[number];
    const x = h.x + h.w / 2;
    edge.points = [
      { x, y: h.y + h.h + dy },
      { x, y: h.y + h.h + dy + 40 },
    ];
    return { d, s, id: edge.id };
  };

  it("is title-blocked, naming the column and the edges", () => {
    const { d, s, id } = near(2);
    const found = check(d, s, m).filter((x) => x.code === "title-blocked");
    expect(found.map((x) => x.elements)).toEqual([["left", id]]);
    expect(found[0]?.owner).toBe("agent");
    expect(found[0]?.facts).toEqual({});
  });

  it("is clear 6 px or more from it, or when nothing runs there", () => {
    const { d, s } = near(7);
    expect(check(d, s, m).some((x) => x.code === "title-blocked")).toBe(false);
    const plain = headed();
    expect(check(plain, layout(plain, m), m).some((x) => x.code === "title-blocked")).toBe(false);
  });
});

describe("a column's heading in the picture", () => {
  it("is in the SVG", () => {
    const svg = renderSvg(layout(headed(), m));
    expect(svg).toContain("Now");
    expect(svg).toContain("Later");
    expect(renderSvg(layout(columned, m))).not.toContain("Later");
  });
});

describe("a column's heading in a diff", () => {
  const replay = (from: Diagram, to: Diagram) => {
    const r = applyOps(from, diffDiagrams(from, to));
    if ("errors" in r) throw new Error(JSON.stringify(r.errors));
    expect(writeDiagram(r.diagram)).toBe(writeDiagram(to));
  };

  it("replays from nothing and back, with a fraction", () => {
    const d = ok(headed(), [{ op: "label.set", ids: ["right"], at: "0.75" }]);
    const from = applyOps(null, diffDiagrams(null, d));
    if ("errors" in from) throw new Error(JSON.stringify(from.errors));
    expect(writeDiagram(from.diagram)).toBe(writeDiagram(d));
    replay(d, columned);
    replay(columned, d);
    replay(headed(), d);
    replay(d, headed());
  });

  it("says a new, changed and cleared heading as column --set --label", () => {
    expect(diffDiagrams(columned, headed()).filter((o) => o.op === "column.set")).toEqual([
      { op: "column.set", ids: ["left"], label: "Now" },
      { op: "column.set", ids: ["right"], label: "Later" },
    ]);
    const changed = ok(headed(), [{ op: "column.set", ids: ["left"], label: "Soon" }]);
    expect(diffDiagrams(headed(), changed)).toEqual([
      { op: "column.set", ids: ["left"], label: "Soon" },
    ]);
    expect(diffDiagrams(headed(), columned)).toEqual([
      { op: "column.set", ids: ["left"], label: "-" },
      { op: "column.set", ids: ["right"], label: "-" },
    ]);
  });
});

describe("text seated after the headings", () => {
  const noted = () =>
    ok(headed(), [
      { op: "diagram.set", columnGap: "240" },
      { op: "note.set", ids: ["web"], text: "Starts in January." },
      { op: "note.set", ids: ["api"], text: "Owned by the payments team." },
    ]);
  const overlaps = (a: Rect, b: Rect) =>
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it("keeps a note's card off every heading", () => {
    const s = layout(noted(), m);
    const cards = (s.notes ?? []).flatMap((x) => (x.card === undefined ? [] : [x.card]));
    for (const h of s.headings ?? []) {
      for (const c of cards) expect(overlaps(h.label.bbox, c)).toBe(false);
    }
    expect(s.notes?.some((x) => x.blocked !== true)).toBe(true);
    expect(check(noted(), s, m).some((x) => x.code === "label-collision")).toBe(false);
  });

  it("is found by the check when a card lies over a heading", () => {
    const d = noted();
    const s = layout(d, m);
    const h = s.headings?.[0]?.label.bbox as Rect;
    const note = s.notes?.[0] as NonNullable<typeof s.notes>[number];
    note.card = { x: h.x, y: h.y, w: h.w + 20, h: h.h + 10 };
    const found = check(d, s, m).filter((x) => x.code === "label-collision");
    expect(found.map((x) => x.elements)).toContainEqual(["left", note.on]);
    expect(found[0]?.owner).toBe("engine");
  });
});
