// Route measures: crossings, bends and length, counted one way for the layout's cost, the counts an agent reads, the
// checks, the bench and the tests (DECISIONS.md, "Records over prose").

import type { Point } from "../core/geometry.ts";
import { cmpIds } from "./base/ids.ts";
import type { SceneEdge } from "./scene/scene.ts";

/** An edge with more bends is a warning, and the route cost charges it (DECISIONS.md, "Who chose is punished"). */
export const MAX_BENDS = 2;

/** Hundredths of a px: the length is reported to 2 decimals, as every coordinate of a scene is rounded. */
const PARTS_PER_PX = 100;

/** What a scene's routes cost: the points where they cross, their bends and their length. */
export interface RouteStats {
  crossings: number;
  bends: number;
  length: number;
}

/** A straight run of an edge: down (`v`) or across, at a fixed coordinate, from lo to hi. */
interface Run {
  id: string;
  v: boolean;
  at: number;
  lo: number;
  hi: number;
}

/** The runs down and across of every edge, in order. */
function runsOf(edges: readonly SceneEdge[]): Run[] {
  const segs: Run[] = [];
  for (const e of edges) {
    for (let i = 1; i < e.points.length; i++) {
      const a = e.points[i - 1] as Point;
      const b = e.points[i] as Point;
      if (a.x === b.x)
        segs.push({ id: e.id, v: true, at: a.x, lo: Math.min(a.y, b.y), hi: Math.max(a.y, b.y) });
      else if (a.y === b.y)
        segs.push({ id: e.id, v: false, at: a.y, lo: Math.min(a.x, b.x), hi: Math.max(a.x, b.x) });
    }
  }
  return segs;
}

/** Whether a run down of another edge crosses the run across `h` inside both. */
function crosses(h: Run, v: Run): boolean {
  return v.v && v.id !== h.id && v.at > h.lo && v.at < h.hi && h.at > v.lo && h.at < v.hi;
}

/** Every point where two routes cross, and the pairs of edges, each pair once, in id order. */
export function crossingsOf(edges: readonly SceneEdge[]): {
  points: number;
  pairs: [string, string][];
  /** Where each crossing lies. */
  at: Point[];
} {
  const segs = runsOf(edges);
  let points = 0;
  const at: Point[] = [];
  const pairs = new Set<string>();
  for (const h of segs) {
    if (h.v) continue;
    for (const v of segs) {
      if (crosses(h, v)) {
        points++;
        at.push({ x: v.at, y: h.at });
        pairs.add(JSON.stringify(h.id < v.id ? [h.id, v.id] : [v.id, h.id]));
      }
    }
  }
  return {
    points,
    at,
    pairs: [...pairs]
      .map((p) => JSON.parse(p) as [string, string])
      .sort((a, b) => cmpIds(a[0], b[0]) || cmpIds(a[1], b[1])),
  };
}

/** The turns of an orthogonal route. */
export function bendsOf(points: Point[]): number {
  let bends = 0;
  for (let i = 1; i + 1 < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    const c = points[i + 1] as Point;
    if (!((a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y))) bends++;
  }
  return bends;
}

/** The points where a scene's routes cross, their bends and their length. */
export function routeStats(edges: readonly SceneEdge[]): RouteStats {
  let bends = 0;
  let length = 0;
  for (const e of edges) {
    bends += bendsOf(e.points);
    for (let i = 1; i < e.points.length; i++) {
      const a = e.points[i - 1] as Point;
      const b = e.points[i] as Point;
      length += Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    }
  }
  const crossings = crossingsOf(edges).points;
  return { crossings, bends, length: Math.round(length * PARTS_PER_PX) / PARTS_PER_PX };
}
