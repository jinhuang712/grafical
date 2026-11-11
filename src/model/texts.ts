// Texts (specs/decisions, "A text sits in a cell, at a side of the picture or at its foot", "A text is the picture's own words, and a note is words
// about one object"): words of the picture's own with an ID of their own. A text in a cell is a member of its layer's order, which lists it
// with the nodes (specs/grafical-file.md, "Position as a relation"); a text at a side or at the foot belongs to no layer.

import type { Diagram } from "./objects/diagram.ts";
import type { Layer } from "./objects/layer.ts";
import type { DiagramText } from "./objects/text.ts";

/** A layer's members in order across: nodes and the texts that sit in its cells. */
export function members(l: Layer): string[] {
  return l.order ?? l.nodes.map((n) => n.id);
}

/** The texts that sit in a layer's cells, in creation order. */
export function cellTexts(d: Diagram, layer: string): DiagramText[] {
  return (d.texts ?? []).filter((t) => t.layer === layer);
}

/** The texts at the foot, in the order they were made. */
export function footTexts(d: Diagram): DiagramText[] {
  return (d.texts ?? []).filter((t) => t.foot === true);
}

/**
 * Keeps each layer's order whole: it lists exactly the layer's nodes and the texts that sit in it, its nodes in the order
 * of `nodes`, and it is kept only while a text sits in the layer. A text keeps its slot among the members; a node
 * new to the layer takes the slot after the node before it, and the nodes fill their slots in the order of `nodes`.
 */
export function syncOrders(d: Diagram): void {
  for (const l of d.layers) {
    const texts = cellTexts(d, l.id).map((t) => t.id);
    if (texts.length === 0) {
      delete l.order;
      continue;
    }
    const nodes = l.nodes.map((n) => n.id);
    const live = new Set([...nodes, ...texts]);
    const order = [...new Set(l.order ?? [])].filter((id) => live.has(id));
    for (const [k, id] of nodes.entries()) {
      if (order.includes(id)) continue;
      const before = nodes[k - 1];
      order.splice(before === undefined ? 0 : order.indexOf(before) + 1, 0, id);
    }
    for (const id of texts) if (!order.includes(id)) order.push(id);
    const isNode = new Set(nodes);
    let next = 0;
    l.order = order.map((id) => (isNode.has(id) ? (nodes[next++] as string) : id));
  }
}

/**
 * Puts a node at `at` among a layer's members, the nodes after the ones it passes. The layer's order is written
 * only while a text sits in the layer.
 */
export function insertMember(d: Diagram, l: Layer, node: Layer["nodes"][number], at: number): void {
  const ids = members(l);
  const before = ids.slice(0, at);
  const index = before.filter((id) => l.nodes.some((n) => n.id === id)).length;
  l.nodes.splice(index, 0, node);
  ids.splice(at, 0, node.id);
  if (cellTexts(d, l.id).length > 0) l.order = ids;
}
