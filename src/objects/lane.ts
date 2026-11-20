// A lane: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/lane.ts, its difference in operations/diff/lane.ts
// and its rules over the whole diagram in operations/checks/lanes.ts.

import { z } from "zod";
import type { Diagram } from "./diagram.ts";
import { attributeFields, attributeNames, attributeWords, type Held } from "./file/attribute.ts";
import { nodeId, text } from "./file/fields.ts";
import type { Read } from "./file/read.ts";
import { ID, many, PLACE, TEXT } from "./file/words.ts";
import type { LabelAlign } from "./label.ts";
import { buildHead, LABEL_ALIGNS, readHeads, writeHeads } from "./label.ts";
import { LIKE, ownTable, STYLE_MARKS } from "./style.ts";

/** The lane's attributes after its id, its label and its label's place, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const LANE_FIELDS = {
  ...ownTable("lane"),
  like: LIKE,
  /** The styles it marks. */
  style: STYLE_MARKS,
};

/**
 * A lane: a labelled band that names who owns what (specs/decisions, "Lanes run one way"). Its members name
 * it: layers, when lanes run as layers, or nodes, when lanes run as columns. All
 * lanes of a diagram run one way.
 */
export interface Lane extends Held<typeof LANE_FIELDS> {
  id: string;
  label: string;
  /** Where its label sits, from 0 to 1 along its head (specs/decisions, "A region's label sits at a fraction of a side"). */
  labelAt?: number;
  /** Absent: left in a lane of layers and centred in a lane of columns. */
  labelAlign?: LabelAlign;
}

export const laneSchema = z.strictObject({
  id: nodeId,
  label: text,
  labelAt: z.number().min(0).max(1).optional(),
  labelAlign: z.enum(LABEL_ALIGNS).optional(),
  ...attributeFields(LANE_FIELDS),
});

/** A lane of a parsed file, as the model holds it. */
export function buildLane(x: z.output<typeof laneSchema>): Lane {
  return buildHead<Lane>(x, LANE_FIELDS);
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
      ranks.set(n.id, at >= 0 ? at : outsideRank(k, first, lanes.length));
    });
  }
  return ranks;
}

/** The rank of a node outside every lane: -1 before the layer's first node in a lane, else after the last lane. */
function outsideRank(k: number, first: number, lanes: number): number {
  return first >= 0 && k < first ? -1 : lanes;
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

/** The attribute names a lane block takes in the file. */
export const LANE_ATTRS = attributeNames(LANE_FIELDS);

/** The lane blocks of the file, in the diagram's order of lanes. */
export function writeLanes(d: Diagram): string[] {
  return writeHeads("lane", d.lanes ?? [], LANE_FIELDS);
}

/** The lanes the file holds, as plain objects for the schema to check. */
export function readLanes(r: Read): Record<string, unknown>[] {
  return readHeads(r, "lane", LANE_FIELDS);
}

/** The operations on a lane, by name, as the command line takes them. */
export const LANE_OPS = {
  "lane.set": many(ID, { label: TEXT, ...attributeWords(LANE_FIELDS) }),
  "lane.move": many(ID, PLACE),
  "lane.remove": many(ID, {}),
};
