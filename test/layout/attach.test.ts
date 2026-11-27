// Nodes attached to a side of another node (specs/decisions, "Where a thing sits is said by eight relations, each held
// exactly"): each side sits at the column gap or the row gap from its node, centred on it, and takes room as part of
// it, so that the nodes beside them stand aside and keep their order.

import { describe, expect, it } from "vitest";
import { drawing, warningsOf } from "../../src/check/drawing.ts";
import { check } from "../../src/check/index.ts";
import type { Rect } from "../../src/core/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { go } from "../fixtures/apply.ts";

const m = createStubMeasurer();

/** One layer: a large API between a web node and a database, and no edge. */
const row = go(
  null,
  { op: "diagram.set", title: "t" },
  { op: "layer.set", ids: ["mid"] },
  { op: "node.set", ids: ["web"], layer: "mid", label: "Web" },
  { op: "node.set", ids: ["api"], layer: "mid", label: "Order API", size: "l", last: true },
  { op: "node.set", ids: ["db"], layer: "mid", label: "DB", type: "store", last: true },
);

/** `d` with a small node attached to `anchor` on `side`. */
const attach = (d: Diagram, id: string, anchor: string, side: string) =>
  go(d, { op: "node.set", ids: [id], label: id, size: "s", attach: anchor, side });

const rects = (d: Diagram) => new Map(layout(d, m).nodes.map((n) => [n.id, n.rect]));
const rectOf = (r: Map<string, Rect>, id: string): Rect => {
  const x = r.get(id);
  if (x === undefined) throw new Error(`no node ${id}`);
  return x;
};
const centreX = (r: Rect) => r.x + r.w / 2;
const centreY = (r: Rect) => r.y + r.h / 2;
/** From the right of `a` to the left of `b`. */
const across = (a: Rect, b: Rect) => b.x - (a.x + a.w);
/** From the bottom of `a` to the top of `b`. */
const down = (a: Rect, b: Rect) => b.y - (a.y + a.h);

/** The default column gap and row gap. */
const COLUMN_GAP = 32;
const ROW_GAP = 40;
/** At least how long an arrowhead of a plain edge reaches back along it. */
const ARROWHEAD = 6;

