// What a type is drawn as (specs/decisions, "A type holds attributes", "A type may choose its shape"): the kind that
// draws it, the sort of object it is for and the types an object has. Pure.

import type { Diagram } from "./objects/diagram.ts";
import { EDGE_KINDS } from "./objects/edge.ts";
import { GROUP_KINDS } from "./objects/group.ts";
import { NODE_KINDS } from "./objects/node.ts";
import { SHAPE_KINDS, type TypeDef } from "./objects/type.ts";

/** The built-in kinds of each sort of object a type may be made for. */
export const KINDS_OF = { node: NODE_KINDS, edge: EDGE_KINDS, group: GROUP_KINDS } as const;
export type TypeSort = keyof typeof KINDS_OF;

/** The sort of object a built-in kind draws, or undefined for a name that is no kind. */
export function sortOfKind(kind: string): TypeSort | undefined {
  for (const [sort, kinds] of Object.entries(KINDS_OF)) {
    if ((kinds as readonly string[]).includes(kind)) return sort as TypeSort;
  }
  return undefined;
}

/** The diagram's own type of this id, or undefined for a built-in kind or an unknown name. */
export function typeOf(d: Pick<Diagram, "types">, id: string): TypeDef | undefined {
  return d.types?.find((x) => x.id === id);
}

/** The kind that draws a type: its shape's, or its base's. A built-in kind draws itself. */
export function drawnKind(d: Pick<Diagram, "types">, id: string): string {
  const t = typeOf(d, id);
  if (t === undefined) return id;
  return t.shape === undefined ? drawnKind(d, t.base) : SHAPE_KINDS[t.shape];
}

/** The built-in kind at the end of a type's chain of bases: the sort of object the type is for. */
export function baseKind(d: Pick<Diagram, "types">, id: string): string {
  const t = typeOf(d, id);
  return t === undefined ? id : baseKind(d, t.base);
}

/** Every type a diagram names: the built-in kinds, then its own types. */
export function typeNames(d: Pick<Diagram, "types">): string[] {
  return [...NODE_KINDS, ...EDGE_KINDS, ...GROUP_KINDS, ...(d.types ?? []).map((x) => x.id)].filter(
    (x, i, all) => all.indexOf(x) === i,
  );
}

/** The sort of object a type, built in or of the diagram's own, is for; undefined for a name that is no type. */
export function sortOfType(d: Pick<Diagram, "types">, id: string): TypeSort | undefined {
  if (!typeNames(d).includes(id)) return undefined;
  return sortOfKind(baseKind(d, id));
}

/**
 * The types an object has: its own type and the types it is based on, down to the built-in kind; an object with no
 * type of its own has its kind (a group's absent kind is `group`).
 */
export function typesOf(d: Pick<Diagram, "types">, o: { type?: string; kind?: string }): string[] {
  if (o.type === undefined) return [o.kind ?? "group"];
  const out: string[] = [];
  for (
    let at: string | undefined = o.type;
    at !== undefined && !out.includes(at);
    at = typeOf(d, at)?.base
  ) {
    out.push(at);
  }
  return out;
}
