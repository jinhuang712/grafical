// The lanes the layers and nodes lie in (specs/decisions, "Lanes run one way"), checked over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { among, inGroup } from "../../objects/members.ts";
import { type DiagramNode, NODE_ATTRIBUTES } from "../../objects/nodes/node.ts";
import { nodesIn } from "../../objects/places.ts";
import { LAYER_ATTRIBUTES, type Layer } from "../../objects/regions/layer.ts";
import { laneRun } from "../../objects/runs.ts";

/** Lane rules: members name an existing lane, one way per diagram, layer lanes touch, groups stay in one lane. */
export function checkLanes(d: Diagram, index: number): OpError[] {
  const errors = unknownLanes(d, index);
  const layer = d.layers.find((l) => l.lane !== undefined);
  const node = d.layers.flatMap((l) => nodesIn(d, l)).find((n) => n.lane !== undefined);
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

/** The refusal of each layer and each node, in turn, that names a lane that is not there. */
function unknownLanes(d: Diagram, index: number): OpError[] {
  const names = among(d);
  return d.layers.flatMap((l) => [
    ...LAYER_ATTRIBUTES.unknown({ lane: l.lane }, names, index, (f) => `layer ${l.id}.${f}`),
    ...nodesIn(d, l).flatMap((n) =>
      NODE_ATTRIBUTES.unknown({ lane: n.lane }, names, index, (f) => `node ${n.id}.${f}`),
    ),
  ]);
}

function layerGaps(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  for (const lane of d.lanes ?? []) {
    const laneLayers = d.layers.flatMap((l, r) => (l.lane === lane.id ? [r] : []));
    if (laneLayers.length === 0) continue;
    const lo = laneLayers[0] as number;
    const hi = laneLayers[laneLayers.length - 1] as number;
    const gaps = d.layers.slice(lo, hi + 1).filter((l) => l.lane !== lane.id);
    if (gaps.length === 0) continue;
    const gap = gaps[0] as Layer;
    errors.push({
      code: "lane-gap",
      index,
      field: `lane ${lane.id}`,
      found: lane.id,
      facts: { layer: gap.id },
    });
  }
  return errors;
}

/** A group lies inside one lane, or outside every lane. */
function groupsAcross(d: Diagram, index: number): OpError[] {
  // Layer lanes hold whole layers; column lanes hold nodes.
  const laneOf: LaneOf = laneRun(d) === "layers" ? (l) => l.lane : (_, n) => n.lane;
  return (d.groups ?? []).flatMap((g) => {
    const { lanes, apart } = groupLanes(d, g.id, laneOf);
    if (lanes.size < 2 || apart === undefined) return [];
    const name = (x: string) => (x === "" ? "none" : x);
    return [
      {
        code: "group-across-lanes",
        index,
        field: `group ${g.id}`,
        found: g.id,
        facts: { node: apart.node, lane: name(apart.lane), lanes: [...lanes].map(name) },
      },
    ];
  });
}

/** The lane a node of a layer lies in, if any. */
type LaneOf = (l: Layer, n: DiagramNode) => string | undefined;

/**
 * The lanes a group's nodes lie in, "" for none, and the first node, top to bottom, in
 * another lane than the group's first node, with that lane.
 */
function groupLanes(
  d: Diagram,
  group: string,
  laneOf: LaneOf,
): { lanes: Set<string>; apart: { node: string; lane: string } | undefined } {
  const lanes = new Set<string>();
  let apart: { node: string; lane: string } | undefined;
  for (const l of d.layers) {
    for (const n of nodesIn(d, l)) {
      if (!inGroup(d, n, group)) continue;
      const lane = laneOf(l, n) ?? "";
      if (lanes.size > 0 && !lanes.has(lane)) apart ??= { node: n.id, lane };
      lanes.add(lane);
    }
  }
  return { lanes, apart };
}
