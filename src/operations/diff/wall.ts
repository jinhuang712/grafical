import type { Diagram } from "../../objects/diagram.ts";
import { labelOf } from "../../objects/labels.ts";
import { WALL_ATTRIBUTES, type Wall } from "../../objects/regions/wall.ts";
import type { Ctx } from "./context.ts";
import { keptStart, labelAligns } from "./shared.ts";

/**
 * Whether a wall stands as it did: between and against the same objects, letting the same ones through, with the same
 * label. `x` is a wall of `b`, and `y` the wall of `a` with its id.
 */
export function sameWall(b: Diagram, x: Wall, a: Diagram, y: Wall | undefined): boolean {
  return (
    y !== undefined &&
    WALL_ATTRIBUTES.same(x, y) &&
    labelOf(b, x.id)?.text === labelOf(a, y.id)?.text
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
    const text = labelOf(a, w.id)?.text;
    ops.push({
      op: "wall.set",
      ids: [w.id],
      ...WALL_ATTRIBUTES.flags(w),
      ...(text === undefined ? {} : { label: text }),
    });
  }
  labelAligns(ops, b, a, (d) => d.walls);
}

/**
 * The walls that keep their entry (specs/decisions, "Walls as space"): one that changes goes first and comes back
 * last, once all it names exists, and so does one that names something `removed` and added again, which would forget it.
 */
export function keptWallsOf(b: Diagram, a: Diagram, removed: ReadonlySet<string>): Set<string> {
  const aWalls = new Map((a.walls ?? []).map((w) => [w.id, w]));
  const steady = (w: Wall) =>
    sameWall(b, w, a, aWalls.get(w.id)) && !WALL_ATTRIBUTES.ids(w).some((id) => removed.has(id));
  return keptStart(
    (b.walls ?? []).filter(steady).map((w) => w.id),
    (a.walls ?? []).map((w) => w.id),
  );
}
