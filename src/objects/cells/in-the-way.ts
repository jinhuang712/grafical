import { type GridNodes, idOf, rowOf } from "./nodes.ts";
import { cellKey } from "./shared.ts";
import type { Classes } from "./state.ts";

/** A search from one class: the node each node was reached from, -1 for the class's own. */
interface Search {
  parent: Map<number, number>;
  queue: number[];
}

/** The ids of the nodes from the one before x back to the class from, in order. */
function pathTo(
  nodes: GridNodes,
  s: Classes,
  parent: Map<number, number>,
  x: number,
  from: number,
): string[] {
  const path: string[] = [];
  for (let y = parent.get(x) as number; y >= 0 && s.cls[y] !== from; y = parent.get(y) as number) {
    path.unshift(idOf(nodes, y));
  }
  return path;
}

/** Node x is reached: so is its whole column, through its alignments. */
function reachColumn(s: Classes, search: Search, x: number): void {
  for (let z = 0; z < s.n; z++) {
    if (z === x || s.cls[z] !== s.cls[x] || search.parent.has(z)) continue;
    search.parent.set(z, x);
    search.queue.push(z);
  }
  search.queue.push(x);
}

/** The first chain of "left of" and alignment from class from to class to: the nodes between them. */
function chain(nodes: GridNodes, s: Classes, from: number, to: number): string[] {
  const search: Search = { parent: new Map(), queue: [] };
  for (let k = 0; k < s.n; k++) {
    if (s.cls[k] !== from) continue;
    search.parent.set(k, -1);
    search.queue.push(k);
  }
  for (let q = 0; q < search.queue.length; q++) {
    const k = search.queue[q] as number;
    for (const x of s.after(k)) {
      if (search.parent.has(x)) continue;
      search.parent.set(x, k);
      if (s.cls[x] === to) return pathTo(nodes, s, search.parent, x, from);
      reachColumn(s, search, x);
    }
  }
  return [];
}

/**
 * The nodes in the way of joining b's class to a's, which a join found to clash: those of b's column that would
 * stand in a cell of a's, or else those the order of the layers puts between the two columns, by the first chain of
 * "left of" and alignment from one to the other. None for a clash of offsets or of reserved cells.
 */
export function inTheWay(nodes: GridNodes, s: Classes, a: number, b: number): string[] {
  const ca = s.classOf(a);
  const cb = s.classOf(b);
  if (ca === cb) return [];
  const shift = s.offOf(a) - s.offOf(b);
  const cells = s.cellsOf(ca);
  const taken = nodes.ids.filter(
    (_, k) => s.cls[k] === cb && cells.has(cellKey(rowOf(nodes, k), s.offOf(k) + shift)),
  );
  if (taken.length > 0) return taken;
  const forward = chain(nodes, s, ca, cb);
  return forward.length > 0 ? forward : chain(nodes, s, cb, ca);
}
