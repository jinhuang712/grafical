import type { OpError } from "../../core/errors.ts";
import { orderByColumns } from "../../objects/column.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { RESET } from "../../objects/file/words.ts";
import { writeDiagram } from "../../objects/io.ts";
import { orderByLanes } from "../../objects/lane.ts";
import { syncOrders } from "../../objects/layer.ts";
import { everyNode } from "../../objects/members.ts";
import type { Themes } from "../../theme/themes.ts";
import type { Op, OpOf } from "../ops.ts";

export type ApplyResult = { diagram: Diagram; changed: string[] } | { errors: OpError[] };

export interface State {
  d: Diagram;
  changed: string[];
  /** The themes a diagram may name, read by the pipeline since a stylesheet is another file. */
  themes: Themes;
}

/** Records that the objects `ids` changed, each once, in the order they first changed. */
export function touch(s: State, ...ids: string[]) {
  for (const id of ids) if (!s.changed.includes(id)) s.changed.push(id);
}

/** Words that may reset an attribute: none for `-`. */
export const orNone = (v: string): string | undefined => (v === RESET ? undefined : v);

/** A value an operation may give to reset an attribute, or nothing when it gives none or `-`. */
export function optional(v: string | undefined): string | undefined {
  return v === undefined ? undefined : orNone(v);
}

/** Each sort of object an id may name, with the objects of that sort, in the order an id is looked up. */
const SORTS: readonly (readonly [string, (d: Diagram) => readonly { id: string }[]])[] = [
  ["layer", (d) => d.layers],
  ["group", (d) => d.groups ?? []],
  ["lane", (d) => d.lanes ?? []],
  ["wall", (d) => d.walls ?? []],
  ["column", (d) => d.columns ?? []],
  ["node", everyNode],
  ["edge", (d) => d.edges],
  ["text", (d) => d.texts ?? []],
];

/** The sort of the object that already has the id `id`, or nothing when the id is free. */
export function unusedKind(d: Diagram, id: string): string | undefined {
  return SORTS.find(([, all]) => all(d).some((x) => x.id === id))?.[0];
}

/** The refusal of an id another object has, with the first free id made from it. */
export function dupError(d: Diagram, id: string, i: number): OpError | undefined {
  const kind = unusedKind(d, id);
  if (kind === undefined) return undefined;
  let n = 2;
  while (unusedKind(d, `${id}-${n}`) !== undefined) n++;
  return {
    code: "duplicate-id",
    index: i,
    field: "id",
    found: id,
    facts: { is: kind, free: `${id}-${n}` },
  };
}

/** The refusal of an operation that lacks the field `field`. */
export function missingField(field: string, i: number): OpError {
  return { code: "missing-field", index: i, field, found: "" };
}

/** The refusal of a value that is not one of `allowed`. */
export function badValue(field: string, found: string, allowed: string[], i: number): OpError {
  return { code: "bad-value", index: i, field, found, facts: { allowed } };
}

/** A place on `set` for an object that sits elsewhere: the noun's `move` changes it. */
export function elsewhere(id: string, noun: string, i: number): OpError {
  return { code: "placed-elsewhere", index: i, field: "id", found: id, facts: { [noun]: id } };
}

/** A fact about where a node is, on a node placed by steps (specs/decisions, "Steps from another node"): it goes back to a layer first. */
export function fromSteps(id: string, i: number, field: string, found: string): OpError {
  return {
    code: "conflicting-position",
    index: i,
    field,
    found,
    facts: { node: id },
  };
}

/** Whether a move leaves the file as it is: a place on `set` that already holds. */
export function holds(s: State, move: (x: State) => OpError[]): boolean {
  const x: State = { d: structuredClone(s.d), changed: [], themes: s.themes };
  if (move(x).length > 0) return false;
  orderByLanes(x.d);
  orderByColumns(x.d);
  syncOrders(x.d);
  return writeDiagram(x.d) === writeDiagram(s.d);
}

/**
 * Runs steps in order and returns the errors of the first that refuses, so that the steps after it never run.
 * Nothing when every step passes.
 */
export function firstRefusal(steps: readonly (() => OpError[])[]): OpError[] {
  for (const step of steps) {
    const errors = step();
    if (errors.length > 0) return errors;
  }
  return [];
}

/** How one operation of the sort `N` changes the state; the errors it returns refuse it. */
export type Run<N extends Op["op"]> = (s: State, op: OpOf<N>, i: number) => OpError[];
