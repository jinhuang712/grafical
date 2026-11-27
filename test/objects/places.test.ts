import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/diagram.ts";
import type { DiagramNode } from "../../src/objects/nodes/node.ts";
import {
  attachedNodes,
  dropMember,
  emptyLayer,
  everyNode,
  findNode,
  membersIn,
  nodesIn,
  orderIn,
  orderMembers,
  orderNodes,
  putAttached,
  putNode,
  takeNode,
  withLayers,
} from "../../src/objects/places.ts";

const node = (id: string, extra: Partial<DiagramNode> = {}): DiagramNode => ({
  id,
  text: id.toUpperCase(),
  type: "service",
  ...extra,
});

/** Two layers, a text in the second's cell, and two attached nodes. */
function sample(): Diagram {
  return {
    format: 1,
    title: "T",
    layers: [{ id: "top" }, { id: "bot" }],
    nodes: [
      node("a", { layer: "top" }),
      node("b", { layer: "top" }),
      node("c", { layer: "top" }),
      node("d", { layer: "bot" }),
      node("e", { layer: "bot" }),
      node("s", { attach: "a", side: "right" }),
      node("t", { attach: "s", side: "bottom" }),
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
  it("lists every node: each layer's in order, then the attached ones", () => {
    expect(ids(everyNode(sample()))).toEqual(["a", "b", "c", "d", "e", "s", "t"]);
  });

  it("lists the nodes of one layer in order across", () => {
    const d = sample();
    expect(ids(nodesIn(d, layer(d, "top")))).toEqual(["a", "b", "c"]);
    expect(ids(nodesIn(d, layer(d, "bot")))).toEqual(["d", "e"]);
  });

  it("lists the attached nodes in creation order, and none when there are none", () => {
    const d = sample();
    expect(ids(attachedNodes(d))).toEqual(["s", "t"]);
    takeNode(d, "s");
    takeNode(d, "t");
    expect(attachedNodes(d)).toEqual([]);
  });

  it("finds a node's layer, none for an attached node, and nothing for an unknown id", () => {
    const d = sample();
    expect(findNode(d, "e")?.layer?.id).toBe("bot");
    expect(findNode(d, "e")?.node.text).toBe("E");
    expect(findNode(d, "t")).toEqual({ node: node("t", { attach: "s", side: "bottom" }) });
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

  it("puts a node last among the attached ones, out of its layer", () => {
    const d = sample();
    putAttached(d, node("u", { attach: "a", side: "bottom" }));
    const [d0] = nodesIn(d, layer(d, "bot"));
    putAttached(d, { ...(d0 as DiagramNode), attach: "a", side: "top" });
    expect(ids(attachedNodes(d))).toEqual(["s", "t", "u", "d"]);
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

  it("takes an attached node out of their list, which goes once it is empty", () => {
    const d = sample();
    expect(takeNode(d, "s")?.layer).toBeUndefined();
    expect(ids(attachedNodes(d))).toEqual(["t"]);
    takeNode(d, "t");
    expect(attachedNodes(d)).toEqual([]);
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
  it("makes an empty layer", () => {
    const d = sample();
    expect(emptyLayer("mid")).toEqual({ id: "mid" });
    expect(nodesIn(d, emptyLayer("mid"))).toEqual([]);
  });

  it("lays out a diagram with other layers, and leaves the input as it was", () => {
    const d = sample();
    const [top, bot] = d.layers as [Diagram["layers"][number], Diagram["layers"][number]];
    const out = withLayers(d, [
      { layer: top, nodes: nodesIn(d, top) },
      { layer: bot, nodes: [...nodesIn(d, bot), node("f")] },
      { layer: emptyLayer("-2"), nodes: [node("g")] },
    ]);
    expect(out.layers[0]).toBe(top);
    expect(out.layers.map((l) => ids(nodesIn(out, l)))).toEqual([
      ["a", "b", "c"],
      ["d", "e", "f"],
      ["g"],
    ]);
    expect(orderIn(out, out.layers[1] as Diagram["layers"][number])).toEqual(["d", "note", "e"]);
    expect(ids(nodesIn(d, bot))).toEqual(["d", "e"]);
    expect(ids(attachedNodes(out))).toEqual(["s", "t"]);
  });
});
