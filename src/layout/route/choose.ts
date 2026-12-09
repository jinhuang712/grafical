// How each path of the layered routing takes its gaps: the corridor a team of mates shares through the layers it
// passes, ranked by travel, crossings and text (specs/routing.md), and the gap per layer where every corridor is full.

import { GRID } from "../../core/geometry.ts";
import { portInset } from "../../shapes/index.ts";
import { ROUTE } from "../base/sizes.ts";
import { centreX, type PNode } from "../place/across.ts";
import { corridors, foreignBoxes, spanOf } from "./corridors.ts";
import { certainCrossings } from "./crossings.ts";
import { capacity } from "./gaps.ts";
import { gapKey, trackKey } from "./keys.ts";
import { freeParts, wallSpans } from "./spans.ts";
import { CROSS, EPS, type Gap, JOG, type Plan, type RouteExtra } from "./types.ts";
import { clamp, dist, step } from "./util.ts";

/** What the choice of every path's gaps reads and keeps. */
interface Choice {
  plans: Plan[];
  nodes: Map<string, PNode>;
  gapsByLayer: Gap[][];
  extra: RouteExtra;
  /** The tracks each gap holds so far, by gap key. */
  load: Map<string, Set<string>>;
  /** The unlabelled edges that leave one node side past the same layers, by mate key. */
  mates: Map<string, Plan[]>;
  /** The corridor each team of mates took, by its left end. */
  chosen: Map<string, number>;
}

/** pl takes gap as its next gap, and a track there. */
function take(c: Choice, pl: Plan, gap: Gap): void {
  const key = trackKey(pl, [...pl.gaps, gap]);
  pl.gaps.push(gap);
  const k = gapKey(gap);
  const used = c.load.get(k);
  if (used === undefined) c.load.set(k, new Set([key]));
  else used.add(key);
}

/** Does gap have room for pl's track after `gaps`: a track it shares, or one more? */
function room(c: Choice, pl: Plan, gaps: Gap[], gap: Gap): boolean {
  const key = trackKey(pl, [...gaps, gap]);
  const used = c.load.get(gapKey(gap));
  return used === undefined || used.has(key) || used.size < capacity(gap);
}

/**
 * The unlabelled edges that leave one node side past the same layers choose one
 * corridor together, so that they pass those layers side by side, or as one trunk,
 * and part near their ends. A labelled edge finds its own, where its label has room.
 */
const mateKey = (pl: Plan) =>
  pl.label === undefined ? `${pl.u.id}:${pl.srcSide}|${pl.between.join(",")}` : undefined;

/** The teams of mates that choose one corridor together, by mate key. */
function matesOf(plans: Plan[]): Map<string, Plan[]> {
  const mates = new Map<string, Plan[]>();
  for (const pl of plans) {
    const k = mateKey(pl);
    if (k === undefined || pl.between.length === 0) continue;
    const list = mates.get(k);
    if (list === undefined) mates.set(k, [pl]);
    else list.push(pl);
  }
  return mates;
}

/** A corridor that one end's ports can reach straight saves that end a jog: two bends at most instead of four. */
const reach = (n: PNode, lo: number, hi: number) =>
  hi >= n.x + portInset(n.w) && lo <= n.x + n.w - portInset(n.w);

/**
 * The x a path's ends would have it pass at. A band spans the content, so an end that
 * meets one lies straight past the other end, and every corridor reaches it
 * (DECISIONS.md, "Edges that end at containers").
 */
function endsOf(pl: Plan, extra: RouteExtra): { xs: number; xt: number } {
  const band = extra.bandEnds.get(pl.edge.id);
  const fromBand = band?.from === true && band.to !== true;
  const toBand = band?.to === true && band.from !== true;
  return {
    xs: fromBand ? centreX(pl.v) : centreX(pl.u),
    xt: toBand ? centreX(pl.u) : centreX(pl.v),
  };
}

/** A corridor and what it costs: the travel of every mate, and how far it moves the source. */
interface Corridor {
  lo: number;
  hi: number;
  travel: number;
  move: number;
  /** Whether its runs along the gutters cross a text. */
  text: boolean;
}

/** What a mate pays for the corridor [lo, hi] that the team passes at x. */
function mateCost(c: Choice, m: Plan, span: [number, number], x: number): number {
  const [lo, hi] = span;
  const toBand = c.extra.bandEnds.get(m.edge.id)?.to === true;
  return (
    dist(toBand ? centreX(m.u) : centreX(m.v), lo, hi) +
    (toBand || reach(m.v, lo, hi) ? 0 : JOG) +
    CROSS * certainCrossings(c.plans, m, x) +
    CROSS * foreignBoxes(c.extra.boxes, m, x)
  );
}

