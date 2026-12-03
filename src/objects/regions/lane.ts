// A lane: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/lane.ts, its difference in operations/diff/lane.ts
// and its rules over the whole diagram in operations/checks/lanes.ts.

import { z } from "zod";
import { type Held, table } from "../file/attribute.ts";
import { nodeId } from "../file/fields.ts";
import { labelText } from "../file/label-text.ts";
import { type Read, readHeads } from "../file/read.ts";
import { likeOf, OWN_LOOK, OWN_MARGINS, STYLE_MARKS } from "../file/style-attributes.ts";
import { ID, many, PLACE } from "../file/words.ts";
import { writeHeads } from "../file/write.ts";

/** The lane's attributes after its id, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const LANE_FIELDS = {
  /** Its label's words, which it cannot be without. */
  text: { ...labelText("who owns what lies in it", { reset: false }), head: "quoted" as const },
  ...OWN_LOOK,
  ...OWN_MARGINS,
  like: likeOf("lane"),
  /** The styles it marks. */
  style: STYLE_MARKS,
};

export const LANE_ATTRIBUTES = table(LANE_FIELDS);

/**
 * A lane: a labelled band that names who owns what (specs/decisions, "Lanes run one way"). Its members name
 * it: layers, when lanes run as layers, or nodes, when lanes run as columns. All
 * lanes of a diagram run one way.
 */
export interface Lane extends Held<typeof LANE_FIELDS> {
  id: string;
}

export const laneSchema = z.strictObject({
  id: nodeId,
  ...LANE_ATTRIBUTES.schema,
});

/** A lane of a parsed file, as the model holds it. */
export function buildLane(x: z.output<typeof laneSchema>): Lane {
  const lane: Lane = { id: x.id };
  LANE_ATTRIBUTES.copy(x, lane);
  return lane;
}

// Lanes (specs/decisions, "Lanes run one way"). A lane's members name it: layers, when lanes run as
// layers, or nodes, when lanes run as columns. The way lanes run follows from which
// members name them, so a diagram cannot hold both. Layer lanes span neighbouring
// layers. Column lanes go left to right in list order and span the whole height;
// a node outside every lane sits right of them, or left when it comes first in
// its layer, before the layer's lane nodes. The engine keeps every layer in that order.

export type LaneRun = "layers" | "columns";

/** The attribute names a lane block takes in the file. */
export const LANE_ATTRS = LANE_ATTRIBUTES.names;

/** The lane blocks of the file, in the diagram's order of lanes. */
export function writeLanes(lanes: readonly Lane[] | undefined): string[] {
  return writeHeads("lane", lanes ?? [], LANE_ATTRIBUTES);
}

/** The lanes the file holds, as plain objects for the schema to check. */
export function readLanes(r: Read): Record<string, unknown>[] {
  return readHeads(r, "lane", LANE_ATTRIBUTES);
}

/** The operations on a lane, by name, as the command line takes them. */
export const LANE_OPS = {
  "lane.set": many(ID, LANE_ATTRIBUTES.words),
  "lane.move": many(ID, PLACE),
  "lane.remove": many(ID, {}),
};
