import { RESET } from "../../objects/file/words.ts";
import { everyNode } from "../../objects/members.ts";
import type { Ctx } from "./context.ts";
import { type Noun, said } from "./shared.ts";

/** Says who follows whose look where that changed, letting go before taking on (step 10). */
export function likesSay(cx: Ctx): void {
  const { b, a, ops } = cx;
  // 10. Who follows whose look, then the types and styles that went.
  const follows = <T extends { id: string; like?: string }>(
    noun: Noun,
    was: readonly T[],
    now: readonly T[],
  ) => {
    // Letting go comes first, so no step passes through a circle.
    const moved = now.filter((x) => was.find((y) => y.id === x.id)?.like !== x.like);
    for (const x of moved) {
      if (was.find((y) => y.id === x.id)?.like !== undefined)
        ops.push(said(noun, x.id, { like: RESET }));
    }
    for (const x of moved) if (x.like !== undefined) ops.push(said(noun, x.id, { like: x.like }));
  };
  follows("node", everyNode(b), everyNode(a));
  follows("edge", b.edges, a.edges);
  follows("group", b.groups ?? [], a.groups ?? []);
  follows("lane", b.lanes ?? [], a.lanes ?? []);
}
