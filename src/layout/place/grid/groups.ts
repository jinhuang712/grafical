import type { Facts } from "../../../core/errors.ts";
import type { Diagram } from "../../../model/objects/diagram.ts";

import { type GridNodes, groupsAround, idOf, inGroup, rowOf } from "./nodes.ts";
import { groupConflict, groupSplitProblem } from "./problems.ts";
import type { Classes } from "./state.ts";
import type { GroupProblem } from "./types.ts";

/** A constraint between two nodes that one group added. */
type Pair = [number, number];

/** What boxing the groups reads, and the groups boxed so far. */
interface Boxing {
  d: Diagram;
  chains: Map<string, string[]>;
  nodes: GridNodes;
  state: Classes;
  /** Each group's members, its inner groups' nodes too. */
  members: Map<string, number[]>;
  /** The groups whose constraints hold, in the order they were added. */
  added: string[];
}

/** One group being boxed: its members, the layers they span, and the constraints added for it. */
interface Box {
  g: string;
  ms: number[];
  span: [number, number];
  mine: Pair[];
}

/** The groups, outer ones first, then in the order the diagram states them. */
function groupOrder(d: Diagram, chains: Map<string, string[]>): string[] {
  const depth = (g: string) => groupsAround(chains, g).length;
  return (d.groups ?? [])
    .map((g) => g.id)
    .map((g, k) => ({ g, k }))
    .sort((a, b) => depth(a.g) - depth(b.g) || a.k - b.k)
    .map((x) => x.g);
}

/** Each group's members, in node order. */
function groupMembers(nodes: GridNodes, groups: string[]): Map<string, number[]> {
  const members = new Map<string, number[]>();
  nodes.chainOf.forEach((chain, i) => {
    for (const g of chain) {
      if (!groups.includes(g)) continue;
      const list = members.get(g) ?? [];
      list.push(i);
      members.set(g, list);
    }
  });
  return members;
}

/** The places in a layer of group g's members. */
const placesIn = (nodes: GridNodes, list: number[], g: string): number[] =>
  list.map((i, k) => (inGroup(nodes, i, g) ? k : -1)).filter((k) => k >= 0);

/**
 * Where a layer with no member of a group, inside the group's span, splits around the
 * node: the first `split` nodes go left of it, the rest right. Each node leans toward the
 * side of the group where the nodes it connects to sit, in layers that hold members; a
 * split no constraint forbids that agrees with most leanings wins, and with none,
 * every node goes right. Undefined when no split can hold.
 */
function gapSplit(w: Boxing, box: Box, list: number[]): number | undefined {
  const lean = list.map((i) =>
    (w.nodes.links[i] ?? []).reduce((s, j) => s + sideOf(w.nodes, box.g, j), 0),
  );
  let best: number | undefined;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let split = 0; split <= list.length; split++) {
    if (!splitHolds(w.state, box.ms, list, split)) continue;
    const score = lean.reduce((s, v, k) => s + (k < split ? -v : v), 0);
    if (score > bestScore) {
      bestScore = score;
      best = split;
    }
  }
  return best;
}

/** The side of group g that node j sits on in its layer: -1 left, 1 right, 0 inside or with no member there. */
function sideOf(nodes: GridNodes, g: string, j: number): number {
  const r = nodes.rows[rowOf(nodes, j)] ?? [];
  const k = r.indexOf(j);
  const at = placesIn(nodes, r, g);
  if (at.length === 0 || inGroup(nodes, j, g)) return 0;
  if (k < (at[0] as number)) return -1;
  return k > (at[at.length - 1] as number) ? 1 : 0;
}

/** Whether the first split nodes of a layer can lie left of every member, and the rest right. */
function splitHolds(s: Classes, members: number[], list: number[], split: number): boolean {
  return list.every((i, k) =>
    members.every((m) =>
      k < split ? !s.reaches(s.classOf(m), s.classOf(i)) : !s.reaches(s.classOf(i), s.classOf(m)),
    ),
  );
}

/**
 * A layer inside the group's span with no member (specs/decisions, "Layers unseen, groups as systems"): the box
 * spans it, so each of its nodes sits wholly left or right of the box, the layer keeping its order.
 */
function boxGap(w: Boxing, box: Box, r: number, list: number[]): GroupProblem | undefined {
  const layer = w.d.layers[r]?.id ?? "";
  const split = gapSplit(w, box, list);
  if (split === undefined) {
    return groupConflict(w.d, box.g, box.span, { layer, nodes: list.map((i) => idOf(w.nodes, i)) });
  }
  for (const [k, i] of list.entries()) {
    for (const m of box.ms) {
      if (k < split ? w.state.before(i, m, box.mine) : w.state.before(m, i, box.mine)) continue;
      return groupConflict(w.d, box.g, box.span, { layer, node: idOf(w.nodes, i) });
    }
  }
  return undefined;
}

