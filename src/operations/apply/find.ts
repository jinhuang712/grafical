// How an operation finds the objects it names, and the refusal of each sort of object it does not find. Every file of
// the operations reads these, so they sit below all of them and import none.

import type { OpError } from "../../core/errors.ts";
import { builtInType, type TypeSort } from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { likelyType } from "../../objects/guesses.ts";
import { everyNode, findNode } from "../../objects/places.ts";
import type { Paint } from "../../theme/paint.ts";
import type { Themes } from "../../theme/themes.ts";

/** The ids of every node. */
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

/** Whether the diagram has the group `id`. */
export const isGroup = (d: Diagram, id: string) => (d.groups ?? []).some((x) => x.id === id);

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

/** The sort of object a type is asked for, with the built-in kinds the theme declares of it. */
export interface TypesOfSort {
  sort: TypeSort;
  kinds: readonly string[];
}

/**
 * The refusal of a type the diagram does not define, for an object of the sort `of` names, or of any sort when it names
 * none: the nearest of the diagram's own types, the likely one, and every type the object could take.
 */
export function unknownType(
  d: Diagram,
  id: string,
  i: number,
  of: TypesOfSort | undefined = undefined,
  field = "type",
): OpError {
  const kinds = of?.kinds ?? [];
  // The diagram's own types of the sort asked for, or all of them when no sort is: a type keeps the sort of its base.
  const own = (d.types ?? [])
    .map((x) => x.id)
    .filter((x) => kinds.length === 0 || kinds.includes(builtInType(d.types, x)));
  // A type asked for no sort is guessed as a node's.
  const likely = likelyType(id, kinds, own, of?.sort ?? "node");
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

/** A diagram with the themes it may name. */
type Told = { d: Diagram; themes: Themes };

/** The paint of the theme the diagram names, which gives its types of each sort and what each draws. */
export const paintOf = ({ d, themes }: Told): Paint => themes.of(d.stylesheet).paint;

/**
 * Every style a diagram may mark, in the order that decides between them: its stylesheet's, then its own
 * (DECISIONS.md, "Styles set spacing as CSS does, and a later style wins").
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

/** Whether the diagram or its stylesheet names a style (DECISIONS.md, "Styles set spacing as CSS does, and a later style wins"). */
export const knownStyle = (s: Told, name: string) => styleIds(s).includes(name);

/**
 * An edge whose type draws no arrowhead, as a link has no direction, takes no arrowheads at all (DECISIONS.md,
 * "Edges meet any side"): the refusal names the edge and its type.
 */
export function bothOnLink(
  e: { id: string; type: string },
  i: number,
  field: string,
  found: string,
): OpError {
  return { code: "both-on-link", index: i, field, found, facts: { edge: e.id, type: e.type } };
}
