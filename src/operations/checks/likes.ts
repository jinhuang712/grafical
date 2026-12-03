// The looks objects follow (specs/decisions, "`like` follows an object's look and nothing else"), checked over the
// whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { EDGE_ATTRIBUTES } from "../../objects/edges/edge.ts";
import { among } from "../../objects/members.ts";
import { NODE_ATTRIBUTES } from "../../objects/nodes/node.ts";
import { everyNode } from "../../objects/places.ts";
import { GROUP_ATTRIBUTES } from "../../objects/regions/group.ts";
import { LANE_ATTRIBUTES } from "../../objects/regions/lane.ts";

export interface Follower {
  id: string;
  like?: string;
}

/** The refusals of a look to follow that names no object of its sort, from the sort's table, at operation `i`. */
type Unknown = (d: Diagram, like: string, i: number) => OpError[];

/** The sorts whose objects may follow a look, each with the refusal of a name it does not hold. */
export const LIKE_SORTS: readonly { all: (d: Diagram) => readonly Follower[]; unknown: Unknown }[] =
  [
    {
      all: (d) => everyNode(d),
      unknown: (d, like, i) => NODE_ATTRIBUTES.unknown({ like }, among(d), i),
    },
    {
      all: (d) => d.edges,
      unknown: (d, like, i) => EDGE_ATTRIBUTES.unknown({ like }, among(d), i),
    },
    {
      all: (d) => d.groups ?? [],
      unknown: (d, like, i) => GROUP_ATTRIBUTES.unknown({ like }, among(d), i),
    },
    {
      all: (d) => d.lanes ?? [],
      unknown: (d, like, i) => LANE_ATTRIBUTES.unknown({ like }, among(d), i),
    },
  ];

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
  for (const { all, unknown } of LIKE_SORTS) {
    const list = all(d);
    for (const o of list) {
      if (o.like === undefined) continue;
      const named = unknown(d, o.like, index);
      if (named.length > 0) {
        errors.push(...named);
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
