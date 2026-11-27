// Nodes attached to a side of another node, in no layer (specs/decisions, "Where a thing sits is said by eight
// relations, each held exactly"): kept in the file, shown, moved, replayed and refused.

import { describe, expect, it } from "vitest";
import { check } from "../../src/check/index.ts";
import { showDiagram } from "../../src/cli/show.ts";
import type { OpError } from "../../src/core/errors.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/index.ts";
import { writeDiagram } from "../../src/objects/io.ts";
import { attachedNodes } from "../../src/objects/places.ts";
import { diffDiagrams } from "../../src/operations/diff/index.ts";
import type { Op } from "../../src/operations/ops.ts";
import { applyOps, readDiagram } from "../../src/pipeline/apply.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { expectDiffsReplay, fail, ok } from "../fixtures/apply.ts";
import { e, n, row, twoRows } from "../fixtures/build.ts";

const m = createStubMeasurer();

const codes = (errors: OpError[]) => errors.map((x) => [x.code, x.field]);

/** An API over a worker and a database. */
const base: Diagram = twoRows(
  [n("web", "Web", "service", "m"), n("api", "API", "service", "m")],
  [n("worker", "Worker", "service", "m"), n("db", "DB", "store", "m")],
  [e("web", "api", "call"), e("api", "worker", "call"), e("api", "db", "call")],
);

const cache: Op = {
  op: "node.set",
  ids: ["cache"],
  label: "Cache",
  type: "store",
  attach: "api",
  side: "right",
};

/** The defects the picture of `d` has. */
const defects = (d: Diagram) => check(d, layout(d, m), m);

