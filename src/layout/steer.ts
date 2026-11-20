// The facts an edge states about its edge, met once the edges are drawn (specs/decisions, "An edge is steered by
// facts and never by coordinates"). A fact that cannot hold leaves the edge as it was and names itself, which refuses
// the write. Nothing here moves a node or another edge.

import type { Edge, EdgeBend } from "../model/objects/edge.ts";
import type { Point, Rect, SceneEdge } from "../scene.ts";
import { simplify } from "./route/index.ts";
import { clear, EPS, flat, type Steering, type World } from "./steer-clear.ts";

export type SteerCode =
  | "via-blocked"
  | "not-straight"
  | "no-trunk"
  | "bend-blocked"
  | "stretch-blocked";

/** Where an edge meets its node: a point on the node's border, and whether the edge comes in across, from a side. */
interface Entry {
  p: Point;
  across: boolean;
}

/** A steered run lands on the 4 px grid that every coordinate of the layout keeps. */
const GRID = 4;
const onGrid = (n: number) => Math.round(n / GRID) * GRID;

/** The side of its node a route's end lies on. */
function sideAt(end: Point, r: Rect): string {
  if (Math.abs(end.x - r.x) < EPS) return "left";
  if (Math.abs(end.x - r.x - r.w) < EPS) return "right";
  if (Math.abs(end.y - r.y) < EPS) return "top";
  return "bottom";
}

/** Where an edge meets its node: the middle of the side it comes in by. */
function entry(line: Point[], r: Rect, stated: string | undefined): Entry {
  const side = stated ?? sideAt(line.at(-1) as Point, r);
  if (side === "left") return { p: { x: r.x, y: r.y + r.h / 2 }, across: true };
  if (side === "right") return { p: { x: r.x + r.w, y: r.y + r.h / 2 }, across: true };
  if (side === "top") return { p: { x: r.x + r.w / 2, y: r.y }, across: false };
  return { p: { x: r.x + r.w / 2, y: r.y + r.h }, across: false };
}

/** Where the trunk's run a-b meets the line square into the entry, or undefined where the run cannot. */
function joinOn(a: Point, b: Point, { p, across }: Entry): Point | undefined {
  // A run into a side comes square to it, so it leaves a run of the other axis.
  if (flat(a, b) === across) return undefined;
  const axis = across ? "y" : "x";
  const lo = Math.min(a[axis], b[axis]);
  const hi = Math.max(a[axis], b[axis]);
  if (p[axis] <= lo + EPS || p[axis] >= hi - EPS) return undefined;
  return across ? { x: a.x, y: p.y } : { x: p.x, y: a.y };
}

/** Whether a join lies outside the stated side of the node, beyond its entry; any join does with no side stated. */
function outside(join: Point, p: Point, stated: string | undefined): boolean {
  if (stated === "left") return join.x < p.x;
  if (stated === "right") return join.x > p.x;
  if (stated === "top") return join.y < p.y;
  if (stated === "bottom") return join.y > p.y;
  return true;
}

/** An edge along a trunk to its own end: the trunk as far as one straight run reaches that end. */
function alongTrunk(
  s: Steering,
  trunk: Point[],
  end: Entry,
  stated: string | undefined,
): Point[] | undefined {
  for (let i = 1; i < trunk.length; i++) {
    const join = joinOn(trunk[i - 1] as Point, trunk[i] as Point, end);
    if (join === undefined || !outside(join, end.p, stated)) continue;
    const points = [...trunk.slice(0, i), join, end.p];
    if (clear(s, points)) return points;
  }
  return undefined;
}

/** The sides to try: the stated one, or with none stated, the side the edge came in by, or the first that reaches the trunk. */
function tries(stated: string | undefined): (string | undefined)[] {
  return stated !== undefined ? [stated] : [undefined, "left", "right", "top", "bottom"];
}

/** An edge along a trunk read from the end they share, into the node `r` at the far end of `own`. */
function joinTrunk(
  s: Steering,
  trunk: Point[],
  own: Point[],
  r: Rect,
  stated: string | undefined,
): Point[] | undefined {
  for (const side of tries(stated)) {
    const line = alongTrunk(s, trunk, entry(own, r, side), side);
    if (line !== undefined) return line;
  }
  return undefined;
}

/** The trunk and every edge that runs with it, whose runs an edge along the trunk may lie on. */
function kinOf(w: World, trunk: SceneEdge): Set<string> {
  const kin = new Set([trunk.id]);
  for (const o of w.edges) if (w.facts.get(o.id)?.with === trunk.id) kin.add(o.id);
  return kin;
}

/** The trunk's edge and this edge, both read from the end they share. */
function plugIn(w: World, e: SceneEdge, fact: Edge, trunk: SceneEdge): Point[] | undefined {
  if (e.label !== undefined || e.step !== undefined) return undefined;
  const s: Steering = { w, e, kin: kinOf(w, trunk) };
  if (e.from === trunk.from) {
    const r = w.nodes.get(e.to);
    return r === undefined ? undefined : joinTrunk(s, trunk.points, e.points, r, fact.in);
  }
  if (e.to !== trunk.to) return undefined;
  const r = w.nodes.get(e.from);
  if (r === undefined) return undefined;
  const line = [...trunk.points].reverse();
  return joinTrunk(s, line, [...e.points].reverse(), r, fact.out)?.reverse();
}

