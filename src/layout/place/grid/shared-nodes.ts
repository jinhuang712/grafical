// A node outside every group that two or more groups use is where they meet, like the
// shared store between a write side and a read side. It is not lined up under either,
// and balance puts it between them.

import { type GridNodes, outerOf } from "./nodes.ts";
import { cmp } from "./shared.ts";
import type { Classes } from "./state.ts";

/** The outer groups of the nodes node i connects to, each once, in the order met. */
const linkedGroups = (nodes: GridNodes, i: number): (string | undefined)[] => [
  ...new Set((nodes.links[i] ?? []).map((j) => outerOf(nodes, j))),
];

/** Marks each node outside every group that two or more groups use. */
export function findShared(nodes: GridNodes): Uint8Array {
  const shared = new Uint8Array(nodes.ids.length);
  for (let i = 0; i < shared.length; i++) {
    if (outerOf(nodes, i) !== undefined) continue;
    const gs = linkedGroups(nodes, i).filter((g) => g !== undefined);
    if (gs.length >= 2) shared[i] = 1;
  }
  return shared;
}

/** Each outermost group's members. */
function outerMembers(nodes: GridNodes): Map<string, number[]> {
  const membersOf = new Map<string, number[]>();
  for (let i = 0; i < nodes.ids.length; i++) {
    const g = outerOf(nodes, i);
    if (g === undefined) continue;
    const list = membersOf.get(g) ?? [];
    list.push(i);
    membersOf.set(g, list);
  }
  return membersOf;
}

/**
 * Puts shared node i right of every member of the first group and left of every member
 * of the last. Its constraints are taken back if one would make a cycle.
 */
function fence(s: Classes, membersOf: Map<string, number[]>, i: number, gs: string[]): void {
  const mine: [number, number][] = [];
  const ok =
    (membersOf.get(gs[0] as string) ?? []).every((m) => s.before(m, i, mine)) &&
    (membersOf.get(gs[gs.length - 1] as string) ?? []).every((m) => s.before(i, m, mine));
  if (!ok) s.drop(mine);
}

/**
 * Each shared node takes a column of its own between the leftmost and the rightmost group it
 * joins: right of every member of the one, left of every member of the other. Sides come
 * from the order so far; constraints that would make a cycle are dropped.
 */
export function placeShared(nodes: GridNodes, s: Classes, shared: Uint8Array): void {
  const packed = s.pack().col;
  const membersOf = outerMembers(nodes);
  const mean = (g: string) => {
    const ms = membersOf.get(g) ?? [];
    return ms.reduce((t, m) => t + s.nodeCol(packed, m), 0) / Math.max(1, ms.length);
  };
  for (let i = 0; i < s.n; i++) {
    if (shared[i] === 0) continue;
    const gs = linkedGroups(nodes, i)
      .filter((g): g is string => g !== undefined)
      .sort((a, b) => mean(a) - mean(b) || cmp(a, b));
    fence(s, membersOf, i, gs);
  }
}
