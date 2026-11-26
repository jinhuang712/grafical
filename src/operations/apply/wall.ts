import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { listOf, RESET } from "../../objects/file/words.ts";
import { labelOf, setLabel, takeLabel } from "../../objects/labels.ts";
import { wallNames } from "../../objects/members.ts";
import type { Wall } from "../../objects/regions/wall.ts";
import type { Label } from "../../objects/texts/label.ts";
import type { OpOf } from "../ops.ts";
import { nodeIds } from "./find.ts";
import {
  dupError,
  firstRefusal,
  missingField,
  orNone,
  type Run,
  type State,
  touch,
} from "./shared.ts";

// --- Walls (specs/decisions, "Walls as space") ---
// Ids that do not exist are refused here; whether the sides lie above or beside each other, and which edges cross,
// is checked once the operation is applied.

/** The refusals of the ids in `ids` that are not among `among`, each with the ids nearest to it. */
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

/** The ids, each once, in the order they first come. */
export const unique = (ids: readonly string[]) => [...new Set(ids)];

/** A new wall's facts: its id, its two sides, what it lets through and its words. */
interface NewWall {
  id: string;
  between: readonly string[];
  and: readonly string[];
  allow: readonly string[];
  label: string | undefined;
}

/** Adds a wall between two sides of nodes and groups, or returns why it cannot be added. */
function addWall(s: State, w: NewWall, i: number): OpError[] {
  const d = s.d;
  const dup = dupError(d, w.id, i);
  if (dup) return [dup];
  const sides = new Set([...nodeIds(d), ...(d.groups ?? []).map((g) => g.id)]);
  const errors = [
    ...unknownAmong(w.between, "between", sides, i),
    ...unknownAmong(w.and, "and", sides, i),
    ...unknownAmong(w.allow, "allow", wallNames(d), i),
  ];
  if (errors.length > 0) return errors;
  const wall: Wall = { id: w.id, between: unique(w.between), and: unique(w.and) };
  if (w.allow.length > 0) wall.allow = unique(w.allow);
  d.walls = [...(d.walls ?? []), wall];
  if (w.label !== undefined) setLabel(d, w.id, { text: w.label });
  touch(s, w.id);
  return [];
}

/** The refusal of a wall the diagram does not hold, with the ids nearest to it. */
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

/** Removes a wall; the list of walls goes when it empties. */
export function removeWall(s: State, id: string, i: number): OpError[] {
  const walls = s.d.walls ?? [];
  if (!walls.some((x) => x.id === id)) return [unknownWall(s.d, id, i)];
  if (walls.length > 1) s.d.walls = walls.filter((x) => x.id !== id);
  else delete s.d.walls;
  touch(s, id);
  return [];
}

/** Sets each wall `wall --set` names, and makes the ones that do not exist yet. */
export const wallSet: Run<"wall.set"> = (s, op, i) => {
  for (const id of op.ids) {
    const errors = setWall(s, op, id, i);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** What a wall lets through as the operation gives it: none for `-`, or nothing when it gives none. */
function allowGiven(op: OpOf<"wall.set">): string[] | undefined {
  if (op.allow === undefined) return undefined;
  if (op.allow === RESET) return [];
  return listOf(op.allow);
}

/** A list as the operation gives it, or `had` when it gives none. */
function listOr(raw: string | undefined, had: string[] | undefined): string[] | undefined {
  return raw === undefined ? had : listOf(raw);
}

/** Sets the wall `id`: one with new sides is made again, and one with the same sides changes in place. */
function setWall(s: State, op: OpOf<"wall.set">, id: string, i: number): OpError[] {
  const w = s.d.walls?.find((x) => x.id === id);
  const between = listOr(op.between, w?.between);
  const and = listOr(op.and, w?.and);
  if (
    w === undefined ||
    between?.join(",") !== w.between.join(",") ||
    and?.join(",") !== w.and.join(",")
  ) {
    return remakeWall(s, op, { id, w, between, and }, i);
  }
  return firstRefusal([
    () => wallAllow(s, w, allowGiven(op), i),
    () => {
      wallLabel(s, w, op.label);
      return [];
    },
  ]);
}

/** A wall to make again: its id, the wall as it was when there was one, and its new sides. */
interface Remade {
  id: string;
  w: Wall | undefined;
  between: string[] | undefined;
  and: string[] | undefined;
}

/** A wall's sides are its identity: a wall with new sides is made again, with what it let through and its words. */
function remakeWall(s: State, op: OpOf<"wall.set">, r: Remade, i: number): OpError[] {
  const { id, w, between, and } = r;
  if (between === undefined || and === undefined) return missingSides(r, i);
  const was = w === undefined ? undefined : labelOf(s.d, id);
  if (w !== undefined) removeWall(s, id, i);
  const { allow, label } = keptOf(op, w, was);
  const errors = addWall(s, { id, between, and, allow, label }, i);
  if (errors.length > 0) return errors;
  if (w === undefined || label === undefined) return [];
  if (was?.align !== undefined) setLabel(s.d, id, { align: was.align });
  return [];
}

/** What a wall made again keeps of the old one `w`, whose label was `was`, where the operation gives nothing new: what it let through and its words. */
function keptOf(
  op: OpOf<"wall.set">,
  w: Wall | undefined,
  was: Label | undefined,
): { allow: readonly string[]; label: string | undefined } {
  const label = op.label === undefined ? was?.text : orNone(op.label);
  return { allow: allowGiven(op) ?? w?.allow ?? [], label };
}

/** The refusals of a wall made with a side missing, between before and. */
function missingSides(r: Remade, i: number): OpError[] {
  const missing = [
    ...(r.between === undefined ? ["between"] : []),
    ...(r.and === undefined ? ["and"] : []),
  ];
  return missing.map((f) => missingField(f, i));
}

/** What a wall lets through keeps its order, and what comes is added after it. */
function wallAllow(s: State, w: Wall, allow: string[] | undefined, i: number): OpError[] {
  if (allow === undefined) return [];
  const now = w.allow ?? [];
  const come = unique(allow.filter((x) => !now.includes(x)));
  const errors = unknownAmong(come, "allow", wallNames(s.d), i);
  if (errors.length > 0) return errors;
  const through = [...now.filter((x) => allow.includes(x)), ...come];
  if (through.join(",") === now.join(",")) return [];
  if (through.length > 0) w.allow = through;
  else delete w.allow;
  touch(s, w.id);
  return [];
}

/** A wall's words, or none with `-`, which takes their alignment too. */
function wallLabel(s: State, w: Wall, label: string | undefined) {
  if (label === undefined) return;
  if (label === RESET) takeLabel(s.d, w.id);
  else setLabel(s.d, w.id, { text: label });
  touch(s, w.id);
}
