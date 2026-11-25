// An attribute declared once (specs/decisions, "An attribute is declared once, and its order is its block's"). A table
// names each attribute of a sort of object in the order of its block: what the model and the file hold, the words its
// flag takes and how the file writes it. The object's type, its schema, its copy from a parsed file, its names in the
// file, its block as written, its reading and its flags all come from the table, which `table` gives a sort's file in
// one bundle.

import type { z } from "zod";
import { type Block, take } from "./read.ts";
import { type Words, words } from "./words.ts";
import { type Attr, kebab } from "./write.ts";

/** An attribute's form in the file where it is not one line under its own name. */
interface Lines<V> {
  /** The names its lines take. */
  names: readonly string[];
  write(v: V): Attr[];
  /** The value a block holds, or nothing where the block does not hold it. */
  read: (b: Block) => unknown;
}

export interface Attribute<
  V extends z.ZodType = z.ZodType,
  F extends Record<string, Words> | undefined = undefined,
  N extends string | undefined = undefined,
> {
  /** The value the model and the file hold, which leaves the default out: a file that holds a default is refused. */
  value: V;
  /** The name its line and its flag take, where the model holds it under another. */
  name?: N;
  /** The words its flag takes. Absent: the value's own. */
  words?: Words;
  /** Its flag's words read as a number. */
  number?: true;
  /** false: its flag takes no `-`, since the attribute is never taken back by itself. Absent: `-` resets it. */
  reset?: false;
  /** Its flags, where they are not one flag under its own name. */
  flags?: F;
  /** The value as the file writes it, a list with one item on each line. Absent: as it is. */
  write?(v: z.output<V>): string | string[];
  /** The value of what the file wrote, or nothing where that is no value. Absent: read as any value is. */
  read?: (raw: string | string[]) => unknown;
  /** Its lines in the file, where they are not one line under its own name. */
  lines?: Lines<z.output<V>>;
}

/** One attribute, which keeps the type of its value and the names of its flags. */
export const attribute = <
  V extends z.ZodType,
  const F extends Record<string, Words> | undefined = undefined,
  const N extends string | undefined = undefined,
>(
  a: Attribute<V, F, N>,
): Attribute<V, F, N> => a;

/**
 * Attributes of a sort of object by their names in the model. Their writers are methods, so that an attribute whose
 * writer takes a narrower value still sits in a table of any value.
 */
type Table = Record<
  string,
  Attribute<z.ZodType, Record<string, Words> | undefined, string | undefined>
>;

/** The name an attribute's flag takes: the one it names, or its own. */
type Named<A, K> = A extends { name?: infer N }
  ? [NonNullable<N>] extends [never]
    ? K
    : NonNullable<N>
  : K;

/** What an object holds of a table's attributes. */
export type Held<T extends Table> = { -readonly [K in keyof T]?: z.output<T[K]["value"]> };

/** The flags of a table: one under each attribute's name, or the flags an attribute names itself. */
type Flags<T extends Table> = {
  [K in keyof T as T[K] extends { flags?: infer F }
    ? F extends Record<string, Words>
      ? never
      : Named<T[K], K>
    : Named<T[K], K>]: Words;
} & All<
  {
    [K in keyof T]: T[K] extends { flags?: infer F }
      ? F extends Record<string, Words>
        ? F
        : never
      : never;
  }[keyof T]
>;

/** Every member of a union as one object, and nothing more of no member. */
type All<U> = [U] extends [never]
  ? unknown
  : (U extends unknown ? (x: U) => void : never) extends (x: infer I) => void
    ? I
    : never;

/** The schema of each attribute, which a file may leave out. */
function attributeFields<T extends Table>(t: T): { [K in keyof T]: z.ZodOptional<T[K]["value"]> } {
  return Object.fromEntries(Object.entries(t).map(([k, a]) => [k, a.value.optional()])) as {
    [K in keyof T]: z.ZodOptional<T[K]["value"]>;
  };
}

/** Copies what a parsed object holds of a table's attributes, in the table's order. */
function copyAttributes<T extends Table>(t: T, from: object, to: Held<T>): void {
  const src = from as Record<string, unknown>;
  const dst = to as Record<string, unknown>;
  for (const k of Object.keys(t)) if (src[k] !== undefined) dst[k] = src[k];
}

/** The file's names of a table's attributes. */
const attributeNames = (t: Table): string[] =>
  Object.entries(t).flatMap(([k, a]) => a.lines?.names ?? [kebab(a.name ?? k)]);

/** A table's attributes as the file writes them, in the table's order. */
function writeAttributes<T extends Table>(t: T, o: Held<T>): Attr[] {
  const held = o as Record<string, unknown>;
  return Object.entries(t).flatMap(([k, a]): Attr[] => {
    const v = held[k];
    if (v === undefined) return [];
    return a.lines?.write(v) ?? [[kebab(a.name ?? k), a.write?.(v) ?? String(v)]];
  });
}

/** What a block holds of a table's attributes, as the model names them. */
function takeAttributes(b: Block, t: Table, o: Record<string, unknown>): void {
  for (const [k, a] of Object.entries(t)) {
    const name = kebab(a.name ?? k);
    const raw = b.attrs.get(name);
    if (a.lines !== undefined) {
      const v = a.lines.read(b);
      if (v !== undefined) o[k] = v;
    } else if (a.read === undefined) take(b, { [name]: k }, o);
    else if (raw !== undefined) {
      const v = a.read(raw);
      if (v !== undefined) o[k] = v;
    }
  }
}

/** The flags of a table's attributes, in the table's order. */
const attributeWords = <T extends Table>(t: T) =>
  Object.fromEntries(
    Object.entries(t).flatMap(([k, a]) =>
      a.flags === undefined
        ? [
            [
              a.name ?? k,
              a.words ?? words(a.value, { reset: a.reset !== false, number: a.number === true }),
            ],
          ]
        : Object.entries(a.flags),
    ),
  ) as Flags<T>;

/**
 * A sort's table of attributes with all that comes from it, so that the sort's file states its table once: the fields
 * of the table, its schema, its names in the file, its flags, its copy from a parsed object, its reading from a block
 * and its block as written.
 */
export function table<T extends Table>(fields: T) {
  return {
    /** The table itself, for the code that reads its attributes one by one. */
    fields,
    /** The schema of each attribute, which a file may leave out, to spread into the sort's object. */
    schema: attributeFields(fields),
    /** The file's names of the attributes. */
    names: attributeNames(fields),
    /** The flags of the attributes, in the table's order. */
    words: attributeWords(fields),
    /** Copies what a parsed object holds of the attributes, in the table's order. */
    copy: (from: object, to: Held<T>): void => copyAttributes(fields, from, to),
    /** What a block holds of the attributes, as the model names them. */
    take: (b: Block, o: Record<string, unknown>): void => takeAttributes(b, fields, o),
    /** The attributes of an object as the file writes them, in the table's order. */
    write: (o: Held<T>): Attr[] => writeAttributes(fields, o),
  };
}
