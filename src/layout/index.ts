import type { Point } from "../core/geometry.ts";
import type { Scene, SceneEdge, SceneNode } from "../scene/index.ts";
import type { Measurer } from "../text/types.ts";
import { withCellTexts } from "./labels/text.ts";
import type { AlignmentProblem } from "./place/grid/align.ts";
import { buildGrid, type GroupProblem } from "./place/grid/index.ts";
import { placeSteps } from "./place/steps.ts";
import { routeStats } from "./stats.ts";

export { type LegendEntry, legendEntries } from "./labels/legend.ts";
export type { AlignmentCode, AlignmentProblem } from "./place/grid/align.ts";
export type { GroupCode, GroupProblem, StepProblem } from "./place/grid/index.ts";

import type { Diagram } from "../model/objects/diagram.ts";
import { cmpIds } from "./base/ids.ts";
import { compute } from "./stages/index.ts";

export { addedLayer, placeSteps, validateSteps } from "./place/steps.ts";
export { gutterHeight } from "./route/gutter-height.ts";
export { type RouteStats, routeStats } from "./stats.ts";

/** The diagram laid out with its text: the scene a picture is drawn from. */
export function layout(diagram: Diagram, m: Measurer): Scene {
  return framed(diagram, m).scene;
}

/** Laid out with text. */
function framed(diagram: Diagram, m: Measurer): { scene: Scene; centre: number } {
  return compute({ facts: diagram, m, withText: true });
}

/**
 * The scene and the absolute x of the centre line the grid is centred on.
 * Positions may be compared relative to that line: a wider canvas may shift
 * everything by the same amount.
 */
export function layoutFramed(diagram: Diagram, m: Measurer): { scene: Scene; centre: number } {
  return framed(diagram, m);
}

/** The box a text in a cell is given where only its place counts, not its size. */
const UNSIZED = { w: 8, h: 4 };

/**
 * Alignments that cannot hold (specs/decisions, "Layout computed again on every change"): an aligned node must share its target's
 * column, and the order of a layer, another alignment or a group can put that
 * column on the other side of its neighbours. Also unknown targets, targets in
 * the same layer and a node aligned with itself. The command line turns each into
 * an operation error.
 */
export function validateAlignments(diagram: Diagram): AlignmentProblem[] {
  return buildGrid(withCellTexts(placeSteps(diagram).d, () => UNSIZED)).alignProblems;
}

/**
 * Groups that cannot be drawn as one node (specs/decisions, "Layers unseen, groups as systems"): a group whose members are split
 * by another node in a layer, and a group that another group or node would have
 * to lie both left and right of. The command line turns each into an operation
 * error.
 */
export function validateGroups(diagram: Diagram): GroupProblem[] {
  return buildGrid(withCellTexts(placeSteps(diagram).d, () => UNSIZED)).groupProblems;
}

/**
 * Nodes that lie wholly beside the nodes they connect to, which their edges must then
 * reach across (specs/decisions, "Who chose is punished"): a node with edges to two or more nodes whose centres lie at least
 * its own width apart, left of the leftmost centre or right of the rightmost.
 */
export function asideNodes(scene: Scene): { node: string; users: string[] }[] {
  const nodes = new Map(scene.nodes.map((n) => [n.id, n]));
  const users = new Map<string, Set<string>>();
  const link = (a: string, b: string) => {
    if (a === b || !nodes.has(a) || !nodes.has(b)) return;
    users.set(a, (users.get(a) ?? new Set()).add(b));
  };
  for (const e of scene.edges) {
    link(e.from, e.to);
    link(e.to, e.from);
  }
  const out: { node: string; users: string[] }[] = [];
  for (const n of scene.nodes) {
    const us = [...(users.get(n.id) ?? [])].sort(cmpIds);
    if (us.length < 2) continue;
    const cs = us.map((u) => {
      const r = (nodes.get(u) as SceneNode).rect;
      return r.x + r.w / 2;
    });
    const lo = Math.min(...cs);
    const hi = Math.max(...cs);
    if (hi - lo < n.rect.w) continue;
    if (n.rect.x > hi || n.rect.x + n.rect.w < lo) out.push({ node: n.id, users: us });
  }
  return out;
}

/**
 * How bad the routes of a scene are, compared in order: crossings plus edges with
 * more than two bends plus nodes aside of what they connect to (specs/decisions, "Who chose is punished"), then
 * crossings, then bends, then length.
 */
function routeCost(scene: Scene): number[] {
  const over = scene.edges.filter((e) => bendsOf(e.points) > 2).length;
  const s = routeStats(scene.edges.map((e) => e.points));
  return [s.crossings + over + asideNodes(scene).length, s.crossings, s.bends, s.length];
}

/** A diagram's route cost (see routeCost), laid out without text: for comparing arrangements (specs/decisions, "Who chose is punished", "Records over prose"). */
export function arrangementCost(diagram: Diagram, m: Measurer): number[] {
  return routeCost(compute({ facts: diagram, m, withText: false }).scene);
}

/** What makes a diagram's edges hard to read: pairs that cross, and edges over two bends. */
export interface EdgeTrouble {
  /** Every point where two routes cross, as the route cost counts them (specs/decisions, "Who chose is punished"). */
  points: number;
  /** Pairs of edge ids whose routes cross, each pair once, in id order. */
  crossings: [string, string][];
  /** Edges that bend more than twice, with their bends, in id order. */
  bent: { edge: string; bends: number }[];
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
function runsOf(edges: SceneEdge[]): Run[] {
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
export function crossingsOf(edges: SceneEdge[]): {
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

/** The pairs of edges that cross, and the edges that bend more than twice (specs/decisions, "Records over prose"). */
export function edgeTrouble(diagram: Diagram, m: Measurer): EdgeTrouble {
  const { scene } = compute({ facts: diagram, m, withText: false });
  const { points, pairs } = crossingsOf(scene.edges);
  const bent = scene.edges
    .map((e) => ({ edge: e.id, bends: bendsOf(e.points) }))
    .filter((b) => b.bends > 2)
    .sort((a, b) => cmpIds(a.edge, b.edge));
  return { points, crossings: pairs, bent };
}

/** The edges whose routes cross another route, or bend more than twice. */
export function troubledEdges(diagram: Diagram, m: Measurer): Set<string> {
  const t = edgeTrouble(diagram, m);
  return new Set([...t.crossings.flat(), ...t.bent.map((b) => b.edge)]);
}
