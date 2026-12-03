import { EDGE_ATTRIBUTES } from "../../objects/edges/edge.ts";
import { RESET } from "../../objects/file/words.ts";
import { NODE_ATTRIBUTES } from "../../objects/nodes/node.ts";
import { everyNode } from "../../objects/places.ts";
import { GROUP_ATTRIBUTES } from "../../objects/regions/group.ts";
import { LANE_ATTRIBUTES } from "../../objects/regions/lane.ts";
import type { Ctx } from "./context.ts";
import { type Noun, type Stepped, said } from "./shared.ts";

/** Says who follows whose look where that changed, letting go before taking on (step 10). */
export function likesSay(cx: Ctx): void {
  const { b, a, ops } = cx;
  // 10. Who follows whose look, then the types and styles that went.
  const follows = <T extends { id: string }>(
    [noun, t]: [Noun, Stepped<NoInfer<T>>],
    was: readonly T[],
    now: readonly T[],
  ) => {
    // Letting go comes first, so no step passes through a circle.
    const moved = now.flatMap((x) => {
      const old = was.find((y) => y.id === x.id);
      return Object.keys(t.changes(old, x, "likes")).length > 0 ? [{ x, old }] : [];
    });
    for (const { x, old } of moved) {
      const held = old === undefined ? {} : t.changes(undefined, old, "likes");
      const go = Object.fromEntries(Object.keys(held).map((f) => [f, RESET]));
      if (Object.keys(go).length > 0) ops.push(said(noun, x.id, go));
    }
    for (const { x } of moved) {
      const take = t.changes(undefined, x, "likes");
      if (Object.keys(take).length > 0) ops.push(said(noun, x.id, take));
    }
  };
  follows(["node", NODE_ATTRIBUTES], everyNode(b), everyNode(a));
  follows(["edge", EDGE_ATTRIBUTES], b.edges, a.edges);
  follows(["group", GROUP_ATTRIBUTES], b.groups ?? [], a.groups ?? []);
  follows(["lane", LANE_ATTRIBUTES], b.lanes ?? [], a.lanes ?? []);
}
