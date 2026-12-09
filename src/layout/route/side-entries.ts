// Side entries (DECISIONS.md, "Edges meet any side"): the edges that arrive at their target by a left or
// right side, each turning at a height of its own.

import { GRID } from "../../core/geometry.ts";
import { portInset } from "../../shapes/index.ts";
import { ROUTE } from "../base/sizes.ts";
import { centreX, type PLayer, type PNode } from "../place/across.ts";
import { sidePitch } from "../place/sideways.ts";
import { spreadOf } from "./assign.ts";
import { besideSide, wallsFirst } from "./side-common.ts";
import { crossSpans, inSpans, nearestFree, type Shut, wallSpans } from "./spans.ts";
import { direct, mayEnter, sideways, statedFirst } from "./traits.ts";
import {
  addRun,
  type Beside,
  corridorOf,
  corridorTurn,
  type GapRuns,
  nearEnd,
  neighbourSides,
  runFits,
  runsAcross,
  type Turning,
  trackCrossed,
} from "./turns.ts";
import { EPS, type Plan, type RouteExtra, type Side, TRACK_MIN, type WallRoom } from "./types.ts";

/** The side of its target a side entry arrives by: the one that faces the source or the corridor, or a stated side away. */
function entrySide(pl: Plan, corridor: number | undefined): Turning | undefined {
  const { u, v } = pl;
  let left = corridor !== undefined ? corridor > v.x + v.w : u.x >= v.x + v.w;
  let right = corridor !== undefined ? corridor < v.x : u.x + u.w <= v.x;
  const into = pl.edge.in;
  const away = sideways(into) && corridor === undefined && !(into === "right" ? left : right);
  if (away) {
    left = into === "right";
    right = !left;
  }
  if (!left && !right) return undefined;
  // The side of the target that faces the source.
  return { side: left ? "right" : "left", away };
}

/** A side entry's run along the middle of a layer, and the target side it enters. */
interface EntryRun {
  side: string;
  lo: number;
  hi: number;
}

/** What every side entry is chosen against, and what the entries chosen so far hold. */
interface EntryContext {
  plans: Plan[];
  layers: PLayer[];
  shut: Shut;
  forbidThrough: Map<number, [number, number][]>;
  walls: WallRoom[];
  taken: Set<string>;
  /** The runs of the side exits, by gap. */
  gapRuns: GapRuns;
  /** Entries by target side; entries into one side run at heights of their own. */
  entering: Map<string, Plan[]>;
  /** The runs of the entries by gap, which other sides' turns keep apart from. */
  entryRuns: Map<string, EntryRun[]>;
  /** Ports that must sit where a turn is, by node side: they keep the side's spread apart. */
  fixed: Map<string, number[]>;
}

/** A side entry pl may take: its side, its target side's key, the open space beside it and the entries it already holds. */
interface Entry {
  turning: Turning;
  key: string;
  at: Beside;
  already: Plan[];
}

/** May pl enter by a side at all: an edge between two nodes of its own, in layers of its own, left open by the agent? */
function mayEnterBySide(pl: Plan, noSideExit: Set<string>): boolean {
  if (pl.turnIn !== undefined || !mayEnter(pl)) return false;
  if (pl.kind !== "down" && pl.kind !== "up") return false;
  if (pl.bundle !== undefined) return false;
  // An edge between neighbouring layers turns once: by a side exit or a side entry.
  if (pl.between.length === 0 && pl.turn !== undefined) return false;
  // Only between two nodes: a container end is cut at the container's node (DECISIONS.md, "Edges that end at containers").
  return pl.edge.from === pl.u.id && pl.edge.to === pl.v.id && !noSideExit.has(pl.edge.id);
}

/** Does a turn at x keep clear of the gap's other runs and of the other entries into its side? */
function entryFits(entry: Entry, x: number, ctx: EntryContext): boolean {
  const a = Math.min(x, entry.at.edge);
  const b = Math.max(x, entry.at.edge);
  return (
    runFits(ctx.gapRuns, entry.at.gap, a, b) &&
    (ctx.entryRuns.get(entry.at.gap) ?? []).every(
      (r) => r.side === entry.key || b + TRACK_MIN <= r.lo || a - TRACK_MIN >= r.hi,
    ) &&
    entry.already.every((o) => Math.abs((o.turnIn ?? 0) - x) >= TRACK_MIN - EPS)
  );
}

