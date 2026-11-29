import type { Classes } from "./state.ts";

/** Each class at its column, and how many columns the grid takes. */
export interface Packed {
  /** Column of each class. */
  col: Map<number, number>;
  columns: number;
}

/** How many times balance goes through the classes at most. */
const SWEEPS = 3;
/** How much nearer a column must come to a shared node's aim to win a tie, past float error. */
const NEARER = 1e-9;

/** The classes each class lies left of, by a constraint between their nodes. */
type ClassEdges = Map<number, Set<number>>;

/** The classes in use, in order. */
const classList = (s: Classes): number[] => [...new Set(s.cls)].sort((a, b) => a - b);

/** The "left of" constraints between classes: a class lies at least one column left of each class it lies left of. */
function classEdges(s: Classes): ClassEdges {
  const out: ClassEdges = new Map();
  for (let i = 0; i < s.n; i++) {
    for (const j of s.after(i)) {
      const a = s.classOf(i);
      const b = s.classOf(j);
      if (a === b) continue;
      out.set(a, (out.get(a) ?? new Set<number>()).add(b));
    }
  }
  return out;
}

/** Each class's cells, the layers it takes: its nodes' and its reserved ones. */
function classCells(s: Classes): Map<number, Set<number>> {
  const cells = new Map<number, Set<number>>();
  for (let i = 0; i < s.n; i++) {
    const c = s.classOf(i);
    cells.set(c, (cells.get(c) ?? new Set<number>()).add(s.row[i] as number));
  }
  for (const [c, res] of s.reservedOf) for (const r of res) cells.get(c)?.add(r);
  return cells;
}

/** How many constraints point at each class. */
function inDegrees(classes: number[], out: ClassEdges): Map<number, number> {
  const indeg = new Map<number, number>(classes.map((c) => [c, 0]));
  for (const m of out.values()) for (const b of m) indeg.set(b, (indeg.get(b) ?? 0) + 1);
  return indeg;
}

/** The classes still to place, and the least column each may take. */
interface Queue {
  indeg: Map<number, number>;
  lower: Map<number, number>;
  ready: number[];
}

/**
 * The leftmost column, from lower on, where a class's cells meet no occupied cell. Its
 * cells are then occupied.
 */
function settle(cells: Set<number>, lower: number, occupied: Set<number>[]): number {
  let k = lower;
  while ([...cells].some((r) => occupied[k]?.has(r))) k++;
  occupied[k] = new Set([...(occupied[k] ?? []), ...cells]);
  return k;
}

/** A class placed at column k: the classes right of it move past it, and are ready once nothing is left of them. */
function release(q: Queue, out: Set<number> | undefined, k: number): void {
  for (const b of out ?? []) {
    q.lower.set(b, Math.max(q.lower.get(b) ?? 0, k + 1));
    const left = (q.indeg.get(b) ?? 0) - 1;
    q.indeg.set(b, left);
    if (left === 0) q.ready.push(b);
  }
}

/** Each class takes the leftmost column its constraints and its cells allow. */
export function pack(s: Classes): Packed {
  const classes = classList(s);
  const out = classEdges(s);
  const indeg = inDegrees(classes, out);
  const cellsOf = classCells(s);
  const occupied: Set<number>[] = [];
  const q: Queue = { indeg, lower: new Map(), ready: classes.filter((c) => indeg.get(c) === 0) };
  const col = new Map<number, number>();
  let columns = 0;
  while (q.ready.length > 0) {
    q.ready.sort((a, b) => a - b);
    const c = q.ready.shift() as number;
    const k = settle(cellsOf.get(c) ?? new Set(), q.lower.get(c) ?? 0, occupied);
    col.set(c, k);
    columns = Math.max(columns, k + 1);
    release(q, out.get(c), k);
  }
  // A cycle cannot happen, since every join kept the constraints acyclic. Should
  // one remain anyway, its classes go to the right, so that layout still runs.
  for (const c of classes) {
    if (col.has(c)) continue;
    col.set(c, columns);
    columns++;
  }
  return { col, columns };
}

/** What balance reads while it moves the classes. */
interface Balance {
  classes: number[];
  succs: ClassEdges;
  preds: ClassEdges;
  cellsOf: Map<number, Set<number>>;
  /** The classes each class's edges reach. */
  links: Map<number, number[]>;
  col: Map<number, number>;
  columns: number;
  sharedClass: Set<number>;
}

