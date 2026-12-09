// Side exits (DECISIONS.md, "Edges meet any side"): the edges that leave their source by a left or right side
// and turn once into the target or into their corridor.

import { portInset } from "../../shapes/index.ts";
import { centreX, type PLayer } from "../place/across.ts";
import { besideSide, wallsFirst } from "./side-common.ts";
import { crossSpans, inSpans, nearestFree, type Shut, wallSpans } from "./spans.ts";
import { mayExit, sideways, statedFirst } from "./traits.ts";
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
import { EPS, type Plan, type RouteExtra, type WallRoom } from "./types.ts";

/** The side of its source a side exit leaves by: the one that faces the target or the corridor, or a stated side away. */
function exitSide(pl: Plan, corridor: number | undefined): Turning | undefined {
  const { u, v } = pl;
  let left = corridor !== undefined ? corridor < u.x : v.x + v.w <= u.x;
  let right = corridor !== undefined ? corridor > u.x + u.w : v.x >= u.x + u.w;
  const out = pl.edge.out;
  const away = sideways(out) && corridor === undefined && !(out === "left" ? left : right);
  if (away) {
    left = out === "left";
    right = !left;
  }
  if (!left && !right) return undefined;
  return { side: left ? "left" : "right", away };
}

/** What every side exit is chosen against. */
interface ExitContext {
  plans: Plan[];
  layers: PLayer[];
  shut: Shut;
  forbidThrough: Map<number, [number, number][]>;
  walls: WallRoom[];
  taken: Set<string>;
  gapRuns: GapRuns;
}

/** May pl leave by a side at all: an edge between layers of its own, left open by the agent? */
function mayLeaveBySide(pl: Plan, noSideExit: Set<string>): boolean {
  if (pl.kind !== "down" && pl.kind !== "up") return false;
  if (pl.bundle !== undefined || pl.fanIn !== undefined) return false;
  return !noSideExit.has(pl.edge.id) && mayExit(pl);
}

/** Where a side exit's turn into the target's centre stands, past the band labels above the lower of the two layers and the walls across it may not cross. */
function intoTarget(pl: Plan, at: Beside, ctx: ExitContext): number | undefined {
  const { u, v } = pl;
  const plo = Math.max(at.lo, v.x + portInset(v.w));
  const phi = Math.min(at.hi, v.x + v.w - portInset(v.w));
  if (phi < plo) return undefined;
  const spans = [
    ...crossSpans(ctx.shut, Math.min(u.layer, v.layer)),
    ...wallSpans(ctx.walls, pl, pl.gutters),
  ];
  const x = nearestFree(centreX(v), plo, phi, spans);
  if (x < plo - EPS || x > phi + EPS || inSpans(x, spans)) return undefined;
  return x;
}

/**
 * The x a side exit turns at: the corridor's track, where it lies in the open beside the
 * source and clear of what the source's layer forbids, a frame's side among it; for a
 * stated side away, the near end of the open space; else into the target's centre.
 */
function exitX(pl: Plan, turning: Turning, at: Beside, ctx: ExitContext): number | undefined {
  const corridor = pl.between.length > 0 ? pl.gapX[0] : undefined;
  if (corridor !== undefined) {
    // The turn runs up or down through the source's layer: it keeps out of what that layer forbids.
    return corridorTurn(corridor, at, ctx.forbidThrough.get(pl.u.layer) ?? []);
  }
  if (turning.away) return nearEnd(at, turning.side);
  return intoTarget(pl, at, ctx);
}

/** The side pl may leave its source by: undefined when it may leave by none. */
function exitTurning(pl: Plan, ctx: ExitContext): Turning | undefined {
  const corridor = corridorOf(pl, 0);
  if (corridor === null) return undefined;
  const turning = exitSide(pl, corridor);
  if (turning === undefined || ctx.taken.has(`${pl.u.id}:${turning.side}`)) return undefined;
  if (pl.edge.out !== undefined && pl.edge.out !== turning.side) return undefined;
  return turning;
}

/** The side exit pl may take, and where it turns: undefined when it may take none. */
function sideExitOf(
  pl: Plan,
  ctx: ExitContext,
): { turning: Turning; at: Beside; x: number } | undefined {
  const { u } = pl;
  const turning = exitTurning(pl, ctx);
  if (turning === undefined) return undefined;
  const at = besideSide(ctx.layers, u, turning.side);
  const x = exitX(pl, turning, at, ctx);
  if (x === undefined) return undefined;
  // No edge runs up or down through the source's layer between it and the turn.
  if (!runFits(ctx.gapRuns, at.gap, Math.min(x, at.edge), Math.max(x, at.edge))) return undefined;
  if (trackCrossed(ctx.plans, u.layer, at, x)) return undefined;
  if (runsAcross(ctx.plans, pl, pl.gutters[0] ?? u.layer, x)) return undefined;
  return { turning, at, x };
}

/**
 * An edge into the next layer up or down, to a node wholly on one side of its
 * source, leaves from that side of the source and turns once into the target: an
 * L with one bend, where leaving from the bottom takes a Z with two. It needs the
 * source's layer clear between the two: no node and no gap track, and room for the
 * turn beside the next node, and no other edge may run across the gutter at the
 * turn. Fan-outs and fan-ins keep their shared port, a node side takes one side
 * exit at most, and a side with an edge to a neighbour takes none. The turn goes
 * into the target's centre where it can, past band labels. An edge that skips
 * layers leaves by a side where its corridor lies in the open beside its source, and
 * turns into the corridor. After the edges with a stated side, an edge whose top or bottom
 * would cross a wall across it may not cross chooses first.
 */
export function chooseSideExits(plans: Plan[], layers: PLayer[], extra: RouteExtra): void {
  const { noSideExit } = extra;
  const ctx: ExitContext = {
    plans,
    layers,
    shut: extra,
    forbidThrough: extra.forbidThrough,
    walls: extra.walls,
    taken: neighbourSides(plans),
    gapRuns: new Map(),
  };
  for (const pl of wallsFirst(statedFirst(plans), extra.walls, "source")) {
    if (!mayLeaveBySide(pl, noSideExit)) continue;
    const exit = sideExitOf(pl, ctx);
    if (exit === undefined) continue;
    pl.srcSide = exit.turning.side;
    pl.turn = exit.x;
    if (exit.turning.away) pl.away = true;
    ctx.taken.add(`${pl.u.id}:${exit.turning.side}`);
    addRun(ctx.gapRuns, exit.at.gap, exit.x, exit.at.edge);
  }
}