/**
 * The longest inner run whose neighbours lie apart (a turn to slide) or together (a detour to reach),
 * as `neighbours` asks.
 */
function innerRun(points: Point[], neighbours: "apart" | "together"): number | undefined {
  const apart = neighbours === "apart";
  let best: number | undefined;
  let longest = -1;
  for (let i = 1; i + 2 < points.length; i++) {
    const a = points[i] as Point;
    const b = points[i + 1] as Point;
    const axis = flat(a, b) ? "y" : "x";
    const before = (points[i - 1] as Point)[axis] - a[axis];
    const after = (points[i + 2] as Point)[axis] - a[axis];
    if (before * after < 0 !== apart) continue;
    const length = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (length > longest) {
      longest = length;
      best = i;
    }
  }
  return best;
}

/** The route with its inner run i moved across, to `to`. */
function moved(points: Point[], i: number, to: number): Point[] {
  const axis = flat(points[i] as Point, points[i + 1] as Point) ? "y" : "x";
  return points.map((p, k) => (k === i || k === i + 1 ? { ...p, [axis]: to } : p));
}

/** The edge with its turn slid to the stated share of the way between its neighbours, if that is clear. */
function bent(w: World, e: SceneEdge, at: EdgeBend): Point[] | undefined {
  if (e.label !== undefined || e.step !== undefined) return undefined;
  const points = simplify(e.points);
  const i = innerRun(points, "apart");
  if (i === undefined) return undefined;
  const axis = flat(points[i] as Point, points[i + 1] as Point) ? "y" : "x";
  const from = (points[i - 1] as Point)[axis];
  const to = (points[i + 2] as Point)[axis];
  const line = moved(points, i, onGrid(from + (to - from) * at));
  return clear({ w, e, kin: new Set() }, line) ? line : undefined;
}

/** The edge with its detour reaching the stated times as far, if that is clear. */
function stretched(w: World, e: SceneEdge, magnified: number): Point[] | undefined {
  if (e.label !== undefined || e.step !== undefined) return undefined;
  const points = simplify(e.points);
  const i = innerRun(points, "together");
  if (i === undefined) return undefined;
  const axis = flat(points[i] as Point, points[i + 1] as Point) ? "y" : "x";
  const at = (points[i] as Point)[axis];
  const near = [(points[i - 1] as Point)[axis] - at, (points[i + 2] as Point)[axis] - at];
  const reach = Math.min(...near.map(Math.abs));
  const outward = (near[0] as number) > 0 ? -1 : 1;
  const line = moved(points, i, onGrid(at + outward * reach * (magnified - 1)));
  return clear({ w, e, kin: new Set() }, line) ? line : undefined;
}

/** Whether an edge passes an object on a side: wherever it lies level with the object. */
function passes(points: Point[], r: Rect, side: "left" | "right"): boolean {
  let level = false;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Point;
    const b = points[i] as Point;
    if (Math.max(a.y, b.y) <= r.y || Math.min(a.y, b.y) >= r.y + r.h) continue;
    level = true;
    const x = side === "left" ? Math.max(a.x, b.x) : Math.min(a.x, b.x);
    if (side === "left" ? x > r.x : x < r.x + r.w) return false;
  }
  return level;
}

/** Names on the edge a fact that could not hold. */
function refuse(e: SceneEdge, code: SteerCode): void {
  e.refused = [...(e.refused ?? []), code];
}

/** Gives the edge the line a fact asks for, or names the fact when it found none. */
function reshape(e: SceneEdge, line: Point[] | undefined, code: SteerCode): void {
  if (line === undefined) refuse(e, code);
  else e.points = line;
}

/** Puts each edge that runs with a trunk along it, its trunk first. */
function followTrunks(w: World): void {
  const byId = new Map(w.edges.map((e) => [e.id, e]));
  const done = new Set<string>();
  const follow = (e: SceneEdge) => {
    if (done.has(e.id)) return;
    done.add(e.id);
    const fact = w.facts.get(e.id);
    if (fact?.with === undefined) return;
    const trunk = byId.get(fact.with);
    if (trunk === undefined) return;
    follow(trunk);
    const line = plugIn(w, e, fact, trunk);
    if (line === undefined) refuse(e, "no-trunk");
    else {
      e.points = line;
      delete e.unmet;
    }
  };
  for (const e of w.edges) follow(e);
}

/** Meets an edge's facts other than its trunk: where it bends, how far it stretches, that it is straight, what it passes. */
function meetFacts(w: World, e: SceneEdge, fact: Edge): void {
  if (fact.bendAt !== undefined) reshape(e, bent(w, e, fact.bendAt), "bend-blocked");
  if (fact.stretch !== undefined) reshape(e, stretched(w, e, fact.stretch), "stretch-blocked");
  if (fact.straight === true && simplify(e.points).length > 2) refuse(e, "not-straight");
  if (fact.via !== undefined) {
    const r = w.objects.get(fact.via.object);
    if (r === undefined || !passes(e.points, r, fact.via.side)) refuse(e, "via-blocked");
  }
}

/** Meets each edge's facts in place, and names on the edge any that could not hold. */
export function steerEdges(w: World): void {
  followTrunks(w);
  for (const e of w.edges) {
    const fact = w.facts.get(e.id);
    if (fact !== undefined) meetFacts(w, e, fact);
  }
}
