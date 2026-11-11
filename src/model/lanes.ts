// Lanes (specs/decisions, "Lanes run one way"). A lane's members name it: layers, when lanes run as
// layers, or nodes, when lanes run as columns. The way lanes run follows from which
// members name them, so a diagram cannot hold both. Layer lanes span neighbouring
// layers. Column lanes go left to right in list order and span the whole height;
// a node outside every lane sits right of them, or left when it comes first in
// its layer, before the layer's lane nodes. The engine keeps every layer in that order.

import type { OpError } from "../errors.ts";
import { inGroup } from "./groups.ts";
import type { Diagram } from "./objects/diagram.ts";
import type { Layer } from "./objects/layer.ts";
import { closest } from "./suggest.ts";

export type LaneRun = "layers" | "columns";

/** How the diagram's lanes run, or undefined while no layer or node names a lane. */
export function laneRun(d: Diagram): LaneRun | undefined {
  if (d.layers.some((l) => l.lane !== undefined)) return "layers";
  if (d.layers.some((l) => l.nodes.some((n) => n.lane !== undefined))) return "columns";
  return undefined;
}

/** The node ids a lane holds: the nodes of its layers, or its nodes. */
export function laneNodes(d: Diagram, id: string): string[] {
  return d.layers.flatMap((l) =>
    l.lane === id
      ? l.nodes.map((n) => n.id)
      : l.nodes.filter((n) => n.lane === id).map((n) => n.id),
  );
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
    const first = l.nodes.findIndex((n) => n.lane !== undefined && lanes.includes(n.lane));
    l.nodes.forEach((n, k) => {
      const at = n.lane === undefined ? -1 : lanes.indexOf(n.lane);
      ranks.set(n.id, at >= 0 ? at : first >= 0 && k < first ? -1 : lanes.length);
    });
  }
  return ranks;
}

/**
 * Puts each layer's nodes in lane order, keeping the order within a lane. Returns
 * the ids of the nodes that moved. Layers lanes change no order.
 */
export function orderByLanes(d: Diagram): string[] {
  if (laneRun(d) !== "columns") return [];
  const ranks = laneRanks(d);
  const moved: string[] = [];
  for (const l of d.layers) {
    const next = l.nodes
      .map((n, k) => ({ n, k }))
      .sort((a, b) => (ranks.get(a.n.id) ?? 0) - (ranks.get(b.n.id) ?? 0) || a.k - b.k)
      .map((x) => x.n);
    next.forEach((n, k) => {
      if (l.nodes[k] !== n) moved.push(n.id);
    });
    l.nodes = next;
  }
  return moved;
}

/** Lane rules: members name an existing lane, one way per diagram, layer lanes touch, groups stay in one lane. */
export function checkLanes(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  const ids = (d.lanes ?? []).map((x) => x.id);
  const unknown = (lane: string, field: string) =>
    errors.push({
      code: "unknown-lane",
      index,
      field,
      found: lane,
      facts: { near: closest(lane, ids) },
    });
  d.layers.forEach((l, li) => {
    if (l.lane !== undefined && !ids.includes(l.lane)) unknown(l.lane, `layers[${li}].lane`);
    l.nodes.forEach((n, ni) => {
      if (n.lane !== undefined && !ids.includes(n.lane))
        unknown(n.lane, `layers[${li}].nodes[${ni}].lane`);
    });
  });
  const layer = d.layers.find((l) => l.lane !== undefined);
  const node = d.layers.flatMap((l) => l.nodes).find((n) => n.lane !== undefined);
  if (layer !== undefined && node !== undefined) {
    errors.push({
      code: "lane-mixed",
      index,
      field: "lanes",
      found: node.id,
      facts: { is: "node", layer: layer.id },
    });
    return errors;
  }
  if (layer !== undefined) errors.push(...layerGaps(d, index));
  errors.push(...groupsAcross(d, index));
  return errors;
}

function layerGaps(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  (d.lanes ?? []).forEach((lane, i) => {
    const laneLayers = d.layers.flatMap((l, r) => (l.lane === lane.id ? [r] : []));
    if (laneLayers.length === 0) return;
    const lo = laneLayers[0] as number;
    const hi = laneLayers[laneLayers.length - 1] as number;
    const gaps = d.layers.slice(lo, hi + 1).filter((l) => l.lane !== lane.id);
    if (gaps.length === 0) return;
    const gap = gaps[0] as Layer;
    errors.push({
      code: "lane-gap",
      index,
      field: `lanes[${i}]`,
      found: lane.id,
      facts: { layer: gap.id },
    });
  });
  return errors;
}

/** A group lies inside one lane, or outside every lane. */
function groupsAcross(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  const byLayers = laneRun(d) === "layers";
  (d.groups ?? []).forEach((g, i) => {
    const lanes = new Set<string>();
    // The first node, top to bottom, in another lane than the group's first node, and that lane.
    let apart: { node: string; lane: string } | undefined;
    for (const l of d.layers) {
      for (const n of l.nodes) {
        if (!inGroup(d, n, g.id)) continue;
        const lane = (byLayers ? l.lane : n.lane) ?? "";
        if (lanes.size > 0 && !lanes.has(lane)) apart ??= { node: n.id, lane };
        lanes.add(lane);
      }
    }
    if (lanes.size < 2 || apart === undefined) return;
    const name = (x: string) => (x === "" ? "none" : x);
    errors.push({
      code: "group-across-lanes",
      index,
      field: `groups[${i}]`,
      found: g.id,
      facts: { node: apart.node, lane: name(apart.lane), lanes: [...lanes].map(name) },
    });
  });
  return errors;
}
