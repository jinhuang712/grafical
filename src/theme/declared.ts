// Which types a stylesheet may set and what each type's block holds: a built-in stylesheet declares the types of node,
// edge and group by their `base`, and a stylesheet of the agent's sets only those its base declares
// (DECISIONS.md, "The code is cut by five concepts: element, shape, class, theme and layout").

import type { TypeSort } from "../objects/classes/type.ts";
import { HUES } from "../objects/file/color.ts";
import type { Block } from "../objects/file/read.ts";
import type { Shape } from "../shapes/index.ts";
import {
  type Attr,
  edgeKindAttrs,
  groupKindAttrs,
  hueAttrs,
  nodeKindAttrs,
  ownTypeAttrs,
  WORDS,
  weightAttrs,
} from "./attrs.ts";

/**
 * The types of each sort a theme declares, each with what a stylesheet over it must keep: a node's shape, and whether an
 * edge or a group is dashed.
 */
export interface Declared {
  node: Readonly<Record<string, { shape: Shape }>>;
  edge: Readonly<Record<string, { dash?: string }>>;
  group: Readonly<Record<string, { dash?: string }>>;
}

/** What a block of a stylesheet may set the types of: those its base declares, and whether it may declare more. */
export type Known = { declares: boolean; types: Declared };

/** The sorts of object a built-in stylesheet may declare a type of, by the word its `base` names. */
export const SORTS: readonly TypeSort[] = ["node", "edge", "group"];

/** The sort of a type its base declares, or undefined for a name it does not declare. */
function sortIn(types: Declared, id: string): TypeSort | undefined {
  return SORTS.find((sort) => Object.hasOwn(types[sort], id));
}

/** The attributes of a type of a sort: all of them where the sheet declares types, and else what its base allows. */
function sortAttrs(sort: TypeSort, id: string, known: Known): Record<string, Attr> {
  if (sort === "node") return nodeKindAttrs(id, known);
  const of = known.declares ? "declared" : known.types[sort][id]?.dash !== undefined;
  return sort === "edge" ? edgeKindAttrs(id, of) : groupKindAttrs(id, of);
}

/**
 * The attributes of a `<type>` block by its ID and the sort its `base` declares it of, among the types `known` gives.
 * Undefined: no such type.
 */
function typeAttrs(
  id: string,
  declared: TypeSort | undefined,
  known: Known,
): Record<string, Attr> | undefined {
  const own = ownTypeAttrs(id);
  if (own !== undefined) return own;
  const sort = declared ?? sortIn(known.types, id);
  return sort === undefined ? undefined : sortAttrs(sort, id, known);
}

/** The attributes a block may hold, by its sort and ID, among the types `known` gives. Undefined: no such block. */
export function attrsOf(
  b: Pick<Block, "sort" | "id">,
  declared: TypeSort | undefined,
  known: Known,
): Record<string, Attr> | undefined {
  if (b.id === undefined) return undefined;
  if (b.sort === "type") return typeAttrs(b.id, declared, known);
  if (b.sort === "weight") return weightAttrs(b.id);
  if (b.sort === "hue") return hueAttrs(b.id);
  return undefined;
}

/** Where the types of each sort land in a theme. */
export const KINDS_AT: Record<TypeSort, string[]> = {
  node: ["paint", "node", "kinds"],
  edge: ["paint", "edge", "kinds"],
  group: ["paint", "group", "kinds"],
};

/**
 * The attributes every type of each sort must say: a node's shape and paint, and an edge's color. A dash, a radius and
 * a head may stay unsaid, and a type of group says only its dash.
 */
const TYPE_MUST: Record<TypeSort, readonly string[]> = {
  node: ["shape", "fill", "border"],
  edge: ["color"],
  group: [],
};

/** The attributes a declared type of a sort holds. */
const DECLARED: Record<TypeSort, (id: string) => Record<string, Attr>> = {
  node: (id) => nodeKindAttrs(id, { declares: true }),
  edge: (id) => edgeKindAttrs(id, "declared"),
  group: (id) => groupKindAttrs(id, "declared"),
};

/** The general blocks every full stylesheet says, the weights and the hues. */
const GENERAL: readonly [string, string][] = [
  ...["diagram", ...Object.keys(WORDS), "group", "band", "lane", "node", "edge"].map(
    (id) => ["type", id] as [string, string],
  ),
  ["weight", "thin"],
  ["weight", "thick"],
  ...HUES.map((id) => ["hue", id] as [string, string]),
];

/** Every path a full stylesheet sets, with the types of each sort it declares: the built-in default says each one. */
export function everyPath(types: Record<TypeSort, readonly string[]>): string[][] {
  const none: Known = { declares: false, types: { node: {}, edge: {}, group: {} } };
  return [
    ...GENERAL.flatMap(([sort, id]) =>
      Object.values(attrsOf({ sort, id }, undefined, none) ?? {})
        .filter((x) => x.kind !== "dash")
        .map((x) => x.path),
    ),
    ...SORTS.flatMap((sort) =>
      types[sort].flatMap((id) =>
        Object.entries(DECLARED[sort](id))
          .filter(([name]) => TYPE_MUST[sort].includes(name))
          .map(([, x]) => x.path),
      ),
    ),
  ];
}
