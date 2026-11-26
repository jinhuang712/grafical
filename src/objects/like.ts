// An object may follow another object's look (specs/decisions, "`like` follows an object's look and nothing else").

import type { Diagram } from "./diagram.ts";

/** Each edge with the weight it follows, where it states none of its own. */
export function withFollowedWeights(d: Diagram): Diagram {
  if (!d.edges.some((e) => e.like !== undefined && e.weight === undefined)) return d;
  const byId = new Map(d.edges.map((e) => [e.id, e]));
  const weightOf = (start: (typeof d.edges)[number]) => {
    const seen = new Set<string>();
    let at: (typeof d.edges)[number] | undefined = start;
    while (at !== undefined && !seen.has(at.id)) {
      if (at.weight !== undefined) return at.weight;
      seen.add(at.id);
      at = at.like === undefined ? undefined : byId.get(at.like);
    }
    return undefined;
  };
  return {
    ...d,
    edges: d.edges.map((e) => {
      const weight = weightOf(e);
      return weight === undefined ? e : { ...e, weight };
    }),
  };
}
