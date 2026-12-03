import { describe, expect, it } from "vitest";
import { land, layout, layoutFramed } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import { orderNodes } from "../../src/objects/places.ts";
import type { Layer } from "../../src/objects/regions/layer.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { labels, layered, type NodeOf, n } from "../fixtures/build.ts";
import { tiny } from "../fixtures/diagrams.ts";
import { defects, groupIntruders, mechanical } from "../geometry/checks.ts";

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
      { ...n("db", "orders db", "store", "l", { align: "api" }), layer: "storage" },
      { ...n("queue", "order events", "queue", "s", { align: "worker" }), layer: "storage" },
    ]);
    expect(land(d).grid.alignProblems).toEqual([]);
    const f = layoutFramed(d, m);
    expect(centre(f, "db")).toBe(centre(f, "api"));
    expect(centre(f, "queue")).toBe(centre(f, "worker"));
  });

  it("an alignment against the order of the layers is reported", () => {
    // db comes before queue, but queue's target comes before db's.
    const d: Diagram = structuredClone(tiny);
    orderNodes(d, d.layers.find((l) => l.id === "storage") as Layer, [
      { ...n("db", "orders db", "store", "l", { align: "worker" }), layer: "storage" },
      { ...n("queue", "order events", "queue", "s", { align: "api" }), layer: "storage" },
    ]);
    const problems = land(d).grid.alignProblems;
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
    expect(land(d).grid.alignProblems).toEqual([]);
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
      land(d)
        .grid.alignProblems.map((p) => `${p.code} ${p.node}`)
        .sort(),
    ).toEqual(["same-layer t", "self-alignment s", "unknown-node r"]);
  });
});

describe("groups", () => {
  const two = (layerList: NodeOf[][]): Diagram => ({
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
    expect(land(d).grid.groupProblems.map((p) => `${p.code} ${p.group} ${p.node}`)).toEqual([
      "group-split g x",
    ]);
  });

  it("groups that swap sides between layers are reported", () => {
    const d = two([
      [n("a", "a", "service", "m", { group: "g" }), n("b", "b", "service", "m", { group: "h" })],
      [n("c", "c", "service", "m", { group: "h" }), n("d", "d", "service", "m", { group: "g" })],
    ]);
    const groups = land(d).grid.groupProblems;
    expect(groups.map((p) => `${p.code} ${p.group}`)).toEqual(["group-conflict h"]);
    // The layers h's frame covers, first and last, are named.
    expect(groups[0]?.facts).toMatchObject({ group: "h", top: "l0", bottom: "l1" });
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
    expect(land(d).grid.groupProblems).toEqual([]);
    expect(groupIntruders(layout(d, m))).toEqual([]);
  });
});
