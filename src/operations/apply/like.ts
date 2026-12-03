import type { OpError } from "../../core/errors.ts";
import { type Follower, likeCircle } from "../checks/likes.ts";
import { orNone, type State, touch } from "./shared.ts";

/** The objects of one sort that may follow each other, and the refusal of an id none of them has. */
export interface Sort {
  all: readonly Follower[];
  unknown: (id: string) => OpError;
}

/** One object takes another of its sort as the look it follows, or lets go (specs/decisions, "`like` follows an object's look and nothing else"). */
export function follow(s: State, id: string, raw: string, sort: Sort, i: number): OpError[] {
  const { all, unknown } = sort;
  const target = all.find((x) => x.id === id);
  if (target === undefined) return [{ ...unknown(id), field: "id" }];
  const like = orNone(raw);
  if (like === undefined) delete target.like;
  else {
    if (!all.some((x) => x.id === like)) return [unknown(like)];
    const chain = likeCircle(all, id, like);
    if (chain !== undefined) {
      return [{ code: "like-cycle", index: i, field: "like", found: like, facts: { chain } }];
    }
    target.like = like;
  }
  touch(s, id);
  return [];
}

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
