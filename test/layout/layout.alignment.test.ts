import { describe, expect, it } from "vitest";
import { layout, layoutFramed } from "../../src/layout/index.ts";
import { validateAlignments, validateGroups } from "../../src/objects/cells/checks.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import type { DiagramNode } from "../../src/objects/nodes/node.ts";
import { nodesIn, orderNodes } from "../../src/objects/places.ts";
import type { Layer } from "../../src/objects/regions/layer.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { labels, layered, n } from "../fixtures/build.ts";
import { catalogSync, dense, tiny } from "../fixtures/diagrams.ts";
import { defects, groupIntruders, mechanical } from "../geometry/checks.ts";
import { say } from "../say.ts";

const m = createStubMeasurer();

describe("alignment", () => {
  /** A node's centre across, relative to the centre line. */
  const centre = (f: ReturnType<typeof layoutFramed>, id: string) => {
    const r = f.scene.nodes.find((x) => x.id === id)?.rect;
    if (r === undefined) throw new Error(`no node ${id}`);
    return r.x + r.w / 2 - f.centre;
  };

  it("an aligned node sits in its target's column, directly under it", () => {
    const f = layoutFramed(tiny, m);
    expect(centre(f, "db")).toBe(centre(f, "api"));
    expect(mechanical(defects(f.scene))).toEqual([]);
  });

  it("two alignments in one layer hold when the order allows both", () => {
    const d: Diagram = structuredClone(tiny);
    orderNodes(d, d.layers.find((l) => l.id === "storage") as Layer, [
      n("db", "orders db", "store", "l", { align: "api" }),
      n("queue", "order events", "queue", "s", { align: "worker" }),
    ]);
    expect(validateAlignments(d)).toEqual([]);
    const f = layoutFramed(d, m);
    expect(centre(f, "db")).toBe(centre(f, "api"));
    expect(centre(f, "queue")).toBe(centre(f, "worker"));
  });

  it("an alignment against the order of the layers is reported", () => {
    // db comes before queue, but queue's target comes before db's.
    const d: Diagram = structuredClone(tiny);
    orderNodes(d, d.layers.find((l) => l.id === "storage") as Layer, [
      n("db", "orders db", "store", "l", { align: "worker" }),
      n("queue", "order events", "queue", "s", { align: "api" }),
    ]);
    const problems = validateAlignments(d);
    expect(problems.map((p) => `${p.code} ${p.node}`)).toEqual(["alignment-conflict queue"]);
    // It names the nodes in the way: worker right of api, and db, aligned to worker, left of queue.
    expect(problems[0]?.facts).toEqual({
      node: "queue",
      layer: expect.any(String),
      nodes: ["worker", "db"],
    });
    // The first alignment in layer order holds, and the layout still runs.
    const f = layoutFramed(d, m);
    expect(centre(f, "db")).toBe(centre(f, "worker"));
    expect(mechanical(defects(f.scene))).toEqual([]);
  });

  it("alignments that point at each other hold together", () => {
    const d: Diagram = {
      ...tiny,
      ...layered([
        { id: "l1", nodes: [n("p", "p", "service", "m", { align: "q" })] },
        { id: "l2", nodes: [n("q", "q", "service", "m", { align: "p" })] },
      ]),
      labels: labels({ l1: "L1", l2: "L2" }),
      edges: [],
    };
    expect(validateAlignments(d)).toEqual([]);
  });

  it("reports unknown targets, the same layer and itself", () => {
    const d: Diagram = {
      ...tiny,
      ...layered([
        {
          id: "l1",
          nodes: [n("s", "s", "service", "m", { align: "s" })],
        },
        {
          id: "l2",
          nodes: [n("r", "r", "service", "m", { align: "nope" })],
        },
        {
          id: "l3",
          nodes: [n("t", "t", "service", "m", { align: "u" }), n("u", "u", "service", "m")],
        },
      ]),
      labels: labels({ l1: "L1", l2: "L2", l3: "L3" }),
      edges: [],
    };
    expect(
      validateAlignments(d)
        .map((p) => `${p.code} ${p.node}`)
        .sort(),
    ).toEqual(["same-layer t", "self-alignment s", "unknown-node r"]);
  });
});

