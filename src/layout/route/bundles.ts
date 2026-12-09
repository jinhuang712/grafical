// Which edges share a port: the fan-outs that leave one node side as a bundle and the fan-ins that arrive
// through one port (specs/routing.md).

import { portInset } from "../../shapes/index.ts";
import { lineOf } from "../../theme/paint.ts";
import { ROUTE } from "../base/sizes.ts";
import type { PNode } from "../place/across.ts";
import type { Plan, RouteExtra, Side } from "./types.ts";
import { cmp } from "./util.ts";

/** How many ports a node's top or bottom side holds at the port pitch. */
function portsOn(n: PNode): number {
  return Math.floor((n.w - 2 * portInset(n.w)) / ROUTE.portPitch) + 1;
}

/** How many edges meet each node side, by `${node}:${side}`. */
function loadOf(plans: Plan[]): Map<string, number> {
  const load = new Map<string, number>();
  for (const pl of plans) {
    if (pl.kind === "neighbour") continue;
    for (const k of [`${pl.u.id}:${pl.srcSide}`, `${pl.v.id}:${pl.dstSide}`]) {
      load.set(k, (load.get(k) ?? 0) + 1);
    }
  }
  return load;
}

/** The edges that may share a port, grouped by `key`, in key order: groups of ROUTE.bundleMin or more. */
function groupsOf(
  plans: Plan[],
  alone: Set<string>,
  key: (pl: Plan) => string,
  skip: (pl: Plan) => boolean,
): { id: string; members: Plan[]; port: number }[] {
  const groups = new Map<string, Plan[]>();
  for (const pl of plans) {
    if (pl.kind === "neighbour" || pl.label !== undefined || pl.u === pl.v || skip(pl)) continue;
    if (alone.has(pl.edge.id)) continue;
    const k = key(pl);
    const list = groups.get(k);
    if (list === undefined) groups.set(k, [pl]);
    else list.push(pl);
  }
  return [...groups.keys()]
    .sort(cmp)
    .map((k) => ({ id: k, members: groups.get(k) ?? [], port: 0 }))
    .filter((b) => b.members.length >= ROUTE.bundleMin);
}

/**
 * Every edge meets its node side at a port of its own (DECISIONS.md, "Edges meet any side"), with two exceptions.
 * Unlabelled edges of one line that leave one side leave as a bundle, one port
 * and one trunk that splits near their targets: three or more of them from any
 * side (DECISIONS.md, "Fan-outs of three bundle"), two or more from a side with more edges than slots. Of the rest, a
 * fan-in of unlabelled edges of one line into such a crowded side arrives through
 * one port.
 */
export function assignBundles(
  plans: Plan[],
  alone: Set<string>,
  { paint, types }: Pick<RouteExtra, "paint" | "types">,
): void {
  const load = loadOf(plans);
  const roomy = (n: PNode, side: Side) => (load.get(`${n.id}:${side}`) ?? 0) <= portsOn(n);
  // A two-way edge has an arrowhead at its start, so it never shares a trunk from there, and
  // a main-path edge shares one only with main-path edges, which are as thick (DECISIONS.md, "Edges meet any side").
  // Edges of one weight share a trunk (DECISIONS.md, "Edge weights").
  const look = (pl: Plan) => `${lineOf(paint, types, pl.edge.type)}:${pl.edge.weight ?? ""}`;
  const fanOuts = groupsOf(
    plans,
    alone,
    (pl) => `${pl.u.id}:${pl.srcSide}:${look(pl)}`,
    (pl) => pl.edge.both === true,
  );
  for (const bundle of fanOuts) {
    const first = bundle.members[0] as Plan;
    if (bundle.members.length < ROUTE.fanOut && roomy(first.u, first.srcSide)) continue;
    for (const pl of bundle.members) pl.bundle = bundle;
  }
  // The fan-ins are gathered once the fan-outs are known: a member of a fan-out joins none.
  const fanIns = groupsOf(
    plans,
    alone,
    (pl) => `in ${pl.v.id}:${pl.dstSide}:${look(pl)}`,
    (pl) => pl.bundle !== undefined || roomy(pl.v, pl.dstSide),
  );
  for (const fan of fanIns) {
    for (const pl of fan.members) pl.fanIn = fan;
  }
}