/** The corridor [lo, hi] cut to the side of the object an edge is stated to pass. */
function onSideOf(pl: Plan, c: Choice, span: [number, number]): [number, number] {
  const via = pl.edge.via;
  const beyond = via === undefined ? undefined : spanOf(via.object, c.nodes, c.extra.boxes);
  const [lo, hi] = span;
  if (via === undefined || beyond === undefined) return [lo, hi];
  if (via.side === "left") return [lo, Math.min(hi, beyond[0])];
  return [Math.max(lo, beyond[1]), hi];
}

/** Whether the corridor [lo, hi] holds a track for each of the team in every layer pl passes: a trunk is one. */
function holdsTeam(pl: Plan, c: Choice, [lo, hi]: [number, number], team: Plan[]): boolean {
  const tracks = new Set(team.map((m) => m.bundle ?? m)).size;
  return pl.between.every((m) =>
    (c.gapsByLayer[m] ?? []).some(
      (g) =>
        g.lo <= lo + EPS &&
        g.hi >= hi - EPS &&
        capacity({ ...g, lo: Math.max(g.lo, lo), hi: Math.min(g.hi, hi) }) >= tracks,
    ),
  );
}

/** Whether pl, passing at x, would run along its first or last gutter across a text that lies there. */
function overText(pl: Plan, c: Choice, x: number): boolean {
  const { xs, xt } = endsOf(pl, c.extra);
  const across = (g: number | undefined, a: number, b: number) =>
    (c.extra.gutterTexts[g ?? -1] ?? []).some(
      ([lo, hi]) => lo < Math.max(a, b) && hi > Math.min(a, b),
    );
  return across(pl.gutters[0], xs, x) || across(pl.gutters[pl.gutters.length - 1], x, xt);
}

/**
 * The corridors pl may take that hold its team, best first: one a mate already took, then one whose runs along
 * the gutters cross no text, then the least travel, then the shortest move of the source,
 * then the leftmost. The edge goes on into the lower end's top side, past any band label
 * there, and crosses no wall across that does not let it through.
 */
function rankedCorridors(pl: Plan, c: Choice, xs: number): Corridor[] {
  const k = mateKey(pl);
  const team = (k === undefined ? undefined : c.mates.get(k)) ?? [pl];
  const taken = k === undefined ? undefined : c.chosen.get(k);
  const fromBand = c.extra.bandEnds.get(pl.edge.id)?.from === true;
  const lower = [
    ...(c.extra.forbidTop.get(Math.max(pl.u.layer, pl.v.layer)) ?? []),
    ...wallSpans(c.extra.walls, pl, pl.gutters),
  ];
  return corridors(pl.between, c.gapsByLayer)
    .map((s) => onSideOf(pl, c, s))
    .filter(([lo, hi]) => hi > lo)
    .flatMap(([lo, hi]) => freeParts(lo, hi, lower))
    .filter((s) => holdsTeam(pl, c, s, team))
    .map(([lo, hi]) => ({
      lo,
      hi,
      travel:
        dist(xs, lo, hi) +
        (fromBand || reach(pl.u, lo, hi) ? 0 : JOG) +
        team.reduce((s, m) => s + mateCost(c, m, [lo, hi], clamp(xs, lo, hi)), 0),
      move: dist(xs, lo, hi),
      text: overText(pl, c, clamp(xs, lo, hi)),
    }))
    .sort(
      (a, b) =>
        Number(b.lo === taken) - Number(a.lo === taken) ||
        Number(a.text) - Number(b.text) ||
        a.travel - b.travel ||
        a.move - b.move ||
        a.lo - b.lo,
    );
}

/** The x an end's port meets the corridor [lo, hi] at, straight, if its ports reach it. */
function meetAt(n: PNode, x: number, span: [number, number]): number | undefined {
  const [lo, hi] = span;
  if (!reach(n, lo, hi)) return undefined;
  return clamp(x, Math.max(lo, n.x + portInset(n.w)), Math.min(hi, n.x + n.w - portInset(n.w)));
}

/**
 * Where pl runs down the corridor s: where an end's ports can meet it straight, if one
 * can, and ROUTE.passClear from the nodes it passes where the corridor has room. An end
 * of the corridor that is no node's but what a layer forbids, a frame's side or a text,
 * holds its own clearance: the corridor keeps a grid step inside it.
 */
