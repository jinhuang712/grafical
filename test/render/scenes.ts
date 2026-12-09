// Hand-built scenes for the renderer tests, independent of the layout.

import type { Rect } from "../../src/core/geometry.ts";
import type { PlacedRun, PlacedText, Scene, SceneNode } from "../../src/layout/scene/scene.ts";
import type { Look } from "../../src/objects/file/style-attributes.ts";
import type { FontFace } from "../../src/text/types.ts";
import type { NodeType } from "../../src/theme/paint.ts";
import { PAINT } from "../../src/theme/themes.ts";

export function run(text: string, face: FontFace, x: number, y: number, size: number): PlacedRun {
  return { text, face, size, x, y };
}

export function placed(role: PlacedText["role"], runs: PlacedRun[], bbox: Rect): PlacedText {
  return { role, runs, bbox };
}

/** The default stylesheet's `emphasis` style, which a node marks to stand out. */
export const EMPHASIS: Look = { fill: "#eef3fd", border: "#2f5fc4", borderWidth: 1.5 };

/** A node in the layer `l`, with its texts, and the look it marks when it has one. */
export function node(
  id: string,
  kind: SceneNode["kind"],
  rect: Rect,
  texts: PlacedText[],
  look?: Look,
): SceneNode {
  const { shape, ...paint } = PAINT.node.kinds[kind] as NodeType;
  return { id, layer: "l", kind, shape, paint, ...(look ? { look } : {}), rect, texts };
}

const nodeLabel = (runs: PlacedRun[], r: Rect): PlacedText => placed("node-label", runs, r);

const layerLabel = (t: string, y: number): PlacedText =>
  placed("layer-label", [run(t, "inter-600", 44, y, 12)], { x: 44, y: y - 10, w: 60, h: 14 });

/** The title of the mixed scene, in Chinese and Latin runs. */
function mixedTitle(): PlacedText {
  return placed(
    "title",
    [
      run("目录同步", "noto-600", 32, 40, 18),
      run(" catalog-sync", "inter-600", 104, 40, 18),
      run(" 总览", "noto-600", 226, 40, 18),
    ],
    { x: 32, y: 24, w: 250, h: 22 },
  );
}

/** The three layers of the mixed scene. */
function mixedLayers(): Scene["layers"] {
  return [
    {
      id: "edge",
      band: { x: 32, y: 64, w: 496, h: 80 },
      label: layerLabel("Edge", 84),
    },
    {
      id: "core",
      band: { x: 32, y: 176, w: 496, h: 80 },
      label: placed(
        "layer-label",
        [run("核心", "noto-600", 44, 196, 12), run(" core", "inter-600", 68, 196, 12)],
        { x: 44, y: 186, w: 60, h: 14 },
      ),
    },
    {
      id: "data",
      band: { x: 32, y: 288, w: 496, h: 56 },
      label: layerLabel("Data", 308),
    },
  ];
}

/** One node of each kind the mixed scene draws, one of them emphasised. */
function mixedNodes(): SceneNode[] {
  return [
    node("web", "actor", { x: 156, y: 88, w: 120, h: 40 }, [
      nodeLabel([run("Web 用户", "inter-600", 184, 112, 13)], { x: 184, y: 100, w: 64, h: 16 }),
    ]),
    node("gw", "external", { x: 340, y: 88, w: 160, h: 40 }, [
      nodeLabel([run("api-gateway", "inter-600", 372, 112, 13)], {
        x: 372,
        y: 100,
        w: 90,
        h: 16,
      }),
    ]),
    node(
      "sync",
      "service",
      { x: 156, y: 200, w: 160, h: 48 },
      [
        nodeLabel(
          [run("catalog-sync", "inter-600", 168, 222, 13), run("同步", "noto-600", 250, 222, 13)],
          { x: 168, y: 210, w: 110, h: 16 },
        ),
        placed("node-sublabel", [run("商品同步服务", "noto-400", 168, 238, 11)], {
          x: 168,
          y: 230,
          w: 66,
          h: 14,
        }),
      ],
      EMPHASIS,
    ),
    node("q", "queue", { x: 348, y: 200, w: 152, h: 48 }, [
      nodeLabel([run("events", "inter-600", 360, 228, 13)], { x: 360, y: 216, w: 44, h: 16 }),
    ]),
    node("db", "store", { x: 156, y: 296, w: 160, h: 40 }, [
      nodeLabel([run("Mongo & <co>", "inter-600", 176, 320, 13)], {
        x: 176,
        y: 308,
        w: 90,
        h: 16,
      }),
    ]),
  ];
}

/** The points of a route, from pairs of x and y. */
const route = (...pts: [number, number][]) => pts.map(([x, y]) => ({ x, y }));

/** One edge of each kind the mixed scene draws, two of them labelled. */
function mixedEdges(): Scene["edges"] {
  return [
    { id: "web-gw", from: "web", to: "gw", type: "call", points: route([276, 108], [340, 108]) },
    {
      id: "gw-sync",
      from: "gw",
      to: "sync",
      type: "call",
      points: route([400, 128], [400, 152], [236, 152], [236, 200]),
      label: placed("edge-label", [run("转发 route", "noto-400", 300, 156, 11)], {
        x: 300,
        y: 146,
        w: 56,
        h: 14,
      }),
    },
    { id: "sync-q", from: "sync", to: "q", type: "async", points: route([316, 224], [348, 224]) },
    {
      id: "sync-db",
      from: "sync",
      to: "db",
      type: "data",
      points: route([236, 248], [236, 296]),
      label: placed("edge-label", [run("write", "inter-400", 244, 276, 11)], {
        x: 244,
        y: 266,
        w: 30,
        h: 14,
      }),
    },
  ];
}

/** Mixed Chinese and Latin runs, every node and edge kind, one emphasis, edge labels. */
export function mixedScene(): Scene {
  return {
    width: 560,
    height: 360,
    title: mixedTitle(),
    layers: mixedLayers(),
    nodes: mixedNodes(),
    edges: mixedEdges(),
  };
}

/** The smallest scene: no layers, no edges, one node. */
export function tinyScene(): Scene {
  return {
    width: 200,
    height: 120,
    title: placed("title", [run("Tiny", "inter-600", 16, 32, 18)], { x: 16, y: 16, w: 40, h: 22 }),
    layers: [],
    nodes: [
      node("a", "service", { x: 40, y: 56, w: 120, h: 48 }, [
        placed("node-label", [run("A", "inter-600", 52, 84, 13)], { x: 52, y: 72, w: 9, h: 16 }),
      ]),
    ],
    edges: [],
  };
}

/** Labels with characters that need escaping, and fractional coordinates. */
export function escapeScene(): Scene {
  const s = tinyScene();
  s.title = placed("title", [run('R&D <"core"> it\'s', "inter-600", 16.123, 32.456, 18)], {
    x: 16,
    y: 16,
    w: 120,
    h: 22,
  });
  return s;
}
