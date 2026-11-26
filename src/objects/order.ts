// The order of the nodes within a layer (specs/decisions, "Lanes run one way", "Layers unseen, groups as systems"): the
// order that lists a layer's nodes and texts, and the layers sorted by lane or by column. Each
// needs the layers together with the texts, the lanes or the columns, so it lies with the whole diagram and not in
// the file of one sort. How an order is written to the file lies in layer.ts.

import type { Diagram } from "./diagram.ts";
import { labelsInFileOrder } from "./labels.ts";
import { marksInFileOrder } from "./marks.ts";
import type { DiagramNode } from "./nodes/node.ts";
import { inFileOrder, nodesIn, orderIn, orderMembers, orderNodes } from "./places.ts";
import { columnRanks } from "./regions/column.ts";
import { laneRanks, laneRun } from "./runs.ts";
import { cellTexts } from "./texts/text.ts";

/**
 * Keeps each layer's order whole: it lists exactly the layer's nodes and the texts that sit in it, its nodes in their
 * order across. A text keeps its slot among the members; a node new to the layer takes the slot after the node before
 * it, and the nodes fill their slots in their order across. The diagram's nodes, orders, labels and marks then run as the
 * file writes them, and a label or a mark on an object the diagram no longer holds goes.
 */
export function syncOrders(d: Diagram): void {
  for (const l of d.layers) {
    const texts = cellTexts(d.texts, l.id).map((t) => t.id);
    if (texts.length === 0) {
      orderMembers(d, l, undefined);
      continue;
    }
    const nodes = nodesIn(d, l).map((n) => n.id);
    const live = new Set([...nodes, ...texts]);
    const order = [...new Set(orderIn(d, l) ?? [])].filter((id) => live.has(id));
    for (const [k, id] of nodes.entries()) {
      if (order.includes(id)) continue;
      const before = nodes[k - 1];
      order.splice(before === undefined ? 0 : order.indexOf(before) + 1, 0, id);
    }
    for (const id of texts) if (!order.includes(id)) order.push(id);
    const isNode = new Set(nodes);
    let next = 0;
    orderMembers(
      d,
      l,
      order.map((id) => (isNode.has(id) ? (nodes[next++] as string) : id)),
    );
  }
  inFileOrder(d);
  labelsInFileOrder(d);
  marksInFileOrder(d);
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
    const nodes = nodesIn(d, l);
    const next = nodes
      .map((n, k) => ({ n, k }))
      .sort((a, b) => (ranks.get(a.n.id) ?? 0) - (ranks.get(b.n.id) ?? 0) || a.k - b.k)
      .map((x) => x.n);
    next.forEach((n, k) => {
      if (nodes[k] !== n) moved.push(n.id);
    });
    orderNodes(d, l, next);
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
    const nodes = nodesIn(d, l);
    if (columnOrdered(nodes, ranks)) continue;
    const next = inColumnOrder(nodes, ranks);
    next.forEach((n, k) => {
      if (nodes[k] !== n) moved.push(n.id);
    });
    orderNodes(d, l, next);
  }
  return moved;
}