/** The pitch the ports of a node side keep: the port pitch, or wider where its ends spread. */
function pitchOn(plans: Plan[], n: PNode, side: Side): number {
  const ends = plans.filter(
    (o) => (o.u === n && o.srcSide === side) || (o.v === n && o.dstSide === side),
  ).length;
  return Math.max(ROUTE.portPitch, spreadOf(n, ends));
}

/**
 * Where a side entry that comes from its source's top or bottom turns: below the source's
 * centre, or moved toward the target until it keeps clear of the other turns' runs and of
 * the ports a turn fixed on the source's side. A port on the source's top keeps clear of
 * band labels there, the edge into a lower layer passes the band labels above it, and the
 * edge crosses no wall across that does not let it through.
 */
function searchedX(pl: Plan, entry: Entry, ctx: EntryContext): number | undefined {
  const { u, v } = pl;
  const plo = Math.max(entry.at.lo, u.x + portInset(u.w));
  const phi = Math.min(entry.at.hi, u.x + u.w - portInset(u.w));
  if (phi < plo) return undefined;
  const spans = [
    ...crossSpans(ctx.shut, Math.min(u.layer, v.layer)),
    ...wallSpans(ctx.walls, pl, pl.gutters),
  ];
  const ports = ctx.fixed.get(`${u.id}:${pl.srcSide}`) ?? [];
  const pitch = pitchOn(ctx.plans, u, pl.srcSide);
  const clear = (c: number) =>
    !inSpans(c, spans) &&
    entryFits(entry, c, ctx) &&
    ports.every((p) => Math.abs(p - c) >= pitch - EPS);
  const outside = (c: number) => c < plo - EPS || c > phi + EPS;
  let x = nearestFree(centreX(u), plo, phi, spans);
  const dir = entry.at.edge > x ? GRID : -GRID;
  while (!outside(x) && !clear(x)) x += dir;
  return outside(x) ? undefined : x;
}

/**
 * The x a side entry turns at: the corridor's track, where it lies in the open beside the
 * target and clear of what the target's layer forbids, a frame's side among it;
 * for a stated side away, the near end of the open space; else searched for.
 */
function entryX(pl: Plan, entry: Entry, ctx: EntryContext): number | undefined {
  const corridor = pl.between.length > 0 ? pl.gapX[pl.gapX.length - 1] : undefined;
  if (corridor !== undefined) {
    // The turn runs up or down through the target's layer: it keeps out of what that layer forbids.
    return corridorTurn(corridor, entry.at, ctx.forbidThrough.get(pl.v.layer) ?? []);
  }
  if (entry.turning.away) return nearEnd(entry.at, entry.turning.side);
  return searchedX(pl, entry, ctx);
}

/** The side of its target pl may enter by, before where it turns is known. */
function entryOf(pl: Plan, ctx: EntryContext): Entry | undefined {
  const { v } = pl;
  const corridor = corridorOf(pl, pl.gapX.length - 1);
  if (corridor === null) return undefined;
  const turning = entrySide(pl, corridor);
  if (turning === undefined) return undefined;
  const key = `${v.id}:${turning.side}`;
  if (ctx.taken.has(key)) return undefined;
  if (pl.edge.in !== undefined && pl.edge.in !== turning.side) return undefined;
  const already = ctx.entering.get(key) ?? [];
  if (already.length > 0 && sidePitch(already.length + 1, v.h) === undefined) return undefined;
  return { turning, key, at: besideSide(ctx.layers, v, turning.side), already };
}

/** The side entry pl may take, and where it turns: undefined when it may take none. */
function sideEntryOf(pl: Plan, ctx: EntryContext): { entry: Entry; x: number } | undefined {
  const entry = entryOf(pl, ctx);
  if (entry === undefined) return undefined;
  const x = entryX(pl, entry, ctx);
  if (x === undefined || !entryFits(entry, x, ctx)) return undefined;
  // No edge runs up or down through the target's layer between it and the turn.
  if (trackCrossed(ctx.plans, pl.v.layer, entry.at, x)) return undefined;
  if (runsAcross(ctx.plans, pl, pl.gutters[pl.gutters.length - 1] ?? pl.v.layer, x))
    return undefined;
  return { entry, x };
}

