// Step 2a, nodes placed by steps (specs/decisions, "Steps from another node"): each joins the class of the node it
// steps from, its steps across right of it, the node stepped from first. The join must hold.

import type { Diagram } from "../../../model/objects/diagram.ts";
import type { GridNodes, StepFact } from "./nodes.ts";
import { stepProblem } from "./problems.ts";
import { cellKey } from "./shared.ts";
import type { Classes } from "./state.ts";
import type { StepProblem } from "./types.ts";

/** The steps in the order they join: a node stepped from before the nodes that step from it. */
function stepOrder(steps: StepFact[]): StepFact[] {
  const left = new Set(steps.map((x) => x.s));
  const order: StepFact[] = [];
  for (let grew = true; grew; ) {
    grew = false;
    for (const x of steps) {
      if (!left.has(x.s) || left.has(x.a)) continue;
      order.push(x);
      left.delete(x.s);
      grew = true;
    }
  }
  return order;
}

/** The neighbour of node s in its layer on the side it steps to, or else the other, or else a. */
function neighbourOf(nodes: GridNodes, x: StepFact): number {
  const list = nodes.rows[nodes.row[x.s] as number] ?? [];
  const at = list.indexOf(x.s);
  const near = x.dx >= 0 ? [list[at - 1], list[at + 1]] : [list[at + 1], list[at - 1]];
  return near.find((y) => y !== undefined) ?? x.a;
}

/** A node of class ca in a cell that a node of class cs, its offsets moved by shift, would take. */
function cellHit(s: Classes, ca: number, cs: number, shift: number): number | undefined {
  const own = new Map<number, number>();
  for (let i = 0; i < s.n; i++) {
    if (s.cls[i] === ca) own.set(cellKey(s.row[i] as number, s.offOf(i)), i);
  }
  for (let i = 0; i < s.n; i++) {
    if (s.cls[i] !== cs) continue;
    const hit = own.get(cellKey(s.row[i] as number, s.offOf(i) + shift));
    if (hit !== undefined) return hit;
  }
  return undefined;
}

/** The classes each class lies left of, and those left of it. */
function classGraph(s: Classes): { outs: Map<number, Set<number>>; ins: Map<number, Set<number>> } {
  const outs = new Map<number, Set<number>>();
  const ins = new Map<number, Set<number>>();
  for (let i = 0; i < s.n; i++) {
    for (const j of s.after(i)) {
      const p = s.classOf(i);
      const q = s.classOf(j);
      if (p === q) continue;
      outs.set(p, (outs.get(p) ?? new Set()).add(q));
      ins.set(q, (ins.get(q) ?? new Set()).add(p));
    }
  }
  return { outs, ins };
}

/** The classes reached from class c along next, c too. */
function reach(next: Map<number, Set<number>>, c: number): Set<number> {
  const seen = new Set([c]);
  const stack = [c];
  while (stack.length > 0) {
    for (const q of next.get(stack.pop() as number) ?? []) {
      if (seen.has(q)) continue;
      seen.add(q);
      stack.push(q);
    }
  }
  return seen;
}

/** The classes on a cycle through class c: reached from it, and reaching it. */
function ringThrough(s: Classes, c: number): number[] {
  const { outs, ins } = classGraph(s);
  const back = reach(ins, c);
  return [...reach(outs, c)].filter((x) => back.has(x));
}

/** Raises class cj's column to keep node i, of a class at column pi, left of node j. Whether it rose. */
function push(s: Classes, p: Map<number, number>, pi: number, i: number, j: number): boolean {
  const cj = s.classOf(j);
  const pj = p.get(cj);
  if (pj === undefined) return false;
  const want = pi + s.offOf(i) - s.offOf(j) + 1;
  if (want <= pj) return false;
  p.set(cj, want);
  return true;
}

/** The least columns, from 0, that keep every constraint among the classes of the ring; undefined when none do. */
function leastColumns(s: Classes, ring: number[]): Map<number, number> | undefined {
  const p = new Map(ring.map((c) => [c, 0]));
  let settled = false;
  for (let round = 0; round <= ring.length && !settled; round++) {
    settled = true;
    for (let i = 0; i < s.n; i++) {
      const pi = p.get(s.classOf(i));
      if (pi === undefined) continue;
      for (const j of s.after(i)) if (push(s, p, pi, i, j)) settled = false;
    }
  }
  return settled ? p : undefined;
}

/** The first node that would share a cell with another once the ring's classes take their columns. */
function cellCollision(
  s: Classes,
  p: Map<number, number>,
  base: number,
  stepper: number,
): number | undefined {
  const taken = new Map<number, number>();
  for (let i = 0; i < s.n; i++) {
    const pi = p.get(s.classOf(i));
    if (pi === undefined) continue;
    const key = cellKey(s.row[i] as number, s.offOf(i) + pi - base);
    const other = taken.get(key);
    if (other !== undefined) return other === stepper ? i : other;
    taken.set(key, i);
  }
  return undefined;
}

/** Folds the ring's classes into class ca, each at the column the ring gave it. */
function fold(s: Classes, p: Map<number, number>, base: number, ca: number): void {
  for (let i = 0; i < s.n; i++) {
    const pi = p.get(s.classOf(i));
    if (pi === undefined) continue;
    s.off[i] = s.offOf(i) + pi - base;
    s.cls[i] = ca;
  }
}

/**
 * Joins node s to the class of node a, k columns right of it, or names the node in the way:
 * one of a's class in the cell, or a neighbour of s in its layer when the constraints
 * cannot hold. Classes that the join puts both left and right of a's class have their
 * place fixed by it: they join it, each where the constraints put it first.
 */
function stepJoin(nodes: GridNodes, st: Classes, x: StepFact): number | undefined {
  const ca = st.classOf(x.a);
  const cs = st.classOf(x.s);
  const neighbour = neighbourOf(nodes, x);
  if (ca === cs) return st.offOf(x.s) - st.offOf(x.a) === x.dx ? undefined : neighbour;
  const shift = st.offOf(x.a) + x.dx - st.offOf(x.s);
  const hit = cellHit(st, ca, cs, shift);
  if (hit !== undefined) return hit;
  const saved = st.snapshot();
  st.merge(cs, ca, shift);
  const p = leastColumns(st, ringThrough(st, ca));
  const block = p === undefined ? neighbour : cellCollision(st, p, p.get(ca) as number, x.s);
  if (p === undefined || block !== undefined) {
    st.restore(saved);
    return block;
  }
  fold(st, p, p.get(ca) as number, ca);
  return undefined;
}

/** Joins every node placed by steps to the node it steps from, and names those whose cell is kept. */
export function joinSteps(d: Diagram, nodes: GridNodes, s: Classes): StepProblem[] {
  const problems: StepProblem[] = [];
  for (const x of stepOrder(nodes.steps)) {
    const block = stepJoin(nodes, s, x);
    if (block !== undefined) problems.push(stepProblem(d, nodes, x.s, block));
  }
  return problems;
}