describe('attached nodes (specs/decisions, "Where a thing sits is said by eight relations, each held exactly")', () => {
  it("are kept in the file after their group, read back, and shown", () => {
    const d = ok(base, [{ op: "group.set", ids: ["svc"], label: "Svc" }, cache]);
    const grouped = ok(d, [{ op: "node.set", ids: ["api", "cache"], group: "svc" }]);
    expect(attachedNodes(grouped).map((x) => [x.id, x.attach, x.side, x.group])).toEqual([
      ["cache", "api", "right", "svc"],
    ]);
    const text = writeDiagram(grouped);
    expect(text).toContain(
      '<node> cache {\n  type: @store\n  text: "Cache"\n  group: @svc\n  attach: @api\n  side: right\n}',
    );
    expect(writeDiagram(readDiagram(text) as Diagram)).toBe(text);
    // An attached node has no layer, alignment, lane or column, and is attached to a node that exists.
    for (const extra of ["  layer: @top\n", "  align: @web\n", "  lane: @x\n", "  column: @x\n"]) {
      const bad = readDiagram(text.replace("  side: right\n", `  side: right\n${extra}`));
      expect(Array.isArray(bad), extra).toBe(true);
    }
    // Steps from another node are no attributes of a node: a file that holds one is refused.
    for (const step of ["from: @api", "down: 1", "up: 1", "left: 1", "right: 1"]) {
      const bad = readDiagram(text.replace("  side: right\n", `  side: right\n  ${step}\n`));
      expect((bad as OpError[]).map((x) => [x.code, x.found])).toEqual([
        ["unknown-field", step.split(":")[0]],
      ]);
    }
    const lost = readDiagram(text.replace("  attach: @api\n", "  attach: @nope\n")) as OpError[];
    expect(codes(lost)).toEqual([["unknown-node", "node cache.attach"]]);
    expect(Array.isArray(readDiagram(text.replace("  side: right\n", "")))).toBe(true);
    expect(showDiagram(grouped)).toContain(
      'node cache "Cache" store group=svc attach=api side=right',
    );
  });

  it("leave their layer when attached, and their attachment when moved into a layer", () => {
    const d = ok(base, [{ op: "node.move", ids: ["db"], attach: "api", side: "bottom" }]);
    expect(row(d, 1).map((x) => x.id)).toEqual(["worker"]);
    expect(attachedNodes(d).map((x) => x.id)).toEqual(["db"]);
    const back = ok(d, [{ op: "node.move", ids: ["db"], layer: "low", last: true }]);
    expect(attachedNodes(back)).toEqual([]);
    expect(row(back, 1).map((x) => [x.id, x.attach, x.side])).toEqual([
      ["worker", undefined, undefined],
      ["db", undefined, undefined],
    ]);
    // A place on --set holds only where the node already is.
    const one = ok(base, [cache]);
    expect(ok(one, [cache])).toEqual(one);
    expect(fail(one, [{ ...cache, side: "left" }])[0]?.code).toBe("placed-elsewhere");
  });

  it("refuse an attachment that cannot be said", () => {
    const set = (extra: object) => fail(base, [{ ...cache, ...extra } as Op]);
    expect(codes(set({ attach: "nope" }))).toEqual([["unknown-node", "attach"]]);
    expect(codes(set({ side: undefined }))).toEqual([["missing-field", "side"]]);
    expect(codes(set({ attach: undefined }))).toEqual([["missing-field", "attach"]]);
    expect(codes(set({ layer: "low", last: true }))).toEqual([
      ["conflicting-position", "attach,layer"],
      ["conflicting-position", "attach,last"],
    ]);
    // A node never attached to itself, through others or not.
    const one = ok(base, [cache]);
    expect(
      fail(one, [{ op: "node.move", ids: ["api"], attach: "cache", side: "top" }])[0],
    ).toMatchObject({
      code: "attach-cycle",
      facts: { chain: ["api", "cache", "api"] },
    });
    // An aligned node leaves its alignment first.
    const aligned = ok(base, [{ op: "node.set", ids: ["worker"], align: "web" }]);
    expect(
      codes(fail(aligned, [{ op: "node.move", ids: ["worker"], attach: "db", side: "left" }])),
    ).toEqual([["conflicting-position", "attach,align"]]);
    // An attached node takes no alignment, and nothing aligns to it.
    expect(fail(one, [{ op: "node.set", ids: ["cache"], align: "worker" }])[0]?.code).toBe(
      "conflicting-position",
    );
    expect(codes(fail(one, [{ op: "node.set", ids: ["worker"], align: "cache" }]))).toEqual([
      ["bad-reference", "node worker.align"],
    ]);
    // Its anchor stays while it is attached.
    expect(fail(one, [{ op: "node.remove", ids: ["api"] }])[0]).toMatchObject({
      code: "attach-anchor",
      field: "id",
      found: "api",
      facts: { nodes: ["cache"] },
    });
  });

  it("refuse a node outside the group around its anchor, or in a group its anchor is not in", () => {
    const d = ok(base, [
      { op: "group.set", ids: ["svc"], label: "Svc" },
      { op: "node.set", ids: ["api"], group: "svc" },
    ]);
    expect(fail(d, [cache])[0]).toMatchObject({
      code: "attach-blocked",
      field: "node cache.group",
      facts: { node: "cache", group: "svc" },
    });
    // One command attaches it and puts it in the group.
    ok(d, [{ ...cache, group: "svc" }]);
    const own = ok(base, [{ op: "group.set", ids: ["own"], label: "Own" }, cache]);
    expect(fail(own, [{ op: "node.set", ids: ["cache"], group: "own" }])[0]).toMatchObject({
      code: "attach-blocked",
      facts: { node: "api", group: "own" },
    });
  });

  it("refuse a second node on a side another holds, from the facts, naming that node and the side", () => {
    const one = ok(base, [cache]);
    expect(defects(one)).toEqual([]);
    for (const second of [
      { ...cache, ids: ["queue"], label: "Queue" },
      { op: "node.move", ids: ["worker"], attach: "api", side: "right" },
    ] as Op[]) {
      expect(fail(one, [second])).toEqual([
        {
          code: "attach-blocked",
          index: 0,
          field: "side",
          found: "right",
          facts: { node: "cache", side: "right" },
        },
      ]);
    }
    // The side moves with the node: once cache leaves it, another may take it.
    ok(one, [
      { op: "node.move", ids: ["cache"], attach: "api", side: "left" },
      { ...cache, ids: ["queue"], label: "Queue" },
    ]);
    // A file that holds two nodes on one side is refused the same way, for the second.
    const text = writeDiagram(one).replace(
      "<node> cache {",
      '<node> queue {\n  type: @store\n  text: "Queue"\n  attach: @api\n  side: right\n}\n\n<node> cache {',
    );
    expect(readDiagram(text)).toEqual([
      {
        code: "attach-blocked",
        index: 0,
        field: "node cache.side",
        found: "right",
        facts: { node: "queue", side: "right" },
      },
    ]);
  });

  it("refuse two nodes the picture puts in one place, naming both, as the agent's", () => {
    const one = ok(base, [cache]);
    // A node above the one on the right, as wide as a large node, reaches the corner's place.
    const wide = ok(one, [
      { op: "node.set", ids: ["t"], label: "T", size: "l", attach: "cache", side: "top" },
      { op: "node.set", ids: ["c"], label: "C", attach: "api", side: "top-right" },
    ]);
    expect(defects(wide).map((x) => [x.code, x.elements])).toEqual([
      ["attach-blocked", ["c", "t"]],
    ]);
  });

  it("follow a merged anchor", () => {
    const d = ok(base, [cache]);
    const merged = ok(d, [{ op: "node.merge", id: "api2", nodes: ["api", "web"], label: "API" }]);
    expect(attachedNodes(merged).map((x) => x.attach)).toEqual(["api2"]);
  });

  it("replay through diff, one command at a time, file for file and with no refusal on the way", () => {
    const a = ok(base, [
      cache,
      { op: "node.set", ids: ["log"], label: "Log", attach: "cache", side: "bottom" },
      { op: "edge.set", ids: ["api-cache"], from: "api", to: "cache" },
    ]);
    const cases: Op[][] = [
      // Another side, another anchor, and both.
      [{ op: "node.move", ids: ["cache"], attach: "api", side: "top-left" }],
      [{ op: "node.move", ids: ["cache"], attach: "worker", side: "right" }],
      [{ op: "node.move", ids: ["cache"], attach: "web", side: "left" }],
      // From an attachment into a layer, and from a layer onto a side.
      [{ op: "node.move", ids: ["log"], layer: "low", last: true }],
      [{ op: "node.move", ids: ["db"], attach: "worker", side: "top-left" }],
      // A node attached through another takes a new anchor, and a node in a layer takes a place on a side.
      [
        { op: "node.move", ids: ["log"], attach: "db", side: "bottom" },
        { op: "node.move", ids: ["web"], attach: "api", side: "left" },
      ],
      // A node attached to one that comes after it in the list, which diff attaches elsewhere first.
      [
        { op: "node.move", ids: ["log"], attach: "db", side: "bottom" },
        { op: "node.move", ids: ["cache"], attach: "log", side: "right" },
      ],
      [
        { op: "node.remove", ids: ["log"] },
        { op: "node.remove", ids: ["cache"] },
      ],
    ];
    // Each line runs as a write of its own, which the picture's defects of the agent's would refuse.
    const replay = (x: Diagram, y: Diagram) => {
      let d = x;
      for (const op of diffDiagrams(x, y)) {
        d = ok(d, [op]);
        expect(
          defects(d).filter((f) => f.owner === "agent"),
          JSON.stringify(op),
        ).toEqual([]);
      }
      expect(writeDiagram(d)).toBe(writeDiagram(y));
    };
    for (const ops of cases) {
      const b = ok(a, ops);
      expect(
        defects(b).filter((f) => f.owner === "agent"),
        JSON.stringify(ops),
      ).toEqual([]);
      replay(a, b);
      replay(b, a);
    }
    const fresh = applyOps(null, diffDiagrams(null, a));
    if ("errors" in fresh) throw new Error(JSON.stringify(fresh.errors));
    expect(writeDiagram(fresh.diagram)).toBe(writeDiagram(a));
  });

  it("replay through diff inside their anchor's group, which they join with it", () => {
    const grouped = ok(base, [
      { op: "group.set", ids: ["svc"], label: "Svc" },
      { op: "node.set", ids: ["web", "api"], group: "svc" },
      { ...cache, group: "svc" },
      { op: "node.set", ids: ["log"], label: "Log", attach: "api", side: "top", group: "svc" },
    ]);
    expect(defects(grouped)).toEqual([]);
    expectDiffsReplay(base, grouped);
  });
});
