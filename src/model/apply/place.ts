import type { Facts, OpError } from "../../errors.ts";
import type { Diagram } from "../objects/diagram.ts";
import { findNode, unknownNode } from "./find.ts";
import { missingField } from "./shared.ts";

/** A place among an object's kind: first, last, or before or after one of them. */
export interface Place {
  first?: boolean | undefined;
  last?: boolean | undefined;
  before?: string | undefined;
  after?: string | undefined;
}

/** Where the object at `k` of an operation's ids goes: the given place for the first, then each after the one before. */
export function placeOf(op: Place, k: number, ids: readonly string[]): Place {
  if (k > 0) return { after: ids[k - 1] };
  const out: Place = {};
  if (op.first === true) out.first = true;
  if (op.last === true) out.last = true;
  if (op.before !== undefined) out.before = op.before;
  if (op.after !== undefined) out.after = op.after;
  return out;
}

/** The layer and place an operation gives, which steps refuse beside them. */
export const given = (
  op: Place & { layer?: string | undefined },
): Place & { layer?: string | undefined } => ({
  layer: op.layer,
  first: op.first,
  last: op.last,
  before: op.before,
  after: op.after,
});

export const placed = (op: Place) =>
  op.first === true || op.last === true || op.before !== undefined || op.after !== undefined;

/** The fields that give a node its place in a layer (specs/decisions, "The agent states every order"). */
export const POSITION_FIELDS = ["first", "last", "before", "after"] as const;

export function conflicting(i: number, set: string[]): OpError {
  return {
    code: "conflicting-position",
    index: i,
    field: set.join(","),
    found: set.join(","),
    facts: { max: 1 },
  };
}

/** The refusal for a place that is wanted and not given; `field` names what is missing when it is not `place`. */
export function missingPlace(i: number, facts: Facts, field = "place"): OpError {
  return { code: "missing-field", index: i, field, found: "", facts };
}

/** The place flags a move or a set gives: those of first, last, before and after that are set. */
export function givenPlaces(place: Place): string[] {
  return POSITION_FIELDS.filter((f) => place[f] !== undefined && place[f] !== false);
}

/** What refuses a place that names more than one of its flags, or none: at most one may be, and one must be. */
export function oneOfPlaces(
  named: readonly string[],
  i: number,
  allowed: () => Facts,
): OpError | undefined {
  if (named.length > 1) return conflicting(i, [...named]);
  if (named.length === 0) return missingPlace(i, allowed());
  return undefined;
}

export type Slot = { at: number } | { error: OpError };

/**
 * Where in `list` the place puts a node. `self` is not in `list`. A place is required unless the layer is empty:
 * the agent states the order, and the engine never picks it (specs/decisions, "The agent states every order").
 */
export function resolveSlot(
  d: Diagram,
  list: { id: string }[],
  pos: Place,
  self: string,
  i: number,
  layerId: string,
  noun: "node" | "text" = "node",
): Slot {
  const set: string[] = [];
  if (pos.first === true) set.push("first");
  if (pos.last === true) set.push("last");
  if (pos.before !== undefined) set.push("before");
  if (pos.after !== undefined) set.push("after");
  if (set.length === 0 && list.length === 0) return { at: 0 };
  const refused = oneOfPlaces(set, i, () => ({
    layer: layerId,
    nodes: list.map((n) => n.id),
    allowed: [...POSITION_FIELDS],
  }));
  if (refused !== undefined) return { error: refused };
  if (pos.first === true) return { at: 0 };
  if (pos.last === true) return { at: list.length };
  const field = pos.before !== undefined ? "before" : "after";
  const ref = (pos.before ?? pos.after) as string;
  if (ref === self) {
    return {
      error: { code: "bad-reference", index: i, field, found: ref, facts: { [noun]: self } },
    };
  }
  const idx = list.findIndex((n) => n.id === ref);
  if (idx < 0) {
    if (findNode(d, ref) || (d.texts ?? []).some((x) => x.id === ref)) {
      return {
        error: {
          code: "not-in-layer",
          index: i,
          field,
          found: ref,
          facts: { layer: layerId, nodes: list.map((n) => n.id) },
        },
      };
    }
    return { error: unknownNode(d, ref, i, field) };
  }
  return { at: pos.before !== undefined ? idx : idx + 1 };
}

/** The place a move gives: exactly one of first, last, before and after. */
export function onePlace(op: Place, i: number): OpError[] {
  const set = givenPlaces(op);
  if (set.length > 1) return [conflicting(i, set)];
  if (set.length === 0) return [missingField("first,last,before,after", i)];
  return [];
}

/**
 * Where a block of a layer's members goes among the rest: before the first or after the last of those `anchor` takes,
 * or first or last among those `scope` takes, or where the block stood when the place names none of the rest.
 */
export function blockAt<T>(
  all: readonly T[],
  block: readonly T[],
  rest: readonly T[],
  op: Place,
  anchor: ((x: T) => boolean) | undefined,
  scope: (x: T) => boolean,
): number {
  const stood = all.findIndex((x) => block.includes(x));
  const named = anchor ?? scope;
  if (!rest.some(named)) return stood;
  if (op.first === true || op.before !== undefined) return rest.findIndex(named);
  return rest.findLastIndex(named) + 1;
}
