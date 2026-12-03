// What every attribute of a table does alike beyond its form in the file (specs/decisions, "An attribute is declared
// once, and its order is its block's"): its flag's help, its words in `show`, its comparison and its flags in a diff,
// and, from set.ts, its setting, its taking back, the check of what it names and the pruning of what was removed. Each
// goes through the table in its order, so that words keep the block's order. What one attribute does alone stays
// beside its sort's table.

import type { OpError } from "../../core/errors.ts";
import type { Given, Held, Step, Table, Target } from "./attribute.ts";
import {
  type Among,
  type Entry,
  fieldOf,
  given,
  isList,
  type Key,
  kept,
  made,
  missing,
  named,
  prune,
  set,
  unique,
  unknown,
} from "./set.ts";
import { ON_OFF, RESET } from "./words.ts";
import { kebab } from "./write.ts";

/** The words a diff says for an attribute the object no longer holds: its own, `off` for on|off, else `-`. */
const takenBack = (a: Entry) => a.none ?? (a.words === ON_OFF ? "off" : RESET);

/** Some attributes of a table: those said at a step of the diff, or those named in a list. */
type Which = Step | readonly string[];

/** Whether an attribute is one of `which`: of the step it names, or among the attributes it lists. */
const isOf = (k: string, a: Entry, which: Which) =>
  typeof which === "string" ? a.step === which : which.includes(k);

/** A value as its flag's words say it: a list comma-separated, a switch that is on as `on`, and none as nothing. */
function said(a: Entry, v: unknown): string {
  if (v === undefined) return "";
  if (a.say !== undefined) return a.say(v);
  if (isList(a)) return (v as string[]).join(",");
  return v === true ? "on" : String(v);
}

/**
 * The help line of each attribute of a table that has one, in the table's order: its flag with the name of its words,
 * and what it sets, as the sort `sort` words it. A style's attribute the object holds itself has none.
 */
const help = (t: Table, sort: string | undefined): [string, string][] =>
  Object.entries(t).flatMap(([k, a]) => {
    if (a.help === undefined || a.own === true) return [];
    const about = (sort === undefined ? undefined : a.help.by?.[sort]) ?? a.help.about;
    return [[`--${kebab(fieldOf(k, a))} <${a.help.words}>`, about]];
  });

/**
 * The forms in which the head of a line of `show` writes an attribute, from its flag and its words: the head says what
 * the object is, where the tail writes ` flag=words`. Each sort's head is its own, and its code puts the forms together.
 */
const HEADS = {
  /** Its words quoted, as ` "Orders"`. */
  quoted: (_: string, w: string) => ` ${JSON.stringify(w)}`,
  sub: (_: string, w: string) => ` sub=${JSON.stringify(w)}`,
  /** ` flag=words` before the rest of the line. */
  flag: (f: string, w: string) => ` ${f}=${w}`,
  /** Its words as they are, as a node's type, or quoted where they break a line. */
  word: (_: string, w: string) => ` ${w.includes("\n") ? JSON.stringify(w) : w}`,
  /** ` [words]`, as an edge's type. */
  tag: (_: string, w: string) => ` [${w}]`,
  /** An edge's ends, which say ` (from->to)` together. */
  from: (_: string, w: string) => ` (${w}`,
  to: (_: string, w: string) => `->${w})`,
  /** A line of its own after the object's, as the diagram's `subtitle "..."`. */
  line: (f: string, w: string) => `\n${f} ${JSON.stringify(w)}`,
  /** The head of the line that lists the object, as a node's `layer top`: the object's own line leaves it out. */
  listed: (f: string, w: string) => `${f} ${w}`,
  /** ` [label words]`, as a node's text alignment or an edge label's seat. */
  label: (_: string, w: string) => ` [label ${w}]`,
  /** ` [label flag words]`, as an edge label's styles. */
  "label flag": (f: string, w: string) => ` [label ${f} ${w}]`,
  /** Where a region's label sits, after its owner's name for the place: `=at`, then `,side` and `,place`. */
  value: (_: string, w: string) => `=${w}`,
  next: (_: string, w: string) => `,${w}`,
};

/** A form in which the head of a line of `show` writes an attribute. */
export type Head = keyof typeof HEADS;

/**
 * What an object holds of a table's attributes as a line of `show` says them: those of the tail as ` flag=words` each,
 * in the table's order, or those of the head in their forms, in the order `keys` gives or else the table's.
 */
function show(t: Table, o: object, where: "head" | "tail", keys?: readonly string[]): string {
  const v = o as Record<string, unknown>;
  const entries =
    keys === undefined ? Object.entries(t) : keys.map((k) => [k, t[k] as Entry] as const);
  return entries
    .filter(([k, a]) => v[k] !== undefined && (a.head === undefined) === (where === "tail"))
    .map(([k, a]) => HEADS[a.head ?? "flag"](kebab(fieldOf(k, a)), said(a, v[k])))
    .join("");
}

/** Whether two objects hold the same of a table's attributes, an empty list as none. */
function same(t: Table, x: object, y: object): boolean {
  const [a, b] = [x as Record<string, unknown>, y as Record<string, unknown>];
  return Object.entries(t).every(([k, e]) => said(e, a[k]) === said(e, b[k]));
}

