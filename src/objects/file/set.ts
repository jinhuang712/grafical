// What every attribute of a table does alike when an operation sets it (DECISIONS.md, "An attribute is declared
// once, and its order is its block's"): its value from the operation's words, its setting and its taking back with
// `-`, the check that what it names exists, and the pruning of what was removed. Each goes through the table in its
// order, so that refusals keep the block's order. What one attribute does alone stays beside its sort's table.

import { z } from "zod";
import type { ErrorCode } from "../../core/error-codes.ts";
import type { OpError } from "../../core/errors.ts";
import type { Table, Target } from "./attribute.ts";
import { closest } from "./suggest.ts";
import { listOf, RESET } from "./words.ts";

/** The ids of the objects of some sorts in the diagram at hand: what a reference may name. */
export type Among = (to: readonly Target[]) => ReadonlySet<string>;

/** The name an attribute's flag and its operation's field take: the one it names, or its own. */
export const fieldOf = (k: string, a: { name?: string | undefined }) => a.name ?? k;

/** One attribute of a table. */
export type Entry = Table[string];

/** The name of an attribute of the table `T` in the model. */
export type Key<T extends Table> = keyof T & string;

/** Whether an attribute holds a list, as its value says. */
export const isList = (a: Entry) => a.value instanceof z.ZodArray;

/** Whether an attribute is a switch, which holds true or nothing: its flag's `on` turns it on. */
const isSwitch = (a: Entry) => a.value.safeParse(true).success;

/** The ids a reference names: those of its list, or its one id. */
export function named(a: Entry, v: unknown): string[] {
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
export const resets = (a: Entry) => (a.words === undefined ? a.reset !== false : a.words.reset);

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
export const unique = (ids: readonly string[]) => [...new Set(ids)];

/**
 * What an operation gives of a table's attributes, of those `keys` names or else of those the object holds itself and
 * not its label: each value it sets, and none for each it takes back with `-`, or with `off` for a switch.
 */
export function given(t: Table, op: object, keys?: readonly string[]): Record<string, unknown> {
  const raw = op as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, a] of Object.entries(t)) {
    const v = raw[fieldOf(k, a)];
    if (v !== undefined && (keys?.includes(k) ?? a.label !== true)) out[k] = wordsValue(a, v);
  }
  return out;
}

/** The value an attribute's flag gives with its words `v`: none for the words that take it back. */
function wordsValue(a: Entry, v: unknown): unknown {
  if (v === RESET && resets(a)) return undefined;
  if (isSwitch(a)) return v === "on" ? true : undefined;
  if (a.words?.list === true) return listOf(v as string);
  const x = a.number === true ? Number(v) : v;
  // Words that are no value, such as `auto` or `grid`, give the attribute back to its default.
  return a.value.safeParse(x).success ? x : undefined;
}

/** An object's attributes where an operation gives them, and the object `was`'s where it gives none. */
export function kept(t: Table, give: object, was: object | undefined): Record<string, unknown> {
  const [g, w] = [give as Record<string, unknown>, (was ?? {}) as Record<string, unknown>];
  return Object.fromEntries(Object.keys(t).map((k) => [k, k in g ? g[k] : w[k]]));
}

/** The fields of the attributes an object cannot be without that it does not hold. */
export const missing = (t: Table, o: object): string[] =>
  Object.entries(t)
    .filter(([k, a]) => a.required === true && (o as Record<string, unknown>)[k] === undefined)
    .map(([k, a]) => fieldOf(k, a));

/** The refusals of every id an object's references name that `among` does not hold, field by field. */
export function unknown(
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
export function made(t: Table, o: object): Record<string, unknown> {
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
export function set(t: Table, o: object, give: object, among: Among, i: number): Done {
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
export function prune<O extends object>(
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
