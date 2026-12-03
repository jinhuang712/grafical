// What every attribute of a table does alike beyond its form in the file (specs/decisions, "An attribute is declared
// once, and its order is its block's"): its flag's help, its words in `show`, its comparison and its flags in a diff,
// its setting by an operation and its taking back with `-`, the check that what it names exists, and the pruning of
// what was removed. Each goes through the table in its order, so that refusals and words keep the block's order.
// What one attribute does alone stays beside its sort's table.

import { z } from "zod";
import type { ErrorCode, OpError } from "../../core/errors.ts";
import type { Given, Held, Step, Table, Target } from "./attribute.ts";
import { closest } from "./suggest.ts";
import { listOf, RESET } from "./words.ts";
import { kebab } from "./write.ts";

/** The ids of the objects of some sorts in the diagram at hand: what a reference may name. */
export type Among = (to: readonly Target[]) => ReadonlySet<string>;

/** The name an attribute's flag and its operation's field take: the one it names, or its own. */
const fieldOf = (k: string, a: { name?: string | undefined }) => a.name ?? k;

/** One attribute of a table. */
type Entry = Table[string];

/** Whether an attribute holds a list, as its value says. */
const isList = (a: Entry) => a.value instanceof z.ZodArray;

/** A value as its flag's words say it: a list comma-separated, a switch that is on as `on`, and none as nothing. */
function said(a: Entry, v: unknown): string {
  if (v === undefined) return "";
  if (a.say !== undefined) return a.say(v);
  if (isList(a)) return (v as string[]).join(",");
  return v === true ? "on" : String(v);
}

/** The ids a reference names: those of its list, or its one id. */
function named(a: Entry, v: unknown): string[] {
  if (v === undefined) return [];
  return isList(a) ? (v as string[]) : [v as string];
}

/** The refusal of an id that names nothing, by the first sort a reference may name. */
const UNKNOWN: Record<Target, ErrorCode> = {
  node: "unknown-node",
  group: "unknown-group",
  layer: "unknown-layer",
  lane: "unknown-lane",
  column: "unknown-column",
  edge: "unknown-edge",
};

/** Whether an attribute's flag takes `-` to take it back. */
const resets = (a: Entry) => (a.words === undefined ? a.reset !== false : a.words.reset);

/** The refusals of the ids in `ids` that no object of the sorts `to` has, each with the ids nearest to it. */
function unknownIds(
  ids: readonly string[],
  field: string,
  [to, among]: [readonly Target[], Among],
  i: number,
): OpError[] {
  const known = among(to);
  return ids
    .filter((id) => !known.has(id))
    .map((id) => ({
      code: UNKNOWN[to[0] as Target],
      index: i,
      field,
      found: id,
      facts: { near: closest(id, [...known]) },
    }));
}

/** The ids, each once, in the order they first come. */
const unique = (ids: readonly string[]) => [...new Set(ids)];

/** The help line of each attribute of a table that has one, in the table's order: its flag with the name of its words, and what it sets. */
const help = (t: Table): [string, string][] =>
  Object.entries(t).flatMap(([k, a]) =>
    a.help === undefined ? [] : [[`--${kebab(fieldOf(k, a))} <${a.help.words}>`, a.help.about]],
  );

/** What an object holds of a table's attributes as its line in `show` says it: ` flag=words` for each. */
function show(t: Table, o: object): string {
  const v = o as Record<string, unknown>;
  return Object.entries(t)
    .filter(([k]) => v[k] !== undefined)
    .map(([k, a]) => ` ${kebab(fieldOf(k, a))}=${said(a, v[k])}`)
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
 * The attributes of step `step` that an object holds otherwise than it did, as the operation's fields that set them:
 * each as its flag's words, and `-` for one it no longer holds. An object `was` that is none held none.
 */
function changes(t: Table, was: object | undefined, now: object, step: Step) {
  const [w, n] = [(was ?? {}) as Record<string, unknown>, now as Record<string, unknown>];
  return Object.fromEntries(
    Object.entries(t)
      .filter(([k, a]) => a.step === step && said(a, w[k]) !== said(a, n[k]))
      .map(([k, a]) => [fieldOf(k, a), n[k] === undefined ? RESET : said(a, n[k])]),
  );
}

/** Every id an object's references name. */
function ids(t: Table, o: object): string[] {
  const v = o as Record<string, unknown>;
  return Object.entries(t).flatMap(([k, a]) => (a.to === undefined ? [] : named(a, v[k])));
}

/** What an operation gives of a table's attributes: each value it sets, and none for each it takes back with `-`. */
function given(t: Table, op: object): Record<string, unknown> {
  const raw = op as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, a] of Object.entries(t)) {
    const v = raw[fieldOf(k, a)];
    if (v === undefined) continue;
    if (v === RESET && resets(a)) out[k] = undefined;
    else if (a.words?.list === true) out[k] = listOf(v as string);
    else out[k] = a.number === true ? Number(v) : v;
  }
  return out;
}

/** An object's attributes where an operation gives them, and the object `was`'s where it gives none. */
function kept(t: Table, give: object, was: object | undefined): Record<string, unknown> {
  const [g, w] = [give as Record<string, unknown>, (was ?? {}) as Record<string, unknown>];
  return Object.fromEntries(Object.keys(t).map((k) => [k, k in g ? g[k] : w[k]]));
}

