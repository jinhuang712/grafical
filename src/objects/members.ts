// What a name stands for (specs/decisions, "Edges that end at containers"). An edge joins two nodes, or a node and a
// container, or two containers. A container is a group, drawn as its system box, a layer, drawn as a band across
// the diagram once an edge ends at it, or a lane (specs/decisions, "Lanes run one way"). What an end is and holds
// lies here: its kind, its nodes and the layers it covers. The rules for the two ends of one edge lie in
// operations/checks/ends.ts. It holds too what a name holds across the sorts: every node, the nodes of a group, a lane
// or a side of a wall, and what an edge may pass or a wall may name.

import type { Diagram } from "./diagram.ts";
import { groupChain } from "./group.ts";
import type { DiagramNode } from "./node.ts";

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

/** Every node: each layer's, in order, then the nodes placed by steps. */
export function everyNode(d: Diagram): DiagramNode[] {
  const allNodes = d.layers.flatMap((l) => l.nodes);
  return d.nodes === undefined || d.nodes.length === 0 ? allNodes : [...allNodes, ...d.nodes];
}

/** Every node with the layer it sits in, if any: the layers' nodes in order, then the nodes placed by steps. */
export function listedNodes(d: Diagram): { n: DiagramNode; layer: string | undefined }[] {
  return [
    ...d.layers.flatMap((l) => l.nodes.map((n) => ({ n, layer: l.id as string | undefined }))),
    ...(d.nodes ?? []).map((n) => ({ n, layer: undefined })),
  ];
}

/** Whether a node lies in a group, directly or through the groups inside it. */
export function inGroup(d: Diagram, n: DiagramNode, id: string): boolean {
  return groupChain(d.groups, n.group).includes(id);
}

/** The nodes of a group, its own and its inner groups', in layer order, then those placed by steps. */
export function groupNodes(d: Diagram, id: string): DiagramNode[] {
  return [...d.layers.flatMap((l) => l.nodes), ...(d.nodes ?? [])].filter((n) => inGroup(d, n, id));
}

/** The node ids a lane holds: the nodes of its layers, or its nodes. */
export function laneNodes(d: Diagram, id: string): string[] {
  return d.layers.flatMap((l) =>
    l.lane === id
      ? l.nodes.map((n) => n.id)
      : l.nodes.filter((n) => n.lane === id).map((n) => n.id),
  );
}

/** The nodes a side names: each node, and every node of each group, inner groups' included. */
export function sideNodes(d: Diagram, ids: readonly string[]): string[] {
  const out = new Set<string>();
  for (const id of ids) for (const n of endNodes(d, id)) out.add(n);
  return [...out];
}

/** Every id a wall may name: nodes, groups and edges. */
export function wallNames(d: Diagram): Set<string> {
  return new Set([
    ...everyNode(d).map((n) => n.id),
    ...(d.groups ?? []).map((g) => g.id),
    ...d.edges.map((e) => e.id),
  ]);
}

/** A node or a group an edge may pass. */
export function passable(d: Diagram, id: string): boolean {
  return everyNode(d).some((n) => n.id === id) || (d.groups ?? []).some((g) => g.id === id);
}
