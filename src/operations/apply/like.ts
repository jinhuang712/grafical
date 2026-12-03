import type { OpError } from "../../core/errors.ts";
import { type Follower, likeCircle } from "../checks/likes.ts";

/**
 * The refusal of the look an object follows when following it closes a circle among the objects of its sort `all`
 * (specs/decisions, "`like` follows an object's look and nothing else"). Whether it names an object is its table's.
 */
export function likeCycle(all: readonly Follower[], o: Follower, i: number): OpError[] {
  if (o.like === undefined) return [];
  const chain = likeCircle(all, o.id, o.like);
  if (chain === undefined) return [];
  return [{ code: "like-cycle", index: i, field: "like", found: o.like, facts: { chain } }];
}
