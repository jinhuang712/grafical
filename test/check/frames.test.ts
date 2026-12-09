// An edge may cross a frame, a group's, a band's or a lane's, but never runs along its outline: edge-overlap names the
// edge and the frame, and the router keeps every track off a frame's side.

import { describe, expect, it } from "vitest";
import { checkEdgeOverlap } from "../../src/check/edges.ts";
import type { Found } from "../../src/check/found.ts";
import { check } from "../../src/check/index.ts";
import { layout } from "../../src/layout/index.ts";
import type { Scene } from "../../src/layout/scene/scene.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { diskAt } from "../../src/pipeline/disk.ts";
import { loadDiagram } from "../../src/pipeline/pipeline.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { generate } from "../fuzz/gen.ts";

const m = await createMeasurer();
const rect = { x: 100, y: 100, w: 200, h: 120 };
const text = { role: "group-label", runs: [], bbox: { x: 108, y: 104, w: 40, h: 16 } };

/** A scene of one group and one edge drawn through these points. */
function sceneOf(points: { x: number; y: number }[]): Scene {
  return {
    nodes: [],
    groups: [{ id: "g", rect, label: text, members: [] }],
    edges: [{ id: "e", from: "a", to: "b", points }],
  } as unknown as Scene;
}

const overlaps = (s: Scene) => {
  const out: Found[] = [];
  checkEdgeOverlap(s, out);
  return out.map((f) => ({ elements: f.elements, facts: f.facts }));
};

describe("an edge along a frame's side", () => {
  it("is an overlap that names the edge and the frame, 8 px or more within a side's clearance", () => {
    expect(
      overlaps(
        sceneOf([
          { x: 104, y: 40 },
          { x: 104, y: 160 },
        ]),
      ),
    ).toEqual([{ elements: ["e", "g"], facts: { edge: "e", group: "g", shared: 60 } }]);
    expect(
      overlaps(
        sceneOf([
          { x: 150, y: 96 },
          { x: 400, y: 96 },
        ]),
      ),
    ).toHaveLength(1);
  });

  it("is none where the edge crosses the frame, keeps a side's clearance, or shares less than 8 px", () => {
    expect(
      overlaps(
        sceneOf([
          { x: 150, y: 40 },
          { x: 150, y: 300 },
        ]),
      ),
    ).toEqual([]);
    expect(
      overlaps(
        sceneOf([
          { x: 92, y: 40 },
          { x: 92, y: 300 },
        ]),
      ),
    ).toEqual([]);
    expect(
      overlaps(
        sceneOf([
          { x: 104, y: 40 },
          { x: 104, y: 106 },
        ]),
      ),
    ).toEqual([]);
  });
});

/** The defects that say an edge runs along a frame. */
const along = (d: Diagram) =>
  check(d, layout(d, m), m).filter(
    (p) => p.code === "edge-overlap" && (p.facts.group ?? p.facts.layer ?? p.facts.lane),
  );

describe("the router", () => {
  // Found on 2026-12-03: these ran along a group's side or a band's, within a side's clearance.
  it("runs no edge along a frame's side where it once did", () => {
    const d = loadDiagram(diskAt(`${import.meta.dirname}/../fixtures`), "dispatch.grafical");
    expect(along(d as Diagram)).toEqual([]);
    for (const seed of [9, 11, 21, 109, 115, 127, 193]) {
      expect(along(generate(seed, m).diagram)).toEqual([]);
    }
  });
});