describe("groups", () => {
  const two = (layerList: DiagramNode[][]): Diagram => ({
    format: 1,
    title: "G",
    ...layered(layerList.map((nodes, i) => ({ id: `l${i}`, nodes }))),
    groups: [{ id: "g" }, { id: "h" }],
    labels: [
      ...layerList.map((_, i) => ({ on: `l${i}`, text: `L${i}` })),
      ...labels({ g: "system g", h: "system h" }),
    ],
    edges: [],
  });

  it("a node between two members of a group is reported", () => {
    const d = two([
      [
        n("a", "a", "service", "m", { group: "g" }),
        n("x", "x", "service", "m"),
        n("b", "b", "service", "m", { group: "g" }),
      ],
    ]);
    expect(validateGroups(d).map((p) => `${p.code} ${p.group} ${p.node}`)).toEqual([
      "group-split g x",
    ]);
  });

  it("groups that swap sides between layers are reported", () => {
    const d = two([
      [n("a", "a", "service", "m", { group: "g" }), n("b", "b", "service", "m", { group: "h" })],
      [n("c", "c", "service", "m", { group: "h" }), n("d", "d", "service", "m", { group: "g" })],
    ]);
    expect(validateGroups(d).map((p) => `${p.code} ${p.group}`)).toEqual(["group-conflict h"]);
    // The layers h's frame covers, first and last, are named.
    expect(validateGroups(d)[0]?.facts).toMatchObject({ group: "h", top: "l0", bottom: "l1" });
    // The layout still runs, and nodes the group that holds.
    const s = layout(d, m);
    expect(s.groups?.map((g) => g.id)).toEqual(["g"]);
    expect(groupIntruders(s)).toEqual([]);
  });

  it("a node beside a group in one layer stays out of its frame in every layer", () => {
    const d = two([
      [n("a", "a", "service", "m", { group: "g" }), n("x", "x", "service", "m")],
      [
        n("b", "b", "service", "m", { group: "g" }),
        n("c", "c", "service", "m", { group: "g" }),
        n("d", "d", "service", "m", { group: "g" }),
      ],
    ]);
    expect(validateGroups(d)).toEqual([]);
    expect(groupIntruders(layout(d, m))).toEqual([]);
  });
});

// The median on 2026-11-09: 6.7 ms on the development machine, 21 ms on the macOS runner and 32 to 46 ms
// on the Ubuntu runner. On Linux the bound only catches a layout that got many times slower; GOALS.md,
// "T2: Speed" is measured by `pnpm bench speed`.
const LAYOUT_MS = process.platform === "linux" ? 100 : 30;

describe("speed", () => {
  it("lays out 50 nodes and 70 edges in under 30 ms, 100 ms on Linux", () => {
    expect(dense.layers.reduce((s, l) => s + nodesIn(dense, l).length, 0)).toBe(50);
    expect(dense.edges).toHaveLength(70);
    for (let i = 0; i < 5; i++) layout(dense, m);
    // The best of up to three medians: a suite running in parallel can load the machine for a while, and a layout
    // that got slower stays slow in every round.
    let median = Number.POSITIVE_INFINITY;
    let worst = 0;
    for (let round = 0; round < 3 && median >= LAYOUT_MS; round++) {
      const times: number[] = [];
      for (let i = 0; i < 21; i++) {
        const t0 = performance.now();
        layout(dense, m);
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      if ((times[10] ?? 0) < median) {
        median = times[10] ?? 0;
        worst = times[20] ?? 0;
      }
    }
    const t0 = performance.now();
    layout(catalogSync, m);
    const small = performance.now() - t0;
    say(
      `layout: dense median ${median.toFixed(2)} ms, worst ${worst.toFixed(2)} ms; catalog-sync ${small.toFixed(2)} ms`,
    );
    expect(median).toBeLessThan(LAYOUT_MS);
  });
});
