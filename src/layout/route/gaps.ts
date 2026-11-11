import { ROUTE } from "../../theme/geometry.ts";
import { routeGutter } from "../gutter.ts";
import type { PLayer } from "../place.ts";
import { EPS, type Gap, type Plan, type RouteExtra, TRACK_MIN, type Visit } from "./types.ts";
import { buildVisits } from "./visits.ts";

/**
 * The layers and labels of every gutter. A label that its gutter cannot hold clear of
 * every other edge moves to the next gutter of its path. Once it has tried them all, no
 * edge moves for it: it sits in the slot that costs least on its longest run, and it is
 * returned as blocked (specs/decisions, "A label moves no node and no edge").
 */
export function channels(
  plans: Plan[],
  layers: PLayer[],
  pitch: number,
  sides: number[][],
): { gutters: Visit[][]; rows: number[]; blocked: Map<string, number[]> } {
  const byId = new Map(plans.map((p) => [p.edge.id, p]));
  const moved = new Map<string, Set<number>>();
  /** Labels that have tried every gutter of their path, back on their longest run. */
  const back = new Set<string>();
  let gutters: Visit[][] = [];
  let rows: number[] = [];
  let stranded: string[] = [];
  for (let round = 0; round < 12; round++) {
    gutters = layers.map(() => []);
    buildVisits(plans, gutters, moved);
    rows = [];
    stranded = [];
    for (const [g, vs] of gutters.entries()) {
      const r = routeGutter(vs, pitch, sides[g]);
      rows.push(r.rows);
      stranded.push(...r.stranded);
    }
    let again = false;
    for (const id of stranded) {
      const pl = byId.get(id);
      if (pl === undefined) continue;
      const tried = moved.get(id) ?? new Set<number>();
      tried.add(pl.labelAt);
      moved.set(id, tried);
      if (tried.size < pl.gutters.length) again = true;
      else if (!back.has(id)) {
        back.add(id);
        again = true;
      }
    }
    if (!again) break;
  }
  const blocked = new Map<string, number[]>();
  for (const id of stranded) blocked.set(id, [...(byId.get(id)?.gutters ?? [])]);
  return { gutters, rows, blocked };
}

export function gapsOf(l: PLayer, extra: RouteExtra): Gap[] {
  const pad = ROUTE.gapPad;
  const gaps: Gap[] = [];
  const top = extra.forbidTop.get(l.index) ?? [];
  const forbid = (k: number) => [...top, ...(extra.forbidGap.get(`${l.index}:${k}`) ?? [])];
  let lo = Number.NEGATIVE_INFINITY;
  l.nodes.forEach((n, k) => {
    gaps.push({ layer: l.index, k, lo, hi: n.x - pad, forbid: forbid(k) });
    lo = n.x + n.w + pad;
  });
  const k = l.nodes.length;
  gaps.push({ layer: l.index, k, lo, hi: Number.POSITIVE_INFINITY, forbid: forbid(k) });
  return gaps;
}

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

/** How many vertical tracks a gap holds. Outer gaps are open, so they hold any number. */
export function capacity(gap: Gap): number {
  if (!Number.isFinite(gap.lo) || !Number.isFinite(gap.hi)) return Number.POSITIVE_INFINITY;
  if (gap.forbid.length === 0) return Math.floor((gap.hi - gap.lo) / TRACK_MIN + EPS) + 1;
  // Tracks sit on the 4 px grid, TRACK_MIN apart, outside the forbidden spans.
  let n = 0;
  let last = Number.NEGATIVE_INFINITY;
  for (let x = Math.ceil(gap.lo / 4 - EPS) * 4; x <= gap.hi + EPS; x += 4) {
    if (x - last < TRACK_MIN - EPS || inSpans(x, gap.forbid)) continue;
    n++;
    last = x;
  }
  return n;
}

export const gapKey = (g: Gap) => `${g.layer}:${g.k}`;
