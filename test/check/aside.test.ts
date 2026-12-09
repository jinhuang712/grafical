// Nodes beside every node they connect to (DECISIONS.md, "Who chose is punished"): the engine counts one it placed
// as it counts a crossing, and warns of it.

import { describe, expect, it } from "vitest";
import { drawing } from "../../src/check/drawing.ts";
import { check } from "../../src/check/index.ts";
import { warningsOf } from "../../src/check/warnings.ts";
import { arrangementCost, asideNodes, layout } from "../../src/layout/index.ts";
import type { Diagram, DiagramNode, Layer } from "../../src/objects/index.ts";
import { orderNodes, putNode } from "../../src/objects/places.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { labels, layered } from "../fixtures/build.ts";

const m = await createMeasurer();

const makeNode = (id: string, layer: string, extra: Partial<DiagramNode> = {}): DiagramNode => ({
  id,
  text: id,
  type: "service",
  layer,
  size: "m",
  ...extra,
});

/** Two services side by side, and a store both use, placed by `store`. */
function diagram(store: DiagramNode, low: DiagramNode[] = []): Diagram {
  const d: Diagram = {
    format: 1,
    title: "T",
    ...layered([
      { id: "top", nodes: [makeNode("a", "top"), makeNode("b", "top")] },
      { id: "low", nodes: low },
    ]),
    labels: labels({ top: "Top", low: "Low" }),
    edges: [
      { id: "a-db", from: "a", to: "db", type: "call" },
      { id: "b-db", from: "b", to: "db", type: "call" },
    ],
  };
  putNode(d, store, d.layers[1] as Layer, low.length);
  return d;
}

const asides = (d: Diagram) =>
  warningsOf(drawing(d, layout(d, m)), d).filter((w) => w.code === "node-aside");

describe('a node beside every node it connects to (DECISIONS.md, "Who chose is punished")', () => {
  it("warns in a layer, and counts like a crossing", () => {
    // db last in a layer where p and q sit under a and b: right of both of its users.
    const last = diagram(makeNode("db", "low", { type: "store" }), [
      makeNode("p", "low"),
      makeNode("q", "low"),
    ]);
    last.edges.push(
      { id: "a-p", from: "a", to: "p", type: "call" },
      { id: "b-q", from: "b", to: "q", type: "call" },
    );
    const between: Diagram = structuredClone(last);
    orderNodes(between, between.layers[1] as Layer, [
      makeNode("p", "low"),
      makeNode("db", "low", { type: "store" }),
      makeNode("q", "low"),
    ]);
    const scene = layout(last, m);
    expect(asideNodes(scene).map((x) => x.node)).toEqual(["db"]);
    expect(check(last, scene, m)).toEqual([]);
    expect(asides(last).map((w) => w.facts.node)).toEqual(["db"]);
    expect(asideNodes(layout(between, m))).toEqual([]);
    const [worse] = arrangementCost(last, m);
    const [better] = arrangementCost(between, m);
    expect(worse).toBeGreaterThan(better as number);
  });
});
