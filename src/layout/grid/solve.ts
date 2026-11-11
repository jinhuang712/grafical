import { cellKey, cellOff, cellRow } from "./shared.ts";

interface Packed {
  /** Column of each class. */
  col: Map<number, number>;
  columns: number;
}

/**
 * The "left of" constraints between classes, each with the least columns between the
 * two classes' columns: 1, but for a node at an offset in its class (specs/decisions, "Steps from another node").
 */
function classEdges(
  N: number,
  cls: number[],
  off: number[],
  succ: number[][],
): Map<number, Map<number, number>> {
  const out = new Map<number, Map<number, number>>();
  for (let i = 0; i < N; i++) {
    for (const j of succ[i] ?? []) {
      const a = cls[i] as number;
      const b = cls[j] as number;
      if (a === b) continue;
      const w = (off[i] as number) - (off[j] as number) + 1;
      const m = out.get(a) ?? new Map<number, number>();
      m.set(b, Math.max(m.get(b) ?? w, w));
      out.set(a, m);
    }
  }
  return out;
}

/** Each class's cells, as [layer, offset]: its nodes' and its reserved ones. */
function classCells(
  N: number,
  cls: number[],
  row: number[],
  off: number[],
  reservedOf: Map<number, Set<number>>,
): Map<number, [number, number][]> {
  const cells = new Map<number, [number, number][]>();
  for (let i = 0; i < N; i++) {
    const c = cls[i] as number;
    const list = cells.get(c) ?? [];
    list.push([row[i] as number, off[i] as number]);
    cells.set(c, list);
  }
  for (const [c, res] of reservedOf) {
    for (const key of res) cells.get(c)?.push([cellRow(key), cellOff(key)]);
  }
  return cells;
}

/** Each class takes the leftmost column its constraints and its cells allow. */
export function pack(
  N: number,
  cls: number[],
  row: number[],
  off: number[],
  succ: number[][],
  reservedOf: Map<number, Set<number>>,
): Packed {
  const classes = [...new Set(cls)].sort((a, b) => a - b);
  const indeg = new Map<number, number>(classes.map((c) => [c, 0]));
  const out = classEdges(N, cls, off, succ);
  for (const m of out.values()) for (const b of m.keys()) indeg.set(b, (indeg.get(b) ?? 0) + 1);
  const cellsOf = classCells(N, cls, row, off, reservedOf);
  const occupied: Set<number>[] = [];
  const lower = new Map<number, number>();
  const col = new Map<number, number>();
  const ready = classes.filter((c) => indeg.get(c) === 0);
  let columns = 0;
  while (ready.length > 0) {
    ready.sort((a, b) => a - b);
    const c = ready.shift() as number;
    const cells = cellsOf.get(c) ?? [];
    const offs = cells.map(([, o]) => o);
    let k = Math.max(lower.get(c) ?? 0, -Math.min(0, ...offs));
    while (cells.some(([r, o]) => occupied[k + o]?.has(r))) k++;
    col.set(c, k);
    for (const [r, o] of cells) {
      const occ = occupied[k + o] ?? new Set<number>();
      occ.add(r);
      occupied[k + o] = occ;
    }
    columns = Math.max(columns, k + Math.max(0, ...offs) + 1);
    for (const [b, w] of out.get(c) ?? []) {
      lower.set(b, Math.max(lower.get(b) ?? 0, k + w));
      const left = (indeg.get(b) ?? 0) - 1;
      indeg.set(b, left);
      if (left === 0) ready.push(b);
    }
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

/**
 * Moves each class, within the room its constraints leave, to the column that
 * brings its edges closest to straight. Three sweeps, in class order; a tie keeps
 * the class where it is, except that a shared node (see buildGrid) takes the
 * column nearest the middle of the nodes it connects to.
 */
export function balance(
  N: number,
  cls: number[],
  row: number[],
  off: number[],
  succ: number[][],
  reservedOf: Map<number, Set<number>>,
  col: Map<number, number>,
  pairs: { u: number; v: number }[],
  columns: number,
  shared: Uint8Array,
): void {
  const sharedClass = new Set<number>();
  for (let i = 0; i < N; i++) if (shared[i] === 1) sharedClass.add(cls[i] as number);
  const classes = [...new Set(cls)].sort((a, b) => a - b);
  const succs = classEdges(N, cls, off, succ);
  const preds = new Map<number, Map<number, number>>();
  for (const [a, m] of succs) {
    for (const [b, w] of m) preds.set(b, (preds.get(b) ?? new Map<number, number>()).set(a, w));
  }
  const cellsOf = classCells(N, cls, row, off, reservedOf);
  // Each class's offsets, least and most, and its cells as keys.
  const span = new Map<number, [number, number]>();
  const keys = new Map<number, Set<number>>();
  for (const c of classes) {
    const cells = cellsOf.get(c) ?? [];
    const offs = cells.map(([, o]) => o);
    span.set(c, [Math.min(...offs), Math.max(...offs)]);
    keys.set(c, new Set(cells.map(([r, o]) => cellKey(r, o))));
  }
  // An edge between two classes, with the columns from one class's column to the other end.
  const links = new Map<number, { o: number; d: number }[]>(classes.map((c) => [c, []]));
  for (const { u, v } of pairs) {
    const a = cls[u] as number;
    const b = cls[v] as number;
    if (a === b) continue;
    const d = (off[v] as number) - (off[u] as number);
    links.get(a)?.push({ o: b, d });
    links.get(b)?.push({ o: a, d: -d });
  }
  const clash = (c: number, k: number): boolean => {
    const [lo, hi] = span.get(c) as [number, number];
    const mine = keys.get(c) as Set<number>;
    for (const o of classes) {
      if (o === c) continue;
      const at = col.get(o) ?? 0;
      const [olo, ohi] = span.get(o) as [number, number];
      if (at + ohi < k + lo || at + olo > k + hi) continue;
      for (const [r, x] of cellsOf.get(o) ?? []) if (mine.has(cellKey(r, x + at - k))) return true;
    }
    return false;
  };
  for (let sweep = 0; sweep < 3; sweep++) {
    let moved = false;
    for (const c of classes) {
      const ls = links.get(c) ?? [];
      if (ls.length === 0) continue;
      const [first, last] = span.get(c) as [number, number];
      let lo = Math.max(0, -first);
      for (const [p, w] of preds.get(c) ?? []) lo = Math.max(lo, (col.get(p) ?? 0) + w);
      let hi = columns - 1 - last;
      for (const [s, w] of succs.get(c) ?? []) hi = Math.min(hi, (col.get(s) ?? 0) - w);
      const at = (l: { o: number; d: number }) => (col.get(l.o) ?? 0) + l.d;
      const cost = (k: number) => ls.reduce((t, l) => t + Math.abs(k - at(l)), 0);
      const here = col.get(c) ?? 0;
      const aim = sharedClass.has(c) ? ls.reduce((t, l) => t + at(l), 0) / ls.length : here;
      let best = here;
      let bestCost = cost(here);
      for (let k = lo; k <= hi; k++) {
        if (k === here || clash(c, k)) continue;
        const v = cost(k);
        if (v < bestCost || (v === bestCost && Math.abs(k - aim) < Math.abs(best - aim) - 1e-9)) {
          best = k;
          bestCost = v;
        }
      }
      if (best !== here) {
        col.set(c, best);
        moved = true;
      }
    }
    if (!moved) break;
  }
}
