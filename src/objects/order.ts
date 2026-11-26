// The order of the nodes within a layer (specs/decisions, "Lanes run one way", "Layers unseen, groups as systems"): the
// order that lists a layer's nodes and texts, a node put at a slot, and the layers sorted by lane or by column. Each
// needs the layers together with the texts, the lanes or the columns, so it lies with the whole diagram and not in
// the file of one sort. How an order is written to the file lies in layer.ts.

import { columnRanks } from "./column.ts";
import type { Diagram } from "./diagram.ts";
import { type Layer, members } from "./layer.ts";
import type { DiagramNode } from "./node.ts";
import { laneRanks, laneRun } from "./runs.ts";
import { cellTexts } from "./text.ts";

/**
 * Keeps each layer's order whole: it lists exactly the layer's nodes and the texts that sit in it, its nodes in the order
 * of `nodes`, and it is kept only while a text sits in the layer. A text keeps its slot among the members; a node
 * new to the layer takes the slot after the node before it, and the nodes fill their slots in the order of `nodes`.
 */
export function syncOrders(d: Diagram): void {
  for (const l of d.layers) {
    const texts = cellTexts(d.texts, l.id).map((t) => t.id);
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
  if (cellTexts(d.texts, l.id).length > 0) l.order = ids;
}

/**
 * Puts each layer's nodes in lane order, keeping the order within a lane. Returns
 * the ids of the nodes that moved. Layers lanes change no order.
 */
export function orderByLanes(d: Diagram): string[] {
  if (laneRun(d) !== "columns") return [];
  const ranks = laneRanks(d);
  const moved: string[] = [];
  for (const l of d.layers) {
    const next = l.nodes
      .map((n, k) => ({ n, k }))
      .sort((a, b) => (ranks.get(a.n.id) ?? 0) - (ranks.get(b.n.id) ?? 0) || a.k - b.k)
      .map((x) => x.n);
    next.forEach((n, k) => {
      if (l.nodes[k] !== n) moved.push(n.id);
    });
    l.nodes = next;
  }
  return moved;
}

/**
 * A layer's nodes in column order: each column's in turn, and a node in no column right
 * after the node left of it, or first when nothing is left of it. Within that, the
 * layer's own order.
 */
export function inColumnOrder(
  nodes: readonly DiagramNode[],
  ranks: Map<string, number>,
): DiagramNode[] {
  let left = -1;
  return nodes
    .map((n, k) => {
      const r = n.column === undefined ? undefined : ranks.get(n.column);
      if (r !== undefined) left = r;
      return { n, k, key: r ?? left };
    })
    .sort((a, b) => a.key - b.key || a.k - b.k)
    .map((x) => x.n);
}

/** Whether a layer's nodes with a column come in column order. */
export function columnOrdered(nodes: readonly DiagramNode[], ranks: Map<string, number>): boolean {
  let last = -1;
  for (const n of nodes) {
    const r = n.column === undefined ? undefined : ranks.get(n.column);
    if (r === undefined) continue;
    if (r < last) return false;
    last = r;
  }
  return true;
}

/** Puts each layer in column order. Returns the ids of the nodes that moved. */
export function orderByColumns(d: Diagram): string[] {
  if ((d.columns ?? []).length === 0) return [];
  const ranks = columnRanks(d.columns);
  const moved: string[] = [];
  for (const l of d.layers) {
    if (columnOrdered(l.nodes, ranks)) continue;
    const next = inColumnOrder(l.nodes, ranks);
    next.forEach((n, k) => {
      if (l.nodes[k] !== n) moved.push(n.id);
    });
    l.nodes = next;
  }
  return moved;
}
