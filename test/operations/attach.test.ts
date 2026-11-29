// Nodes attached to a side of another node, in no layer (specs/decisions, "Where a thing sits is said by eight
// relations, each held exactly"): kept in the file, shown, moved, replayed and refused.

import { describe, expect, it } from "vitest";
import { drawing, warningsOf } from "../../src/check/drawing.ts";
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

/** An API over a worker and a database, and a spare node no edge ends at. */
const base: Diagram = twoRows(
  [n("web", "Web", "service", "m"), n("api", "API", "service", "m")],
  [
    n("worker", "Worker", "service", "m"),
    n("db", "DB", "store", "m"),
    n("spare", "Spare", "service", "m"),
  ],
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
    const grouped = ok(d, [{ op: "node.set", ids: ["api"], group: "svc" }]);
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
    const d = ok(base, [{ op: "node.move", ids: ["spare"], attach: "api", side: "bottom" }]);
    expect(row(d, 1).map((x) => x.id)).toEqual(["worker", "db"]);
    expect(attachedNodes(d).map((x) => x.id)).toEqual(["spare"]);
    const back = ok(d, [{ op: "node.move", ids: ["spare"], layer: "low", last: true }]);
    expect(attachedNodes(back)).toEqual([]);
    expect(row(back, 1).map((x) => [x.id, x.attach, x.side])).toEqual([
      ["worker", undefined, undefined],
      ["db", undefined, undefined],
      ["spare", undefined, undefined],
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
    const one = ok(base, [cache]);
    // An aligned node leaves its alignment first.
    const aligned = ok(base, [{ op: "node.set", ids: ["spare"], align: "web" }]);
    expect(
      codes(fail(aligned, [{ op: "node.move", ids: ["spare"], attach: "db", side: "left" }])),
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

  it("refuse a chain: an anchor attached itself, the node itself, or a node others are attached to", () => {
    const one = ok(base, [cache]);
    expect(
      fail(one, [{ ...cache, ids: ["log"], label: "Log", attach: "cache", side: "top" }]),
    ).toEqual([
      { code: "attach-chain", index: 0, field: "attach", found: "cache", facts: { node: "cache" } },
    ]);
    expect(fail(one, [{ op: "node.move", ids: ["spare"], attach: "spare", side: "top" }])).toEqual([
      { code: "attach-chain", index: 0, field: "attach", found: "spare", facts: { node: "spare" } },
    ]);
    const held = ok(base, [{ ...cache, attach: "spare" }]);
    expect(fail(held, [{ op: "node.move", ids: ["spare"], attach: "web", side: "top" }])).toEqual([
      {
        code: "attach-chain",
        index: 0,
        field: "attach",
        found: "web",
        facts: { node: "spare", nodes: ["cache"] },
      },
    ]);
    // A file that attaches a node to an attached node is refused the same way.
    const text = writeDiagram(one).replace(
      "<node> cache {",
      '<node> log {\n  type: @service\n  text: "Log"\n  attach: @cache\n  side: top\n}\n\n<node> cache {',
    );
    expect(readDiagram(text)).toEqual([
      {
        code: "attach-chain",
        index: 0,
        field: "node log.attach",
        found: "cache",
        facts: { node: "cache" },
      },
    ]);
  });

  it("refuse an edge at an attached node, and attaching a node an edge ends at", () => {
    const one = ok(base, [cache]);
    expect(fail(one, [{ op: "edge.set", ids: ["api-cache"], from: "api", to: "cache" }])).toEqual([
      { code: "attach-edge", index: 0, field: "to", found: "cache", facts: { node: "cache" } },
    ]);
    expect(fail(one, [{ op: "edge.set", ids: ["api-db"], from: "cache" }])).toEqual([
      { code: "attach-edge", index: 0, field: "from", found: "cache", facts: { node: "cache" } },
    ]);
    expect(fail(base, [{ op: "node.move", ids: ["db"], attach: "api", side: "right" }])).toEqual([
      {
        code: "attach-edge",
        index: 0,
        field: "attach",
        found: "db",
        facts: { node: "db", edges: ["api-db"] },
      },
    ]);
    // An edge to the group around it reaches the whole group, the attached node with it.
    ok(one, [
      { op: "group.set", ids: ["svc"], label: "Svc" },
      { op: "node.set", ids: ["api"], group: "svc" },
      { op: "edge.set", ids: ["web-svc"], from: "web", to: "svc" },
    ]);
    // A file with an edge at an attached node is refused, naming the edge's end.
    const text = writeDiagram(
      ok(one, [{ op: "edge.set", ids: ["web-spare"], from: "web", to: "spare" }]),
    );
    expect(readDiagram(text.replace("to: @spare", "to: @cache"))).toEqual([
      {
        code: "attach-edge",
        index: 0,
        field: "edge web-spare.to",
        found: "cache",
        facts: { node: "cache" },
      },
    ]);
  });

  it("lie in their anchor's group, which the engine writes, and take no --group of their own", () => {
    const svc = ok(base, [
      { op: "group.set", ids: ["svc"], label: "Svc" },
      { op: "group.set", ids: ["ops"], label: "Ops" },
      { op: "node.set", ids: ["api"], group: "svc" },
      { op: "node.set", ids: ["spare"], group: "ops" },
    ]);
    const groupOf = (d: Diagram, id = "cache") => attachedNodes(d).find((x) => x.id === id)?.group;
    // Attached, it takes its anchor's group; attached elsewhere, the new anchor's.
    const one = ok(svc, [cache]);
    expect(groupOf(one)).toBe("svc");
    expect(
      groupOf(ok(one, [{ op: "node.move", ids: ["cache"], attach: "spare", side: "top" }])),
    ).toBe("ops");
    expect(
      groupOf(ok(one, [{ op: "node.move", ids: ["cache"], attach: "db", side: "top" }])),
    ).toBeUndefined();
    // Its anchor's group changes, and so does its own.
    expect(groupOf(ok(one, [{ op: "node.set", ids: ["api"], group: "ops" }]))).toBe("ops");
    expect(groupOf(ok(one, [{ op: "node.set", ids: ["api"], group: "-" }]))).toBeUndefined();
    expect(groupOf(ok(one, [{ op: "group.remove", ids: ["svc"] }]))).toBeUndefined();
    // A merge that takes its anchor gives it the new node's group.
    const merged = ok(one, [
      { op: "node.merge", id: "core", nodes: ["spare", "api"], label: "Core" },
    ]);
    expect(attachedNodes(merged).map((x) => [x.attach, x.group])).toEqual([["core", "ops"]]);
    // It takes no group of its own, given alone or with its attachment.
    for (const op of [
      { op: "node.set", ids: ["cache"], group: "ops" },
      { op: "node.set", ids: ["cache"], group: "-" },
    ] as Op[]) {
      expect(fail(one, [op])).toEqual([
        {
          code: "conflicting-position",
          index: 0,
          field: "group",
          found: (op as { group: string }).group,
          facts: { node: "cache" },
        },
      ]);
    }
    expect(codes(fail(svc, [{ ...cache, group: "svc" }]))).toEqual([
      ["conflicting-position", "group"],
    ]);
    // A file whose attached node lies in another group than its anchor's is refused.
    const text = writeDiagram(one).replace(
      "  group: @svc\n  attach: @api\n",
      "  group: @ops\n  attach: @api\n",
    );
    expect(readDiagram(text)).toMatchObject([
      { code: "attach-blocked", field: "node cache.group", facts: { node: "cache", group: "svc" } },
    ]);
  });

  it("refuse a second node on a side another holds, from the facts, naming that node and the side", () => {
    const one = ok(base, [cache]);
    expect(defects(one)).toEqual([]);
    for (const second of [
      { ...cache, ids: ["queue"], label: "Queue" },
      { op: "node.move", ids: ["spare"], attach: "api", side: "right" },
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
    // A node above, twice as wide as a large node, reaches the place of the one at the corner beside it.
    const wide = ok(base, [
      { op: "node.set", ids: ["t"], label: "T", size: "l", width: "2", attach: "api", side: "top" },
      { op: "node.set", ids: ["c"], label: "C", attach: "api", side: "top-right" },
    ]);
    expect(defects(wide).map((x) => [x.code, x.elements])).toEqual([
      ["attach-blocked", ["c", "t"]],
    ]);
  });

  it("bring no lonely-node: a part is reached when its node is", () => {
    const lonely = (d: Diagram) =>
      warningsOf(drawing(d, layout(d, m)), d)
        .filter((w) => w.code === "lonely-node")
        .map((w) => w.facts.node);
    expect(lonely(ok(base, [cache]))).toEqual(["spare"]);
    expect(lonely(ok(base, [{ ...cache, attach: "spare" }]))).toEqual(["spare", "cache"]);
  });

  it("leave the group's edges alike to its other nodes, which a part has none of", () => {
    const perMember = (d: Diagram) =>
      warningsOf(drawing(d, layout(d, m)), d).filter((w) => w.code === "edge-per-member");
    const grouped = ok(base, [
      { op: "group.set", ids: ["store"], label: "Store" },
      { op: "node.set", ids: ["worker", "db"], group: "store" },
    ]);
    expect(perMember(grouped)).toHaveLength(1);
    expect(perMember(ok(grouped, [{ ...cache, attach: "db" }]))).toEqual(perMember(grouped));
  });

  it("follow a merged anchor", () => {
    const d = ok(base, [cache]);
    const merged = ok(d, [{ op: "node.merge", id: "api2", nodes: ["api", "web"], label: "API" }]);
    expect(attachedNodes(merged).map((x) => x.attach)).toEqual(["api2"]);
  });

  it("replay through diff, one command at a time, file for file and with no refusal on the way", () => {
    const a = ok(base, [
      cache,
      { op: "node.set", ids: ["log"], label: "Log", attach: "api", side: "bottom" },
    ]);
    const cases: Op[][] = [
      // Another side, another anchor, and both.
      [{ op: "node.move", ids: ["cache"], attach: "api", side: "top-left" }],
      [{ op: "node.move", ids: ["cache"], attach: "worker", side: "right" }],
      [{ op: "node.move", ids: ["cache"], attach: "web", side: "left" }],
      // From an attachment into a layer, and from a layer onto a side.
      [{ op: "node.move", ids: ["log"], layer: "low", last: true }],
      [{ op: "node.move", ids: ["spare"], attach: "worker", side: "top-left" }],
      // Two nodes change anchors, and a node in a layer takes a place on a side.
      [
        { op: "node.move", ids: ["log"], attach: "db", side: "bottom" },
        { op: "node.move", ids: ["spare"], attach: "api", side: "left" },
      ],
      // Two nodes swap their sides.
      [
        { op: "node.move", ids: ["cache"], attach: "api", side: "top" },
        { op: "node.move", ids: ["log"], attach: "api", side: "right" },
        { op: "node.move", ids: ["cache"], attach: "api", side: "bottom" },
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

  it("replay through diff inside their anchor's group, with no line that gives their group", () => {
    const grouped = ok(base, [
      { op: "group.set", ids: ["svc"], label: "Svc" },
      { op: "node.set", ids: ["web", "api"], group: "svc" },
      cache,
      { op: "node.set", ids: ["log"], label: "Log", attach: "api", side: "top" },
    ]);
    expect(defects(grouped)).toEqual([]);
    expect(attachedNodes(grouped).map((x) => x.group)).toEqual(["svc", "svc"]);
    for (const op of diffDiagrams(base, grouped)) {
      if (op.op === "node.set" && "group" in op) expect(op.ids).not.toContain("cache");
    }
    expectDiffsReplay(base, grouped);
  });
});
