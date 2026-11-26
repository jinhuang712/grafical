import { describe, expect, it } from "vitest";
import type { Diagram } from "../../../src/objects/diagram.ts";
import { nodesIn } from "../../../src/objects/places.ts";
import { checkLanes } from "../../../src/operations/checks/lanes.ts";
import { layered, n, row } from "../../fixtures/build.ts";

const lanes = [
  { id: "l", label: "L" },
  { id: "m", label: "M" },
];
const three = (lane: (string | undefined)[]): Diagram => ({
  grafical: 1,
  title: "T",
  ...layered(
    ["one", "two", "three"].map((id, k) => ({
      id,
      label: id,
      nodes: [n(`${id}-node`, id, "service", "m")],
      ...(lane[k] === undefined ? {} : { lane: lane[k] }),
    })),
  ),
  lanes,
  edges: [],
});

describe("checkLanes", () => {
  it("takes layer lanes that touch", () => {
    expect(checkLanes(three(["l", "l", "m"]), 0)).toEqual([]);
  });

  it("refuses a lane that is not there, and a layer lane with a gap", () => {
    expect(checkLanes(three(["nope", undefined, undefined]), 0)).toMatchObject([
      { code: "unknown-lane", field: "layer one.lane", found: "nope" },
    ]);
    expect(checkLanes(three(["l", "m", "l"]), 0)).toEqual([
      { code: "lane-gap", index: 0, field: "lane l", found: "l", facts: { layer: "two" } },
    ]);
  });

  it("refuses lanes of layers and of nodes in one diagram", () => {
    const d = three(["l", undefined, undefined]);
    const node = row(d, 1)[0];
    if (node !== undefined) node.lane = "m";
    expect(checkLanes(d, 0)).toEqual([
      {
        code: "lane-mixed",
        index: 0,
        field: "lanes",
        found: "two-node",
        facts: { is: "node", layer: "one" },
      },
    ]);
  });

  it("refuses a group whose nodes lie in two lanes", () => {
    const d = three([undefined, undefined, undefined]);
    d.groups = [{ id: "g" }];
    d.labels = [...(d.labels ?? []), { on: "g", text: "G" }];
    d.layers.forEach((l, k) => {
      const node = nodesIn(d, l)[0];
      if (node === undefined) return;
      node.group = "g";
      if (k === 0) node.lane = "l";
    });
    expect(checkLanes(d, 0)).toEqual([
      {
        code: "group-across-lanes",
        index: 0,
        field: "group g",
        found: "g",
        facts: { node: "two-node", lane: "none", lanes: ["l", "none"] },
      },
    ]);
  });
});
