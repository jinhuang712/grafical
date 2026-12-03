// Walls in the picture (specs/decisions, "Walls as space"): space where they run, a dashed divider when
// labelled, and an edge through one that it does not allow.

import { describe, expect, it } from "vitest";
import { drawing, drawingText } from "../../src/check/drawing.ts";
import { check } from "../../src/check/index.ts";
import type { Rect } from "../../src/core/geometry.ts";
import { WALL } from "../../src/layout/base/sizes.ts";
import { layout } from "../../src/layout/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { ok } from "../fixtures/apply.ts";
import { catalogSyncGrouped as fx } from "../fixtures/diagrams.ts";

const m = await createMeasurer();

const net = (label?: string): Op => ({
  op: "wall.set",
  ids: ["net"],
  between: "upstream,callers",
  and: "catalog-sync,catalog-api",
  allow: "relay,handlers",
  ...(label === undefined ? {} : { label }),
});

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

describe('a wall across (specs/decisions, "Walls as space")', () => {
  it("is space below the upper side's lowest layer, as long as the sides' nodes", () => {
    const before = layout(fx, m);
    const scene = layout(ok(fx, [net()]), m);
    const wall = scene.walls?.[0];
    expect(wall).toMatchObject({ id: "net", run: "across", rect: { h: WALL.space } });
    if (wall === undefined) throw new Error("no wall");
    const node = (s: typeof scene, id: string) => s.nodes.find((n) => n.id === id)?.rect as Rect;
    // The layer above keeps its place; the layers below move down by the wall's space.
    expect(node(scene, "upstream").y).toBe(node(before, "upstream").y);
    expect(node(scene, "relay").y - node(before, "relay").y).toBeGreaterThanOrEqual(WALL.space);
    expect(wall.rect.y).toBeGreaterThanOrEqual(
      node(scene, "upstream").y + node(scene, "upstream").h,
    );
    // Nothing is placed in it: no node, and no group's frame or label.
    for (const n of scene.nodes) expect(overlaps(n.rect, wall.rect)).toBe(false);
    for (const g of scene.groups ?? []) {
      expect(overlaps(g.rect, wall.rect)).toBe(false);
      expect(overlaps(g.label.bbox, wall.rect)).toBe(false);
    }
    // From the leftmost node of either side to the rightmost, and a reach past them.
    const groups = (scene.groups ?? []).filter(
      (g) => g.id === "catalog-sync" || g.id === "catalog-api",
    );
    const left = Math.min(node(scene, "upstream").x, ...groups.map((g) => g.rect.x));
    expect(wall.rect.x).toBe(left - WALL.reach);
    // Without a label it draws nothing.
    expect(wall.line).toBeUndefined();
    expect(wall.label).toBeUndefined();
  });

  it("with a label draws a dashed divider through its middle, the label clear of edges", () => {
    const d = ok(fx, [net("private network")]);
    const scene = layout(d, m);
    const wall = scene.walls?.[0];
    if (wall?.line === undefined || wall.label === undefined) throw new Error("no divider");
    const mid = wall.rect.y + wall.rect.h / 2;
    expect(wall.line).toEqual({
      a: { x: wall.rect.x, y: mid },
      b: { x: wall.rect.x + wall.rect.w, y: mid },
    });
    expect(wall.label.bbox.y + wall.label.bbox.h).toBeLessThanOrEqual(mid);
    expect(wall.label.bbox.y).toBeGreaterThanOrEqual(wall.rect.y);
    expect(check(d, scene, m)).toEqual([]);
  });

  // Until 2026-10-17 such a label went across the picture past the wall's end, or left of
  // everything in a second layout (specs/decisions, "A text the engine seats moves no node and no edge").
  it("refuses a label no place along the wall holds clear of the edges, and keeps it on the wall", () => {
    const d = ok(fx, [
      net("the private network that no request from outside may cross on its way to the catalog"),
    ]);
    const scene = layout(d, m);
    const wall = scene.walls?.[0];
    if (wall?.line === undefined || wall.label === undefined) throw new Error("no divider");
    expect(wall.blocked).toBe(true);
    expect(wall.label.bbox.x).toBe(wall.rect.x + WALL.reach);
    expect(wall.line.a.x).toBe(wall.rect.x);
    expect(wall.line.b.x).toBe(wall.rect.x + wall.rect.w);
    expect(check(d, scene, m)).toEqual([
      {
        code: "label-blocked",
        owner: "agent",
        elements: ["net", "upstream-relay"],
        facts: { is: "wall" },
      },
    ]);
    // Dropping the label is a change grafical accepts, and the wall stays as space.
    const bare = ok(d, [{ op: "wall.set", ids: ["net"], label: "-" }]);
    expect(check(bare, layout(bare, m), m)).toEqual([]);
  });

  it("keeps out an edge it does not allow, and reports one drawn through it unless it allows the edge", () => {
    const d = ok(fx, [
      net(),
      { op: "node.set", ids: ["ops"], layer: "sources", label: "ops console", before: "callers" },
      { op: "edge.set", ids: ["ops-geo"], from: "ops", to: "geo" },
    ]);
    const crossed = (diagram: typeof d, scene: ReturnType<typeof layout>) =>
      check(diagram, scene, m).filter((x) => x.code === "wall-crossed");
    // The edge ends at neither side: the router takes it round the wall.
    const scene = layout(d, m);
    expect(crossed(d, scene)).toEqual([]);
    // Drawn straight down through the wall, only the drawing finds it.
    const wall = scene.walls?.[0];
    if (wall === undefined) throw new Error("no wall");
    const x = wall.rect.x + wall.rect.w / 2;
    const through = {
      ...scene,
      edges: scene.edges.map((e) =>
        e.id === "ops-geo"
          ? {
              ...e,
              points: [
                { x, y: wall.rect.y - 8 },
                { x, y: wall.rect.y + wall.rect.h + 8 },
              ],
            }
          : e,
      ),
    };
    expect(crossed(d, through)).toEqual([
      {
        code: "wall-crossed",
        owner: "agent",
        elements: ["ops-geo", "net"],
        facts: {},
      },
    ]);
    const allowed = ok(d, [{ op: "wall.set", ids: ["net"], allow: "relay,handlers,ops" }]);
    expect(check(allowed, layout(allowed, m), m)).toEqual([]);
    expect(crossed(allowed, through)).toEqual([]);
  });

  it("up and down, is space between the columns of its sides, in the layers they span", () => {
    const d = ok(fx, [
      {
        op: "wall.set",
        ids: ["split"],
        between: "catalog-sync",
        and: "catalog-api,mongo",
        allow: "mongo",
        label: "team boundary",
      },
    ]);
    const scene = layout(d, m);
    const wall = scene.walls?.[0];
    if (wall?.line === undefined || wall.label === undefined) throw new Error("no wall");
    expect(wall.run).toBe("beside");
    expect(wall.rect.w).toBeGreaterThanOrEqual(WALL.space);
    const sync = scene.groups?.find((g) => g.id === "catalog-sync")?.rect as Rect;
    const mongo = scene.nodes.find((n) => n.id === "mongo")?.rect as Rect;
    expect(wall.rect.x).toBeGreaterThanOrEqual(sync.x + sync.w);
    expect(wall.rect.x + wall.rect.w).toBeLessThanOrEqual(mongo.x);
    for (const n of scene.nodes) expect(overlaps(n.rect, wall.rect)).toBe(false);
    // The label at the top, the dashed line on below it through the middle.
    const mid = wall.rect.x + wall.rect.w / 2;
    expect(wall.line.a.x).toBe(mid);
    expect(wall.line.b).toEqual({ x: mid, y: wall.rect.y + wall.rect.h });
    expect(wall.label.bbox.y + wall.label.bbox.h).toBeLessThanOrEqual(wall.line.a.y);
    expect(check(d, scene, m)).toEqual([]);
  });

  it("show --drawn names how long and thick it is, and the edges through it", () => {
    const d = ok(fx, [net()]);
    const dr = drawing(d, layout(d, m));
    expect(dr.walls).toEqual([
      expect.objectContaining({
        id: "net",
        run: "across",
        space: WALL.space,
        edges: ["callers-handlers", "upstream-relay"],
      }),
    ]);
    expect(drawingText(dr)).toMatch(
      /\nwall id=net run=across length=\d+ space=48 edges=callers-handlers,upstream-relay\n/,
    );
  });
});
