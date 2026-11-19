import type { OpError } from "../../errors.ts";
import { closest } from "../file/suggest.ts";
import { RESET } from "../file/words.ts";
import type { Diagram } from "../objects/diagram.ts";
import { groupNodes } from "../objects/group.ts";
import type { DiagramNode } from "../objects/node.ts";
import { findNode, nodeIds } from "./find.ts";
import { conflicting, givenPlaces, type Place, placed, placeOf } from "./place.ts";
import {
  dupError,
  elsewhere,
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
    // A group brings the nodes of its layers; a node placed by steps follows no column.
    else if (groups.includes(id)) nodes.push(...groupNodes(d, id).filter((n) => !n.from));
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

export function addColumn(s: State, id: string, place: Place, i: number): OpError[] {
  const d = s.d;
  const columns = d.columns ?? [];
  const ids = columns.map((c) => c.id);
  const dup = dupError(d, id, i);
  if (dup) return [dup];
  // A column goes first, before another, after one, or last when the place names none.
  const before = place.first === true ? ids[0] : place.before;
  if (before !== undefined && place.after !== undefined) {
    return [{ code: "conflicting-position", index: i, field: "before,after", found: before }];
  }
  const ref = before ?? place.after;
  const at = ref === undefined ? columns.length : ids.indexOf(ref);
  if (ref !== undefined && at < 0) {
    return [unknownColumn(d, ref, i, before !== undefined ? "before" : "after")];
  }
  columns.splice(place.after !== undefined ? at + 1 : at, 0, { id });
  d.columns = columns;
  touch(s, id);
  return [];
}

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
  const at =
    place.first === true
      ? 0
      : ref === undefined
        ? rest.length
        : rest.findIndex((c) => c.id === ref) + (place.after !== undefined ? 1 : 0);
  rest.splice(at, 0, moved);
  d.columns = rest;
  touch(s, id);
  return [];
}

export function removeColumn(s: State, id: string, i: number): OpError[] {
  const d = s.d;
  const columns = d.columns ?? [];
  if (!columns.some((c) => c.id === id)) return [unknownColumn(d, id, i, "id")];
  setColumn(
    s,
    d.layers.flatMap((l) => l.nodes.filter((n) => n.column === id)),
    undefined,
  );
  if (columns.length > 1) d.columns = columns.filter((c) => c.id !== id);
  else delete d.columns;
  touch(s, id);
  return [];
}

export const columnSet: Run<"column.set"> = (s, op, i) => {
  const d = s.d;
  for (const [k, id] of op.ids.entries()) {
    const where = placeOf(op, k, op.ids);
    const c = d.columns?.find((x) => x.id === id);
    if (c === undefined) {
      const errors = addColumn(s, id, where, i);
      if (errors.length > 0) return errors;
    } else if (placed(op) && !holds(s, (x) => moveColumn(x, id, where, i))) {
      return [elsewhere(id, "column", i)];
    }
    const column = d.columns?.find((x) => x.id === id) as NonNullable<Diagram["columns"]>[number];
    if (op.style !== undefined) {
      const errors = styleOf(s, column, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    if (op.label !== undefined) {
      if (op.label === RESET) {
        delete column.label;
        delete column.labelAt;
      } else column.label = op.label;
      touch(s, id);
    }
    ownOf(s, "column", column, id, op);
  }
  return [];
};
