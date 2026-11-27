// Nodes beside every node they connect to (specs/decisions, "Who chose is punished"): the engine counts one it placed
// as it counts a crossing, and one the agent attached there is warned of and never fails the write.

import { describe, expect, it } from "vitest";
import { drawing, warningsOf } from "../../src/check/drawing.ts";
import { check } from "../../src/check/index.ts";
import { arrangementCost, asideNodes, layout } from "../../src/layout/index.ts";
import type { Diagram, DiagramNode, Layer } from "../../src/objects/index.ts";
import { orderNodes, putAttached, putNode } from "../../src/objects/places.ts";
import { createMeasurer } from "../../src/text/index.ts";
import { labels, layered } from "../fixtures/build.ts";

const m = await createMeasurer();

const makeNode = (id: string, extra: Partial<DiagramNode> = {}): DiagramNode => ({
  id,
  text: id,
  type: "service",
  size: "m",
  ...extra,
});

/** Two services side by side, and a store both use, placed by `store`. */
function diagram(store: DiagramNode, low: DiagramNode[] = []): Diagram {
  const d: Diagram = {
    format: 1,
    title: "T",
    ...layered([
      { id: "top", nodes: [makeNode("a"), makeNode("b")] },
      { id: "low", nodes: low },
    ]),
    labels: labels({ top: "Top", low: "Low" }),
    edges: [
      { id: "a-db", from: "a", to: "db", type: "call" },
      { id: "b-db", from: "b", to: "db", type: "call" },
    ],
  };
  if (store.attach !== undefined) putAttached(d, store);
  else putNode(d, store, d.layers[1] as Layer, low.length);
  return d;
}

const asides = (d: Diagram) =>
  warningsOf(drawing(d, layout(d, m)), d).filter((w) => w.code === "node-aside");

describe('a node beside every node it connects to (specs/decisions, "Who chose is punished")', () => {
  it("warns and never fails the write when the agent attached it there", () => {
    const aside = diagram(makeNode("db", { type: "store", attach: "b", side: "bottom-right" }));
    expect(asideNodes(layout(aside, m))).toEqual([{ node: "db", users: ["a", "b"] }]);
    expect(check(aside, layout(aside, m), m)).toEqual([]);
    expect(asides(aside)).toEqual([
      { code: "node-aside", facts: { node: "db", nodes: ["a", "b"] } },
    ]);
    const under = diagram(makeNode("db", { type: "store", attach: "a", side: "bottom" }));
    expect(asides(under)).toEqual([]);
  });

  it("warns the same in a layer, and counts like a crossing", () => {
    // db last in a layer where p and q sit under a and b: right of both of its users.
    const last = diagram(makeNode("db", { type: "store" }), [makeNode("p"), makeNode("q")]);
    last.edges.push(
      { id: "a-p", from: "a", to: "p", type: "call" },
      { id: "b-q", from: "b", to: "q", type: "call" },
    );
    const between: Diagram = structuredClone(last);
    orderNodes(between, between.layers[1] as Layer, [
      makeNode("p"),
      makeNode("db", { type: "store" }),
      makeNode("q"),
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
