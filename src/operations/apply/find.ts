// How an operation finds the objects it names, and the refusal of each sort of object it does not find. Every file of
// the operations reads these, so they sit below all of them and import none.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { EDGE_KINDS } from "../../objects/edge.ts";
import { closest } from "../../objects/file/suggest.ts";
import { GROUP_KINDS } from "../../objects/group.ts";
import { likelyType } from "../../objects/issues.ts";
import type { Layer } from "../../objects/layer.ts";
import { everyNode } from "../../objects/members.ts";
import type { DiagramNode } from "../../objects/node.ts";
import { baseKind } from "../../objects/type.ts";
import type { Paint } from "../../theme/paint.ts";
import type { Themes } from "../../theme/themes.ts";

/** Where a node is: its layer, or none for a node placed by steps (specs/decisions, "Steps from another node"), and the list that holds it. */
export interface Found {
  layer?: Layer;
  list: DiagramNode[];
  index: number;
  node: DiagramNode;
}

/** Where the node `id` is, or nothing when the diagram has no such node. */
export function findNode(d: Diagram, id: string): Found | undefined {
  for (const layer of d.layers) {
    const index = layer.nodes.findIndex((n) => n.id === id);
    const node = layer.nodes[index];
    if (node) return { layer, list: layer.nodes, index, node };
  }
  const list = d.nodes ?? [];
  const index = list.findIndex((n) => n.id === id);
  const node = list[index];
  return node ? { list, index, node } : undefined;
}

/** The ids of every node, in a layer or placed by steps. */
export function nodeIds(d: Diagram): string[] {
  return everyNode(d).map((n) => n.id);
}

/** The refusal of a node the diagram does not hold, with the ids nearest to it. */
export function unknownNode(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-node",
    index: i,
    field,
    found: id,
    facts: { near: closest(id, nodeIds(d)) },
  };
}

/** The errors for listed nodes that do not exist. */
export function missingNodes(
  d: Diagram,
  ids: readonly string[],
  i: number,
  field: string,
): OpError[] {
  return ids.filter((id) => !findNode(d, id)).map((id) => unknownNode(d, id, i, field));
}

/** The refusal of a layer the diagram does not hold, with the ids nearest to it. */
export function unknownLayer(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-layer",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        d.layers.map((l) => l.id),
      ),
    },
  };
}

/** The refusal of a group the diagram does not hold, with the ids nearest to it. */
export function unknownGroup(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-group",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        (d.groups ?? []).map((g) => g.id),
      ),
    },
  };
}

/** The refusal of an edge the diagram does not hold, with the ids nearest to it. */
export function unknownEdge(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-edge",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        d.edges.map((e) => e.id),
      ),
    },
  };
}

/**
 * The refusal of a type the diagram does not define, for an object whose built-in kinds are `kinds`: the nearest of
 * the diagram's own types, the likely one, and every type the object could take.
 */
export function unknownType(
  d: Diagram,
  id: string,
  i: number,
  kinds: readonly string[] = [],
  field = "type",
): OpError {
  // The diagram's own types of the sort asked for, or all of them when no sort is: a type keeps the sort of its base.
  const own = (d.types ?? [])
    .map((x) => x.id)
    .filter((x) => kinds.length === 0 || kinds.includes(baseKind(d.types, x)));
  const likely = likelyType(id, kinds, own, sortOfKinds(kinds));
  return {
    code: "unknown-type",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(id, own),
      ...(likely.length > 0 ? { likely } : {}),
      ...(kinds.length > 0 ? { allowed: [...kinds, ...own] } : {}),
    },
  };
}

/** The sort of object whose built-in kinds are `kinds`: a node unless they are an edge's or a group's. */
function sortOfKinds(kinds: readonly string[]): "edge" | "group" | "node" {
  if (kinds === EDGE_KINDS) return "edge";
  if (kinds === GROUP_KINDS) return "group";
  return "node";
}

/** A diagram with the themes it may name. */
type Told = { d: Diagram; themes: Themes };

/** The paint of the theme the diagram names, which gives its types of node and the shape each draws. */
export const paintOf = ({ d, themes }: Told): Paint => themes.of(d.stylesheet).paint;

/**
 * Every style a diagram may mark, in the order that decides between them: its stylesheet's, then its own
 * (specs/decisions, "Styles set spacing as CSS does, and a later style wins").
 */
const styleIds = ({ d, themes }: Told): string[] => [
  ...themes.of(d.stylesheet).styles.map((x) => x.id),
  ...(d.styles ?? []).map((x) => x.id),
];

/** The refusal of a style neither the diagram nor its stylesheet names, with the names nearest to it. */
export function unknownStyle(s: Told, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-style",
    index: i,
    field,
    found: id,
    facts: { near: closest(id, styleIds(s)) },
  };
}

/** Whether the diagram or its stylesheet names a style (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
export const knownStyle = (s: Told, name: string) => styleIds(s).includes(name);
