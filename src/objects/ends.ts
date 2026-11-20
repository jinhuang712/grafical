// Edge ends (specs/decisions, "Edges that end at containers"). An edge joins two nodes, or a node and a container,
// or two containers. A container is a group, drawn as its system box, a layer,
// drawn as a band across the diagram once an edge ends at it, or a lane (specs/decisions, "Lanes run one way").
// The rules here are facts, decided from layers and order alone, so they are
// operation errors:
// - an end must exist, and a group or lane end must hold at least one node. A layer
//   with no node may be an end, drawn as a bar, when the other end holds one. A bar may
//   cross a group's frame (specs/decisions, "A layer with no node as one bar"); the layout's check
//   refuses one that would cover the group's title;
// - an edge passes a bar between its ends only when it says it may;
// - neither end may lie inside the other, and a layer may not cross a column lane;
// - two lanes are never the ends of one edge: neighbouring lanes share a border;
// - an end that shares a layer with a group meets the group's side, so nothing may
//   stand between them in that layer.

import type { Diagram } from "./diagram.ts";
import { groupNodes } from "./group.ts";
import { laneNodes } from "./lane.ts";
import { everyNode } from "./node.ts";

export type EndKind = "node" | "group" | "layer" | "lane";

/** What an id names that an edge may end at, or undefined when nothing has that id. */
export function endKind(d: Diagram, id: string): EndKind | undefined {
  if (everyNode(d).some((n) => n.id === id)) return "node";
  if ((d.groups ?? []).some((g) => g.id === id)) return "group";
  if (d.layers.some((l) => l.id === id)) return "layer";
  if ((d.lanes ?? []).some((x) => x.id === id)) return "lane";
  return undefined;
}

/** Every id an edge may end at, for suggestions. */
export function endIds(d: Diagram): string[] {
  return [
    ...everyNode(d).map((n) => n.id),
    ...(d.groups ?? []).map((g) => g.id),
    ...d.layers.map((l) => l.id),
    ...(d.lanes ?? []).map((x) => x.id),
  ];
}

/** The node ids an end holds: itself for a node, its nodes through every level for a group, its nodes for a layer or lane. */
export function endNodes(d: Diagram, id: string): string[] {
  const kind = endKind(d, id);
  if (kind === "node") return [id];
  if (kind === "group") return groupNodes(d, id).map((n) => n.id);
  if (kind === "layer") return d.layers.find((l) => l.id === id)?.nodes.map((n) => n.id) ?? [];
  if (kind === "lane") return laneNodes(d, id);
  return [];
}

/** A layer with no node: an edge that ends at it draws it as a bar. */
export function isBar(d: Diagram, id: string): boolean {
  return d.layers.some((l) => l.id === id && l.nodes.length === 0);
}

/**
 * The layers drawn as bars: those with no node that an edge ends at or that have a look
 * (specs/decisions, "A layer with no node as one bar", "Layers unseen, groups as systems").
 */
export function barLayers(d: Diagram): Set<string> {
  const ends = new Set(d.edges.flatMap((e) => [e.from, e.to]));
  return new Set(
    d.layers
      .filter((l) => l.nodes.length === 0 && (ends.has(l.id) || l.look !== undefined))
      .map((l) => l.id),
  );
}

/** The layers an end covers, first and last. Undefined for an empty group or lane. */
export function endLayers(d: Diagram, id: string): [number, number] | undefined {
  const kind = endKind(d, id);
  if (kind === "layer") {
    const r = d.layers.findIndex((l) => l.id === id);
    return r < 0 ? undefined : [r, r];
  }
  const inside = new Set(endNodes(d, id));
  const spanned: number[] = [];
  d.layers.forEach((l, r) => {
    if (l.nodes.some((n) => inside.has(n.id))) spanned.push(r);
  });
  if (spanned.length === 0) return undefined;
  return [spanned[0] as number, spanned[spanned.length - 1] as number];
}

/**
 * Where an edge between ends a and b meets them: across layers (a's layers all above
 * or all below b's), or beside each other in a shared layer, given as that layer and
 * the order of the two nodes that face each other in it. Undefined when the ends
 * share layers but no layer has them side by side with nothing between.
 */
export type Meeting = { kind: "across" } | { kind: "beside"; layer: number; a: string; b: string };

/** Where an edge between ends a and b meets them, as the Meeting type says. */
export function meeting(d: Diagram, a: string, b: string): Meeting | undefined {
  const ra = endLayers(d, a);
  const rb = endLayers(d, b);
  if (ra === undefined || rb === undefined) return undefined;
  if (ra[1] < rb[0] || rb[1] < ra[0]) return { kind: "across" };
  const inA = new Set(endNodes(d, a));
  const inB = new Set(endNodes(d, b));
  const lo = Math.max(ra[0], rb[0]);
  const hi = Math.min(ra[1], rb[1]);
  for (let r = lo; r <= hi; r++) {
    const pair = facing(d.layers[r]?.nodes ?? [], inA, inB);
    if (pair !== undefined) return { kind: "beside", layer: r, a: pair[0], b: pair[1] };
  }
  return undefined;
}

/** The nodes of a and of b that face each other in one layer with nothing between, a's first. */
function facing(
  nodes: { id: string }[],
  inA: Set<string>,
  inB: Set<string>,
): [string, string] | undefined {
  const ia = nodes.map((n, k) => (inA.has(n.id) ? k : -1)).filter((k) => k >= 0);
  const ib = nodes.map((n, k) => (inB.has(n.id) ? k : -1)).filter((k) => k >= 0);
  if (ia.length === 0 || ib.length === 0) return undefined;
  const aLeft = Math.max(...ia) < Math.min(...ib);
  const [l, rr] = aLeft ? [Math.max(...ia), Math.min(...ib)] : [Math.max(...ib), Math.min(...ia)];
  if (rr - l !== 1) return undefined;
  const na = nodes[aLeft ? l : rr]?.id as string;
  const nb = nodes[aLeft ? rr : l]?.id as string;
  return [na, nb];
}
