import { cellKey, cellOff, cellRow } from "./shared.ts";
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

/** The least columns from one class's column to another's that a constraint asks for. */
type ClassEdges = Map<number, Map<number, number>>;

/** The classes in use, in order. */
const classList = (s: Classes): number[] => [...new Set(s.cls)].sort((a, b) => a - b);

/**
 * The "left of" constraints between classes, each with the least columns between the
 * two classes' columns: 1, but for a node at an offset in its class (specs/decisions, "Steps from another node").
 */
function classEdges(s: Classes): ClassEdges {
  const out: ClassEdges = new Map();
  for (let i = 0; i < s.n; i++) {
    for (const j of s.after(i)) {
      const a = s.classOf(i);
      const b = s.classOf(j);
      if (a === b) continue;
      const w = s.offOf(i) - s.offOf(j) + 1;
      const m = out.get(a) ?? new Map<number, number>();
      m.set(b, Math.max(m.get(b) ?? w, w));
      out.set(a, m);
    }
  }
  return out;
}

/** Each class's cells, as [layer, offset]: its nodes' and its reserved ones. */
function classCells(s: Classes): Map<number, [number, number][]> {
  const cells = new Map<number, [number, number][]>();
  for (let i = 0; i < s.n; i++) {
    const c = s.classOf(i);
    const list = cells.get(c) ?? [];
    list.push([s.row[i] as number, s.offOf(i)]);
    cells.set(c, list);
  }
  for (const [c, res] of s.reservedOf) {
    for (const key of res) cells.get(c)?.push([cellRow(key), cellOff(key)]);
  }
  return cells;
}

/** How many constraints point at each class. */
function inDegrees(classes: number[], out: ClassEdges): Map<number, number> {
  const indeg = new Map<number, number>(classes.map((c) => [c, 0]));
  for (const m of out.values()) for (const b of m.keys()) indeg.set(b, (indeg.get(b) ?? 0) + 1);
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
function settle(cells: [number, number][], lower: number, occupied: Set<number>[]): number {
  const offs = cells.map(([, o]) => o);
  let k = Math.max(lower, -Math.min(0, ...offs));
  while (cells.some(([r, o]) => occupied[k + o]?.has(r))) k++;
  for (const [r, o] of cells) {
    const occ = occupied[k + o] ?? new Set<number>();
    occ.add(r);
    occupied[k + o] = occ;
  }
  return k;
}

/** A class placed at column k: the classes right of it move past it, and are ready once nothing is left of them. */
function release(q: Queue, out: Map<number, number> | undefined, k: number): void {
  for (const [b, w] of out ?? []) {
    q.lower.set(b, Math.max(q.lower.get(b) ?? 0, k + w));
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
    const cells = cellsOf.get(c) ?? [];
    const k = settle(cells, q.lower.get(c) ?? 0, occupied);
    col.set(c, k);
    columns = Math.max(columns, k + Math.max(0, ...cells.map(([, o]) => o)) + 1);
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

/** An edge from a class, with the columns from its column to the other end's class's column. */
interface ClassLink {
  o: number;
  d: number;
}

/** What balance reads while it moves the classes. */
interface Balance {
  classes: number[];
  succs: ClassEdges;
  preds: ClassEdges;
  cellsOf: Map<number, [number, number][]>;
  /** Each class's offsets, least and most. */
  span: Map<number, [number, number]>;
  /** Each class's cells as keys. */
  keys: Map<number, Set<number>>;
  links: Map<number, ClassLink[]>;
  col: Map<number, number>;
  columns: number;
  sharedClass: Set<number>;
}

/** The constraints of classEdges, the other way: from each class to the classes left of it. */
function reverse(succs: ClassEdges): ClassEdges {
  const preds: ClassEdges = new Map();
  for (const [a, m] of succs) {
    for (const [b, w] of m) preds.set(b, (preds.get(b) ?? new Map<number, number>()).set(a, w));
  }
  return preds;
}

/** The edges between classes, from each end. */
function classLinks(s: Classes, classes: number[], pairs: { u: number; v: number }[]) {
  const links = new Map<number, ClassLink[]>(classes.map((c) => [c, []]));
  for (const { u, v } of pairs) {
    const a = s.classOf(u);
    const b = s.classOf(v);
    if (a === b) continue;
    const d = s.offOf(v) - s.offOf(u);
    links.get(a)?.push({ o: b, d });
    links.get(b)?.push({ o: a, d: -d });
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
  const span = new Map<number, [number, number]>();
  const keys = new Map<number, Set<number>>();
  for (const c of classes) {
    const cells = cellsOf.get(c) ?? [];
    const offs = cells.map(([, o]) => o);
    span.set(c, [Math.min(...offs), Math.max(...offs)]);
    keys.set(c, new Set(cells.map(([r, o]) => cellKey(r, o))));
  }
  const links = classLinks(s, classes, pairs);
  const sharedClass = sharedClasses(s, shared);
  return {
    classes,
    succs,
    preds: reverse(succs),
    cellsOf,
    span,
    keys,
    links,
    col,
    columns,
    sharedClass,
  };
}

/** The offsets of class c, least and most. */
const spanOf = (b: Balance, c: number): [number, number] => b.span.get(c) as [number, number];

/** Whether class c at column k puts a cell on a cell of another class. */
function clash(b: Balance, c: number, k: number): boolean {
  const [lo, hi] = spanOf(b, c);
  const mine = b.keys.get(c) as Set<number>;
  for (const o of b.classes) {
    if (o === c) continue;
    const at = b.col.get(o) ?? 0;
    const [olo, ohi] = spanOf(b, o);
    if (at + ohi < k + lo || at + olo > k + hi) continue;
    for (const [r, x] of b.cellsOf.get(o) ?? []) if (mine.has(cellKey(r, x + at - k))) return true;
  }
  return false;
}

/** The columns class c may take: right of the classes left of it, left of those right of it. */
function room(b: Balance, c: number): [number, number] {
  const [first, last] = spanOf(b, c);
  let lo = Math.max(0, -first);
  for (const [p, w] of b.preds.get(c) ?? []) lo = Math.max(lo, (b.col.get(p) ?? 0) + w);
  let hi = b.columns - 1 - last;
  for (const [s, w] of b.succs.get(c) ?? []) hi = Math.min(hi, (b.col.get(s) ?? 0) - w);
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
  const at = (l: ClassLink) => (b.col.get(l.o) ?? 0) + l.d;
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