/** The nodes left and right of the group's block in a layer come before and after every member. */
function fenceBlock(
  w: Boxing,
  box: Box,
  r: number,
  ends: (number | undefined)[],
): GroupProblem | undefined {
  const [left, right] = ends;
  const at = (i: number): Facts => ({ layer: w.d.layers[r]?.id ?? "", node: idOf(w.nodes, i) });
  for (const m of box.ms) {
    if (left !== undefined && !w.state.before(left, m, box.mine)) {
      return groupConflict(w.d, box.g, box.span, at(left));
    }
    if (right !== undefined && !w.state.before(m, right, box.mine)) {
      return groupConflict(w.d, box.g, box.span, at(right));
    }
  }
  return undefined;
}

/** Keeps the group's members one block in layer r, or names what stands in the way. */
function boxLayer(w: Boxing, box: Box, r: number): GroupProblem | undefined {
  const list = w.nodes.rows[r] ?? [];
  const at = placesIn(w.nodes, list, box.g);
  if (at.length === 0) return boxGap(w, box, r, list);
  const first = at[0] as number;
  const last = at[at.length - 1] as number;
  const stranger = list.slice(first, last + 1).find((i) => !inGroup(w.nodes, i, box.g));
  if (stranger !== undefined) {
    return groupSplitProblem(w.d, w.chains, w.nodes, {
      g: box.g,
      list,
      node: stranger,
      first,
      last,
    });
  }
  return fenceBlock(w, box, r, [list[first - 1], list[last + 1]]);
}

/** Which side of group other the group lies on, in the first layer that holds both: -1 left, 1 right, 0 none. */
function sideOfGroup(nodes: GridNodes, g: string, other: string): number {
  for (const list of nodes.rows) {
    const a = list.findIndex((i) => inGroup(nodes, i, g));
    const b = list.findIndex((i) => inGroup(nodes, i, other));
    if (a >= 0 && b >= 0) return a < b ? -1 : 1;
  }
  return 0;
}

/** Whether one of the two groups sits inside the other. */
const nested = (chains: Map<string, string[]>, a: string, b: string) =>
  groupsAround(chains, a).includes(b) || groupsAround(chains, b).includes(a);

/** Groups that share a layer, neither inside the other, keep the side they have in it. */
function keepSides(w: Boxing, box: Box): GroupProblem | undefined {
  for (const other of w.added) {
    if (nested(w.chains, box.g, other)) continue;
    const side = sideOfGroup(w.nodes, box.g, other);
    if (side === 0) continue;
    for (const m of box.ms) {
      for (const o of w.members.get(other) ?? []) {
        const ok = side < 0 ? w.state.before(m, o, box.mine) : w.state.before(o, m, box.mine);
        if (!ok) return groupConflict(w.d, box.g, box.span, { beside: other });
      }
    }
  }
  return undefined;
}

/** Adds group g's constraints, or takes them all back and names the first that cannot hold. */
function boxGroup(w: Boxing, g: string): GroupProblem | undefined {
  const ms = w.members.get(g) ?? [];
  if (ms.length === 0) return undefined;
  const rs = ms.map((i) => rowOf(w.nodes, i));
  const box: Box = { g, ms, span: [Math.min(...rs), Math.max(...rs)], mine: [] };
  let failed: GroupProblem | undefined;
  for (let r = box.span[0]; r <= box.span[1] && failed === undefined; r++)
    failed = boxLayer(w, box, r);
  failed ??= keepSides(w, box);
  if (failed !== undefined) {
    w.state.drop(box.mine);
    return failed;
  }
  w.added.push(g);
  return undefined;
}

/**
 * Group constraints: in each layer of a group's layers, its members are one block,
 * the nodes left of the block come before every member, and the nodes right of it
 * after every member. A group's members are its inner groups' nodes too, and the
 * outer groups come first (specs/decisions, "Every layered diagram type"). Groups that share layers, neither inside the other,
 * keep their side of each other. A group whose constraints cannot hold with the
 * ones before it is reported, and its constraints are left out.
 */
export function groupConstraints(
  d: Diagram,
  chains: Map<string, string[]>,
  nodes: GridNodes,
  state: Classes,
): GroupProblem[] {
  const groups = groupOrder(d, chains);
  const w: Boxing = { d, chains, nodes, state, members: groupMembers(nodes, groups), added: [] };
  const problems: GroupProblem[] = [];
  for (const g of groups) {
    const failed = boxGroup(w, g);
    if (failed !== undefined) problems.push(failed);
  }
  return problems;
}
