import type { Diagram } from "../../objects/diagram.ts";
import type { Wall } from "../../objects/wall.ts";
import type { Ctx } from "./context.ts";
import { aligns, keptStart } from "./shared.ts";

/** Whether a wall stands as it did: between and against the same objects, letting the same ones through, with the same label. */
export function sameWall(x: Wall, y: Wall | undefined): boolean {
  const list = (ids: readonly string[] | undefined) => (ids ?? []).join(",");
  return (
    y !== undefined &&
    list(x.between) === list(y.between) &&
    list(x.and) === list(y.and) &&
    list(x.allow) === list(y.allow) &&
    x.label === y.label
  );
}
/** Removes every wall that does not keep its entry. */
export function wallsGo(cx: Ctx): void {
  const { b, ops, keptWalls } = cx;
  for (const w of b.walls ?? [])
    if (!keptWalls.has(w.id)) ops.push({ op: "wall.remove", ids: [w.id] });
}

/** Makes the walls that come, once all they name exists, and says how each wall's label lines up where that changed. */
export function wallsCome(cx: Ctx): void {
  const { b, a, ops, keptWalls } = cx;
  for (const w of a.walls ?? []) {
    if (keptWalls.has(w.id)) continue;
    ops.push({
      op: "wall.set",
      ids: [w.id],
      between: w.between.join(","),
      and: w.and.join(","),
      ...(w.allow === undefined || w.allow.length === 0 ? {} : { allow: w.allow.join(",") }),
      ...(w.label === undefined ? {} : { label: w.label }),
    });
  }
  aligns(ops, b.walls ?? [], a.walls ?? []);
}

/**
 * The walls that keep their entry (specs/decisions, "Walls as space"): one that changes goes first and comes back
 * last, once all it names exists, and so does one that names something `removed` and added again, which would forget it.
 */
export function keptWallsOf(b: Diagram, a: Diagram, removed: ReadonlySet<string>): Set<string> {
  const aWalls = new Map((a.walls ?? []).map((w) => [w.id, w]));
  const steady = (w: Wall) =>
    sameWall(w, aWalls.get(w.id)) &&
    ![...w.between, ...w.and, ...(w.allow ?? [])].some((id) => removed.has(id));
  return keptStart(
    (b.walls ?? []).filter(steady).map((w) => w.id),
    (a.walls ?? []).map((w) => w.id),
  );
}
