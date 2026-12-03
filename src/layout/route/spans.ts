import { EPS, GRID, type Plan, type WallRoom } from "./types.ts";
import { clamp, snap } from "./util.ts";

/** Is x inside one of the spans? */
export function inSpans(x: number, spans: [number, number][]): boolean {
  return spans.some(([a, b]) => x > a - EPS && x < b + EPS);
}

/** The parts of [lo, hi] outside the spans, in order. */
export function freeParts(lo: number, hi: number, spans: [number, number][]): [number, number][] {
  let parts: [number, number][] = [[lo, hi]];
  for (const [a, b] of spans) {
    const next: [number, number][] = [];
    for (const [p, q] of parts) {
      if (b <= p || a >= q) next.push([p, q]);
      else {
        if (a > p) next.push([p, a]);
        if (b < q) next.push([b, q]);
      }
    }
    parts = next;
  }
  return parts;
}

/** The point on the grid nearest x, inside [lo, hi] and outside the spans; x if there is none. */
export function nearestFree(x: number, lo: number, hi: number, spans: [number, number][]): number {
  const start = snap(clamp(x, lo, hi));
  for (let d = 0; d <= hi - lo + GRID; d += GRID) {
    for (const c of d === 0 ? [start] : [start - d, start + d]) {
      if (c >= lo - EPS && c <= hi + EPS && !inSpans(c, spans)) return c;
    }
  }
  return start;
}

/** The spans of the walls across in these gutters that do not let pl through: no part of pl may cross one up or down. */
export function wallSpans(walls: WallRoom[], pl: Plan, gutters: number[]): [number, number][] {
  return walls
    .filter((w) => gutters.includes(w.gutter) && !w.lets.has(pl.edge.id))
    .map((w): [number, number] => [w.x0, w.x1]);
}
