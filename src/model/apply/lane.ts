import type { OpError } from "../../errors.ts";
import { closest } from "../file/suggest.ts";
import type { Diagram } from "../objects/diagram.ts";
import { inGroup } from "../objects/group.ts";
import { type Lane, type LaneRun, laneRun } from "../objects/lane.ts";
import type { Layer } from "../objects/layer.ts";
import type { DiagramNode } from "../objects/node.ts";
import type { OpOf } from "../ops.ts";
import { findNode, nodeIds } from "./find.ts";
import { follow } from "./like.ts";
import { blockAt, onePlace } from "./place.ts";
import {
  dupError,
  fromSteps,
  missingField,
  orNone,
  type Run,
  type State,
  touch,
} from "./shared.ts";
import { ownOf, styleOf } from "./style.ts";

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

export const laneSet: Run<"lane.set"> = (s, op, i) => {
  const d = s.d;
  for (const id of op.ids) {
    const lane = d.lanes?.find((x) => x.id === id);
    if (lane === undefined) {
      if (op.label === undefined) return [missingField("label", i)];
      const dup = dupError(d, id, i);
      if (dup) return [dup];
      d.lanes = [...(d.lanes ?? []), { id, label: op.label }];
      touch(s, id);
    } else if (op.label !== undefined) {
      lane.label = op.label;
      touch(s, id);
    }
    const now = d.lanes?.find((x) => x.id === id) as NonNullable<Diagram["lanes"]>[number];
    if (op.style !== undefined) {
      const errors = styleOf(s, now, id, op.style, i);
      if (errors.length > 0) return errors;
    }
    ownOf(s, "lane", now, id, op);
    if (op.like !== undefined) {
      const errors = follow(s, id, op.like, d.lanes ?? [], (x) => unknownLane(d, x, i, "like"), i);
      if (errors.length > 0) return errors;
    }
  }
  return [];
};

/**
 * Puts lanes in the order given: first or last, or before or after another lane. Lanes that run as columns order every
 * layer by it, and the layers of lanes that run as layers move with their lane as one block (specs/decisions, "Every
 * noun is changed by `--set`, `--move` and `--remove`").
 */
export function moveLanes(s: State, op: OpOf<"lane.move">, i: number): OpError[] {
  const d = s.d;
  const lanes = d.lanes ?? [];
  const placeErrors = onePlace(op, i);
  if (placeErrors.length > 0) return placeErrors;
  for (const id of op.ids) {
    if (!lanes.some((x) => x.id === id)) return [unknownLane(d, id, i, "id")];
  }
  for (const [k, id] of op.ids.entries()) {
    if (op.ids.indexOf(id) !== k) {
      return [{ code: "bad-reference", index: i, field: "id", found: id, facts: { lane: id } }];
    }
  }
  const ref = op.before ?? op.after;
  const field = op.before !== undefined ? "before" : "after";
  if (ref !== undefined) {
    if (op.ids.includes(ref)) {
      return [{ code: "bad-reference", index: i, field, found: ref, facts: { lane: ref } }];
    }
    if (!lanes.some((x) => x.id === ref)) return [unknownLane(d, ref, i, field)];
  }
  const moved = op.ids.map((id) => lanes.find((x) => x.id === id) as Lane);
  const others = lanes.filter((x) => !op.ids.includes(x.id));
  const at = blockAt(
    lanes,
    moved,
    others,
    op,
    ref === undefined ? undefined : (x) => x.id === ref,
    () => true,
  );
  const next = [...others.slice(0, at), ...moved, ...others.slice(at)];
  if (next.some((x, k) => x !== lanes[k])) {
    d.lanes = next;
    touch(s, ...op.ids);
  }
  if (laneRun(d) !== "layers") return [];
  const block = op.ids.flatMap((id) => d.layers.filter((l) => l.lane === id));
  if (block.length === 0) return [];
  const rest = d.layers.filter((l) => !block.includes(l));
  const layerAt = blockAt(
    d.layers,
    block,
    rest,
    op,
    ref === undefined ? undefined : (l) => l.lane === ref,
    (l) => l.lane !== undefined,
  );
  const layers = [...rest.slice(0, layerAt), ...block, ...rest.slice(layerAt)];
  if (layers.some((l, k) => l !== d.layers[k])) {
    d.layers = layers;
    touch(s, ...block.map((l) => l.id));
  }
  return [];
}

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
