import type { PLayer, PNode } from "../place/across.ts";
import { inSpans } from "./spans.ts";
import { EPS, type Plan, type Side, TRACK_MIN } from "./types.ts";

// What side exits and side entries share -----------------------------------

/**
 * Whether an edge other than pl runs across x in gutter g, judged from where the
 * placement puts its ends and gaps. A side exit or side entry runs down the whole
 * gutter at x, so such an edge would cross it.
 */
export function runsAcross(plans: Plan[], pl: Plan, g: number, x: number): boolean {
  return plans.some((o) => {
    if (o === pl || o.turn !== undefined || o.turnIn !== undefined) return false;
    const j = o.gutters.indexOf(g);
    if (j < 0) return false;
    const a = o.ideal[j] ?? x;
    const b = o.ideal[j + 1] ?? x;
    return Math.min(a, b) < x - EPS && Math.max(a, b) > x + EPS;
  });
}

/**
 * The runs of side turns along the middle of a layer, by gap (`${row}:${k}`). A gap may hold
 * several, so long as their runs keep apart: then no two run along one line, and no
 * turn's vertical part crosses another's run.
 */
export type GapRuns = Map<string, [number, number][]>;

/** Does the run from a to b keep apart from every run of the gap? */
export function runFits(runs: GapRuns, gap: string, a: number, b: number): boolean {
  return (runs.get(gap) ?? []).every(([lo, hi]) => b + TRACK_MIN <= lo || a - TRACK_MIN >= hi);
}

/** Adds the run from a to b to the gap. */
export function addRun(runs: GapRuns, gap: string, a: number, b: number): void {
  runs.set(gap, [...(runs.get(gap) ?? []), [Math.min(a, b), Math.max(a, b)]]);
}

/** The open space of a layer beside one side of a node, where a side turn may stand. */
export interface Beside {
  /** The span a turn may take, a corridor's pad clear of the node and of its neighbour. */
  lo: number;
  hi: number;
  /** The gap's key, `${layer}:${k}`, and its index k. */
  gap: string;
  k: number;
  /** The x of the node's side. */
  edge: number;
}

/** The open space beside the left or the right side of n, `pad` clear of n and of its neighbour. */
export function besideOf(layers: PLayer[], n: PNode, at: { side: Side; pad: number }): Beside {
  const { side, pad } = at;
  const layerNodes = layers[n.layer]?.nodes ?? [];
  const k = layerNodes.indexOf(n);
  if (side === "left") {
    const next = layerNodes[k - 1];
    const lo = next === undefined ? Number.NEGATIVE_INFINITY : next.x + next.w + pad;
    return { lo, hi: n.x - pad, gap: `${n.layer}:${k}`, k, edge: n.x };
  }
  const next = layerNodes[k + 1];
  const hi = next === undefined ? Number.POSITIVE_INFINITY : next.x - pad;
  return { lo: n.x + n.w + pad, hi, gap: `${n.layer}:${k + 1}`, k: k + 1, edge: n.x + n.w };
}

/** Does a gap track of the layer lie within TRACK_MIN of the run from x to the node's side? */
export function trackCrossed(plans: Plan[], layer: number, at: Beside, x: number): boolean {
  const a = Math.min(x, at.edge) - TRACK_MIN;
  const b = Math.max(x, at.edge) + TRACK_MIN;
  return plans.some((o) =>
    o.gaps.some((g, j) => {
      const gx = o.gapX[j];
      return g.layer === layer && g.k === at.k && gx !== undefined && gx > a && gx < b;
    }),
  );
}

/** The node sides that an edge to a neighbour already uses, as `${node}:${side}`. */
export function neighbourSides(plans: Plan[]): Set<string> {
  const taken = new Set<string>();
  for (const pl of plans) {
    if (pl.kind !== "neighbour") continue;
    taken.add(`${pl.u.id}:${pl.srcSide}`);
    taken.add(`${pl.v.id}:${pl.dstSide}`);
  }
  return taken;
}

/** The side a turn takes, and whether it is a stated side that faces away from the other end. */
export interface Turning {
  side: Side;
  away: boolean;
}

/** The corridor an edge that skips layers turns into or out of, at its first or last gap track: null when it has none. */
export function corridorOf(pl: Plan, at: number): number | undefined | null {
  if (pl.between.length === 0) return undefined;
  return pl.gapX[at] ?? null;
}

/** The corridor's track as a turn, where it lies in the open space and outside the labels. */
export function corridorTurn(
  corridor: number,
  at: Beside,
  labels: [number, number][],
): number | undefined {
  if (corridor < at.lo - EPS || corridor > at.hi + EPS) return undefined;
  return inSpans(corridor, labels) ? undefined : corridor;
}

/** The end of the open space next to the node's side, for a stated side that faces away: undefined when there is no room. */
export function nearEnd(at: Beside, side: Side): number | undefined {
  if (at.hi < at.lo) return undefined;
  return side === "left" ? at.hi : at.lo;
}
