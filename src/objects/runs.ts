// Which way the lanes and the walls of a diagram run, and how they cut its layers (specs/decisions, "Lanes run one way",
// "Walls as space"). Each answer needs the layers and nodes as well as the lanes or the walls, so it lies with the whole
// diagram and not in the file of a lane or a wall.

import { attachRow } from "./attached.ts";
import type { Diagram } from "./diagram.ts";
import { sideNodes } from "./members.ts";
import { nodesIn } from "./places.ts";
import type { LaneRun } from "./regions/lane.ts";
import type { Wall } from "./regions/wall.ts";

/** How the diagram's lanes run, or undefined while no layer or node names a lane. */
export function laneRun(d: Diagram): LaneRun | undefined {
  if (d.layers.some((l) => l.lane !== undefined)) return "layers";
  if (d.layers.some((l) => nodesIn(d, l).some((n) => n.lane !== undefined))) return "columns";
  return undefined;
}

/**
 * Each node's place across, for column lanes: the index of its lane, -1 for a
 * node outside every lane that comes first in its layer, and the number of lanes
 * for any other node outside every lane.
 */
export function laneRanks(d: Diagram): Map<string, number> {
  const ranks = new Map<string, number>();
  const lanes = (d.lanes ?? []).map((x) => x.id);
  for (const l of d.layers) {
    const nodes = nodesIn(d, l);
    const first = nodes.findIndex((n) => n.lane !== undefined && lanes.includes(n.lane));
    nodes.forEach((n, k) => {
      const at = n.lane === undefined ? -1 : lanes.indexOf(n.lane);
      ranks.set(n.id, at >= 0 ? at : outsideRank(k, first, lanes.length));
    });
  }
  return ranks;
}

/** The rank of a node outside every lane: -1 before the layer's first node in a lane, else after the last lane. */
function outsideRank(k: number, first: number, lanes: number): number {
  return first >= 0 && k < first ? -1 : lanes;
}

// Walls (specs/decisions, "Walls as space"): empty space between two sides, each a list of nodes and
// groups. Which way a wall runs follows from the layers of its sides: across when one
// side lies wholly above the other, up and down when they share layers and one side
// sits left of the other in each. An edge from one side to the other crosses only
// where the wall allows it: by its id, or by a node or group at one of its ends.

/** Which way a wall runs, with the nodes of its sides: upper then lower, or left then right. */
export type WallRun =
  | { run: "across"; first: string[]; second: string[] }
  | { run: "beside"; first: string[]; second: string[] };

/** The way a wall runs, or undefined when its sides are neither above nor beside each other. */
export function wallRun(d: Diagram, w: Wall): WallRun | undefined {
  const layerAt = layerOf(d);
  // A node in no layer here, attached and not yet in its row, goes where its anchor does.
  const a = sideNodes(d, w.between).filter((n) => layerAt.has(n));
  const b = sideNodes(d, w.and).filter((n) => layerAt.has(n));
  if (a.length === 0 || b.length === 0) return undefined;
  const layersOf = (ns: string[]) => ns.map((n) => layerAt.get(n) ?? 0);
  const [ra, rb] = [layersOf(a), layersOf(b)];
  if (Math.max(...ra) < Math.min(...rb)) return { run: "across", first: a, second: b };
  if (Math.max(...rb) < Math.min(...ra)) return { run: "across", first: b, second: a };
  const left = aLeftOfB(d, a, b);
  if (left === undefined) return undefined;
  return left ? { run: "beside", first: a, second: b } : { run: "beside", first: b, second: a };
}

/**
 * Whether side a stands left of side b in every layer that holds both; undefined when
 * no layer holds both, or when the sides interleave or swap places from layer to layer.
 * A row the engine adds for attached nodes is no layer of the agent's, and says nothing.
 */
function aLeftOfB(d: Diagram, a: string[], b: string[]): boolean | undefined {
  let left: boolean | undefined;
  for (const l of d.layers.filter((x) => !attachRow(x.id))) {
    const nodes = nodesIn(d, l);
    const at = (ns: string[]) => nodes.flatMap((n, k) => (ns.includes(n.id) ? [k] : []));
    const [ia, ib] = [at(a), at(b)];
    if (ia.length === 0 || ib.length === 0) continue;
    const aLeft = Math.max(...ia) < Math.min(...ib);
    const bLeft = Math.max(...ib) < Math.min(...ia);
    if ((!aLeft && !bLeft) || (left !== undefined && left !== aLeft)) return undefined;
    left = aLeft;
  }
  return left;
}

/** The index of the layer each node stands in, by node id. */
function layerOf(d: Diagram): Map<string, number> {
  return new Map(d.layers.flatMap((l, i) => nodesIn(d, l).map((n) => [n.id, i] as const)));
}

/** The nodes left and right of a wall that runs up and down, in the layers it spans, top and bottom. */
export interface WallSplit {
  left: string[];
  right: string[];
  top: number;
  bottom: number;
}

/**
 * Where one layer's nodes part for a wall up and down: past the last node of the left side, or else before the first
 * of the right side; or the nodes that would stand in the wall, none when the layer holds neither side.
 */
function cutOf(
  ids: readonly string[],
  run: Extract<WallRun, { run: "beside" }>,
): { cut: number } | { between: string[] } {
  const lastA = ids.findLastIndex((id) => run.first.includes(id));
  const firstB = ids.findIndex((id) => run.second.includes(id));
  if (lastA < 0 && firstB < 0) return { between: [] };
  const cut = lastA >= 0 ? lastA + 1 : firstB;
  if (lastA >= 0 && firstB >= 0 && firstB > cut) return { between: ids.slice(cut, firstB) };
  return { cut };
}

/**
 * How a wall up and down splits each layer it spans (specs/decisions, "Walls as space"): in a layer with nodes of the
 * left side, the nodes up to its last one lie left; in a layer with only nodes of the
 * right side, the nodes before its first one. A node between the two sides would
 * stand in the wall, and a layer with neither side has no place for it: both are
 * refused, as the layer and the nodes in the way. A row the engine adds holds only nodes attached to the layers'
 * nodes, which take their anchors' sides: it refuses nothing, and gives its nodes to a side only where it parts.
 */
export function wallSplit(
  d: Diagram,
  run: Extract<WallRun, { run: "beside" }>,
): WallSplit | { layer: string; nodes: string[] } {
  const layerAt = layerOf(d);
  const layerIdx = [...run.first, ...run.second].map((n) => layerAt.get(n) ?? 0);
  const top = Math.min(...layerIdx);
  const bottom = Math.max(...layerIdx);
  const left: string[] = [];
  const right: string[] = [];
  for (let r = top; r <= bottom; r++) {
    const l = d.layers[r];
    if (l === undefined) continue;
    const ids = nodesIn(d, l).map((n) => n.id);
    const at = cutOf(ids, run);
    if ("between" in at) {
      if (attachRow(l.id)) continue;
      return { layer: l.id, nodes: at.between };
    }
    left.push(...ids.slice(0, at.cut));
    right.push(...ids.slice(at.cut));
  }
  return { left, right, top, bottom };
}
