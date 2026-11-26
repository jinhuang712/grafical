// The looks objects follow (specs/decisions, "`like` follows an object's look and nothing else"), checked over the
// whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { everyNode } from "../../objects/members.ts";

export interface Follower {
  id: string;
  like?: string;
}

/** The sorts whose objects may follow a look, each with the code that refuses a name it does not hold. */
export const LIKE_SORTS = [
  { code: "unknown-node", all: (d: Diagram): readonly Follower[] => everyNode(d) },
  { code: "unknown-edge", all: (d: Diagram): readonly Follower[] => d.edges },
  { code: "unknown-group", all: (d: Diagram): readonly Follower[] => d.groups ?? [] },
  { code: "unknown-lane", all: (d: Diagram): readonly Follower[] => d.lanes ?? [] },
] as const;

/** The circle that `id` following `like` would close, or undefined when it closes none. */
export function likeCircle(
  all: readonly Follower[],
  id: string,
  like: string,
): string[] | undefined {
  const chain = [id];
  for (let at: string | undefined = like; at !== undefined; ) {
    chain.push(at);
    if (at === id) return chain;
    const here: string = at;
    if (chain.indexOf(here) < chain.length - 1) return undefined;
    at = all.find((x) => x.id === here)?.like;
  }
  return undefined;
}

/** What a file's `like` attributes break: a name nothing holds, or a circle. */
export function likeProblems(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  for (const { code, all } of LIKE_SORTS) {
    const list = all(d);
    for (const o of list) {
      if (o.like === undefined) continue;
      if (!list.some((x) => x.id === o.like)) {
        errors.push({ code, index, field: "like", found: o.like, facts: {} });
        continue;
      }
      const chain = likeCircle(list, o.id, o.like);
      if (chain !== undefined) {
        errors.push({ code: "like-cycle", index, field: "like", found: o.id, facts: { chain } });
      }
    }
  }
  return errors;
}
