import type { OpError } from "../../errors.ts";
import { RESET } from "../file/words.ts";
import { writeDiagram } from "../io.ts";
import { orderByColumns } from "../objects/column.ts";
import type { Diagram } from "../objects/diagram.ts";
import { orderByLanes } from "../objects/lane.ts";
import { syncOrders } from "../objects/layer.ts";
import { everyNode } from "../objects/node.ts";
import type { Op, OpOf } from "../ops.ts";

export type ApplyResult = { diagram: Diagram; changed: string[] } | { errors: OpError[] };

export interface State {
  d: Diagram;
  changed: string[];
}

export function touch(s: State, ...ids: string[]) {
  for (const id of ids) if (!s.changed.includes(id)) s.changed.push(id);
}

/** Words that may reset an attribute: none for `-`. */
export const orNone = (v: string): string | undefined => (v === RESET ? undefined : v);

export function unusedKind(d: Diagram, id: string): string | undefined {
  if (d.layers.some((l) => l.id === id)) return "layer";
  if ((d.groups ?? []).some((g) => g.id === id)) return "group";
  if ((d.lanes ?? []).some((x) => x.id === id)) return "lane";
  if ((d.walls ?? []).some((x) => x.id === id)) return "wall";
  if ((d.columns ?? []).some((x) => x.id === id)) return "column";
  if (everyNode(d).some((n) => n.id === id)) return "node";
  if (d.edges.some((e) => e.id === id)) return "edge";
  if ((d.texts ?? []).some((x) => x.id === id)) return "text";
  return undefined;
}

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

export function missingField(field: string, i: number): OpError {
  return { code: "missing-field", index: i, field, found: "" };
}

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
  const x: State = { d: structuredClone(s.d), changed: [] };
  if (move(x).length > 0) return false;
  orderByLanes(x.d);
  orderByColumns(x.d);
  syncOrders(x.d);
  return writeDiagram(x.d) === writeDiagram(s.d);
}

export type Run<N extends Op["op"]> = (s: State, op: OpOf<N>, i: number) => OpError[];
