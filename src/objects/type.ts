// A type: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/type.ts and its difference in operations/diff/type.ts.
// The shapes are src/shapes/, and which type of node draws which shape is the theme's.

import { z } from "zod";
import { SHAPES, type Shape } from "../shapes/index.ts";
import type { Diagram } from "./diagram.ts";
import { EDGE_KINDS } from "./edge.ts";
import { attribute, type Held, table } from "./file/attribute.ts";
import { nodeId } from "./file/fields.ts";
import { type Block, type Read, take, value } from "./file/read.ts";
import { LOOK_TABLE } from "./file/style-attributes.ts";
import { ID, many } from "./file/words.ts";
import { block, ref } from "./file/write.ts";
import { GROUP_KINDS } from "./group.ts";
import type { NodeKind } from "./node.ts";

export type { Shape };

/** The type's attributes after its base, in the order of its block: its shape, then the values a style holds too. */
const TYPE_FIELDS = {
  /** The shape a type of node chooses (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"). */
  shape: attribute({ value: z.enum(Object.keys(SHAPES) as [Shape, ...Shape[]]) }),
  ...LOOK_TABLE,
};

const TYPE_ATTRIBUTES = table(TYPE_FIELDS);

/** A sort of node, edge or group an agent defines (specs/decisions, "A type holds attributes"). */
export interface TypeDef extends Held<typeof TYPE_FIELDS> {
  id: string;
  /** A built-in kind or another type. */
  base: string;
}

export const typeSchema = z.strictObject({
  id: nodeId,
  base: nodeId,
  ...TYPE_ATTRIBUTES.schema,
});

/** A type of a parsed file, as the model holds it. */
export function buildType(s: z.output<typeof typeSchema>): TypeDef {
  const t: TypeDef = { id: s.id, base: s.base };
  TYPE_ATTRIBUTES.copy(s, t);
  return t;
}

// What a type is drawn as (specs/decisions, "A type holds attributes", "A type sets a shape and a dash, and one object cannot change them"): the kind that
// draws it, the sort of object it is for and the types an object has. Pure.

/** The sorts of object a type may be made for. */
export type TypeSort = "node" | "edge" | "group";

/** The built-in kinds of each sort of object a type may be made for, with the types of node the theme declares. */
export function kindsOf(nodes: readonly NodeKind[]): Record<TypeSort, readonly string[]> {
  return { node: nodes, edge: EDGE_KINDS, group: GROUP_KINDS };
}

/** The sort of object a built-in kind draws, or undefined for a name that is no kind. */
export function sortOfKind(kind: string, nodes: readonly NodeKind[]): TypeSort | undefined {
  for (const [sort, kinds] of Object.entries(kindsOf(nodes))) {
    if (kinds.includes(kind)) return sort as TypeSort;
  }
  return undefined;
}

/** The diagram's own type of this id, or undefined for a built-in kind or an unknown name. */
export function typeOf(types: readonly TypeDef[] | undefined, id: string): TypeDef | undefined {
  return types?.find((x) => x.id === id);
}

/**
 * The shape a type of the diagram's own chooses, or the one the nearest base of its own chooses. Undefined: none of
 * them chooses one, so the built-in kind at the end of the chain says the shape, or the name is no type of the diagram.
 */
export function ownShape(
  types: readonly TypeDef[] | undefined,
  id: string | undefined,
): Shape | undefined {
  const t = id === undefined ? undefined : typeOf(types, id);
  return t === undefined ? undefined : (t.shape ?? ownShape(types, t.base));
}

/**
 * The built-in kind at the end of a type's chain of bases: the sort of object the type is for, and the kind whose paint
 * and dash an object of the type takes.
 */
export function baseKind(types: readonly TypeDef[] | undefined, id: string): string {
  const t = typeOf(types, id);
  return t === undefined ? id : baseKind(types, t.base);
}

/** Every type a diagram names: the built-in kinds, with the types of node the theme declares, then its own types. */
export function typeNames(d: Pick<Diagram, "types">, nodes: readonly NodeKind[]): string[] {
  return [...nodes, ...EDGE_KINDS, ...GROUP_KINDS, ...(d.types ?? []).map((x) => x.id)].filter(
    (x, i, all) => all.indexOf(x) === i,
  );
}

/**
 * The types an object has: its own type and the types it is based on, down to the built-in kind; an object with no
 * type of its own has its kind (a group's absent kind is `group`).
 */
export function typesOf(
  types: readonly TypeDef[] | undefined,
  o: { type?: string; kind?: string },
): string[] {
  if (o.type === undefined) return [o.kind ?? "group"];
  const out: string[] = [];
  for (
    let at: string | undefined = o.type;
    at !== undefined && !out.includes(at);
    at = typeOf(types, at)?.base
  ) {
    out.push(at);
  }
  return out;
}

/** The attribute names a type block takes in the file. */
export const TYPE_ATTRS = ["base", ...TYPE_ATTRIBUTES.names];

/** The type blocks of the file, in the diagram's order of types. */
export function writeTypes(types: readonly TypeDef[] | undefined): string[] {
  return (types ?? []).map((s) =>
    block("type", s.id, [["base", ref(s.base)], ...TYPE_ATTRIBUTES.write(s)]),
  );
}

/** The types of a file, as raw objects for the schema to check. */
export function readTypes(r: Read): Record<string, unknown>[] {
  return r.types.map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(b, { base: "base" }, o);
    TYPE_ATTRIBUTES.take(b, o);
    return o;
  });
}

/** The built-in kind at the end of a type's chain of bases in the file, or the type itself when it is no type of the file. */
function kindOf(types: Block[], id: string): string {
  const seen = new Set<string>();
  let at = id;
  for (;;) {
    const b = types.find((x) => x.id === at);
    if (b === undefined || seen.has(at)) return at;
    seen.add(at);
    at = value(b.attrs.get("base") as string) as string;
  }
}

/** An object's type: `kind` for the built-in kind its chain of bases ends at, and `type` when an agent defined it. */
export function typed(b: Block, types: Block[], o: Record<string, unknown>): void {
  const v = b.attrs.get("type");
  if (typeof v !== "string") return;
  const id = value(v) as string;
  o.kind = kindOf(types, id);
  if (types.some((x) => x.id === id)) o.type = id;
}

/** The operations on a type, by name, as the command line takes them. */
export const TYPE_OPS = {
  "type.set": many(ID, { base: ID, ...TYPE_ATTRIBUTES.words }),
  "type.remove": many(ID, {}),
};
