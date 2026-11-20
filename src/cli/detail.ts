// A problem's detail (specs/decisions, "Refusals say what happened and which commands can change it"): its facts in
// their fixed order, with the ids a defect names under the key of what each one is.

import { type Defect, FACT_ORDER, type Facts } from "../core/errors.ts";
import type { Value } from "../core/records.ts";

/**
 * The keys that may name several things. Each holds a list, even of one; every other key holds one value
 * (specs/decisions, "Refusals say what happened and which commands can change it").
 */
const LISTS: ReadonlySet<keyof Facts> = new Set<keyof Facts>([
  "likely",
  "near",
  "edges",
  "ends",
  "nodes",
  "texts",
  "layers",
  "groups",
  "lanes",
  "between",
  "across",
  "chain",
  "clear",
  "gutters",
  "allowed",
  "takes",
  "chars",
]);
/** Where several ids of one kind go, by the key for one of them. */
const PLURAL: Readonly<Record<string, keyof Facts>> = {
  node: "nodes",
  edge: "edges",
  group: "groups",
  layer: "layers",
  lane: "lanes",
};

/** The ids by the key they go under: a key for one thing takes one id; several of one kind go under the key for several. */
function idsByKey(typed: Record<string, string[]>): Record<string, string[]> {
  const ids: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(typed)) {
    const key = list.length > 1 && !LISTS.has(k as keyof Facts) ? (PLURAL[k] ?? k) : k;
    ids[key] = [...new Set([...(ids[key] ?? []), ...list])];
  }
  return ids;
}

/** A fact's value as a list of words: none, its items, or itself. */
function asList(own: Value | undefined): string[] {
  if (own === undefined) return [];
  return Array.isArray(own) ? own : [String(own)];
}

/** The facts in their order, as a block's detail. */
export function ordered(facts: Facts, typed: Record<string, string[]> = {}): Record<string, Value> {
  const ids = idsByKey(typed);
  const out: Record<string, Value> = {};
  for (const k of FACT_ORDER) {
    const own = facts[k];
    const mine = ids[k];
    if (mine === undefined) {
      if (own !== undefined) out[k] = own;
      continue;
    }
    // A typed key both names elements and holds a fact: both, the elements first.
    const all = [...new Set([...mine, ...asList(own)])];
    out[k] = LISTS.has(k) || all.length > 1 ? all : (all[0] as string);
  }
  return out;
}

/**
 * The ids a defect names, split by what each one is. The first id of a blocked text is whose text it is, and the
 * edges across it are `across`; a mark that covers a node names the node with the mark, then the node it covers; a
 * note is named by what it is on.
 */
export function typedIds(d: Defect, kinds: ReadonlyMap<string, string>): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const add = (key: string | undefined, id: string) => {
    if (key === undefined) return;
    const list = out[key] ?? [];
    if (!list.includes(id)) list.push(id);
    out[key] = list;
  };
  const [first, ...rest] = d.elements;
  if (first === undefined) return out;
  const split = splitIds(d, kinds, first, rest);
  for (const [key, id] of split ?? d.elements.map((id) => [kinds.get(id), id] as const))
    add(key, id);
  return out;
}

/**
 * The ids of a defect whose first id is not named by its kind, each with its key: a blocked text, a mark that covers
 * a node, and a note; undefined for any other defect.
 */
function splitIds(
  d: Defect,
  kinds: ReadonlyMap<string, string>,
  first: string,
  rest: string[],
): (readonly [string | undefined, string])[] | undefined {
  if (d.code === "label-blocked") {
    const own = d.facts.is === "note" || d.facts.is === "wall" ? d.facts.is : "edge";
    const across = rest.map(
      (id) => [kinds.get(id) === "edge" ? "across" : kinds.get(id), id] as const,
    );
    return [[own, first], ...across];
  }
  if (d.code === "mark-covers" && d.facts.is === "node")
    return [["node", first], ...rest.map((id) => ["covers", id] as const)];
  if (d.field === "note" && kinds.has(first)) return [["note", first]];
  return undefined;
}