describe('attached nodes (specs/decisions, "Where a thing sits is said by eight relations, each held exactly")', () => {
  it("sit left and right at the column gap, centred on their node though their heights differ", () => {
    // A diamond keeps its own height, so the node beside it is shorter.
    const d = attach(
      attach(go(row, { op: "node.set", ids: ["api"], type: "decision" }), "l", "api", "left"),
      "r",
      "api",
      "right",
    );
    const r = rects(d);
    const api = rectOf(r, "api");
    expect(rectOf(r, "r").h).toBeLessThan(api.h);
    expect(across(api, rectOf(r, "r"))).toBe(COLUMN_GAP);
    expect(across(rectOf(r, "l"), api)).toBe(COLUMN_GAP);
    expect(centreY(rectOf(r, "r"))).toBe(centreY(api));
    expect(centreY(rectOf(r, "l"))).toBe(centreY(api));
  });

  it("sit above and below in rows of their own, at the row gap and centred across", () => {
    const d = attach(attach(row, "t", "api", "top"), "b", "api", "bottom");
    const r = rects(d);
    const api = rectOf(r, "api");
    expect(rectOf(r, "t").w).toBeLessThan(api.w);
    expect(down(rectOf(r, "t"), api)).toBe(ROW_GAP);
    expect(down(api, rectOf(r, "b"))).toBe(ROW_GAP);
    expect(centreX(rectOf(r, "t"))).toBe(centreX(api));
    expect(centreX(rectOf(r, "b"))).toBe(centreX(api));
    // Each is drawn in a row the engine adds, which output names "-".
    const drawn = drawing(d, layout(d, m)).nodes;
    expect(drawn.filter((x) => x.layer === "-").map((x) => x.id)).toEqual(["t", "b"]);
  });

  it("sit at a corner past the node's corner: the column gap across and the row gap down", () => {
    let d = row;
    for (const side of ["top-left", "top-right", "bottom-left", "bottom-right"]) {
      d = attach(d, side, "api", side);
    }
    const r = rects(d);
    const api = rectOf(r, "api");
    for (const side of ["top-left", "bottom-left"])
      expect(across(rectOf(r, side), api)).toBe(COLUMN_GAP);
    for (const side of ["top-right", "bottom-right"])
      expect(across(api, rectOf(r, side))).toBe(COLUMN_GAP);
    for (const side of ["top-left", "top-right"]) expect(down(rectOf(r, side), api)).toBe(ROW_GAP);
    for (const side of ["bottom-left", "bottom-right"])
      expect(down(api, rectOf(r, side))).toBe(ROW_GAP);
  });

  it("add the margins that face each other to the gap", () => {
    const d = go(
      attach(row, "r", "api", "right"),
      { op: "node.set", ids: ["api"], marginRight: "8" },
      { op: "node.set", ids: ["r"], marginLeft: "4" },
    );
    const r = rects(d);
    expect(across(rectOf(r, "api"), rectOf(r, "r"))).toBe(COLUMN_GAP + 8 + 4);
  });

  it("continue a chain outwards, across and down", () => {
    const d = attach(
      attach(attach(attach(row, "x", "api", "right"), "y", "x", "right"), "t", "api", "top"),
      "t2",
      "t",
      "top",
    );
    const r = rects(d);
    expect(across(rectOf(r, "x"), rectOf(r, "y"))).toBe(COLUMN_GAP);
    expect(centreY(rectOf(r, "y"))).toBe(centreY(rectOf(r, "api")));
    expect(down(rectOf(r, "t2"), rectOf(r, "t"))).toBe(ROW_GAP);
    expect(centreX(rectOf(r, "t2"))).toBe(centreX(rectOf(r, "api")));
    // The chain moves with the node it leads back to.
    const moved = rects(go(d, { op: "node.move", ids: ["api"], first: true }));
    expect(across(rectOf(moved, "x"), rectOf(moved, "y"))).toBe(COLUMN_GAP);
    expect(rectOf(moved, "api").x).toBeLessThan(rectOf(moved, "web").x);
  });

  it("take room as part of their node: the nodes beside them stand aside and keep their order", () => {
    const d = attach(attach(row, "r", "api", "right"), "l", "api", "left");
    const r = rects(d);
    expect(across(rectOf(r, "r"), rectOf(r, "db"))).toBe(COLUMN_GAP);
    expect(across(rectOf(r, "web"), rectOf(r, "l"))).toBe(COLUMN_GAP);
    // The layer keeps its order; the attached nodes, in no layer, sit beside their node.
    const drawn = drawing(d, layout(d, m)).nodes.filter((x) => x.layer === "mid");
    expect(drawn.map((x) => x.id)).toEqual(["web", "api", "db"]);
    const xs = ["web", "l", "api", "r", "db"].map((id) => rectOf(r, id).x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    // A node above the root's neighbour stands aside too, for it lies in the root's column grid.
    const top = attach(row, "t", "db", "top");
    const wide = go(top, { op: "node.set", ids: ["t"], size: "l" });
    const w = rects(wide);
    expect(across(rectOf(w, "api"), rectOf(w, "db"))).toBeGreaterThan(
      across(rectOf(rects(row), "api"), rectOf(rects(row), "db")),
    );
    expect(across(rectOf(w, "api"), rectOf(w, "t"))).toBe(COLUMN_GAP);
  });

  it("let an edge into their node from above go round a node attached on top, with no defect", () => {
    const d = attach(
      go(
        row,
        { op: "layer.set", ids: ["up"], first: true },
        { op: "node.set", ids: ["user"], layer: "up", label: "User", type: "actor" },
        { op: "edge.set", ids: ["user-api"], from: "user", to: "api" },
      ),
      "t",
      "api",
      "top",
    );
    const scene = layout(d, m);
    expect(check(d, scene, m)).toEqual([]);
    const edge = scene.edges.find((x) => x.id === "user-api");
    const api = rectOf(rects(d), "api");
    const end = edge?.points.at(-1);
    expect(end?.y).toBe(api.y);
  });

  it("give a labelled edge beside them the room a neighbour's gets, so that its arrowhead shows", () => {
    for (const label of ["reads", "reads the orders it serves"]) {
      const d = go(
        attach(row, "cache", "api", "right"),
        { op: "edge.set", ids: ["api-cache"], from: "api", to: "cache", label },
        { op: "edge.set", ids: ["cache-db"], from: "cache", to: "db", label },
      );
      const scene = layout(d, m);
      expect(check(d, scene, m), label).toEqual([]);
      expect(warningsOf(drawing(d, scene), d).map((w) => w.code)).not.toContain("crowded-label");
      for (const id of ["api-cache", "cache-db"]) {
        const e = scene.edges.find((x) => x.id === id);
        const box = e?.label?.bbox;
        const [start, end] = [e?.points[0], e?.points.at(-1)];
        if (box === undefined || start === undefined || end === undefined) throw new Error(id);
        expect(box.x, `${label} ${id}`).toBeGreaterThan(start.x);
        expect(box.x + box.w, `${label} ${id}`).toBeLessThan(end.x - ARROWHEAD);
      }
    }
  });
});
