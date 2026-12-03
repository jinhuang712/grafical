// What a name stands for (specs/decisions, "Edges that end at containers"). An edge joins two nodes, or a node and a
// container, or two containers. A container is a group, drawn as its system box, a layer, drawn as a band across
// the diagram once an edge ends at it, or a lane (specs/decisions, "Lanes run one way"). What an end is and holds
// lies here: its kind, its nodes and the layers it covers. The rules for the two ends of one edge lie in
// operations/checks/ends.ts. It holds too what a name holds across the sorts: every node, the nodes of a group, a lane
// or a side of a wall, what an edge may pass or a reference may name, and which edges a wall lets through.

import type { Diagram } from "./diagram.ts";
import type { Edge } from "./edges/edge.ts";
import type { Target } from "./file/attribute.ts";
import type { Among } from "./file/held.ts";
import type { DiagramNode } from "./nodes/node.ts";
import { everyNode, nodesIn } from "./places.ts";
import { groupChain } from "./regions/group.ts";
import type { Wall } from "./regions/wall.ts";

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
  if (kind === "layer") {
    const layer = d.layers.find((l) => l.id === id);
    return layer === undefined ? [] : nodesIn(d, layer).map((n) => n.id);
  }
  if (kind === "lane") return laneNodes(d, id);
  return [];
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
    if (nodesIn(d, l).some((n) => inside.has(n.id))) spanned.push(r);
  });
  if (spanned.length === 0) return undefined;
  return [spanned[0] as number, spanned[spanned.length - 1] as number];
}

/** Whether a node lies in a group, directly or through the groups inside it. */
export function inGroup(d: Diagram, n: DiagramNode, id: string): boolean {
  return groupChain(d.groups, n.group).includes(id);
}

/** The nodes of a group, its own and its inner groups', in layer order. */
export function groupNodes(d: Diagram, id: string): DiagramNode[] {
  return everyNode(d).filter((n) => inGroup(d, n, id));
}

/** The node ids a lane holds: the nodes of its layers, or its nodes. */
export function laneNodes(d: Diagram, id: string): string[] {
  return d.layers.flatMap((l) =>
    (l.lane === id ? nodesIn(d, l) : nodesIn(d, l).filter((n) => n.lane === id)).map((n) => n.id),
  );
}

/** The nodes a side names: each node, and every node of each group, inner groups' included. */
export function sideNodes(d: Diagram, ids: readonly string[]): string[] {
  return [...new Set(ids.flatMap((id) => endNodes(d, id)))];
}

/** The ids of each sort of object a reference may name, in the order a reference's ids are suggested from. */
const NAMES: Record<Target, (d: Diagram) => string[]> = {
  node: (d) => everyNode(d).map((n) => n.id),
  group: (d) => (d.groups ?? []).map((g) => g.id),
  layer: (d) => d.layers.map((l) => l.id),
  lane: (d) => (d.lanes ?? []).map((x) => x.id),
  column: (d) => (d.columns ?? []).map((c) => c.id),
  edge: (d) => d.edges.map((e) => e.id),
};

/**
 * The ids of the diagram's objects of the sorts `to`, as a reference may name them: nodes, groups, layers, lanes,
 * columns, then edges.
 */
export function namesOf(d: Diagram, to: readonly Target[]): Set<string> {
  return new Set(
    (Object.keys(NAMES) as Target[]).flatMap((t) => (to.includes(t) ? NAMES[t](d) : [])),
  );
}

/** What a reference may name in the diagram `d`. */
export const among =
  (d: Diagram): Among =>
  (to) =>
    namesOf(d, to);

/** A node or a group an edge may pass. */
export function passable(d: Diagram, id: string): boolean {
  return everyNode(d).some((n) => n.id === id) || (d.groups ?? []).some((g) => g.id === id);
}

/** Whether a wall lets an edge through: it names the edge, or an end of it, or a group an end lies in. */
export function wallAllows(d: Diagram, w: Wall, e: Edge): boolean {
  const allow = w.allow ?? [];
  if (allow.includes(e.id)) return true;
  const group = new Map(everyNode(d).map((n) => [n.id, n.group] as const));
  for (const end of [e.from, e.to]) {
    const chain = group.has(end)
      ? [end, ...groupChain(d.groups, group.get(end))]
      : groupChain(d.groups, end);
    if (chain.some((id) => allow.includes(id))) return true;
  }
  return false;
}
