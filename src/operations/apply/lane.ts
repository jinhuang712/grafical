import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { setLabel } from "../../objects/labels.ts";
import { inGroup } from "../../objects/members.ts";
import type { DiagramNode } from "../../objects/nodes/node.ts";
import { type Found, findNode, nodesIn } from "../../objects/places.ts";
import type { Lane, LaneRun } from "../../objects/regions/lane.ts";
import type { Layer } from "../../objects/regions/layer.ts";
import { laneRun } from "../../objects/runs.ts";
import type { OpOf } from "../ops.ts";
import { nodeIds } from "./find.ts";
import { follow } from "./like.ts";
import { blockAt, onePlace } from "./place.ts";
import {
  dupError,
  firstRefusal,
  missingField,
  onAttached,
  orNone,
  type Run,
  type State,
  touch,
} from "./shared.ts";
import { ownOf, styleOf } from "./style.ts";

// --- Lanes (specs/decisions, "Lanes run one way") ---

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
function laneTargets(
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
  if (node.layer === undefined) return [onAttached(id, at.i, at.field, id)];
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

/** Removes a lane: its layers and nodes lie in none, and the edges that end at it go. */
export function removeLane(s: State, id: string, i: number): OpError[] {
  const d = s.d;
  const lane = (d.lanes ?? []).find((x) => x.id === id);
  if (!lane) return [unknownLane(d, id, i, "id")];
  d.lanes = (d.lanes ?? []).filter((x) => x.id !== lane.id);
  touch(s, lane.id);
  for (const l of d.layers) {
    if (l.lane === lane.id) setLane(s, { layers: [l], nodes: [] }, undefined);
    setLane(s, { layers: [], nodes: nodesIn(d, l).filter((n) => n.lane === lane.id) }, undefined);
  }
  // The edges that end at the lane go with it, as a group's do (specs/decisions, "Edges that end at containers").
  const gone = d.edges.filter((e) => e.from === lane.id || e.to === lane.id);
  d.edges = d.edges.filter((e) => e.from !== lane.id && e.to !== lane.id);
  touch(s, ...gone.map((e) => e.id));
  return [];
}

/** Sets the facts of each lane `lane --set` names, and adds the ones that do not exist yet. */
export const laneSet: Run<"lane.set"> = (s, op, i) => {
  for (const id of op.ids) {
    const errors = firstRefusal([() => laneLabel(s, op, id, i), () => laneLooks(s, op, id, i)]);
    if (errors.length > 0) return errors;
  }
  return [];
};

/** Adds the lane `id` with its label, or sets the label of one that exists. */
function laneLabel(s: State, op: OpOf<"lane.set">, id: string, i: number): OpError[] {
  const d = s.d;
  const lane = d.lanes?.find((x) => x.id === id);
  if (lane !== undefined) {
    if (op.label === undefined) return [];
    setLabel(d, id, { text: op.label });
    touch(s, id);
    return [];
  }
  if (op.label === undefined) return [missingField("label", i)];
  const dup = dupError(d, id, i);
  if (dup) return [dup];
  d.lanes = [...(d.lanes ?? []), { id }];
  setLabel(d, id, { text: op.label });
  touch(s, id);
  return [];
}

/** The style, own attributes and look to follow that `lane --set` gives a lane. */
function laneLooks(s: State, op: OpOf<"lane.set">, id: string, i: number): OpError[] {
  const d = s.d;
  const now = d.lanes?.find((x) => x.id === id) as Lane;
  return firstRefusal([
    () => (op.style === undefined ? [] : styleOf(s, now, id, op.style, i)),
    () => {
      ownOf(s, "lane", now, id, op);
      if (op.like === undefined) return [];
      return follow(
        s,
        id,
        op.like,
        { all: d.lanes ?? [], unknown: (x) => unknownLane(d, x, i, "like") },
        i,
      );
    },
  ]);
}

/**
 * Puts lanes in the order given: first or last, or before or after another lane. Lanes that run as columns order every
 * layer by it, and the layers of lanes that run as layers move with their lane as one block (specs/decisions, "Every
 * noun is changed by `--set`, `--move` and `--remove`").
 */
export function moveLanes(s: State, op: OpOf<"lane.move">, i: number): OpError[] {
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  const refused = laneMoveRefusal(s.d, op, i);
  if (refused !== undefined) return [refused];
  orderLanes(s, op);
  if (laneRun(s.d) === "layers") orderLaneLayers(s, op);
  return [];
}

/** The refusal of a move of lanes: a lane the diagram lacks, one named twice, or one placed beside itself. */
function laneMoveRefusal(d: Diagram, op: OpOf<"lane.move">, i: number): OpError | undefined {
  const lanes = d.lanes ?? [];
  const missing = op.ids.find((id) => !lanes.some((x) => x.id === id));
  if (missing !== undefined) return unknownLane(d, missing, i, "id");
  const twice = op.ids.find((id, k) => op.ids.indexOf(id) !== k);
  if (twice !== undefined) {
    return { code: "bad-reference", index: i, field: "id", found: twice, facts: { lane: twice } };
  }
  const ref = op.before ?? op.after;
  if (ref === undefined) return undefined;
  const field = op.before !== undefined ? "before" : "after";
  if (op.ids.includes(ref)) {
    return { code: "bad-reference", index: i, field, found: ref, facts: { lane: ref } };
  }
  if (!lanes.some((x) => x.id === ref)) return unknownLane(d, ref, i, field);
  return undefined;
}

/** Puts the moved lanes as one block at their place among the others. */
function orderLanes(s: State, op: OpOf<"lane.move">) {
  const d = s.d;
  const lanes = d.lanes ?? [];
  const ref = op.before ?? op.after;
  const moved = op.ids.map((id) => lanes.find((x) => x.id === id) as Lane);
  const others = lanes.filter((x) => !op.ids.includes(x.id));
  const at = blockAt(lanes, moved, others, op, {
    anchor: ref === undefined ? undefined : (x) => x.id === ref,
    scope: () => true,
  });
  const next = [...others.slice(0, at), ...moved, ...others.slice(at)];
  if (next.some((x, k) => x !== lanes[k])) {
    d.lanes = next;
    touch(s, ...op.ids);
  }
}

/** The layers of lanes that run as layers move with their lane as one block. */
function orderLaneLayers(s: State, op: OpOf<"lane.move">) {
  const d = s.d;
  const ref = op.before ?? op.after;
  const block = op.ids.flatMap((id) => d.layers.filter((l) => l.lane === id));
  if (block.length === 0) return;
  const rest = d.layers.filter((l) => !block.includes(l));
  const layerAt = blockAt(d.layers, block, rest, op, {
    anchor: ref === undefined ? undefined : (l) => l.lane === ref,
    scope: (l) => l.lane !== undefined,
  });
  const layers = [...rest.slice(0, layerAt), ...block, ...rest.slice(layerAt)];
  if (layers.some((l, k) => l !== d.layers[k])) {
    d.layers = layers;
    touch(s, ...block.map((l) => l.id));
  }
}

/** The refusal of a lane the diagram does not hold, with the ids nearest to it. */
export function unknownLane(d: Diagram, id: string, i: number, field: string): OpError {
  return {
    code: "unknown-lane",
    index: i,
    field,
    found: id,
    facts: {
      near: closest(
        id,
        (d.lanes ?? []).map((x) => x.id),
      ),
    },
  };
}
