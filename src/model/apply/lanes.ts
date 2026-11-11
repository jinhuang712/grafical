import type { OpError } from "../../errors.ts";

import type { Diagram } from "../objects/diagram.ts";
import { inGroup } from "../objects/group.ts";
import { type LaneRun, laneRun } from "../objects/lane.ts";
import type { Layer } from "../objects/layer.ts";
import type { DiagramNode } from "../objects/node.ts";
import { closest } from "../suggest.ts";
import { findNode, fromSteps, nodeIds, orNone, type State, touch, unknownLane } from "./shared.ts";

// --- Lanes (specs/decisions, "Lanes run one way") ---

/**
 * What lane members stand for: layers when lanes run as layers, nodes when they run as columns. While no lane has
 * a member, the first layer or node decides.
 */
function laneTargets(
  d: Diagram,
  members: readonly string[],
  i: number,
  field: string,
): { run: LaneRun; layers: Layer[]; nodes: DiagramNode[] } | OpError[] {
  const errors: OpError[] = [];
  const layerIds = d.layers.map((l) => l.id);
  const groupIds = (d.groups ?? []).map((g) => g.id);
  let run = laneRun(d);
  for (const id of members) {
    if (run !== undefined) break;
    if (layerIds.includes(id)) run = "layers";
    else if (findNode(d, id)) run = "columns";
  }
  const settled = run ?? "columns";
  const layers: Layer[] = [];
  const nodes: DiagramNode[] = [];
  for (const id of members) {
    const layer = d.layers.find((l) => l.id === id);
    const node = findNode(d, id);
    if (groupIds.includes(id)) {
      for (const l of d.layers) {
        const mine = l.nodes.filter((n) => inGroup(d, n, id));
        if (mine.length === 0) continue;
        if (settled === "layers") layers.push(l);
        else nodes.push(...mine);
      }
    } else if (layer !== undefined) {
      if (settled === "layers") layers.push(layer);
      else
        errors.push({
          code: "lane-mixed",
          index: i,
          field,
          found: id,
          facts: { is: "layer", run: "columns", nodes: layer.nodes.map((n) => n.id) },
        });
    } else if (node !== undefined) {
      if (node.layer === undefined) errors.push(fromSteps(id, i, field, id));
      else if (settled === "columns") nodes.push(node.node);
      else
        errors.push({
          code: "lane-mixed",
          index: i,
          field,
          found: id,
          facts: { is: "node", run: "layers", layer: node.layer.id },
        });
    } else {
      errors.push({
        code: "unknown-node",
        index: i,
        field,
        found: id,
        facts: { near: closest(id, [...layerIds, ...nodeIds(d), ...groupIds]) },
      });
    }
  }
  return errors.length > 0 ? errors : { run: settled, layers, nodes };
}

/** Puts the targets in the lane, or out of every lane when `lane` is undefined. */
function setLane(s: State, t: { layers: Layer[]; nodes: DiagramNode[] }, lane: string | undefined) {
  for (const x of [...t.layers, ...t.nodes]) {
    if (x.lane === lane) continue;
    if (lane === undefined) delete x.lane;
    else x.lane = lane;
    touch(s, x.id);
  }
}

/** Layers or nodes lie in a lane, or in none when `lane` is `-`. */
export function laneOf(
  s: State,
  id: string,
  raw: string,
  now: string | undefined,
  i: number,
): OpError[] {
  const lane = orNone(raw);
  if (lane === undefined) {
    if (now === undefined) return [];
    const t = laneTargets(s.d, [id], i, "lane");
    if (Array.isArray(t)) return t;
    setLane(s, t, undefined);
    return [];
  }
  if (!(s.d.lanes ?? []).some((x) => x.id === lane)) return [unknownLane(s.d, lane, i, "lane")];
  const t = laneTargets(s.d, [id], i, "id");
  if (Array.isArray(t)) return t;
  setLane(s, t, lane);
  return [];
}

export function removeLane(s: State, id: string, i: number): OpError[] {
  const d = s.d;
  const lane = (d.lanes ?? []).find((x) => x.id === id);
  if (!lane) return [unknownLane(d, id, i, "id")];
  d.lanes = (d.lanes ?? []).filter((x) => x.id !== lane.id);
  touch(s, lane.id);
  for (const l of d.layers) {
    if (l.lane === lane.id) setLane(s, { layers: [l], nodes: [] }, undefined);
    setLane(s, { layers: [], nodes: l.nodes.filter((n) => n.lane === lane.id) }, undefined);
  }
  // The edges that end at the lane go with it, as a group's do (specs/decisions, "Edges that end at containers").
  const gone = d.edges.filter((e) => e.from === lane.id || e.to === lane.id);
  d.edges = d.edges.filter((e) => e.from !== lane.id && e.to !== lane.id);
  touch(s, ...gone.map((e) => e.id));
  return [];
}
