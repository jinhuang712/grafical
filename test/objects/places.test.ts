import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/diagram.ts";
import type { DiagramNode } from "../../src/objects/node.ts";
import {
  dropMember,
  emptyLayer,
  everyNode,
  findNode,
  membersIn,
  nodesIn,
  orderIn,
  orderMembers,
  orderNodes,
  putNode,
  putStepped,
  steppedNodes,
  takeNode,
  withLayers,
  withoutStepped,
} from "../../src/objects/places.ts";

const node = (id: string, extra: Partial<DiagramNode> = {}): DiagramNode => ({
  id,
  label: id.toUpperCase(),
  kind: "service",
  ...extra,
});

/** Two layers, a text in the second's cell, and two nodes placed by steps. */
function sample(): Diagram {
  return {
    grafical: 1,
    title: "T",
    layers: [{ id: "top" }, { id: "bot" }],
    nodes: [
      node("a", { layer: "top" }),
      node("b", { layer: "top" }),
      node("c", { layer: "top" }),
      node("d", { layer: "bot" }),
      node("e", { layer: "bot" }),
      node("s", { from: "a", right: 1 }),
      node("t", { from: "s", down: 1 }),
    ],
    orders: [
      { of: "top", items: ["a", "b", "c"] },
      { of: "bot", items: ["d", "note", "e"] },
    ],
    texts: [{ id: "note", text: "Note", layer: "bot" }],
    edges: [],
  };
}

const ids = (nodes: readonly DiagramNode[]) => nodes.map((n) => n.id);
const layer = (d: Diagram, id: string) =>
  d.layers.find((l) => l.id === id) as Diagram["layers"][number];

describe("the questions of where a node is", () => {
  it("lists every node: each layer's in order, then those placed by steps", () => {
    expect(ids(everyNode(sample()))).toEqual(["a", "b", "c", "d", "e", "s", "t"]);
  });

  it("lists the nodes of one layer in order across", () => {
    const d = sample();
    expect(ids(nodesIn(d, layer(d, "top")))).toEqual(["a", "b", "c"]);
    expect(ids(nodesIn(d, layer(d, "bot")))).toEqual(["d", "e"]);
  });

  it("lists the nodes placed by steps in creation order, and none when there are none", () => {
    const d = sample();
    expect(ids(steppedNodes(d))).toEqual(["s", "t"]);
    expect(steppedNodes(withoutStepped(d))).toEqual([]);
  });

  it("finds a node's layer, none for a node placed by steps, and nothing for an unknown id", () => {
    const d = sample();
    expect(findNode(d, "e")?.layer?.id).toBe("bot");
    expect(findNode(d, "e")?.node.label).toBe("E");
    expect(findNode(d, "t")).toEqual({ node: node("t", { from: "s", down: 1 }) });
    expect(findNode(d, "zz")).toBeUndefined();
  });

  it("gives the members across: the order while a text sits in the layer, else its nodes", () => {
    const d = sample();
    expect(membersIn(d, layer(d, "top"))).toEqual(["a", "b", "c"]);
    expect(membersIn(d, layer(d, "bot"))).toEqual(["d", "note", "e"]);
    expect(orderIn(d, layer(d, "top"))).toBeUndefined();
    expect(orderIn(d, layer(d, "bot"))).toEqual(["d", "note", "e"]);
  });
});

