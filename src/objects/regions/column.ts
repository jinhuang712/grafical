// A column: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/column.ts, its difference in operations/diff/column.ts
// and its rules over the whole diagram in operations/checks/columns.ts.

import { z } from "zod";
import { type Held, table } from "../file/attribute.ts";
import { nodeId } from "../file/fields.ts";
import { labelText } from "../file/label-text.ts";
import { type Read, readHeads } from "../file/read.ts";
import { OWN_MARGINS, STYLE_MARKS } from "../file/style-attributes.ts";
import { ID, many, PLACE } from "../file/words.ts";
import { writeHeads } from "../file/write.ts";

/** The column's attributes after its id, in the order of its block (specs/decisions, "An attribute is declared once, and its order is its block's"). */
const COLUMN_FIELDS = {
  /** Its heading's words. */
  text: {
    ...labelText("a heading above its first layer; - clears it", { reset: true }),
    head: "quoted" as const,
  },
  ...OWN_MARGINS,
  /** The styles it marks (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style: STYLE_MARKS,
};

export const COLUMN_ATTRIBUTES = table(COLUMN_FIELDS);

/** A column (specs/decisions, "Columns beside layers"): a guide that its nodes follow, left of the next column's in every layer. */
export interface Column extends Held<typeof COLUMN_FIELDS> {
  id: string;
}

export const columnSchema = z.strictObject({
  id: nodeId,
  ...COLUMN_ATTRIBUTES.schema,
});

/** A column of a parsed file, as the model holds it. */
export function buildColumn(x: z.output<typeof columnSchema>): Column {
  const column: Column = { id: x.id };
  COLUMN_ATTRIBUTES.copy(x, column);
  return column;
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
    ...COLUMN_ATTRIBUTES.words,
    ...PLACE,
  }),
  "column.move": many(ID, PLACE),
  "column.remove": many(ID, {}),
};
