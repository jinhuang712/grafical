// What a write did to each object (specs/decisions, "An answer says what happened, and a write reports only what it
// changed"): every object of the diagram before and after it as the commands that build it say it, their places, and
// what caused each change the command did not name.

import type { Diagram } from "../objects/diagram.ts";
import { EDGE_ATTRIBUTES, EDGE_ENDS } from "../objects/edges/edge.ts";
import { entryId, LEGEND_SORTS, wordsOf } from "../objects/legend/legend.ts";
import { NODE_ATTRIBUTES } from "../objects/nodes/node.ts";
import { membersIn, nodesIn } from "../objects/places.ts";
import { GROUP_ATTRIBUTES } from "../objects/regions/group.ts";
import { LANE_ATTRIBUTES } from "../objects/regions/lane.ts";
import { LAYER_ATTRIBUTES } from "../objects/regions/layer.ts";
import { WALL_ATTRIBUTES } from "../objects/regions/wall.ts";
import { diffDiagrams } from "../operations/diff/index.ts";
import type { Op } from "../operations/ops.ts";

/** The sorts of object a change names, in the order the diagram file holds their blocks. */
const SORTS = [
  "diagram",
  "type",
  "style",
  "layer",
  "group",
  "lane",
  "column",
  "wall",
  "node",
  "edge",
  "label",
  "mark",
  "note",
  "text",
  "legend",
] as const;
export type Sort = (typeof SORTS)[number];

/** One object a write touched. `by` names the object the command named that caused a change it did not name. */
export interface Change {
  action: "MADE" | "CHANGED" | "REMOVED";
  sort: Sort;
  /** None for the diagram. */
  id?: string;
  /** The flags whose value changed, `place` for a change of order or position. */
  fields?: string[];
  by?: string;
}