/** The constraints of classEdges, the other way: from each class to the classes left of it. */
function reverse(succs: ClassEdges): ClassEdges {
  const preds: ClassEdges = new Map();
  for (const [a, m] of succs) for (const b of m) preds.set(b, (preds.get(b) ?? new Set()).add(a));
  return preds;
}

/** The edges between classes, from each end. */
function classLinks(s: Classes, classes: number[], pairs: { u: number; v: number }[]) {
  const links = new Map<number, number[]>(classes.map((c) => [c, []]));
  for (const { u, v } of pairs) {
    const a = s.classOf(u);
    const b = s.classOf(v);
    if (a === b) continue;
    links.get(a)?.push(b);
    links.get(b)?.push(a);
  }
  return links;
}

/** The classes of the shared nodes. */
function sharedClasses(s: Classes, shared: Uint8Array): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < s.n; i++) if (shared[i] === 1) out.add(s.classOf(i));
  return out;
}

/** Reads what balance needs: the classes, their constraints, cells and edges. */
function readBalance(
  s: Classes,
  col: Map<number, number>,
  pairs: { u: number; v: number }[],
  columns: number,
  shared: Uint8Array,
): Balance {
  const classes = classList(s);
  const succs = classEdges(s);
  const cellsOf = classCells(s);
  const links = classLinks(s, classes, pairs);
  const sharedClass = sharedClasses(s, shared);
  return {
    classes,
    succs,
    preds: reverse(succs),
    cellsOf,
    links,
    col,
    columns,
    sharedClass,
  };
}

/** Whether class c at column k puts a cell on a cell of another class there. */
function clash(b: Balance, c: number, k: number): boolean {
  const mine = b.cellsOf.get(c) ?? new Set<number>();
  for (const o of b.classes) {
    if (o === c || (b.col.get(o) ?? 0) !== k) continue;
    for (const r of b.cellsOf.get(o) ?? []) if (mine.has(r)) return true;
  }
  return false;
}

/** The columns class c may take: right of the classes left of it, left of those right of it. */
function room(b: Balance, c: number): [number, number] {
  let lo = 0;
  for (const p of b.preds.get(c) ?? []) lo = Math.max(lo, (b.col.get(p) ?? 0) + 1);
  let hi = b.columns - 1;
  for (const s of b.succs.get(c) ?? []) hi = Math.min(hi, (b.col.get(s) ?? 0) - 1);
  return [lo, hi];
}

/** A column with its cost; a tie goes to the one nearer the aim. */
interface Choice {
  k: number;
  cost: number;
}

/** Whether column k at its cost beats the best so far: cheaper, or as cheap and clearly nearer the aim. */
const beats = (k: number, cost: number, best: Choice, aim: number): boolean =>
  cost < best.cost || (cost === best.cost && Math.abs(k - aim) < Math.abs(best.k - aim) - NEARER);

/**
 * Moves class c to the column in its room that brings its edges closest to straight.
 * Whether it moved.
 */
function moveClass(b: Balance, c: number): boolean {
  const ls = b.links.get(c) ?? [];
  if (ls.length === 0) return false;
  const [lo, hi] = room(b, c);
  const at = (o: number) => b.col.get(o) ?? 0;
  const cost = (k: number) => ls.reduce((t, l) => t + Math.abs(k - at(l)), 0);
  const here = b.col.get(c) ?? 0;
  const aim = b.sharedClass.has(c) ? ls.reduce((t, l) => t + at(l), 0) / ls.length : here;
  const best: Choice = { k: here, cost: cost(here) };
  for (let k = lo; k <= hi; k++) {
    if (k === here || clash(b, c, k)) continue;
    const v = cost(k);
    if (beats(k, v, best, aim)) {
      best.k = k;
      best.cost = v;
    }
  }
  if (best.k === here) return false;
  b.col.set(c, best.k);
  return true;
}

/**
 * Moves each class, within the room its constraints leave, to the column that
 * brings its edges closest to straight. Three sweeps, in class order; a tie keeps
 * the class where it is, except that a shared node (see findShared) takes the
 * column nearest the middle of the nodes it connects to.
 */
export function balance(
  s: Classes,
  col: Map<number, number>,
  pairs: { u: number; v: number }[],
  columns: number,
  shared: Uint8Array,
): void {
  const b = readBalance(s, col, pairs, columns, shared);
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    let moved = false;
    for (const c of b.classes) if (moveClass(b, c)) moved = true;
    if (!moved) break;
  }
}
