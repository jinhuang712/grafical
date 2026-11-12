// An attribute declared once. A table names each attribute of a sort of object that is one value: what the model and
// the file hold, the words its flag takes and how the file writes it. The object's type, its schema, its copy from a
// parsed file, its names in the file, its attributes as written, its reading and its flags all come from the table,
// as an object's part of a style's attributes comes from `OWN_KEYS` (objects/style.ts).

import type { z } from "zod";
import { type Block, take } from "./file/read.ts";
import { type Attr, kebab } from "./file/write.ts";
import { resettable, type Words } from "./words.ts";

export interface Attribute<V extends z.ZodType = z.ZodType> {
  /** The value the model and the file hold. */
  value: V;
  /** The words its flag takes. Absent: the value's own, and `-` resets it. */
  words?: Words;
  /** Its flag's words read as a number. */
  number?: true;
  /** The value as the file writes it. Absent: as it is. */
  write?: (v: z.output<V>) => string;
}

/** One attribute, which keeps the type of its value. */
export const attribute = <V extends z.ZodType>(a: Attribute<V>): Attribute<V> => a;

// biome-ignore lint/suspicious/noExplicitAny: a table holds attributes of any value, and `Attribute<z.ZodType>` would refuse a narrower writer.
type Table = Record<string, Attribute<any>>;

/** What an object holds of a table's attributes. */
export type Held<T extends Table> = { -readonly [K in keyof T]?: z.output<T[K]["value"]> };

/** The schema of each attribute, which a file may leave out. */
export function attributeFields<T extends Table>(
  t: T,
): { [K in keyof T]: z.ZodOptional<T[K]["value"]> } {
  return Object.fromEntries(Object.entries(t).map(([k, a]) => [k, a.value.optional()])) as {
    [K in keyof T]: z.ZodOptional<T[K]["value"]>;
  };
}

/** Copies what a parsed object holds of the attributes named, in the order named. */
export function copyAttributes<T extends Table>(
  keys: readonly (keyof T & string)[],
  from: object,
  to: Held<T>,
): void {
  const src = from as Record<string, unknown>;
  const dst = to as Record<string, unknown>;
  for (const k of keys) if (src[k] !== undefined) dst[k] = src[k];
}

/** The file's names of a table's attributes. */
export const attributeNames = (t: Table): string[] => Object.keys(t).map(kebab);

/** Each attribute of a table as the file writes it, for the block to put in its order. */
export function writtenAttributes<T extends Table>(t: T, o: Held<T>): { [K in keyof T]: Attr } {
  const held = o as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(t).map(([k, a]): [string, Attr] => {
      const v = held[k];
      return [k, [kebab(k), v === undefined ? undefined : (a.write?.(v) ?? String(v))]];
    }),
  ) as { [K in keyof T]: Attr };
}

/** What a block holds of a table's attributes, as the model names them. */
export function takeAttributes(b: Block, t: Table, o: Record<string, unknown>): void {
  take(b, Object.fromEntries(Object.keys(t).map((k) => [kebab(k), k])), o);
}

/** The flags of a table's attributes. */
export const attributeWords = <T extends Table>(t: T) =>
  Object.fromEntries(
    Object.entries(t).map(([k, a]) => [k, a.words ?? resettable(a.value, a.number === true)]),
  ) as { [K in keyof T]: Words };
