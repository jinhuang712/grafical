// An attribute declared once (specs/decisions, "An attribute is declared once, and its order is its block's"). A table
// names each attribute of a sort of object in the order of its block: what the model and the file hold, the words its
// flag takes and how the file writes it. The object's type, its schema, its copy from a parsed file, its names in the
// file, its block as written, its reading and its flags all come from the table, which `table` gives a sort's file in
// one bundle, with what every attribute does alike: its flag's help, its words in `show`, its comparison and its
// flags in a diff, its setting and taking back, the check of what it names and the pruning of what was removed
// (held.ts, set.ts).

import { z } from "zod";
import { nodeId } from "./fields.ts";
import * as held from "./held.ts";
import { type Block, list, take } from "./read.ts";
import { type Words, words } from "./words.ts";
import { type Attr, kebab, quote, ref } from "./write.ts";

/** The sorts of object a reference may name. */
export type Target = "node" | "group" | "layer" | "lane" | "column" | "edge";

/**
 * A step of the diff that every sort shares, at which a change of an attribute is said: `looks` with the styles of
 * what stays, before anything is placed, so that every later step is laid out with the looks of the end, and `likes`
 * last, letting go before taking on, so that no step passes through a circle.
 */
export type Step = "looks" | "likes";

/**
 * Where a line of `show` writes an attribute that it writes in the line's head rather than as ` flag=words` in its
 * tail: its words quoted, as `"Orders"`; as `sub="..."`; or as ` flag=words` before the rest of the line.
 */
export type Head = "quoted" | "sub" | "flag";

/** What a flag says in the help: the name of its words and what it sets. */
export interface Help {
  words: string;
  about: string;
  /** What it sets in the table of another sort that holds the entry too, by the sort's name, where that words it otherwise. */
  by?: Readonly<Record<string, string>>;
}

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
  /** The words a diff says for a value the object no longer holds. Absent: `off` for a switch's on|off, else `-`. */
  none?: string;
  /** Its flags, where they are not one flag under its own name. */
  flags?: F;
  /** The value as the file writes it, a list with one item on each line. Absent: as it is. */
  write?(v: z.output<V>): string | string[];
  /** The value as its flag's words say it, in `show` and in a diff. Absent: as it is. */
  say?(v: z.output<V>): string;
  /** The value of what the file wrote, or nothing where that is no value. Absent: read as any value is. */
  read?: (raw: string | string[]) => unknown;
  /** Its lines in the file, where they are not one line under its own name. */
  lines?: Lines<z.output<V>>;
  /** true: the object cannot be without it, and the file and the command that make the object must give it. */
  required?: boolean;
  /**
   * What its flag says in the help. Absent: it has no line of its own, and no noun can list it. A style's attribute the
   * object holds itself has none among its object's flags, since the page names it on a line of its own.
   */
  help?: Help;
  /** The sorts of object it names, for a reference: each id must name one, and a removed one leaves it. */
  to?: readonly Target[];
  /**
   * true: a reference that makes the object a member of what it names, as a node is of its group: it leaves what held
   * it before it joins another, and a diff says who leaves and who joins once the containers are made.
   */
  member?: true;
  /**
   * true: a style's attribute the object holds itself, over the styles it marks (specs/decisions, "Every attribute of
   * a style may be set on the object itself").
   */
  own?: true;
  /** The step of the diff every sort shares at which a change of it is said. Absent: its sort's own code says it. */
  step?: Step;
  /** Where a line of `show` writes it in the line's head, and in which form. Absent: in the line's tail. */
  head?: Head;
  /**
   * true: the object's label holds it, in the label's block (specs/grafical-file.md, "`<label>`"), as a group's name:
   * the object and its block leave it out, and the code beside its entry sets it on the label.
   */
  label?: true;
}

/** One attribute, which keeps the type of its value and the names of its flags. */
export const attribute = <
  V extends z.ZodType,
  const F extends Record<string, Words> | undefined = undefined,
  const N extends string | undefined = undefined,
>(
  a: Attribute<V, F, N>,
): Attribute<V, F, N> => a;

/** The name of the words of a flag that names objects of the sorts `to`: the one sort, or any id. */
const idWords = (to: readonly Target[]) => (to.length === 1 ? (to[0] as Target) : "id");

/**
 * A reference to one object of the sorts `to`, which `-` takes back unless the object cannot be without it; a member
 * of what it names where `member` says so. Its words in the help are the sort it names, or `noun`.
 */
export function reference<const R extends boolean = false>(r: {
  to: readonly Target[];
  about: string;
  member?: true;
  required?: R;
  noun?: string;
}) {
  return {
    ...attribute({
      value: nodeId,
      words: words(nodeId, { reset: r.required !== true }),
      write: ref,
      help: { words: r.noun ?? idWords(r.to), about: r.about },
      to: r.to,
      ...(r.member === undefined ? {} : { member: r.member }),
    }),
    required: (r.required ?? false) as R,
  };
}

/**
 * A list of references to objects of the sorts `to`, each once, in the order given. A list that may name an edge
 * holds its ids quoted, since an edge's id is no node's; any other writes each as a reference. One the object cannot
 * be without takes no `-`.
 */