/** pl enters by its side entry at x, and leaves the fan-in it would have joined. */
function enter(pl: Plan, chosen: { entry: Entry; x: number }, ctx: EntryContext): void {
  const { entry, x } = chosen;
  const fan = pl.fanIn;
  if (fan !== undefined) {
    fan.members = fan.members.filter((m) => m !== pl);
    if (fan.members.length < ROUTE.bundleMin) for (const m of fan.members) m.fanIn = undefined;
    pl.fanIn = undefined;
  }
  pl.dstSide = entry.turning.side;
  pl.turnIn = x;
  if (entry.turning.away) pl.away = true;
  ctx.entering.set(entry.key, [...entry.already, pl]);
  const run = { side: entry.key, lo: Math.min(x, entry.at.edge), hi: Math.max(x, entry.at.edge) };
  ctx.entryRuns.set(entry.at.gap, [...(ctx.entryRuns.get(entry.at.gap) ?? []), run]);
  if (direct(pl)) fix(ctx.fixed, `${pl.u.id}:${pl.srcSide}`, x);
}

/** Adds a port that must sit at x to a node side. */
function fix(fixed: Map<string, number[]>, k: string, x: number): void {
  fixed.set(k, [...(fixed.get(k) ?? []), x]);
}

/** What side entries start from: the sides the side exits and the edges to neighbours took, and the exits' runs and ports. */
function entryContext(plans: Plan[], layers: PLayer[], extra: RouteExtra): EntryContext {
  const ctx: EntryContext = {
    plans,
    layers,
    shut: extra,
    forbidThrough: extra.forbidThrough,
    walls: extra.walls,
    taken: neighbourSides(plans),
    gapRuns: new Map(),
    entering: new Map(),
    entryRuns: new Map(),
    fixed: new Map(),
  };
  for (const pl of plans) {
    if (pl.turn === undefined) continue;
    ctx.taken.add(`${pl.u.id}:${pl.srcSide}`);
    const at = besideSide(layers, pl.u, pl.srcSide);
    addRun(ctx.gapRuns, at.gap, pl.turn, at.edge);
  }
  for (const pl of plans) {
    if (pl.turn !== undefined && direct(pl)) fix(ctx.fixed, `${pl.v.id}:${pl.dstSide}`, pl.turn);
  }
  return ctx;
}

/**
 * Side entries (DECISIONS.md, "Edges meet any side"), for edges that could not leave by a side: an edge between
 * neighbouring layers whose target lies wholly left or right of its source runs
 * straight out of the source's top or bottom, beside the target, and turns into the
 * target's facing side at the middle of its layer: one bend, where a route through the
 * gutter takes two. The target's side must hold no side exit or edge to a neighbour;
 * several entries share it, each at its own height (assemble), as many as fit at the
 * side's pitch. The vertical part must run in the open beside the target, clear of
 * its neighbour, of every edge through that gap and of every other edge's run across
 * the gutter, and an edge that would have joined a fan-in leaves it. The turn starts below the source's centre, or moves
 * toward the target until it keeps clear of the other turns. An edge that skips
 * layers enters by a side where its corridor lies in the open beside its target, and
 * turns out of the corridor.
 */
export function chooseSideEntries(plans: Plan[], layers: PLayer[], extra: RouteExtra): void {
  const { noSideExit } = extra;
  const ctx = entryContext(plans, layers, extra);
  // An edge's run across the gutter can stop another's turn until that edge enters by a
  // side too, so the pass repeats while it adds an entry.
  for (let added = true; added; ) {
    added = false;
    for (const pl of wallsFirst(statedFirst(plans), extra.walls, "target")) {
      if (!mayEnterBySide(pl, noSideExit)) continue;
      const chosen = sideEntryOf(pl, ctx);
      if (chosen === undefined) continue;
      enter(pl, chosen, ctx);
      added = true;
    }
  }
}
