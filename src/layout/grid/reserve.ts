import type { GridNodes } from "./nodes.ts";
import { cellKey } from "./shared.ts";
import type { Classes } from "./state.ts";

/** What splitting the layers around node a's column reads. */
interface Around {
  nodes: GridNodes;
  s: Classes;
  a: number;
  /** Node a's column, as the grid stands packed. */
  at: number;
  colOf: (x: number) => number;
  added: [number, number][];
}

/** The column node x's edges pull it to: the median of the nodes it connects to, or its own. */
function pull(w: Around, x: number): number {
  const cs = (w.nodes.links[x] ?? []).map(w.colOf).sort((p, q) => p - q);
  if (cs.length === 0) return w.colOf(x);
  return ((cs[Math.floor((cs.length - 1) / 2)] ?? 0) + (cs[Math.floor(cs.length / 2)] ?? 0)) / 2;
}

/**
 * The places a layer may split around the column, from the one that puts fewest nodes on the
 * wrong side, then the one nearest the split the packed grid has.
 */
function splitOrder(w: Around, list: number[]): number[] {
  const packedSplit = list.filter((x) => w.colOf(x) < w.at).length;
  return Array.from({ length: list.length + 1 }, (_, k) => ({
    k,
    wrong: list.filter((x, i) => i < k !== pull(w, x) < w.at).length,
  }))
    .sort(
      (p, q) =>
        p.wrong - q.wrong || Math.abs(p.k - packedSplit) - Math.abs(q.k - packedSplit) || p.k - q.k,
    )
    .map((x) => x.k);
}

/** The layer splits once: the nodes before the split go left of the column. Whether a split holds. */
function splitLayer(w: Around, list: number[]): boolean {
  for (const k of splitOrder(w, list)) {
    const mark = w.added.length;
    const left = list[k - 1];
    const right = list[k];
    const leftHolds = left === undefined || w.s.before(left, w.a, w.added);
    if (leftHolds && (right === undefined || w.s.before(w.a, right, w.added))) return true;
    w.s.drop(w.added.splice(mark));
  }
  return false;
}

/**
 * Keeps the column of node a's class empty in these layers, for a straight edge
 * through them. Each node of those layers takes the side its edges pull it to:
 * the median column of the nodes it connects to, or its own column if it has
 * none; the right side on a tie. Fails if a node of the class is in one of the
 * layers, or the sides cannot hold.
 */
export function reserveRows(
  nodes: GridNodes,
  s: Classes,
  a: number,
  rs: number[],
  added: [number, number][],
): boolean {
  const c = s.classOf(a);
  const own = s.cellsOf(c);
  const cells = rs.map((r) => cellKey(r, s.offOf(a)));
  if (cells.some((x) => own.has(x))) return false;
  const packed = s.pack().col;
  const colOf = (x: number) => s.nodeCol(packed, x);
  const w: Around = { nodes, s, a, at: colOf(a), colOf, added };
  for (const r of rs) if (!splitLayer(w, nodes.rows[r] ?? [])) return false;
  s.reservedOf.set(c, new Set([...(s.reservedOf.get(c) ?? []), ...cells]));
  return true;
}