function corridorX(pl: Plan, s: Corridor, ends: { xs: number; xt: number }): number {
  const extra = ROUTE.passClear - ROUTE.gapPad;
  const byNode = (x: number) =>
    pl.gaps.some((g) => Math.abs(g.lo - x) < EPS || Math.abs(g.hi - x) < EPS);
  const keep = (x: number) => (byNode(x) ? extra : GRID);
  let clo = Number.isFinite(s.lo) ? s.lo + keep(s.lo) : s.lo;
  let chi = Number.isFinite(s.hi) ? s.hi - keep(s.hi) : s.hi;
  if (chi < clo) {
    clo = (s.lo + s.hi) / 2;
    chi = clo;
  }
  const straight = (span: [number, number]) =>
    meetAt(pl.u, ends.xs, span) ?? meetAt(pl.v, ends.xt, span);
  return straight([clo, chi]) ?? straight([s.lo, s.hi]) ?? step(ends.xs, clo, chi);
}

/** The gap of each layer pl passes that holds the corridor s, while each has room; fewer when one has none. */
function gapsAlong(pl: Plan, c: Choice, s: Corridor): Gap[] {
  const gaps: Gap[] = [];
  for (const m of pl.between) {
    const gap = (c.gapsByLayer[m] ?? []).find((g) => g.lo <= s.lo + EPS && g.hi >= s.hi - EPS);
    if (gap === undefined || !room(c, pl, gaps, gap)) break;
    gaps.push(gap);
  }
  return gaps;
}

/** pl takes the best corridor that has room in every layer it passes; false when none has. */
function takeCorridor(pl: Plan, c: Choice): boolean {
  const ends = endsOf(pl, c.extra);
  const k = mateKey(pl);
  for (const s of rankedCorridors(pl, c, ends.xs)) {
    const gaps = gapsAlong(pl, c, s);
    if (gaps.length !== pl.between.length) continue;
    for (const gap of gaps) take(c, pl, gap);
    if (k !== undefined) c.chosen.set(k, s.lo);
    const at = corridorX(pl, s, ends);
    pl.ideal = [ends.xs, ...gaps.map(() => at), ends.xt];
    return true;
  }
  return false;
}

/** The gap of layer m with room for pl nearest its way from `cur` to its target at xt. */
function nearestGap(
  pl: Plan,
  c: Choice,
  m: number,
  way: { cur: number; xt: number },
): Gap | undefined {
  let best: Gap | undefined;
  let bestCost = Number.POSITIVE_INFINITY;
  let bestMove = Number.POSITIVE_INFINITY;
  for (const gap of c.gapsByLayer[m] ?? []) {
    if (gap.hi < gap.lo || !room(c, pl, pl.gaps, gap)) continue;
    const travel = dist(way.cur, gap.lo, gap.hi) + dist(way.xt, gap.lo, gap.hi);
    const move = dist(way.cur, gap.lo, gap.hi);
    if (travel < bestCost - EPS || (Math.abs(travel - bestCost) <= EPS && move < bestMove)) {
      best = gap;
      bestCost = travel;
      bestMove = move;
    }
  }
  return best;
}

/** With every corridor full, pl takes a gap per layer, each the one closest to its way. */
function takeGaps(pl: Plan, c: Choice): void {
  const { xs, xt } = endsOf(pl, c.extra);
  const ideal = [xs];
  let cur = xs;
  for (const m of pl.between) {
    const best = nearestGap(pl, c, m, { cur, xt });
    if (best === undefined) continue;
    take(c, pl, best);
    cur = step(cur, best.lo, best.hi);
    ideal.push(cur);
  }
  ideal.push(xt);
  pl.ideal = ideal;
}

/**
 * The gaps each path takes through the layers it crosses. A path that skips layers
 * takes one corridor: an x span that is free in every layer it passes, the one
 * closest to its way, so that it passes them all as one straight edge.
 * Only when every corridor is full does it pick a gap per layer, each the one
 * closest to its way. Edges choose in id order. The outer gaps are never full, so
 * every path finds one.
 */
export function chooseGaps(
  plans: Plan[],
  nodes: Map<string, PNode>,
  gapsByLayer: Gap[][],
  extra: RouteExtra,
): void {
  const c: Choice = {
    plans,
    nodes,
    gapsByLayer,
    extra,
    load: new Map(),
    mates: matesOf(plans),
    chosen: new Map(),
  };
  for (const pl of plans) {
    if (pl.between.length === 0) continue;
    if (!takeCorridor(pl, c)) takeGaps(pl, c);
  }
}
