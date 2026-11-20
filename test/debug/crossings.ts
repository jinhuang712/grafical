// Lists the edge pairs that cross, and the edges with more than two bends, for a
// fixture, with the gutter each crossing lies in. Run:
//   node test/debug/crossings.ts [catalog-sync|dense|catalog-sync-grouped]

import type { Point } from "../../src/core/geometry.ts";
import { layout } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/model/objects/diagram.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { catalogSync, catalogSyncGrouped, dense } from "../fixtures/diagrams.ts";
import { say } from "../say.ts";

const fixtures: Record<string, Diagram> = {
  "catalog-sync": catalogSync,
  "catalog-sync-grouped": catalogSyncGrouped,
  dense,
};
const d = fixtures[process.argv[2] ?? "catalog-sync"] ?? catalogSync;
const s = layout(d, createStubMeasurer());
const layerOf = (y: number) => {
  for (const l of s.layers) if (y < l.band.y) return `above ${l.id}`;
  return "below all";
};
type Seg = [Point, Point];
const segs = (pts: Point[]): Seg[] => pts.slice(1).map((p, i) => [pts[i] as Point, p]);
const between = (x: number, a: number, b: number) => x > Math.min(a, b) && x < Math.max(a, b);

/** Where a horizontal run and a vertical run cross, or nothing for two parallel runs or two that miss. */
function crossAt([p, q]: Seg, [r, t]: Seg): Point | undefined {
  const ah = p.y === q.y;
  const bh = r.y === t.y;
  if (ah === bh) return undefined;
  const [h0, h1, v0, v1] = ah ? [p, q, r, t] : [r, t, p, q];
  return between(v0.x, h0.x, h1.x) && between(h0.y, v0.y, v1.y) ? { x: v0.x, y: h0.y } : undefined;
}

const where = new Map<string, number>();
for (let i = 0; i < s.edges.length; i++) {
  for (let j = i + 1; j < s.edges.length; j++) {
    const a = s.edges[i];
    const b = s.edges[j];
    if (a === undefined || b === undefined) continue;
    const pairs = segs(a.points).flatMap((first) =>
      segs(b.points).map((second) => [first, second]),
    );
    for (const [first, second] of pairs as [Seg, Seg][]) {
      const at = crossAt(first, second);
      if (at === undefined) continue;
      const k = layerOf(at.y);
      where.set(k, (where.get(k) ?? 0) + 1);
      say(`${a.id} x ${b.id} at ${at.x},${at.y} (${k})`);
    }
  }
}
say(Object.fromEntries(where));
for (const e of s.edges) if (e.points.length > 4) say(`${e.id}: ${e.points.length - 2} bends`);
