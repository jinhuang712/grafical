// What the tests of one subject share, split from one long file.

import { check } from "../../src/check/index.ts";
import type { DefectCode } from "../../src/core/error-codes.ts";
import type { Defect } from "../../src/core/errors.ts";
import type { Rect } from "../../src/core/geometry.ts";
import type { PlacedText, Scene, SceneEdge, SceneNode } from "../../src/layout/scene/scene.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import { createStubMeasurer } from "../../src/text/index.ts";
import type { Measurer } from "../../src/text/types.ts";
import { defaultNodePaint } from "../../src/theme/paint.ts";
import { PAINT } from "../../src/theme/themes.ts";
import { labels, layered } from "../fixtures/build.ts";

export const m = createStubMeasurer();

export function text(role: PlacedText["role"], s: string, x: number, top: number): PlacedText {
  const size = role === "node-label" ? 13 : 11;
  const w = s.length * size * 0.58;
  return {
    role,
    runs: [{ text: s, face: "inter-400", size, x, y: top + size * 0.8 }],
    bbox: { x, y: top, w, h: size },
  };
}

export function node(
  id: string,
  x: number,
  y: number,
  label = id,
  size = { w: 120, h: 48 },
): SceneNode {
  const rect: Rect = { x, y, ...size };
  return {
    id,
    layer: "l",
    kind: "service",
    shape: "box",
    paint: defaultNodePaint(PAINT),
    rect,
    texts: [text("node-label", label, x + 12, y + 12)],
  };
}

export function edge(id: string, from: string, to: string, pts: [number, number][]): SceneEdge {
  return { id, from, to, type: "call", points: pts.map(([x, y]) => ({ x, y })) };
}

export function diagramOf(scene: Scene): Diagram {
  return {
    format: 1,
    title: "T",
    ...layered([
      {
        id: "l",
        nodes: scene.nodes.map((n) => ({ id: n.id, text: n.id, type: "service", size: "m" })),
      },
    ]),
    labels: labels({ l: "L" }),
    edges: scene.edges.map((e) => ({ id: e.id, from: e.from, to: e.to, type: "call" })),
  };
}

export function scene(nodes: SceneNode[], edges: SceneEdge[] = []): Scene {
  return {
    width: 600,
    height: 400,
    title: text("title", "T", 0, 0),
    layers: [],
    nodes,
    edges,
  };
}

export function run(s: Scene, measurer: Measurer = m): Defect[] {
  return check(diagramOf(s), s, measurer);
}
export const codes = (d: Defect[]): DefectCode[] => d.map((x) => x.code);
