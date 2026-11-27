import { type GridNodes, idOf } from "./nodes.ts";
import type { Classes } from "./state.ts";
import type { Grid } from "./types.ts";

/** The columns in use, in order. */
function usedColumns(s: Classes, col: Map<number, number>): number[] {
  const inUse = new Set<number>();
  for (let i = 0; i < s.n; i++) inUse.add(s.nodeCol(col, i));
  return [...inUse].sort((a, b) => a - b);
}

/** The layers each renumbered column passes empty. */
function reservedColumns(s: Classes, col: Map<number, number>, renum: Map<number, number>) {
  const reserved = new Map<number, Set<number>>();
  for (const [c, res] of s.reservedOf) {
    const k = renum.get(col.get(c) ?? 0);
    if (k === undefined) continue;
    reserved.set(k, new Set([...(reserved.get(k) ?? []), ...res]));
  }
  return reserved;
}

/** Each node's column and the reserved layers, the columns in use renumbered from 0. */
export function gridColumns(
  nodes: GridNodes,
  s: Classes,
  col: Map<number, number>,
): Pick<Grid, "col" | "columns" | "reserved"> {
  const used = usedColumns(s, col);
  const renum = new Map(used.map((c, i) => [c, i]));
  const nodeCol = new Map<string, number>();
  for (let i = 0; i < s.n; i++) nodeCol.set(idOf(nodes, i), renum.get(s.nodeCol(col, i)) ?? 0);
  return { col: nodeCol, columns: used.length, reserved: reservedColumns(s, col, renum) };
}

/** The ids of the shared nodes. */
export function sharedIds(nodes: GridNodes, shared: Uint8Array): Set<string> {
  const ids = new Set<string>();
  for (let i = 0; i < shared.length; i++) if (shared[i] === 1) ids.add(idOf(nodes, i));
  return ids;
}
