import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { RESET } from "../../objects/file/words.ts";
import { labelOf, setLabel, takeLabel } from "../../objects/labels.ts";
import { among } from "../../objects/members.ts";
import { WALL_ATTRIBUTES, type Wall } from "../../objects/regions/wall.ts";
import type { Label } from "../../objects/texts/label.ts";
import type { OpOf } from "../ops.ts";
import { dupError, missingField, orNone, type Run, type State, touch } from "./shared.ts";

// --- Walls (specs/decisions, "Walls as space") ---
// What the wall's attributes do alike comes from its table: their setting, their taking back and the refusal of ids
// that do not exist. A wall with new sides is made again, since its sides are its identity, and its label lies with
// the labels. Whether the sides lie above or beside each other, and which edges cross, is checked once the operation
// is applied.

/** A wall's attributes as an operation makes it with. */
type Given = ReturnType<typeof WALL_ATTRIBUTES.kept>;

/** Adds a wall between two sides of nodes and groups with its words, or returns why it cannot be added. */
function addWall(s: State, id: string, w: Given, label: string | undefined, i: number): OpError[] {
  const d = s.d;
  const dup = dupError(d, id, i);
  if (dup) return [dup];
  const errors = WALL_ATTRIBUTES.unknown(w, among(d), i);
  if (errors.length > 0) return errors;
  d.walls = [...(d.walls ?? []), { id, ...WALL_ATTRIBUTES.made(w) }];
  if (label !== undefined) setLabel(d, id, { text: label });
  touch(s, id);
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

/** Sets the wall `id`: one with new sides is made again, and one with the same sides changes in place. */
function setWall(s: State, op: OpOf<"wall.set">, id: string, i: number): OpError[] {
  const w = s.d.walls?.find((x) => x.id === id);
  const given = WALL_ATTRIBUTES.given(op);
  const kept = WALL_ATTRIBUTES.kept(given, w);
  if (
    w === undefined ||
    kept.between?.join(",") !== w.between.join(",") ||
    kept.and?.join(",") !== w.and.join(",")
  ) {
    return remakeWall(s, op, { id, w, kept }, i);
  }
  const { errors, changed } = WALL_ATTRIBUTES.set(w, given, among(s.d), i);
  if (errors.length > 0) return errors;
  if (changed) touch(s, id);
  wallLabel(s, w, op.label);
  return [];
}

/** A wall to make again: its id, the wall as it was when there was one, and its attributes with the new sides. */
interface Remade {
  id: string;
  w: Wall | undefined;
  kept: Given;
}

/** A wall's sides are its identity: a wall with new sides is made again, with what it let through and its words. */
function remakeWall(s: State, op: OpOf<"wall.set">, r: Remade, i: number): OpError[] {
  const { id, w, kept } = r;
  const missing = WALL_ATTRIBUTES.missing(kept);
  if (missing.length > 0) return missing.map((f) => missingField(f, i));
  const was = w === undefined ? undefined : labelOf(s.d, id);
  if (w !== undefined) removeWall(s, id, i);
  const label = op.label === undefined ? was?.text : orNone(op.label);
  const errors = addWall(s, id, kept, label, i);
  if (errors.length === 0) keepAlign(s, id, label, was);
  return errors;
}

/** A wall made again keeps how its words lined up, where it keeps words. */
function keepAlign(s: State, id: string, label: string | undefined, was: Label | undefined) {
  if (label !== undefined && was?.align !== undefined) setLabel(s.d, id, { align: was.align });
}

/** A wall's words, or none with `-`, which takes their alignment too. */
function wallLabel(s: State, w: Wall, label: string | undefined) {
  if (label === undefined) return;
  if (label === RESET) takeLabel(s.d, w.id);
  else setLabel(s.d, w.id, { text: label });
  touch(s, w.id);
}
