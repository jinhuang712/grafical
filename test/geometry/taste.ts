// The measured rules of the target look, as the checker measures them, written as test helpers.

import type { Point, Rect } from "../../src/core/geometry.ts";
import type { Scene } from "../../src/layout/scene/scene.ts";
import { type Seg, segments } from "./checks.ts";

/** The measured rules of the target look, as the checker measures them. */
export interface Taste {
  width: number;
  height: number;
  /** Pairs of edges that cross at least once. */
  crossings: number;
  bends: number;
  /** Edges that are one straight run, as a share of all edges. */
  straight: number;
  maxBends: number;
  /** Edges with more than 2 bends. */
  overBends: number;
  labelled: number;
  /** Vertical runs that pass a layer without either end in it, inside a node's x span. */
  corridorViolations: number;
}

function merged(points: Point[]): Seg[] {
  const out: Seg[] = [];
  for (const g of segments(points)) {
    if (g.a.x === g.b.x && g.a.y === g.b.y) continue;
    const last = out[out.length - 1];
    const v = (x: Seg) => x.a.x === x.b.x;
    if (last !== undefined && v(last) === v(g)) last.b = g.b;
    else out.push({ a: g.a, b: g.b });
  }
  return out;
}

/** The number of pairs of edges that cross at least once, over the merged runs of each edge. */
function crossingPairs(segs: Seg[][]): number {
  const between = (x: number, a: number, b: number) =>
    x > Math.min(a, b) + 1e-6 && x < Math.max(a, b) - 1e-6;
  const cross = (p: Seg[], q: Seg[]) =>
    p.some((a) =>
      q.some((b) => {
        const av = a.a.x === a.b.x;
        const bv = b.a.x === b.b.x;
        if (av === bv) return false;
        const [h, v] = av ? [b, a] : [a, b];
        return between(v.a.x, h.a.x, h.b.x) && between(h.a.y, v.a.y, v.b.y);
      }),
    );
  let crossings = 0;
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      if (cross(segs[i] as Seg[], segs[j] as Seg[])) crossings++;
    }
  }
  return crossings;
}

/** The band a layer's nodes take, with the boxes and ids of those nodes. */
interface Row {
  top: number;
  bottom: number;
  rects: Rect[];
  ids: string[];
}

/** The rows of the scene, by layer. */
function rowsOf(s: Scene): Map<string, Row> {
  const byRow = new Map<string, Row>();
  for (const n of s.nodes) {
    const r = byRow.get(n.layer) ?? { top: n.rect.y, bottom: 0, rects: [], ids: [] };
    r.top = Math.min(r.top, n.rect.y);
    r.bottom = Math.max(r.bottom, n.rect.y + n.rect.h);
    r.rects.push(n.rect);
    r.ids.push(n.id);
    byRow.set(n.layer, r);
  }
  return byRow;
}

/** Does a vertical run pass the row without an end in it, inside the x span of one of its nodes? */
function runsThroughRow(runs: Seg[], row: Row): boolean {
  return runs.some((g) => {
    if (g.a.x !== g.b.x) return false;
    const lo = Math.min(g.a.y, g.b.y);
    const hi = Math.max(g.a.y, g.b.y);
    if (hi <= row.top + 2 || lo >= row.bottom - 2) return false;
    return row.rects.some((r) => g.a.x > r.x - 1e-6 && g.a.x < r.x + r.w + 1e-6);
  });
}

/** Vertical runs that pass a layer without either end in it, inside a node's x span. */
function corridorViolationsOf(s: Scene, segs: Seg[][]): number {
  const rows = rowsOf(s);
  let violations = 0;
  s.edges.forEach((e, i) => {
    for (const row of rows.values()) {
      if (row.ids.includes(e.from) || row.ids.includes(e.to)) continue;
      if (runsThroughRow(segs[i] ?? [], row)) violations++;
    }
  });
  return violations;
}

export function taste(s: Scene): Taste {
  const segs = s.edges.map((e) => merged(e.points));
  const bends = segs.map((x) => Math.max(0, x.length - 1));
  const total = s.edges.length;
  return {
    width: s.width,
    height: s.height,
    crossings: crossingPairs(segs),
    bends: bends.reduce((a, b) => a + b, 0),
    straight: total === 0 ? 1 : bends.filter((b) => b === 0).length / total,
    maxBends: Math.max(0, ...bends),
    overBends: bends.filter((b) => b > 2).length,
    labelled: total === 0 ? 0 : s.edges.filter((e) => e.label).length / total,
    corridorViolations: corridorViolationsOf(s, segs),
  };
}
