import { ROUTE } from "../../theme/geometry.ts";
import { routeGutter } from "../gutter.ts";
import type { PLayer } from "../place.ts";
import { EPS, type Gap, GRID, type Plan, type RouteExtra, TRACK_MIN, type Visit } from "./types.ts";
import { buildVisits } from "./visits.ts";

/**
 * How many times the gutters are built again while stranded labels move to other gutters
 * of their paths: a bound that ends the search, past what a path's gutters need.
 */
const LABEL_ROUNDS = 12;

/** The gutters of one round: their visits, how many rows each holds, and the labels none could seat. */
interface Round {
  gutters: Visit[][];
  rows: number[];
  stranded: string[];
}

/** Builds every gutter once, with each label kept out of the gutters `moved` turned it away from. */
function routeGutters(
  plans: Plan[],
  ctx: { layers: PLayer[]; pitch: number; sides: number[][] },
  moved: Map<string, Set<number>>,
): Round {
  const gutters: Visit[][] = ctx.layers.map(() => []);
  buildVisits(plans, gutters, moved);
  const rows: number[] = [];
  const stranded: string[] = [];
  for (const [g, vs] of gutters.entries()) {
    const r = routeGutter(vs, ctx.pitch, ctx.sides[g]);
    rows.push(r.rows);
    stranded.push(...r.stranded);
  }
  return { gutters, rows, stranded };
}

/**
 * Turns each stranded label away from its gutter. Whether another round is needed: a
 * label has a gutter it has not tried, or has just tried them all and goes back.
 */
function moveStranded(
  byId: Map<string, Plan>,
  stranded: string[],
  tried: { moved: Map<string, Set<number>>; back: Set<string> },
): boolean {
  let again = false;
  for (const id of stranded) {
    const pl = byId.get(id);
    if (pl === undefined) continue;
    const gs = tried.moved.get(id) ?? new Set<number>();
    gs.add(pl.labelAt);
    tried.moved.set(id, gs);
    if (gs.size < pl.gutters.length) again = true;
    else if (!tried.back.has(id)) {
      tried.back.add(id);
      again = true;
    }
  }
  return again;
}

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
  // `back` holds the labels that have tried every gutter of their path, back on their longest run.
  const tried = { moved: new Map<string, Set<number>>(), back: new Set<string>() };
  let r: Round = { gutters: [], rows: [], stranded: [] };
  for (let round = 0; round < LABEL_ROUNDS; round++) {
    r = routeGutters(plans, { layers, pitch, sides }, tried.moved);
    if (!moveStranded(byId, r.stranded, tried)) break;
  }
  const blocked = new Map<string, number[]>();
  for (const id of r.stranded) blocked.set(id, [...(byId.get(id)?.gutters ?? [])]);
  return { gutters: r.gutters, rows: r.rows, blocked };
}

/** The gaps of a layer, from the left: one left of each node and one past the last, each with what no track may take. */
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
  // Tracks sit on the grid, TRACK_MIN apart, outside the forbidden spans.
  let n = 0;
  let last = Number.NEGATIVE_INFINITY;
  for (let x = Math.ceil(gap.lo / GRID - EPS) * GRID; x <= gap.hi + EPS; x += GRID) {
    if (x - last < TRACK_MIN - EPS || inSpans(x, gap.forbid)) continue;
    n++;
    last = x;
  }
  return n;
}

/** The key of a gap: its layer and the node it lies left of. */
export const gapKey = (g: Gap) => `${g.layer}:${g.k}`;
