import type { Measurer } from "../text/types.ts";
import type { Scene, SceneNode } from "./scene/scene.ts";
import { bendsOf, crossingsOf, MAX_BENDS, routeStats } from "./stats.ts";

export { type LegendEntry, legendEntries } from "./labels/legend.ts";

import type { Diagram } from "../objects/diagram.ts";
import { cmpIds } from "./base/ids.ts";
import { compute } from "./stages/index.ts";
import { type Landed, land } from "./stages/land.ts";

export { gutterHeight } from "./route/gutter-height.ts";
export { type Landed, land } from "./stages/land.ts";
export { bendsOf, crossingsOf, MAX_BENDS, type RouteStats, routeStats } from "./stats.ts";

/** The diagram laid out with its text, from an already-landed topology: the scene a picture is drawn from. */
export function layoutLanded(landed: Landed, m: Measurer): Scene {
  return compute({ landed, m, withText: true }).scene;
}

/** The diagram laid out with its text: the scene a picture is drawn from. */
export function layout(diagram: Diagram, m: Measurer): Scene {
  return layoutLanded(land(diagram), m);
}

/** Laid out with text. */
function framed(diagram: Diagram, m: Measurer): { scene: Scene; centre: number } {
  return compute({ landed: land(diagram), m, withText: true });
}

/**
 * The scene and the absolute x of the centre line the grid is centred on.
 * Positions may be compared relative to that line: a wider canvas may shift
 * everything by the same amount.
 */
export function layoutFramed(diagram: Diagram, m: Measurer): { scene: Scene; centre: number } {
  return framed(diagram, m);
}

/**
 * Nodes that lie wholly beside the nodes they connect to, which their edges must then
 * reach across (DECISIONS.md, "Who chose is punished"): a node with edges to two or more nodes whose centres lie at least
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
 * more than two bends plus nodes aside of what they connect to (DECISIONS.md, "Who chose is punished"), then
 * crossings, then bends, then length.
 */
function routeCost(scene: Scene): number[] {
  const over = scene.edges.filter((e) => bendsOf(e.points) > MAX_BENDS).length;
  const s = routeStats(scene.edges);
  return [s.crossings + over + asideNodes(scene).length, s.crossings, s.bends, s.length];
}

/** A diagram's route cost (see routeCost), laid out without text: for comparing arrangements (DECISIONS.md, "Who chose is punished", "Records over prose"). */
export function arrangementCost(diagram: Diagram, m: Measurer): number[] {
  return routeCost(compute({ landed: land(diagram), m, withText: false }).scene);
}

/** What makes a diagram's edges hard to read: pairs that cross, and edges over two bends. */
export interface EdgeTrouble {
  /** Every point where two routes cross, as the route cost counts them (DECISIONS.md, "Who chose is punished"). */
  points: number;
  /** Pairs of edge ids whose routes cross, each pair once, in id order. */
  crossings: [string, string][];
  /** Edges that bend more than twice, with their bends, in id order. */
  bent: { edge: string; bends: number }[];
}

/** The pairs of edges that cross, and the edges that bend more than twice (DECISIONS.md, "Records over prose"). */
export function edgeTrouble(diagram: Diagram, m: Measurer): EdgeTrouble {
  const { scene } = compute({ landed: land(diagram), m, withText: false });
  const { points, pairs } = crossingsOf(scene.edges);
  const bent = scene.edges
    .map((e) => ({ edge: e.id, bends: bendsOf(e.points) }))
    .filter((b) => b.bends > MAX_BENDS)
    .sort((a, b) => cmpIds(a.edge, b.edge));
  return { points, crossings: pairs, bent };
}

/** The edges whose routes cross another route, or bend more than twice. */
export function troubledEdges(diagram: Diagram, m: Measurer): Set<string> {
  const t = edgeTrouble(diagram, m);
  return new Set([...t.crossings.flat(), ...t.bent.map((b) => b.edge)]);
}
