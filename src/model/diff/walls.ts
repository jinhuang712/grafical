import type { Wall } from "../objects/wall.ts";
import type { Ctx } from "./context.ts";
import { aligns } from "./shared.ts";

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
export function wallsGo(cx: Ctx): void {
  const { b, ops, keptWalls } = cx;
  for (const w of b.walls ?? [])
    if (!keptWalls.has(w.id)) ops.push({ op: "wall.remove", ids: [w.id] });
}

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
