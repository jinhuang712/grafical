import { TYPE_ATTRIBUTES } from "../../objects/classes/type.ts";
import type { Ctx } from "./context.ts";

/**
 * Makes the new types and says again every attribute of those that changed, with a reset for each it no longer holds,
 * before anything marks them.
 */
export function typesSet(cx: Ctx): void {
  const { b, a, ops } = cx;
  // Types and styles come before what marks them.
  const wasType = new Map((b.types ?? []).map((x) => [x.id, x]));
  for (const x of a.types ?? []) {
    const was = wasType.get(x.id);
    if (was !== undefined && TYPE_ATTRIBUTES.same(was, x)) continue;
    ops.push({ op: "type.set", ids: [x.id], ...TYPE_ATTRIBUTES.again(was, x) });
  }
}

/** Removes the types that went, once nothing is of them. */
export function typesGo(cx: Ctx): void {
  const { b, a, ops } = cx;
  const keptTypes = new Set((a.types ?? []).map((x) => x.id));
  for (const x of b.types ?? [])
    if (!keptTypes.has(x.id)) ops.push({ op: "type.remove", ids: [x.id] });
}