describe("the changes of where a node is", () => {
  it("puts a node at a member slot, after the nodes it passes", () => {
    const d = sample();
    putNode(d, node("x"), layer(d, "top"), 1);
    expect(ids(nodesIn(d, layer(d, "top")))).toEqual(["a", "x", "b", "c"]);
    expect(orderIn(d, layer(d, "top"))).toBeUndefined();
  });

  it("puts a node among the texts of a layer, and keeps the order across", () => {
    const d = sample();
    putNode(d, node("x"), layer(d, "bot"), 2);
    expect(ids(nodesIn(d, layer(d, "bot")))).toEqual(["d", "x", "e"]);
    expect(orderIn(d, layer(d, "bot"))).toEqual(["d", "note", "x", "e"]);
  });

  it("puts a node last among those placed by steps", () => {
    const d = withoutStepped(sample());
    putStepped(d, node("u", { from: "a", down: 1 }));
    putStepped(d, node("v", { from: "a", up: 1 }));
    expect(ids(steppedNodes(d))).toEqual(["u", "v"]);
  });

  it("takes a node out of its layer, leaves the layer's order, and says where it was", () => {
    const d = sample();
    const was = takeNode(d, "d");
    expect(was?.layer?.id).toBe("bot");
    expect(was?.node.id).toBe("d");
    expect(ids(nodesIn(d, layer(d, "bot")))).toEqual(["e"]);
    expect(orderIn(d, layer(d, "bot"))).toEqual(["d", "note", "e"]);
    expect(takeNode(d, "zz")).toBeUndefined();
  });

  it("takes an id out of a layer's order, and does nothing where the layer keeps none", () => {
    const d = sample();
    dropMember(d, layer(d, "bot"), "d");
    dropMember(d, layer(d, "top"), "a");
    expect(orderIn(d, layer(d, "bot"))).toEqual(["note", "e"]);
    expect(orderIn(d, layer(d, "top"))).toBeUndefined();
    expect(ids(nodesIn(d, layer(d, "bot")))).toEqual(["d", "e"]);
  });

  it("takes a node placed by steps out of their list, which goes once it is empty", () => {
    const d = sample();
    expect(takeNode(d, "s")?.layer).toBeUndefined();
    expect(ids(steppedNodes(d))).toEqual(["t"]);
    takeNode(d, "t");
    expect(steppedNodes(d)).toEqual([]);
  });

  it("gives a layer a new order of its nodes, which the caller's list does not share", () => {
    const d = sample();
    const top = layer(d, "top");
    const next = [...nodesIn(d, top)].reverse();
    orderNodes(d, top, next);
    next.pop();
    expect(ids(nodesIn(d, top))).toEqual(["c", "b", "a"]);
  });

  it("gives a layer an order across, and takes it off", () => {
    const d = sample();
    const bot = layer(d, "bot");
    orderMembers(d, bot, ["note", "d", "e"]);
    expect(membersIn(d, bot)).toEqual(["note", "d", "e"]);
    orderMembers(d, bot, undefined);
    expect(orderIn(d, bot)).toBeUndefined();
    expect(membersIn(d, bot)).toEqual(["d", "e"]);
  });
});

describe("the derived diagrams", () => {
  it("makes an empty layer, with its label only when it has one", () => {
    const d = sample();
    const plain = emptyLayer("mid");
    expect(plain).toEqual({ id: "mid" });
    expect(nodesIn(d, emptyLayer("mid", "Mid"))).toEqual([]);
    expect(emptyLayer("mid", "Mid").label).toBe("Mid");
  });

  it("lays out a diagram with other layers, and leaves the input as it was", () => {
    const d = sample();
    const [top, bot] = d.layers as [Diagram["layers"][number], Diagram["layers"][number]];
    const out = withLayers(d, [
      { layer: top, nodes: nodesIn(d, top) },
      { layer: bot, nodes: [...nodesIn(d, bot), node("f")] },
      { layer: emptyLayer("-2", ""), nodes: [node("g")] },
    ]);
    expect(out.layers[0]).toBe(top);
    expect(out.layers.map((l) => ids(nodesIn(out, l)))).toEqual([
      ["a", "b", "c"],
      ["d", "e", "f"],
      ["g"],
    ]);
    expect(orderIn(out, out.layers[1] as Diagram["layers"][number])).toEqual(["d", "note", "e"]);
    expect(ids(nodesIn(d, bot))).toEqual(["d", "e"]);
    expect(ids(steppedNodes(out))).toEqual(["s", "t"]);
  });

  it("drops the nodes placed by steps from a copy, and leaves the input as it was", () => {
    const d = sample();
    const out = withoutStepped(d);
    expect(ids(everyNode(out))).toEqual(["a", "b", "c", "d", "e"]);
    expect(ids(steppedNodes(d))).toEqual(["s", "t"]);
  });
});
