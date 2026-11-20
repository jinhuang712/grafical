// Groups and the parsing of operations, through the model's commands.

import { describe, expect, it } from "vitest";
import { layout } from "../../src/layout/index.ts";
import { type Op, parseOp } from "../../src/operations/ops.ts";
import { fail } from "../fixtures/apply.ts";
import { catalogSyncGrouped as fx } from "../fixtures/diagrams.ts";
import { m, ok, order, roundTrips, run } from "./commands.shared.ts";

describe("groups", () => {
  it("describe adds a quieter second label, drawn after the label", () => {
    const d = ok(fx, [{ op: "group.set", ids: ["catalog-sync"], sublabel: "write side" }]);
    roundTrips(d);
    const g = layout(d, m).groups?.find((x) => x.id === "catalog-sync");
    expect(g?.sublabel?.runs.map((r) => r.text).join("")).toBe("write side");
    expect(g?.sublabel?.bbox.x).toBeGreaterThan((g?.label.bbox.x ?? 0) + (g?.label.bbox.w ?? 0));
  });

  it("order puts a group's members before another group's, in every shared layer", () => {
    const d = ok(fx, [{ op: "group.move", ids: ["catalog-api"], before: "catalog-sync" }]);
    const topics = order(d, "topics") ?? [];
    expect(topics.indexOf("handlers")).toBeLessThan(topics.indexOf("retry"));
    expect(fail(fx, [{ op: "group.move", ids: ["catalog-api"] }])[0]?.code).toBe("missing-field");
  });

  // A network with two zones, each a subnet per layer holding one node: a zone has no node of its own.
  const layerIds = ["public", "app", "data"];
  const zone = (z: string): Op[] => [
    { op: "group.set", ids: [`az-${z}`], label: `Zone ${z}`, in: "vpc" },
    ...layerIds.flatMap((r): Op[] => [
      { op: "node.set", ids: [`${r}-${z}`], layer: r, label: `${r} ${z}`, last: true },
      { op: "group.set", ids: [`${r}-net-${z}`], label: "Subnet", in: `az-${z}` },
      { op: "node.set", ids: [`${r}-${z}`], group: `${r}-net-${z}` },
    ]),
  ];
  const zones = ok(null, [
    { op: "diagram.set", title: "Zones" },
    ...layerIds.map((r): Op => ({ op: "layer.set", ids: [r], label: r })),
    { op: "group.set", ids: ["vpc"], label: "VPC" },
    ...zone("a"),
    ...zone("b"),
  ]);

  it("order moves the nodes of a group's inner groups too", () => {
    const { diagram: d, changed } = run(zones, [
      { op: "group.move", ids: ["az-b"], before: "az-a" },
    ]);
    expect(layerIds.map((r) => order(d, r))).toEqual(layerIds.map((r) => [`${r}-b`, `${r}-a`]));
    expect(changed).toEqual(["public-b", "app-b", "data-b"]);
  });

  it("order moves a group's own nodes and its inner groups' as one block", () => {
    // Zone A holds a bastion of its own beside its public subnet, after the network's own load balancer.
    const mixed = ok(zones, [
      { op: "node.set", ids: ["lb"], layer: "public", label: "LB", first: true, group: "vpc" },
      {
        op: "node.set",
        ids: ["bastion"],
        layer: "public",
        label: "Bastion",
        after: "lb",
        group: "az-a",
      },
    ]);
    expect(order(mixed, "public")).toEqual(["lb", "bastion", "public-a", "public-b"]);
    const moved = ok(mixed, [{ op: "group.move", ids: ["az-a"], after: "az-b" }]);
    expect(order(moved, "public")).toEqual(["lb", "public-b", "bastion", "public-a"]);
    expect(order(moved, "app")).toEqual(["app-b", "app-a"]);
    const before = ok(mixed, [{ op: "group.move", ids: ["az-b"], before: "az-a" }]);
    expect(order(before, "public")).toEqual(["lb", "public-b", "bastion", "public-a"]);
  });

  it("order refuses a group beside itself or a group around or inside it", () => {
    for (const [id, before] of [
      ["az-a", "az-a"],
      ["az-a", "app-net-a"],
      ["app-net-a", "vpc"],
    ] as const) {
      expect(fail(zones, [{ op: "group.move", ids: [id], before: before }])).toEqual([
        { code: "bad-reference", index: 0, field: "before", found: before, facts: { group: id } },
      ]);
    }
  });
});

describe("parsing", () => {
  it("every new operation parses from its fields", () => {
    const items = [
      { op: "diagram.set", title: "T" },
      { op: "legend.set", ids: ["type:call"], text: "HTTP" },
      { op: "legend.move", ids: ["type:call"], first: true },
      { op: "layer.set", ids: ["a"], label: "A" },
      { op: "layer.move", ids: ["a"], last: true },
      { op: "layer.remove", ids: ["a"] },
      { op: "layer.split", id: "a", into: "b", label: "B" },
      { op: "node.set", ids: ["a"], sublabel: "t" },
      { op: "node.set", ids: ["a"], type: "store" },
      { op: "node.set", ids: ["a"], style: "+emphasis" },
      { op: "node.set", ids: ["a"], align: "b" },
      { op: "node.merge", nodes: ["a", "b"], id: "c", label: "C" },
      { op: "edge.set", ids: ["a-b"], label: "x" },
      { op: "edge.set", ids: ["a-b"], type: "async" },
      { op: "edge.set", ids: ["a-b"], both: "off" },
      { op: "edge.set", ids: ["a-b"], weight: "thick" },
      { op: "edge.set", ids: ["a-b"], to: "c" },
      { op: "group.set", ids: ["g"], sublabel: "t" },
      { op: "group.move", ids: ["g"], after: "h" },
      {
        op: "group.copy",
        id: "g",
        into: "h",
        label: "H",
        suffix: "-2",
        before: "g",
        outside: true,
      },
    ];
    for (const [k, item] of items.entries()) {
      const parsed = parseOp(item, k);
      expect(Array.isArray(parsed), JSON.stringify(item)).toBe(false);
    }
    expect(fail(fx, [{ op: "legend.remove", ids: ["style:wavy"] }])[0]?.code).toBe("unknown-style");
  });
});
