// A type: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in operations/apply/type.ts and its difference in operations/diff/type.ts.
// The shapes are src/shapes/, and which built-in types of node, edge and group there are is the theme's.

import { z } from "zod";
import { SHAPES, type Shape } from "../../shapes/index.ts";
import { attribute, type Held, table } from "../file/attribute.ts";
import { nodeId } from "../file/fields.ts";
import type { Read } from "../file/read.ts";
import { DASH, LOOK_TABLE, SIZE_MAX } from "../file/style-attributes.ts";
import { ID, many } from "../file/words.ts";
import { block, quote, ref } from "../file/write.ts";

export type { Shape };

/**
 * The type's attributes, in the order of its block: its base, what a built-in type of its sort states, in the words
 * and the values of the built-in stylesheets, then the values a style holds too (specs/decisions, "The file and the
 * model in the code are one thing in two forms").
 */
const TYPE_FIELDS = {
  /** A built-in kind or another type, which a type cannot be without. */
  base: {
    ...attribute({
      value: nodeId,
      reset: false,
      write: ref,
      help: {
        words: "base",
        about: "a built-in type or one of your own, of one sort; a new type needs one",
      },
    }),
    required: true as const,
  },
  /** The shape a type of node chooses (specs/decisions, "A type sets a shape and a dash, and one object cannot change them"). */
  shape: attribute({
    value: z.enum(Object.keys(SHAPES) as [Shape, ...Shape[]]),
    help: {
      words: "shape",
      about: "a node's: box, pill, cylinder, diamond, small-diamond, dot or ring",
    },
  }),
  /** The radius of a node's corners where it draws a box. */
  radius: attribute({
    value: z.number().min(0).max(SIZE_MAX),
    number: true,
    help: { words: "n", about: "a node's corners where it draws a box, 0 to 64; - its base's" },
  }),
  /** The dash of a node's border, of an edge's line or of a group's frame. */
  dash: attribute({
    value: z.string().regex(DASH),
    write: quote,
    help: {
      words: "dash",
      about: 'the lengths of a dash and a gap, such as "4 3"; - its base\'s',
    },
  }),
  /** Whether an edge draws an arrowhead at its end. */
  head: attribute({
    value: z.enum(["on", "off"]),
    help: { words: "on|off", about: "an edge's arrowhead at its end; - its base's" },
  }),
  ...LOOK_TABLE,
};

/** The sorts of object each attribute of a type fits, where it does not fit every sort. */
export const TYPE_FITS = {
  shape: ["node"],
  radius: ["node"],
  head: ["edge"],
} as const satisfies Partial<Record<keyof TypeDef, readonly TypeSort[]>>;

/** The type's attributes with all that comes from them, which word their help as a type's. */
export const TYPE_ATTRIBUTES = table(TYPE_FIELDS, "type");

/** A sort of node, edge or group an agent defines (specs/decisions, "A type holds attributes"). */
export interface TypeDef extends Held<typeof TYPE_FIELDS> {
  id: string;
}

export const typeSchema = z.strictObject({
  id: nodeId,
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

/** The sort of object a built-in kind draws among the kinds of each sort the theme declares, or undefined for a name that is no kind. */
export function sortOfKind(
  kind: string,
  kinds: Readonly<Record<TypeSort, readonly string[]>>,
): TypeSort | undefined {
  for (const [sort, of] of Object.entries(kinds)) {
    if (of.includes(kind)) return sort as TypeSort;
  }
  return undefined;
}

/** The diagram's own type of this id, or undefined for a built-in kind or an unknown name. */
export function typeOf(types: readonly TypeDef[] | undefined, id: string): TypeDef | undefined {
  return types?.find((x) => x.id === id);
}

/**
 * The built-in type at the end of a type's chain of bases: the sort of object the type is for, and the type whose paint
 * and dash an object of the type takes. A built-in type is its own; a chain that runs in a circle ends where it would
 * come round again.
 */
export function builtInType(
  types: readonly { id: string; base: string }[] | undefined,
  id: string,
): string {
  let at = id;
  for (let left = types?.length ?? 0; left >= 0; left--) {
    const t = types?.find((x) => x.id === at);
    if (t === undefined) return at;
    at = t.base;
  }
  return at;
}

/** Every type a diagram names: the built-in kinds the theme declares, then its own types. */
export function typeNames(
  types: readonly TypeDef[] | undefined,
  builtIn: readonly string[],
): string[] {
  return [...builtIn, ...(types ?? []).map((x) => x.id)].filter(
    (x, i, all) => all.indexOf(x) === i,
  );
}

/** The types an object has: its own type and the types it is based on, down to the built-in type. */
export function typesOf(types: readonly TypeDef[] | undefined, o: { type: string }): string[] {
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
export const TYPE_ATTRS = TYPE_ATTRIBUTES.names;

/** An attribute of a type that fits only some sorts of object. */
type Fitting = keyof typeof TYPE_FITS;

/** Whether an attribute of a type fits a type of the sort `sort`. */
const fits = (name: string, sort: TypeSort): boolean =>
  !Object.hasOwn(TYPE_FITS, name) ||
  (TYPE_FITS[name as Fitting] as readonly TypeSort[]).includes(sort);

/** The attributes a type holds that do not fit its sort, such as a shape on a type of edge, in the order of its block. */
export function misfits(t: { [K in Fitting]?: unknown }, sort: TypeSort): Fitting[] {
  return (Object.keys(TYPE_FITS) as Fitting[]).filter((k) => t[k] !== undefined && !fits(k, sort));
}

/** The attribute names a type block of a sort takes in the file. */
export const typeAttrsOf = (sort: TypeSort): string[] => TYPE_ATTRS.filter((a) => fits(a, sort));

/** The type blocks of the file, in the diagram's order of types. */
export function writeTypes(types: readonly TypeDef[] | undefined): string[] {
  return (types ?? []).map((s) => block("type", s.id, TYPE_ATTRIBUTES.write(s)));
}

/** The types of a file, as raw objects for the schema to check. */
export function readTypes(r: Read): Record<string, unknown>[] {
  return r.types.map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    TYPE_ATTRIBUTES.take(b, o);
    return o;
  });
}

/** The operations on a type, by name, as the command line takes them. */
export const TYPE_OPS = {
  "type.set": many(ID, TYPE_ATTRIBUTES.words),
  "type.remove": many(ID, {}),
};