/** The flag an operation's field is said with: bendAt is bend-at; a mark file's hash is its file. */
function flagOf(key: string): string {
  if (key === "hash") return "file";
  return key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

/** The flags of a sort that say where its object sits, which a write reports as `place`. */
const PLACING: Partial<Record<Sort, readonly string[]>> = {
  node: ["layer", "first", "last", "before", "after"],
  layer: ["first", "last", "before", "after"],
  column: ["first", "last", "before", "after"],
  text: ["layer", "first", "last", "before", "after"],
};

/** One object as the commands that would make it say it: its flags and their values, and where it sits. */
interface Facts {
  flags: Map<string, string>;
}

/** An object's key in the maps of facts and places: its sort and its id. */
export const keyOf = (sort: string, id: string) => `${sort}\u0000${id}`;

/** Sets each flag an operation of a sort says, other than its ids and its place, with its value as JSON. */
function takeFlags(flags: Map<string, string>, noun: Sort, raw: Record<string, unknown>): void {
  for (const [key, v] of Object.entries(raw)) {
    if (key === "op" || key === "ids") continue;
    const flag = flagOf(key);
    if (PLACING[noun]?.includes(flag)) continue;
    flags.set(flag, JSON.stringify(v));
  }
}

/**
 * Every object of a diagram, by sort and id, as the commands that build it from nothing say it: the facts a write's
 * changes are found in. A place is left out here and compared apart, by order among the objects both diagrams hold.
 */
export function factsOf(d: Diagram | null): Map<string, Facts> {
  const out = new Map<string, Facts>();
  if (d === null) return out;
  for (const op of diffDiagrams(null, d)) {
    const [noun, verb] = op.op.split(".") as [Sort, string];
    if (verb !== "set") continue;
    const raw = op as unknown as Record<string, unknown>;
    const ids = noun === "diagram" ? [""] : ((raw.ids as string[] | undefined) ?? []);
    for (const id of ids) {
      const k = keyOf(noun, id);
      const f = out.get(k) ?? { flags: new Map<string, string>() };
      takeFlags(f.flags, noun, raw);
      out.set(k, f);
    }
  }
  return out;
}

/** Each object of a sort that has an order, by sort and id: its place among the objects both diagrams hold. */
export function placesOf(
  d: Diagram | null,
  common: (sort: Sort, id: string) => boolean,
): Map<string, string> {
  const out = new Map<string, string>();
  if (d === null) return out;
  const rank = (sort: Sort, ids: string[], where = "") => {
    const kept = ids.filter((id) => common(sort, id));
    for (const [i, id] of kept.entries()) out.set(keyOf(sort, id), `${where}${i}`);
  };
  rank(
    "layer",
    d.layers.map((l) => l.id),
  );
  for (const l of d.layers)
    rank(
      "node",
      nodesIn(d, l).map((n) => n.id),
      `${l.id}:`,
    );
  rank(
    "column",
    (d.columns ?? []).map((c) => c.id),
  );
  rank(
    "style",
    (d.styles ?? []).map((s) => s.id),
  );
  textPlaces(d, common, out);
  // The legend's entries have a place in the list of their kind.
  for (const sort of LEGEND_SORTS) {
    rank(
      "legend",
      wordsOf(d.legend, sort).map((x) => entryId(sort, x.id)),
      `${sort}:`,
    );
  }
  return out;
}

/** A text in a cell has a place among the members of its layer, the nodes it stands among included. */
function textPlaces(
  d: Diagram,
  common: (sort: Sort, id: string) => boolean,
  out: Map<string, string>,
): void {
  for (const l of d.layers) {
    const ids = membersIn(d, l).filter((id) => common("node", id) || common("text", id));
    for (const [i, id] of ids.entries()) {
      if (common("text", id)) out.set(keyOf("text", id), `${l.id}:${i}`);
    }
  }
}

/** The flags that name other objects, of each sort whose tables declare them, in the order of its block. */
const REFERENCES: Partial<Record<Sort, readonly string[]>> = {
  layer: LAYER_ATTRIBUTES.references,
  group: GROUP_ATTRIBUTES.references,
  lane: LANE_ATTRIBUTES.references,
  wall: WALL_ATTRIBUTES.references,
  node: NODE_ATTRIBUTES.references,
  edge: [...EDGE_ENDS.references, ...EDGE_ATTRIBUTES.references],
};

/** The ids a change of an object may come from: what it ends at, sits in or is on. */
function relatedOf(sort: Sort, id: string, flags: Map<string, string> | undefined): string[] {
  const out: string[] = [];
  const take = (flag: string) => {
    const v = flags?.get(flag);
    if (v === undefined) return;
    const parsed = JSON.parse(v) as unknown;
    const list = Array.isArray(parsed) ? parsed : [parsed];
    for (const x of list) if (typeof x === "string") out.push(...x.split(/[,:]/));
  };
  REFERENCES[sort]?.forEach(take);
  if (sort === "mark") out.push(id.split(":")[0] as string);
  // A legend entry is about what it names: the type, style, width or mark after its kind.
  if (sort === "legend") out.push(id.slice(id.indexOf(":") + 1));
  if (sort === "note" || sort === "label") out.push(id);
  return out;
}

/** The objects a command names: what it makes, changes, moves or removes by name. */
export function namedOf(op: Op): { sort: Sort; id: string }[] {
  const raw = op as unknown as Record<string, unknown>;
  const [noun] = op.op.split(".") as [Sort];
  if (noun === "diagram") return [{ sort: "diagram", id: "" }];
  const ids = [
    ...((raw.ids as string[] | undefined) ?? []),
    ...(typeof raw.id === "string" ? [raw.id] : []),
    ...(typeof raw.into === "string" ? [raw.into] : []),
    ...((raw.nodes as string[] | undefined) ?? []),
  ];
  return ids.map((id) => ({ sort: noun, id }));
}

/** What a write did to one object, given its facts before and after: made, removed, changed, or nothing. */
function changeOf(
  k: string,
  a: Facts | undefined,
  b: Facts | undefined,
  [placeWas, placeNow]: [string | undefined, string | undefined],
): Change | undefined {
  const [sort, id] = k.split("\u0000") as [Sort, string];
  if (a === undefined) return { action: "MADE", sort, id };
  if (b === undefined) return { action: "REMOVED", sort, id };
  const flags = [...new Set([...a.flags.keys(), ...b.flags.keys()])].filter(
    (f) => a.flags.get(f) !== b.flags.get(f),
  );
  if (placeWas !== placeNow) flags.push("place");
  return flags.length > 0 ? { action: "CHANGED", sort, id, fields: flags.sort() } : undefined;
}

/** The objects of a diagram before and after a write: their facts and their places. */
interface Sides {
  was: Map<string, Facts>;
  now: Map<string, Facts>;
  placeWas: Map<string, string>;
  placeNow: Map<string, string>;
}

/**
 * Every change of a write, its labels left out where their owner is made or removed: a label goes with the object it
 * is on, and an owner made or removed says it.
 */
export function everyChange({ was, now, placeWas, placeNow }: Sides): Change[] {
  const owners = new Map<string, Change["action"]>();
  const out: Change[] = [];
  const none: Facts = { flags: new Map() };
  for (const k of new Set([...was.keys(), ...now.keys()])) {
    // A label is there as long as its owner is: one that takes its first look, or loses its last, is changed.
    const label = k.startsWith("label\u0000");
    const a = was.get(k) ?? (label ? none : undefined);
    const b = now.get(k) ?? (label ? none : undefined);
    const change = changeOf(k, a, b, [placeWas.get(k), placeNow.get(k)]);
    if (change === undefined) continue;
    if (!label) owners.set(change.id as string, change.action);
    out.push(change);
  }
  return out.filter(
    (c) =>
      c.sort !== "label" ||
      owners.get(c.id as string) === undefined ||
      owners.get(c.id as string) === "CHANGED",
  );
}

/** How a change names the object that caused it: `diagram`, or its sort and id. */
function said(n: { sort: Sort; id: string }): string {
  return n.sort === "diagram" ? "diagram" : `${n.sort}:${n.id}`;
}

/**
 * Says what caused each change the command did not name: a named object it relates to, or one that a change it
 * relates to came from, as an edge of a copied node comes from the copy; else the command's first object.
 */
export function blame(unnamed: Change[], named: { sort: Sort; id: string }[], sides: Sides): void {
  const relatedTo = new Map(
    unnamed.map((c) => {
      const k = keyOf(c.sort, c.id as string);
      const flags = (sides.now.get(k) ?? sides.was.get(k))?.flags;
      return [c, relatedOf(c.sort, c.id as string, flags)] as const;
    }),
  );
  const causeOf = new Map<string, string>();
  for (const c of unnamed) {
    const cause = named.find((n) => relatedTo.get(c)?.includes(n.id));
    if (cause !== undefined) causeOf.set(c.id as string, said(cause));
  }
  const first = named[0];
  for (const c of unnamed) {
    const through = relatedTo.get(c)?.find((id) => causeOf.has(id));
    const by =
      causeOf.get(c.id as string) ??
      (through === undefined ? undefined : causeOf.get(through)) ??
      (first === undefined ? undefined : said(first));
    if (by !== undefined) c.by = by;
  }
}

/** The order of changes: by sort as the file holds them, then by id. */
export function bySortAndId(x: Change, y: Change): number {
  const s = SORTS.indexOf(x.sort) - SORTS.indexOf(y.sort);
  if (s !== 0) return s;
  const [a, b] = [x.id ?? "", y.id ?? ""];
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
