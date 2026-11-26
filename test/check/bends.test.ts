// Edges bent for no reason (specs/decisions, "Who chose is punished"): between nodes in neighbouring layers, when one
// x would have served both ends, the edge runs straight, and a bend is an engine defect.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import { layout } from "../../src/layout/index.ts";
import type { PlacedText, Scene, SceneEdge, SceneNode } from "../../src/layout/scene.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { readDiagram } from "../../src/pipeline/apply.ts";
import { createMeasurer, createStubMeasurer } from "../../src/text/index.ts";
import { defaultNodePaint } from "../../src/theme/paint.ts";
import { PAINT } from "../../src/theme/themes.ts";
import { labels, layered } from "../fixtures/build.ts";

const m = await createMeasurer();

const label: PlacedText = {
  role: "node-label",
  runs: [],
  bbox: { x: 0, y: 0, w: 0, h: 0 },
};
const makeNode = (id: string, layer: string, x: number, y: number): SceneNode => ({
  id,
  layer,
  kind: "service",
  shape: "box",
  paint: defaultNodePaint(PAINT),
  rect: { x, y, w: 160, h: 48 },
  texts: [],
});
const makeEdge = (id: string, from: string, to: string, pts: [number, number][]): SceneEdge => ({
  id,
  from,
  to,
  kind: "call",
  points: pts.map(([x, y]) => ({ x, y })),
});
const scene = (edges: SceneEdge[]): Scene => ({
  width: 400,
  height: 300,
  title: label,
  layers: [
    { id: "top", band: { x: 0, y: 40, w: 400, h: 48 }, label },
    { id: "low", band: { x: 0, y: 200, w: 400, h: 48 }, label },
  ],
  nodes: [makeNode("a", "top", 40, 40), makeNode("b", "low", 60, 200)],
  edges,
});
const diagram: Diagram = {
  grafical: 1,
  title: "T",
  ...layered([
    { id: "top", nodes: [{ id: "a", label: "a", kind: "service", size: "m" }] },
    { id: "low", nodes: [{ id: "b", label: "b", kind: "service", size: "m" }] },
  ]),
  labels: labels({ top: "Top", low: "Low" }),
  edges: [{ id: "a-b", from: "a", to: "b", kind: "call" }],
};

describe('edges bent for no reason (specs/decisions, "Who chose is punished")', () => {
  it("are an engine defect when one x would have served both ends", () => {
    const bent = makeEdge("a-b", "a", "b", [
      [150, 88],
      [150, 140],
      [130, 140],
      [130, 200],
    ]);
    const found = check(diagram, scene([bent]), createStubMeasurer());
    expect(found.map((d) => [d.code, d.owner, d.elements])).toEqual([
      ["needless-bend", "engine", ["a-b"]],
    ]);
    const straight = makeEdge("a-b", "a", "b", [
      [140, 88],
      [140, 200],
    ]);
    expect(check(diagram, scene([straight]), createStubMeasurer())).toEqual([]);
    // A port outside the other node's side cannot meet it straight: no defect.
    const wide = makeEdge("a-b", "a", "b", [
      [52, 88],
      [52, 140],
      [80, 140],
      [80, 200],
    ]);
    expect(check(diagram, scene([wide]), createStubMeasurer())).toEqual([]);
  });

  it("run straight between a busy node and the node under it", () => {
    // The public brief's draft: catalog-sync has eight edges on its bottom side, two of
    // them to and from its retry topic right under it.
    const file = join(import.meta.dirname, "../fixtures/catalog-sync-help3.grafical");
    const d = readDiagram(readFileSync(file, "utf8")) as Diagram;
    const s = layout(d, m);
    for (const id of ["sync-retry-topic", "retry-topic-sync"]) {
      expect(s.edges.find((e) => e.id === id)?.points.length, id).toBe(2);
    }
    expect(check(d, s, m)).toEqual([]);
  });

  // Found on 2026-10-15 in a two-zone cloud diagram: web-b's top side also takes the edge from the load
  // balancer, and a group label there keeps both ports right of the NAT gateway's port above. The edge
  // up to the gateway takes the gateway's port along and runs straight. Since 2026-10-17 no label moves a
  // port, and the file states three subnets' labels at places the title-blocked refusal named clear.
  it("run straight from a node whose side another edge shares", () => {
    const file = join(import.meta.dirname, "../fixtures/two-zones.grafical");
    const d = readDiagram(readFileSync(file, "utf8")) as Diagram;
    expect(check(d, layout(d, m), m)).toEqual([]);
  });

  // Found on 2026-10-18 in round p1g, in a draft of the public 50-component brief: the edge from Kafka
  // events up to the wave planner right above it bent twice. Another edge from the events' top runs
  // across its gutter to the indexer, and crosses it where it bends as much as it would where it runs
  // straight, so the wave planner's port moves over the events' port.
  it("run straight up past an edge they cross either way", () => {
    const file = join(import.meta.dirname, "../fixtures/grocer.grafical");
    const d = readDiagram(readFileSync(file, "utf8")) as Diagram;
    expect(check(d, layout(d, m), m)).toEqual([]);
  });
});
