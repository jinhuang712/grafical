import type { Ctx } from "./context.ts";
import { fields, resets } from "./shared.ts";

const TYPE_FIELDS = ["base", "shape", "fill", "border", "borderWidth", "color"];
/** Makes the new types and resets or sets what changed of those that stay, before anything marks them. */
export function typesSet(cx: Ctx): void {
  const { b, a, ops } = cx;
  // Types and styles come before what marks them.
  const wasType = new Map((b.types ?? []).map((x) => [x.id, x]));
  for (const x of a.types ?? []) {
    const was = wasType.get(x.id);
    if (JSON.stringify(was) === JSON.stringify(x)) continue;
    const said = resets(was === undefined ? undefined : fields(was), fields(x), TYPE_FIELDS);
    ops.push({ op: "type.set", ids: [x.id], ...said });
  }
}

/** Removes the types that went, once nothing is of them. */
export function typesGo(cx: Ctx): void {
  const { b, a, ops } = cx;
  const keptTypes = new Set((a.types ?? []).map((x) => x.id));
  for (const x of b.types ?? [])
    if (!keptTypes.has(x.id)) ops.push({ op: "type.remove", ids: [x.id] });
}
