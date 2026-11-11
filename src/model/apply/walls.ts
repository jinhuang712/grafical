import type { OpError } from "../../errors.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { Wall } from "../objects/wall.ts";
import { wallNames } from "../objects/wall.ts";
import { closest } from "../suggest.ts";
import { dupError, nodeIds, type State, touch } from "./shared.ts";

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
