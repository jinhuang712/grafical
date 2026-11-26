// What a name stands for (specs/decisions, "Edges that end at containers"). An edge joins two nodes, or a node and a
// container, or two containers. A container is a group, drawn as its system box, a layer, drawn as a band across
// the diagram once an edge ends at it, or a lane (specs/decisions, "Lanes run one way"). What an end is and holds
// lies here: its kind, its nodes and the layers it covers. The rules for the two ends of one edge lie in
// operations/checks/ends.ts.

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
