// A lane: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/lane.ts, its difference in operations/diff/lane.ts
// and its rules over the whole diagram in operations/checks/lanes.ts.

import { z } from "zod";
import type { Diagram } from "./diagram.ts";
import { type Held, table } from "./file/attribute.ts";
import { nodeId, text } from "./file/fields.ts";
import type { Read } from "./file/read.ts";
import { ID, many, PLACE, TEXT } from "./file/words.ts";
import type { LabelAlign } from "./label.ts";
import { buildHead, LABEL_ALIGNS, readHeads, writeHeads } from "./label.ts";
import { laneRanks, laneRun } from "./runs.ts";
import { LIKE, ownTable, STYLE_MARKS } from "./style.ts";

/** The lane's attributes after its id, its label and its label's place, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const LANE_FIELDS = {
  ...ownTable("lane"),
  like: LIKE,
  /** The styles it marks. */
  style: STYLE_MARKS,
};

const LANE_ATTRIBUTES = table(LANE_FIELDS);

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
  ...LANE_ATTRIBUTES.schema,
});

/** A lane of a parsed file, as the model holds it. */
export function buildLane(x: z.output<typeof laneSchema>): Lane {
  return buildHead<Lane>(x, LANE_ATTRIBUTES);
}

// Lanes (specs/decisions, "Lanes run one way"). A lane's members name it: layers, when lanes run as
// layers, or nodes, when lanes run as columns. The way lanes run follows from which
// members name them, so a diagram cannot hold both. Layer lanes span neighbouring
// layers. Column lanes go left to right in list order and span the whole height;
// a node outside every lane sits right of them, or left when it comes first in
// its layer, before the layer's lane nodes. The engine keeps every layer in that order.

export type LaneRun = "layers" | "columns";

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
export const LANE_ATTRS = LANE_ATTRIBUTES.names;

/** The lane blocks of the file, in the diagram's order of lanes. */
export function writeLanes(d: Diagram): string[] {
  return writeHeads("lane", d.lanes ?? [], LANE_ATTRIBUTES);
}

/** The lanes the file holds, as plain objects for the schema to check. */
export function readLanes(r: Read): Record<string, unknown>[] {
  return readHeads(r, "lane", LANE_ATTRIBUTES);
}

/** The operations on a lane, by name, as the command line takes them. */
export const LANE_OPS = {
  "lane.set": many(ID, { label: TEXT, ...LANE_ATTRIBUTES.words }),
  "lane.move": many(ID, PLACE),
  "lane.remove": many(ID, {}),
};
