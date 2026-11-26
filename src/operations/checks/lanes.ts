// The lanes the layers and nodes lie in (specs/decisions, "Lanes run one way"), checked over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import type { Layer } from "../../objects/layer.ts";
import { inGroup } from "../../objects/members.ts";
import type { DiagramNode } from "../../objects/node.ts";
import { nodesIn } from "../../objects/places.ts";
import { laneRun } from "../../objects/runs.ts";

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
    nodesIn(d, l).forEach((n, ni) => {
      if (n.lane !== undefined && !ids.includes(n.lane))
        unknown(n.lane, `layers[${li}].nodes[${ni}].lane`);
    });
  });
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
  // Layer lanes hold whole layers; column lanes hold nodes.
  const laneOf: LaneOf = laneRun(d) === "layers" ? (l) => l.lane : (_, n) => n.lane;
  return (d.groups ?? []).flatMap((g, i) => {
    const { lanes, apart } = groupLanes(d, g.id, laneOf);
    if (lanes.size < 2 || apart === undefined) return [];
    const name = (x: string) => (x === "" ? "none" : x);
    return [
      {
        code: "group-across-lanes",
        index,
        field: `groups[${i}]`,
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
