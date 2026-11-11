// A lane: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/lane.ts and its difference in diff/lane.ts.

import { z } from "zod";
import type { OpError } from "../../errors.ts";
import { nodeId, styleNames, text } from "../fields.ts";
import { type Read, styles, take } from "../file/read.ts";
import { block, marks, opt } from "../file/write.ts";
import { closest } from "../suggest.ts";
import { ID, LIKE_NODE, many, PLACE, STYLE, TEXT } from "../words.ts";
import type { Diagram } from "./diagram.ts";
import { inGroup } from "./group.ts";
import type { LabelAlign } from "./label.ts";
import { along, LABEL_ALIGNS, named } from "./label.ts";
import type { Layer } from "./layer.ts";
import type { Own } from "./style.ts";
import { copyOwn, own, ownAttrs, ownFields, ownWords, takeOwn } from "./style.ts";

/**
 * A lane: a labelled band that names who owns what (specs/decisions, "Lanes run one way"). Its members name
 * it: layers, when lanes run as layers, or nodes, when lanes run as columns. All
 * lanes of a diagram run one way.
 */
export interface Lane extends Own<"lane"> {
  id: string;
  label: string;
  /** Where its label sits, from 0 to 1 along its head (specs/decisions, "A region's label sits at a fraction of a side"). */
  labelAt?: number;
  /** Absent: left in a lane of layers and centred in a lane of columns. */
  labelAlign?: LabelAlign;
  /** The object of its own sort whose look it follows (specs/decisions, "`like` follows an object's look and nothing else"). */
  like?: string;
  /** The styles it marks. */
  style?: string[];
}

export const laneSchema = z.strictObject({
  id: nodeId,
  label: text,
  labelAt: z.number().min(0).max(1).optional(),
  labelAlign: z.enum(LABEL_ALIGNS).optional(),
  ...ownFields("lane"),
  like: nodeId.optional(),
  style: styleNames,
});

/** A lane of a parsed file, as the model holds it. */
export function buildLane(x: z.output<typeof laneSchema>): Lane {
  const lane: Lane = {
    id: x.id,
    label: x.label,
    ...(x.labelAlign === undefined ? {} : { labelAlign: x.labelAlign }),
    ...(x.labelAt === undefined ? {} : { labelAt: x.labelAt }),
  };
  copyOwn("lane", x, lane);
  if (x.like !== undefined) lane.like = x.like;
  if (x.style !== undefined) lane.style = [...x.style];
  return lane;
}

// Lanes (specs/decisions, "Lanes run one way"). A lane's members name it: layers, when lanes run as
// layers, or nodes, when lanes run as columns. The way lanes run follows from which
// members name them, so a diagram cannot hold both. Layer lanes span neighbouring
// layers. Column lanes go left to right in list order and span the whole height;
// a node outside every lane sits right of them, or left when it comes first in
// its layer, before the layer's lane nodes. The engine keeps every layer in that order.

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

export const LANE_ATTRS = ["like", "style", ...ownAttrs("lane")];

export function writeLanes(d: Diagram): string[] {
  return (d.lanes ?? []).map((l) =>
    block("lane", l.id, [...own("lane", l), ["like", opt(l.like)], ["style", marks(l.style)]]),
  );
}

export function readLanes(r: Read): Record<string, unknown>[] {
  return r.of("lane").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    take(b, { like: "like" }, o);
    takeOwn(b, "lane", o);
    styles(b, o);
    named(r, b.id as string, o);
    along(r, b.id as string, o);
    return o;
  });
}

/** The operations on a lane, by name, as the command line takes them. */
export const LANE_OPS = {
  "lane.set": many(ID, { label: TEXT, style: STYLE, like: LIKE_NODE, ...ownWords("lane") }),
  "lane.move": many(ID, PLACE),
  "lane.remove": many(ID, {}),
};
