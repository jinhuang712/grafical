import type { Ctx } from "./context.ts";
import { fields, resets } from "./shared.ts";

const TYPE_FIELDS = ["base", "shape", "fill", "border", "borderWidth", "color"];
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

export function typesGo(cx: Ctx): void {
  const { b, a, ops } = cx;
  const keptTypes = new Set((a.types ?? []).map((x) => x.id));
  for (const x of b.types ?? [])
    if (!keptTypes.has(x.id)) ops.push({ op: "type.remove", ids: [x.id] });
}
