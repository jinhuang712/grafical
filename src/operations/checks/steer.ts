// What edges state to steer them (specs/decisions, "An edge is steered by facts and never by coordinates"), checked
// over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { EDGE_ATTRIBUTES, type Edge } from "../../objects/edges/edge.ts";
import { among, passable } from "../../objects/members.ts";

/** Two edges that may share a trunk: they share a start or an end. */
function shareEnd(a: Edge, b: Edge): boolean {
  return a.from === b.from || a.to === b.to;
}

/** The trunks an edge runs along, itself first, and whether they close a circle. */
function trunkChain(d: Diagram, e: Edge): { chain: string[]; circle: boolean } {
  const chain = [e.id];
  for (let at = e.with; at !== undefined; ) {
    if (chain.includes(at)) return { chain: [...chain, at], circle: true };
    chain.push(at);
    const here: string = at;
    at = d.edges.find((x) => x.id === here)?.with;
  }
  return { chain, circle: false };
}

/** What a diagram's steering breaks: a name nothing holds, a circle, or a trunk that shares no end. */
export function steerProblems(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  for (const e of d.edges) {
    if (e.via !== undefined && !passable(d, e.via.object)) {
      errors.push({ code: "unknown-node", index, field: "via", found: e.via.object, facts: {} });
    }
    if (e.with === undefined) continue;
    const other = d.edges.find((x) => x.id === e.with);
    if (other === undefined) {
      errors.push(...EDGE_ATTRIBUTES.unknown({ with: e.with }, among(d), index));
    } else if (!shareEnd(e, other) || trunkChain(d, e).circle) {
      const { chain } = trunkChain(d, e);
      errors.push({ code: "no-trunk", index, field: "with", found: e.id, facts: { chain } });
    }
  }
  return errors;
}
