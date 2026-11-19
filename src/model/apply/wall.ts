import type { OpError } from "../../errors.ts";
import { closest } from "../file/suggest.ts";
import { listOf, RESET } from "../file/words.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { Wall } from "../objects/wall.ts";
import { wallNames } from "../objects/wall.ts";
import { nodeIds } from "./find.ts";
import { dupError, missingField, orNone, type Run, type State, touch } from "./shared.ts";

// --- Walls (specs/decisions, "Walls as space") ---
// Ids that do not exist are refused here; whether the sides lie above or beside each other, and which edges cross,
// is checked once the operation is applied.

export function unknownAmong(
  ids: readonly string[],
  field: string,
  among: Set<string>,
  i: number,
): OpError[] {
  return ids
    .filter((id) => !among.has(id))
    .map((id) => ({
      code: "unknown-node",
      index: i,
      field,
      found: id,
      facts: { near: closest(id, [...among]) },
    }));
}

export const unique = (ids: readonly string[]) => [...new Set(ids)];

export function addWall(
  s: State,
  id: string,
  between: readonly string[],
  and: readonly string[],
  allow: readonly string[],
  label: string | undefined,
  i: number,
): OpError[] {
  const d = s.d;
  const dup = dupError(d, id, i);
  if (dup) return [dup];
  const sides = new Set([...nodeIds(d), ...(d.groups ?? []).map((g) => g.id)]);
  const errors = [
    ...unknownAmong(between, "between", sides, i),
    ...unknownAmong(and, "and", sides, i),
    ...unknownAmong(allow, "allow", wallNames(d), i),
  ];
  if (errors.length > 0) return errors;
  const wall: Wall = { id, between: unique(between), and: unique(and) };
  if (allow.length > 0) wall.allow = unique(allow);
  if (label !== undefined) wall.label = label;
  d.walls = [...(d.walls ?? []), wall];
  touch(s, id);
  return [];
}

function unknownWall(d: Diagram, id: string, i: number): OpError {
  return {
    code: "unknown-wall",
    index: i,
    field: "id",
    found: id,
    facts: {
      near: closest(
        id,
        (d.walls ?? []).map((x) => x.id),
      ),
    },
  };
}

export function removeWall(s: State, id: string, i: number): OpError[] {
  const walls = s.d.walls ?? [];
  if (!walls.some((x) => x.id === id)) return [unknownWall(s.d, id, i)];
  if (walls.length > 1) s.d.walls = walls.filter((x) => x.id !== id);
  else delete s.d.walls;
  touch(s, id);
  return [];
}

export const wallSet: Run<"wall.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const w = d.walls?.find((x) => x.id === id);
    const allow = op.allow === undefined ? undefined : op.allow === RESET ? [] : listOf(op.allow);
    const between = op.between === undefined ? w?.between : listOf(op.between);
    const and = op.and === undefined ? w?.and : listOf(op.and);
    if (
      w === undefined ||
      between?.join(",") !== w.between.join(",") ||
      and?.join(",") !== w.and.join(",")
    ) {
      // A wall's sides are its identity: a wall with new sides is made again, with what it let through and its words.
      const missing = [
        ...(between === undefined ? ["between"] : []),
        ...(and === undefined ? ["and"] : []),
      ];
      if (missing.length > 0) return missing.map((f) => missingField(f, i));
      if (w !== undefined) removeWall(s, id, i);
      const words = op.label === undefined ? w?.label : orNone(op.label);
      const errors = addWall(
        s,
        id,
        between as string[],
        and as string[],
        allow ?? w?.allow ?? [],
        words,
        i,
      );
      if (errors.length > 0) return errors;
      const made = d.walls?.find((x) => x.id === id) as Wall;
      if (w?.labelAlign !== undefined && words !== undefined) made.labelAlign = w.labelAlign;
      continue;
    }
    if (allow !== undefined) {
      // What it let through keeps its order, and what comes is added after it.
      const now = w.allow ?? [];
      const come = unique(allow.filter((x) => !now.includes(x)));
      const errors = unknownAmong(come, "allow", wallNames(d), i);
      if (errors.length > 0) return errors;
      const through = [...now.filter((x) => allow.includes(x)), ...come];
      if (through.join(",") !== now.join(",")) {
        if (through.length > 0) w.allow = through;
        else delete w.allow;
        touch(s, id);
      }
    }
    if (op.label !== undefined) {
      if (op.label === RESET) {
        delete w.label;
        delete w.labelAlign;
      } else w.label = op.label;
      touch(s, id);
    }
  }
  return [];
};
