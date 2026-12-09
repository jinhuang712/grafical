// The diff of two diagrams as operations, on the fixtures; diff.sweep.test.ts replays it over random diagrams.

import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps } from "../../src/pipeline/apply.ts";
import { catalogSyncGrouped, nested } from "../fixtures/diagrams.ts";
import { replay } from "./replays.ts";

function edited(d: Diagram, ops: Op[]): Diagram {
  const r = applyOps(d, ops);
  if ("errors" in r) throw new Error(JSON.stringify(r.errors));
  return r.diagram;
}

describe('diff as operations (DECISIONS.md, "Git as the history")', () => {
  it("reports nothing for the same diagram", () => {
    expect(diffDiagrams(catalogSyncGrouped, structuredClone(catalogSyncGrouped))).toEqual([]);
  });

  it("says each change as the command that makes it", () => {
    const relabelled = edited(catalogSyncGrouped, [
      { op: "node.set", ids: ["relay"], label: "catalog relay" },
    ]);
    expect(diffDiagrams(catalogSyncGrouped, relabelled)).toEqual([
      { op: "node.set", ids: ["relay"], label: "catalog relay" },
    ]);
    const moved = edited(catalogSyncGrouped, [{ op: "node.move", ids: ["admin"], after: "relay" }]);
    expect(diffDiagrams(catalogSyncGrouped, moved)).toEqual([
      { op: "node.move", ids: ["admin"], after: "relay" },
    ]);
    const cleared = edited(catalogSyncGrouped, [
      { op: "edge.set", ids: ["relay-line_topics"], number: "2" },
    ]);
    expect(diffDiagrams(cleared, catalogSyncGrouped)).toEqual([
      { op: "edge.set", ids: ["relay-line_topics"], number: "-" },
    ]);
  });

  it("names exactly the operation that made a small change", () => {
    const cases: Op[] = [
      { op: "node.set", ids: ["relay"], label: "catalog relay" },
      { op: "node.move", ids: ["admin"], after: "relay" },
      { op: "edge.set", ids: ["relay-line_topics"], label: "per line" },
      { op: "group.set", ids: ["catalog-api"], label: "read side" },
      { op: "layer.set", ids: ["deps"], label: "Dependencies" },
      { op: "diagram.set", title: "Catalog" },
      { op: "edge.set", ids: ["relay-line_topics"], number: "2" },
    ];
    for (const op of cases) {
      expect(diffDiagrams(catalogSyncGrouped, edited(catalogSyncGrouped, [op]))).toEqual([op]);
    }
  });

  it('reports a step cleared, and an added edge with its step (DECISIONS.md, "Step badges ride the edge")', () => {
    const numbered = edited(catalogSyncGrouped, [
      { op: "edge.set", ids: ["relay-line_topics"], number: "2" },
    ]);
    expect(diffDiagrams(numbered, catalogSyncGrouped)).toEqual([
      { op: "edge.set", ids: ["relay-line_topics"], number: "-" },
    ]);
    const added = edited(catalogSyncGrouped, [
      { op: "edge.set", ids: ["admin-mongo"], from: "admin", to: "mongo" },
      { op: "edge.set", ids: ["admin-mongo"], number: "7" },
    ]);
    expect(diffDiagrams(catalogSyncGrouped, added)).toEqual([
      {
        op: "edge.set",
        ids: ["admin-mongo"],
        from: "admin",
        to: "mongo",
        type: "call",
        number: "7",
      },
    ]);
    expect(replay(null, added).file).toBe(writeDiagram(added));
  });

  it("reports an added edge and a removed node with its edges", () => {
    const added = edited(catalogSyncGrouped, [
      { op: "edge.set", ids: ["admin-mongo"], from: "admin", to: "mongo" },
    ]);
    expect(diffDiagrams(catalogSyncGrouped, added)).toEqual([
      { op: "edge.set", ids: ["admin-mongo"], from: "admin", to: "mongo", type: "call" },
    ]);
    const removed = edited(catalogSyncGrouped, [{ op: "node.remove", ids: ["geo"] }]);
    expect(diffDiagrams(catalogSyncGrouped, removed)).toEqual([
      { op: "edge.remove", ids: ["pipelines-geo"] },
      { op: "node.remove", ids: ["geo"] },
    ]);
  });

  it('replays groups that move between groups, and removed groups that held others (DECISIONS.md, "Every layered diagram type")', () => {
    const moved = edited(nested, [
      { op: "group.set", ids: ["public"], in: "region" },
      { op: "node.set", ids: ["api"], group: "vpc" },
    ]);
    const gone = edited(nested, [{ op: "group.remove", ids: ["vpc"] }]);
    for (const b of [moved, gone, catalogSyncGrouped]) {
      expect(replay(nested, b).file).toBe(writeDiagram(b));
      expect(replay(b, nested).file).toBe(writeDiagram(nested));
    }
    expect(replay(null, nested).file).toBe(writeDiagram(nested));
  });

  it("builds a diagram's types, styles, edge shape and title place from nothing", () => {
    const looked = edited(catalogSyncGrouped, [
      { op: "type.set", ids: ["db"], base: "store", fill: "#eeeeff" },
      { op: "style.set", ids: ["hot"], border: "#cc0000" },
      { op: "style.set", ids: ["roomy"], marginLeft: "16" },
      { op: "diagram.set", lines: "round", titleAt: "0.5", titleSide: "top" },
    ]);
    const ops = diffDiagrams(null, looked);
    expect(ops.filter((o) => o.op === "type.set" || o.op === "style.set")).toHaveLength(3);
    expect(replay(null, looked).file).toBe(writeDiagram(looked));
  });

  it("says a type's radius, dash and head, so that a replay keeps them", () => {
    const typed = edited(catalogSyncGrouped, [
      { op: "type.set", ids: ["ev"], base: "async", dash: "4 3", head: "off", color: "#112233" },
      { op: "type.set", ids: ["round"], base: "service", radius: "8" },
    ]);
    expect(diffDiagrams(catalogSyncGrouped, typed).filter((o) => o.op === "type.set")).toEqual([
      { op: "type.set", ids: ["ev"], base: "async", dash: "4 3", head: "off", color: "#112233" },
      { op: "type.set", ids: ["round"], base: "service", radius: "8" },
    ]);
    expect(replay(catalogSyncGrouped, typed).file).toBe(writeDiagram(typed));
    expect(replay(typed, catalogSyncGrouped).file).toBe(writeDiagram(catalogSyncGrouped));
  });

  it("takes a layer's label away, as `layer --set --label -` does", () => {
    const unnamed = edited(catalogSyncGrouped, [{ op: "layer.set", ids: ["deps"], label: "-" }]);
    expect(diffDiagrams(catalogSyncGrouped, unnamed)).toEqual([
      { op: "layer.set", ids: ["deps"], label: "-" },
    ]);
    expect(replay(catalogSyncGrouped, unnamed).file).toBe(writeDiagram(unnamed));
    const placed = edited(catalogSyncGrouped, [{ op: "label.set", ids: ["deps"], at: "0.25" }]);
    expect(diffDiagrams(placed, unnamed)).toEqual([{ op: "layer.set", ids: ["deps"], label: "-" }]);
    expect(replay(placed, unnamed).file).toBe(writeDiagram(unnamed));
    expect(replay(unnamed, placed).file).toBe(writeDiagram(placed));
  });

  it('gives a group its type, built-in or its own (DECISIONS.md, "A type sets a shape and a dash, and one object cannot change them")', () => {
    const [first, second] = (nested.groups ?? []).map((g) => g.id);
    if (first === undefined || second === undefined) throw new Error("nested has two groups");
    const typed = edited(nested, [
      { op: "type.set", ids: ["zone"], base: "boundary", border: "#9aa1ab" },
      { op: "group.set", ids: [first], type: "boundary" },
      { op: "group.set", ids: [second], type: "zone" },
    ]);
    const untyped = edited(typed, [{ op: "group.set", ids: [first], type: "group" }]);
    for (const b of [typed, untyped]) {
      expect(replay(nested, b).file).toBe(writeDiagram(b));
      expect(replay(b, nested).file).toBe(writeDiagram(nested));
      expect(replay(null, b).file).toBe(writeDiagram(b));
    }
    expect(replay(typed, untyped).file).toBe(writeDiagram(untyped));
  });
});
