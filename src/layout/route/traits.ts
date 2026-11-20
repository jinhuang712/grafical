import type { PNode } from "../place/across.ts";
import { EPS, type Plan, type Side } from "./types.ts";
import { PORT_EDGE } from "./util.ts";

// What every step asks of a plan ------------------------------------------

/** Does the edge turn straight into the port at its far end? */
export const direct = (pl: Plan) => pl.between.length === 0 && pl.away !== true;

/** Has the agent stated a side of this edge? */
export function stated(pl: Plan): boolean {
  return pl.edge.out !== undefined || pl.edge.in !== undefined;
}

/** Edges with a stated side choose before the others, in their own order. */
export function statedFirst(plans: Plan[]): Plan[] {
  return [...plans.filter(stated), ...plans.filter((pl) => !stated(pl))];
}

/** Is this side the left or the right? */
export const sideways = (s: Side | undefined) => s === "left" || s === "right";

/** A side exit turns once and enters a top or a bottom: only what the agent left open allows it. */
export function mayExit(pl: Plan): boolean {
  const out = pl.edge.out;
  return (out === undefined || sideways(out)) && !sideways(pl.edge.in);
}

/** A side entry leaves a top or a bottom: only what the agent left open allows it. */
export function mayEnter(pl: Plan): boolean {
  const into = pl.edge.in;
  return (into === undefined || sideways(into)) && !sideways(pl.edge.out);
}

/**
 * An edge between neighbouring layers, from the upper node's bottom into the lower node's
 * top through ports of its own, that bends although each port lies within the other
 * node's side: one x would have served both (specs/decisions, "Who chose is punished").
 */
export function needless(pl: Plan): boolean {
  if ((pl.kind !== "down" && pl.kind !== "up") || pl.between.length > 0) return false;
  if (pl.bundle !== undefined || pl.fanIn !== undefined) return false;
  if (pl.turn !== undefined || pl.turnIn !== undefined) return false;
  if (Math.abs(pl.srcPort - pl.dstPort) < EPS) return false;
  const within = (x: number, n: PNode) =>
    x >= n.x + PORT_EDGE - EPS && x <= n.x + n.w - PORT_EDGE + EPS;
  return within(pl.srcPort, pl.v) && within(pl.dstPort, pl.u);
}
