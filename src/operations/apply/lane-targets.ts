// What lane members stand for (DECISIONS.md, "Lanes run one way"): layers when lanes run as layers, nodes when they run as
// columns, and the refusal of a member that is none of them.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { inGroup } from "../../objects/members.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { type Found, findNode, nodesIn } from "../../objects/places.ts";
import type { LaneRun } from "../../objects/regions/lane.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import { laneRun } from "../../objects/runs.ts";
import { nodeIds } from "./find.ts";

/** What lane members stand for: the way the lanes run, and the layers or the nodes the members name. */
interface Targets {
  run: LaneRun;
  layers: Layer[];
  nodes: DiagramNode[];
}

/** Where an operation's members came from: its index and the field that named them. */
interface Named {
  i: number;
  field: string;
}

/**
 * What lane members stand for: layers when lanes run as layers, nodes when they run as columns. While no lane has
 * a member, the first layer or node decides.
 */
export function laneTargets(
  d: Diagram,
  members: readonly string[],
  i: number,
  field: string,
): Targets | OpError[] {
  const t: Targets = { run: settledRun(d, members), layers: [], nodes: [] };
  const errors = members.flatMap((id) => addTarget(d, t, id, { i, field }));
  return errors.length > 0 ? errors : t;
}

/** The way the lanes run, or the way the first layer or node of `members` makes them run while no lane has one. */
function settledRun(d: Diagram, members: readonly string[]): LaneRun {
  const run = laneRun(d);
  if (run !== undefined) return run;
  for (const id of members) {
    if (d.layers.some((l) => l.id === id)) return "layers";
    if (findNode(d, id)) return "columns";
  }
  return "columns";
}

/** Adds what the member `id` stands for to `t`: a group's layers or nodes, a layer, or a node; or why it cannot. */
function addTarget(d: Diagram, t: Targets, id: string, at: Named): OpError[] {
  if ((d.groups ?? []).some((g) => g.id === id)) {
    groupTargets(d, t, id);
    return [];
  }
  const layer = d.layers.find((l) => l.id === id);
  if (layer !== undefined) return layerTarget(d, t, layer, at);
  const node = findNode(d, id);
  if (node !== undefined) return nodeTarget(t, node, at);
  const groupIds = (d.groups ?? []).map((g) => g.id);
  return [
    {
      code: "unknown-node",
      index: at.i,
      field: at.field,
      found: id,
      facts: { near: closest(id, [...d.layers.map((l) => l.id), ...nodeIds(d), ...groupIds]) },
    },
  ];
}

/** A group stands for the layers it spans, or for its nodes. */
function groupTargets(d: Diagram, t: Targets, id: string) {
  for (const l of d.layers) {
    const mine = nodesIn(d, l).filter((n) => inGroup(d, n, id));
    if (mine.length === 0) continue;
    if (t.run === "layers") t.layers.push(l);
    else t.nodes.push(...mine);
  }
}

/** A layer is a member while lanes run as layers. */
function layerTarget(d: Diagram, t: Targets, layer: Layer, at: Named): OpError[] {
  if (t.run === "layers") {
    t.layers.push(layer);
    return [];
  }
  return [
    {
      code: "lane-mixed",
      index: at.i,
      field: at.field,
      found: layer.id,
      facts: { is: "layer", run: "columns", nodes: nodesIn(d, layer).map((n) => n.id) },
    },
  ];
}

/** A node in a layer is a member while lanes run as columns. */
function nodeTarget(t: Targets, node: Found, at: Named): OpError[] {
  const id = node.node.id;
  if (t.run === "columns") {
    t.nodes.push(node.node);
    return [];
  }
  return [
    {
      code: "lane-mixed",
      index: at.i,
      field: at.field,
      found: id,
      facts: { is: "node", run: "layers", layer: node.layer.id },
    },
  ];
}