/** What an object holds of a table's attributes as the operation's fields that set them, an empty list left out. */
function flags(t: Table, o: object): Record<string, unknown> {
  const v = o as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(t).flatMap(([k, a]) => {
      const x = v[k];
      if (x === undefined || (isList(a) && (x as string[]).length === 0)) return [];
      return [[fieldOf(k, a), isList(a) ? said(a, x) : x]];
    }),
  );
}

/**
 * The attributes of `which` that `whether` keeps, given their words before and after, as the operation's fields that
 * set them: each as its flag's words, and the words that take it back for one the object no longer holds. An object
 * `was` that is none held none.
 */
function saying(
  t: Table,
  [was, now]: [object | undefined, object],
  which: Which,
  whether: (before: string, after: string) => boolean,
) {
  const [w, n] = [(was ?? {}) as Record<string, unknown>, now as Record<string, unknown>];
  return Object.fromEntries(
    Object.entries(t)
      .filter(([k, a]) => isOf(k, a, which) && whether(said(a, w[k]), said(a, n[k])))
      .map(([k, a]) => [fieldOf(k, a), n[k] === undefined ? takenBack(a) : said(a, n[k])]),
  ) as Record<string, string>;
}

/** Every id an object's references name. */
function ids(t: Table, o: object): string[] {
  const v = o as Record<string, unknown>;
  return Object.entries(t).flatMap(([k, a]) => (a.to === undefined ? [] : named(a, v[k])));
}

/** What every attribute of a table does alike, for `table` to give with the table of the sort `sort`. */
export function bundle<T extends Table>(t: T, sort?: string) {
  return {
    /** The help line of each attribute that has one, in the table's order, for the noun to list. */
    help: help(t, sort),
    /** The flags of the attributes that name other objects, for what a change of the object relates to. */
    references: Object.entries(t)
      .filter(([, a]) => a.to !== undefined)
      .map(([k, a]) => kebab(fieldOf(k, a))),
    /**
     * The references that make the object a member of what they name: the attribute's name in the model, its
     * operation's field, and the sort of what holds the object.
     */
    memberships: Object.entries(t).flatMap(([k, a]) =>
      a.member === true && a.to !== undefined
        ? [{ key: k, field: fieldOf(k, a), in: a.to[0] as Target }]
        : [],
    ),
    /** Every sort of object the references may name. */
    to: unique(Object.values(t).flatMap((a) => a.to ?? [])) as Target[],
    /**
     * The attributes the head of the object's line in `show` says, each in the form its entry names: those `keys`
     * names in its order, or else all in the table's.
     */
    head: (o: Given<T>, keys?: readonly Key<T>[]): string => show(t, o, "head", keys),
    /** The other attributes of the object, as the tail of its line in `show` says them: ` flag=words` for each. */
    show: (o: Given<T>): string => show(t, o, "tail"),
    /** Whether two objects hold the same attributes. */
    same: (x: Given<T>, y: Given<T>): boolean => same(t, x, y),
    /** The object's attributes as the operation's fields that set them. */
    flags: (o: Given<T>): Record<string, unknown> => flags(t, o),
    /**
     * The attributes of a step, or those `keys` names, that the object holds otherwise than `was` did, as the flags
     * that set them: `-`, or `off` for a switch, for one it no longer holds.
     */
    changes: (was: Given<T> | undefined, now: Given<T>, which: Step | readonly Key<T>[]) =>
      saying(t, [was, now], which, (before, after) => before !== after),
    /**
     * Every attribute the object holds, as the flags that set them, and the words that take back each that `was` held
     * and it no longer holds: what a command says to make the object whole again.
     */
    again: (was: Given<T> | undefined, now: Given<T>) =>
      saying(t, [was, now], Object.keys(t), (before, after) => before !== "" || after !== ""),
    /** Every id the object's references name. */
    ids: (o: Given<T>): string[] => ids(t, o),
    /** What an operation gives of the attributes, or of those `keys` names: none for one it takes back. */
    given: (op: object, keys?: readonly Key<T>[]): Given<T> => given(t, op, keys) as Given<T>,
    /** The attributes an operation gives, and the object `was`'s where it gives none. */
    kept: (give: Given<T>, was: Given<T> | undefined): Given<T> => kept(t, give, was) as Given<T>,
    /** The fields of the attributes the object cannot be without that it does not hold. */
    missing: (o: Given<T>): string[] => missing(t, o),
    /** The refusals of the ids the references name that `among` does not hold. */
    unknown: (o: Given<T>, among: Among, i: number, field = (f: string) => f): OpError[] =>
      unknown(t, o, among, i, field),
    /** A new object's attributes, from attributes that miss none it cannot be without. */
    made: (o: Given<T>): Held<T> => made(t, o) as Held<T>,
    /** Sets what an operation gives on the object: the first refusals, or whether it changed. */
    set: (o: Given<T>, give: Given<T>, among: Among, i: number) => set(t, o, give, among, i),
    /** Sets on the object what an operation gives of the attributes `keys` names: the first refusals, or whether it changed. */
    put: (o: Given<T>, op: object, keys: readonly Key<T>[], among: Among, i: number) =>
      set(t, o, given(t, op, keys), among, i),
    /** The object without the removed ids: whether it changed, and the object, or none when it must go. */
    prune: <O extends Given<T>>(o: O, gone: ReadonlySet<string>) => prune(t, o, gone),
  };
}