/** The fields of the attributes an object cannot be without that it does not hold. */
const missing = (t: Table, o: object): string[] =>
  Object.entries(t)
    .filter(([k, a]) => a.required === true && (o as Record<string, unknown>)[k] === undefined)
    .map(([k, a]) => fieldOf(k, a));

/** The refusals of every id an object's references name that `among` does not hold, field by field. */
function unknown(
  t: Table,
  o: object,
  among: Among,
  i: number,
  field: (f: string) => string,
): OpError[] {
  const v = o as Record<string, unknown>;
  return Object.entries(t).flatMap(([k, a]) =>
    a.to === undefined ? [] : unknownIds(named(a, v[k]), field(fieldOf(k, a)), [a.to, among], i),
  );
}

/** A new object's attributes: each list holds an id once, and a list that may be left out goes when it is empty. */
function made(t: Table, o: object): Record<string, unknown> {
  const v = o as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, a] of Object.entries(t)) {
    const x = v[k];
    if (x === undefined) continue;
    if (!isList(a)) out[k] = x;
    else if ((x as string[]).length > 0 || a.required === true) out[k] = unique(x as string[]);
  }
  return out;
}

/** What setting one attribute did: its refusals, or whether the object changed. */
type Done = { errors: OpError[]; changed: boolean };

/**
 * Sets a list on an object: what it held keeps its order and what comes is added after it, and only what comes is
 * checked. An empty list goes unless the object cannot be without it.
 */
function setList(
  v: Record<string, unknown>,
  [k, a]: [string, Entry],
  want: unknown,
  among: Among,
  i: number,
): Done {
  const [had, to] = [(v[k] ?? []) as string[], (want ?? []) as string[]];
  const come = unique(to.filter((x) => !had.includes(x)));
  const errors = a.to === undefined ? [] : unknownIds(come, fieldOf(k, a), [a.to, among], i);
  if (errors.length > 0) return { errors, changed: false };
  const through = [...had.filter((x) => to.includes(x)), ...come];
  if (through.join(",") === had.join(",")) return { errors: [], changed: false };
  if (through.length > 0 || a.required === true) v[k] = through;
  else delete v[k];
  return { errors: [], changed: true };
}

/** Sets one value on an object, or takes it back where it is none; a reference must name an object. */
function setValue(
  v: Record<string, unknown>,
  [k, a]: [string, Entry],
  want: unknown,
  among: Among,
  i: number,
): Done {
  if (want === v[k]) return { errors: [], changed: false };
  const errors =
    a.to === undefined ? [] : unknownIds(named(a, want), fieldOf(k, a), [a.to, among], i);
  if (errors.length > 0) return { errors, changed: false };
  if (want === undefined) delete v[k];
  else v[k] = want;
  return { errors: [], changed: true };
}

/**
 * Sets what an operation gives of a table's attributes on an object, in the table's order, and takes back what it
 * gives none for. Returns the first attribute's refusals, or whether the object changed.
 */
function set(t: Table, o: object, give: object, among: Among, i: number): Done {
  const [v, g] = [o as Record<string, unknown>, give as Record<string, unknown>];
  let changed = false;
  for (const [k, a] of Object.entries(t)) {
    if (!(k in g)) continue;
    const one = isList(a) ? setList : setValue;
    const done = one(v, [k, a], g[k], among, i);
    if (done.errors.length > 0) return { errors: done.errors, changed };
    changed ||= done.changed;
  }
  return { errors: [], changed };
}

/**
 * An object without the removed ids `gone` in its references: whether it changed, and the object, or none when a list
 * it cannot be without is left empty.
 */
function prune<O extends object>(
  t: Table,
  o: O,
  gone: ReadonlySet<string>,
): { changed: boolean; kept?: O } {
  const out = { ...o } as Record<string, unknown>;
  let changed = false;
  for (const [k, a] of Object.entries(t)) {
    if (a.to === undefined) continue;
    const had = named(a, out[k]);
    const left = had.filter((id) => !gone.has(id));
    if (left.length === had.length) continue;
    changed = true;
    if (left.length === 0 && a.required === true) return { changed };
    if (left.length === 0) delete out[k];
    else out[k] = isList(a) ? left : left[0];
  }
  return { changed, kept: out as O };
}

/** What every attribute of a table does alike, for `table` to give with the table. */
export function bundle<T extends Table>(t: T) {
  return {
    /** The help line of each attribute that has one, in the table's order, for the noun to list. */
    help: help(t),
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
    /** The object's attributes as its line in `show` says them: ` flag=words` for each. */
    show: (o: Given<T>): string => show(t, o),
    /** Whether two objects hold the same attributes. */
    same: (x: Given<T>, y: Given<T>): boolean => same(t, x, y),
    /** The object's attributes as the operation's fields that set them. */
    flags: (o: Given<T>): Record<string, unknown> => flags(t, o),
    /** The attributes of a step the object holds otherwise than `was` did: `-` for one it no longer holds. */
    changes: (was: Given<T> | undefined, now: Given<T>, step: Step) => changes(t, was, now, step),
    /** Every id the object's references name. */
    ids: (o: Given<T>): string[] => ids(t, o),
    /** What an operation gives of the attributes: none for one it takes back. */
    given: (op: object): Given<T> => given(t, op) as Given<T>,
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
    /** The object without the removed ids: whether it changed, and the object, or none when it must go. */
    prune: <O extends Given<T>>(o: O, gone: ReadonlySet<string>) => prune(t, o, gone),
  };
}