export function references<const R extends boolean = false>(r: {
  to: readonly Target[];
  required?: R;
  about: string;
}) {
  const quoted = r.to.includes("edge");
  return {
    ...attribute({
      value: z.array(quoted ? z.string().min(1) : nodeId).min(1),
      words: words(quoted ? z.string() : nodeId, { list: true, reset: r.required !== true }),
      write: (v: string[]) => v.map(quoted ? quote : ref),
      read: list,
      help: { words: `${idWords(r.to)}s`, about: r.about },
      to: r.to,
    }),
    required: (r.required ?? false) as R,
  };
}

/**
 * Attributes of a sort of object by their names in the model. Their writers are methods, so that an attribute whose
 * writer takes a narrower value still sits in a table of any value.
 */
export type Table = Record<
  string,
  Attribute<z.ZodType, Record<string, Words> | undefined, string | undefined>
>;

/** The name an attribute's flag takes: the one it names, or its own. */
type Named<A, K> = A extends { name?: infer N }
  ? [NonNullable<N>] extends [never]
    ? K
    : NonNullable<N>
  : K;

/** The attributes of a table that the object holds itself, and not its label. */
type Itself<T extends Table> = {
  [K in keyof T]: T[K] extends { label: true } ? never : K;
}[keyof T];

/** The attributes of a table the object cannot be without. */
type Required<T extends Table> = {
  [K in keyof T]: T[K] extends { required: true } ? K : never;
}[keyof T];

/** What an object holds of a table's attributes: those it cannot be without, and any of the others its label does not hold. */
export type Held<T extends Table> = {
  -readonly [K in Exclude<Itself<T>, Required<T>>]?: z.output<T[K]["value"]>;
} & { -readonly [K in Extract<Required<T>, Itself<T>>]: z.output<T[K]["value"]> };

/** The attributes of a table that are a style's attributes the object holds itself, by their names in the model. */
type Own<T extends Table> = { [K in keyof T]: T[K] extends { own: true } ? K : never }[keyof T] &
  string;

/** Any of a table's attributes, as an operation gives them or an object is made of. */
export type Given<T extends Table> = {
  -readonly [K in keyof T]?: z.output<T[K]["value"]> | undefined;
};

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

/** The schema of each attribute the object's block holds, which a file may leave out unless the object cannot be without it. */
type Schema<T extends Table> = {
  [K in Itself<T>]: T[K] extends { required: true } ? T[K]["value"] : z.ZodOptional<T[K]["value"]>;
};

/** The attributes of a table that the object's block holds, and not its label's, in the table's order. */
const inBlock = (t: Table) => Object.entries(t).filter(([, a]) => a.label !== true);

/** The schema of each attribute the object's block holds, which a file may leave out unless the object cannot be without it. */
function attributeFields<T extends Table>(t: T): Schema<T> {
  return Object.fromEntries(
    inBlock(t).map(([k, a]) => [k, a.required === true ? a.value : a.value.optional()]),
  ) as Schema<T>;
}

/** Copies what a parsed object holds of a table's attributes, in the table's order. */
function copyAttributes<T extends Table>(t: T, from: object, to: Given<T>): void {
  const src = from as Record<string, unknown>;
  const dst = to as Record<string, unknown>;
  for (const [k] of inBlock(t)) if (src[k] !== undefined) dst[k] = src[k];
}

/** The file's names of the attributes a table's block holds. */
const attributeNames = (t: Table): string[] =>
  inBlock(t).flatMap(([k, a]) => a.lines?.names ?? [kebab(a.name ?? k)]);

/** A table's attributes as the object's block writes them, in the table's order. */
function writeAttributes<T extends Table>(t: T, o: Given<T>): Attr[] {
  const held = o as Record<string, unknown>;
  return inBlock(t).flatMap(([k, a]): Attr[] => {
    const v = held[k];
    if (v === undefined) return [];
    return a.lines?.write(v) ?? [[kebab(a.name ?? k), a.write?.(v) ?? String(v)]];
  });
}

/** What a block holds of a table's attributes, as the model names them. */
function takeAttributes(b: Block, t: Table, o: Record<string, unknown>): void {
  for (const [k, a] of inBlock(t)) {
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
 * and its block as written. `sort` names the sort, for an entry whose help it words otherwise.
 */
export function table<T extends Table>(fields: T, sort?: string) {
  return {
    /** The table itself, for the code that reads its attributes one by one. */
    fields,
    /** The schema of each attribute, which a file may leave out, to spread into the sort's object. */
    schema: attributeFields(fields),
    /** The file's names of the attributes. */
    names: attributeNames(fields),
    /** The flags of the attributes, in the table's order. */
    words: attributeWords(fields),
    /** The style's attributes the object holds itself, by their names in the model, in the table's order. */
    own: Object.keys(fields).filter((k) => fields[k]?.own === true) as Own<T>[],
    /** Copies what a parsed object holds of the attributes, in the table's order. */
    copy: (from: object, to: Given<T>): void => copyAttributes(fields, from, to),
    /** What a parsed object holds of the attributes, in the table's order. */
    of: (from: object): Held<T> => {
      const to: Given<T> = {};
      copyAttributes(fields, from, to);
      return to as Held<T>;
    },
    /** What a block holds of the attributes, as the model names them. */
    take: (b: Block, o: Record<string, unknown>): void => takeAttributes(b, fields, o),
    /** The attributes of an object as the file writes them, in the table's order. */
    write: (o: Given<T>): Attr[] => writeAttributes(fields, o),
    ...held.bundle(fields, sort),
  };
}
