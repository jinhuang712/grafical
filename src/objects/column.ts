// A column: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/column.ts, its difference in operations/diff/column.ts
// and its rules over the whole diagram in operations/checks/columns.ts.

import { z } from "zod";
import { type Held, table } from "./file/attribute.ts";
import { nodeId, text } from "./file/fields.ts";
import type { Read } from "./file/read.ts";
import { ownTable, STYLE_MARKS } from "./file/style-attributes.ts";
import { ID, many, PLACE, resettable } from "./file/words.ts";
import { writeHeads } from "./file/write.ts";
import { buildHead, readHeads } from "./label.ts";

/** The column's attributes after its id, its heading and its heading's place, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const COLUMN_FIELDS = {
  ...ownTable("column"),
  /** The styles it marks (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style: STYLE_MARKS,
};

const COLUMN_ATTRIBUTES = table(COLUMN_FIELDS);

/** A column (specs/decisions, "Columns beside layers"): a guide that its nodes follow, left of the next column's in every layer. */
export interface Column extends Held<typeof COLUMN_FIELDS> {
  id: string;
  /** A heading above the first layer (specs/decisions, "Columns beside layers"). */
  label?: string;
  /** Where its heading sits, from 0 to 1 along the column's span. Absent: centred. */
  labelAt?: number;
}

export const columnSchema = z.strictObject({
  id: nodeId,
  label: text.optional(),
  labelAt: z.number().min(0).max(1).optional(),
  ...COLUMN_ATTRIBUTES.schema,
});

/** A column of a parsed file, as the model holds it. */
export function buildColumn(x: z.output<typeof columnSchema>): Column {
  return buildHead<Column>(x, COLUMN_ATTRIBUTES);
}

// Columns (specs/decisions, "Columns beside layers"): a guide that nodes follow beside their layers. Every node of
// a column lies left of every node of the next, in every layer; a node in no column keeps
// its place beside the node left of it. Nothing is drawn.

/** Each column's place, left to right. */
export function columnRanks(columns: readonly Column[] | undefined): Map<string, number> {
  return new Map((columns ?? []).map((c, i) => [c.id, i]));
}

export const COLUMN_ATTRS = COLUMN_ATTRIBUTES.names;

/** The column blocks of the file, in the diagram's order of columns. */
export function writeColumns(columns: readonly Column[] | undefined): string[] {
  return writeHeads("column", columns ?? [], COLUMN_ATTRIBUTES);
}

/** The columns the file holds, as plain objects for the schema to check. */
export function readColumns(r: Read): Record<string, unknown>[] {
  return readHeads(r, "column", COLUMN_ATTRIBUTES);
}

/** The operations on a column, by name, as the command line takes them. */
export const COLUMN_OPS = {
  "column.set": many(ID, {
    label: resettable(text),
    ...COLUMN_ATTRIBUTES.words,
    ...PLACE,
  }),
  "column.move": many(ID, PLACE),
  "column.remove": many(ID, {}),
};
