// The looks objects follow (specs/decisions, "`like` follows an object's look and nothing else"), checked over the
// whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { LIKE_SORTS, likeCircle } from "../../objects/like.ts";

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
