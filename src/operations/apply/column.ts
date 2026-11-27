import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { RESET } from "../../objects/file/words.ts";
import { setLabel, takeLabel } from "../../objects/labels.ts";
import { groupNodes } from "../../objects/members.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { findNode, nodesIn } from "../../objects/places.ts";
import type { OpOf } from "../ops.ts";
import { nodeIds } from "./find.ts";
import { conflicting, givenPlaces, type Place, placed, placeOf } from "./place.ts";
import {
  dupError,
  elsewhere,
  firstRefusal,
  fromSteps,
  holds,
  orNone,
  type Run,
  type State,
  touch,
} from "./shared.ts";
import { ownOf, styleOf } from "./style.ts";

// --- Columns (specs/decisions, "Columns beside layers") ---
// Members are nodes, or groups that bring their nodes. Layers are put in column order once the operation is applied.

/** A column as the diagram holds it. */
type Column = NonNullable<Diagram["columns"]>[number];

function unknownColumn(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-column",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        (d.columns ?? []).map((c) => c.id),
      ),
    },
  };
}

/** The nodes column members stand for. */
function columnMembers(
  d: Diagram,
  list: readonly string[],
  i: number,
  field: string,
): DiagramNode[] | OpError[] {
  const nodes: DiagramNode[] = [];
  const errors: OpError[] = [];
  const groups = (d.groups ?? []).map((g) => g.id);
  for (const id of list) {
    const at = findNode(d, id);
    if (at?.layer === undefined && at !== undefined) errors.push(fromSteps(id, i, field, id));
    else if (at) nodes.push(at.node);
    // A group brings the nodes of its layers; a node placed by steps or attached follows no column.
    else if (groups.includes(id))
      nodes.push(...groupNodes(d, id).filter((n) => n.layer !== undefined));
    else {
      errors.push({
        code: "unknown-node",
        index: i,
        field,
        found: id,
        facts: { near: closest(id, [...nodeIds(d), ...groups]) },
      });
    }
  }
  return errors.length > 0 ? errors : nodes;
}

const isErrors = (x: DiagramNode[] | OpError[]): x is OpError[] =>
  x.length > 0 && "code" in (x[0] as object);

function setColumn(s: State, nodes: DiagramNode[], column: string | undefined) {
  for (const n of nodes) {
    if (column === undefined) delete n.column;
    else n.column = column;
    touch(s, n.id);
  }
}

/** A node follows a column, or none when `column` is `-`. */
export function columnOf(
  s: State,
  id: string,
  raw: string,
  now: string | undefined,
  i: number,
): OpError[] {
  const column = orNone(raw);
  if (column === undefined) {
    if (now === undefined) return [];
    const nodes = columnMembers(s.d, [id], i, "column");
    if (isErrors(nodes)) return nodes;
    setColumn(s, nodes, undefined);
    return [];
  }
  if (!(s.d.columns ?? []).some((c) => c.id === column)) {
    return [unknownColumn(s.d, column, i, "column")];
  }
  const nodes = columnMembers(s.d, [id], i, "id");
  if (isErrors(nodes)) return nodes;
  setColumn(s, nodes, column);
  return [];
}

/** Adds a column at the place given, or last when the place names none. */
function addColumn(s: State, id: string, place: Place, i: number): OpError[] {
  const d = s.d;
  const dup = dupError(d, id, i);
  if (dup) return [dup];
  const columns = d.columns ?? [];
  const at = newColumnAt(d, columns, place, i);
  if (typeof at !== "number") return [at];
  columns.splice(at, 0, { id });
  d.columns = columns;
  touch(s, id);
  return [];
}

/** Where a new column goes: first, before another, after one, or last when the place names none. */
function newColumnAt(
  d: Diagram,
  columns: readonly { id: string }[],
  place: Place,
  i: number,
): number | OpError {
  const ids = columns.map((c) => c.id);
  const before = place.first === true ? ids[0] : place.before;
  if (before !== undefined && place.after !== undefined) {
    return { code: "conflicting-position", index: i, field: "before,after", found: before };
  }
  const ref = before ?? place.after;
  if (ref === undefined) return columns.length;
  const at = ids.indexOf(ref);
  if (at < 0) return unknownColumn(d, ref, i, before !== undefined ? "before" : "after");
  return place.after !== undefined ? at + 1 : at;
}

/** Moves a column to the place given: first, last, or before or after another. */
export function moveColumn(s: State, id: string, place: Place, i: number): OpError[] {
  const d = s.d;
  const columns = d.columns ?? [];
  const ids = columns.map((c) => c.id);
  if (!ids.includes(id)) return [unknownColumn(d, id, i, "id")];
  const given = givenPlaces(place);
  if (given.length > 1) return [conflicting(i, given)];
  const ref = place.before ?? place.after;
  if (ref !== undefined && (ref === id || !ids.includes(ref))) {
    return [unknownColumn(d, ref, i, place.before !== undefined ? "before" : "after")];
  }
  const moved = columns.find((c) => c.id === id) as (typeof columns)[number];
  const rest = columns.filter((c) => c.id !== id);
  rest.splice(movedColumnAt(place, rest, ref), 0, moved);
  d.columns = rest;
  touch(s, id);
  return [];
}

/** Where a moved column goes among the rest: first, last when the place names no column, or beside `ref`. */
function movedColumnAt(place: Place, rest: readonly { id: string }[], ref: string | undefined) {
  if (place.first === true) return 0;
  if (ref === undefined) return rest.length;
  const k = rest.findIndex((c) => c.id === ref);
  return place.after !== undefined ? k + 1 : k;
}

/** Removes a column: its nodes stand in none. */
export function removeColumn(s: State, id: string, i: number): OpError[] {
  const d = s.d;
  const columns = d.columns ?? [];
  if (!columns.some((c) => c.id === id)) return [unknownColumn(d, id, i, "id")];
  setColumn(
    s,
    d.layers.flatMap((l) => nodesIn(d, l).filter((n) => n.column === id)),
    undefined,
  );
  if (columns.length > 1) d.columns = columns.filter((c) => c.id !== id);
  else delete d.columns;
  touch(s, id);
  return [];
}

/** Sets each column `column --set` names, and adds the ones that do not exist yet. */
export const columnSet: Run<"column.set"> = (s, op, i) => {
  for (const [k, id] of op.ids.entries()) {
    const where = placeOf(op, k, op.ids);
    const errors = firstRefusal([
      () => placeColumn(s, op, { id, where }, i),
      () => columnLooks(s, op, id, i),
    ]);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Adds the column `id` at its place, or refuses a place on `set` that a column that exists does not hold. */
function placeColumn(
  s: State,
  op: OpOf<"column.set">,
  at: { id: string; where: Place },
  i: number,
): OpError[] {
  const { id, where } = at;
  if (!s.d.columns?.some((x) => x.id === id)) return addColumn(s, id, where, i);
  if (placed(op) && !holds(s, (x) => moveColumn(x, id, where, i))) {
    return [elsewhere(id, "column", i)];
  }
  return [];
}

/** The style, label and own attributes `column --set` gives a column. */
function columnLooks(s: State, op: OpOf<"column.set">, id: string, i: number): OpError[] {
  const column = s.d.columns?.find((x) => x.id === id) as Column;
  if (op.style !== undefined) {
    const errors = styleOf(s, column, id, op.style, i);
    if (errors.length > 0) return errors;
  }
  if (op.label !== undefined) {
    if (op.label === RESET) takeLabel(s.d, id);
    else setLabel(s.d, id, { text: op.label });
    touch(s, id);
  }
  ownOf(s, "column", column, id, op);
  return [];
}
