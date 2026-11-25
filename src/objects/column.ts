// A column: its fields, its schema, its form in the .grafical file and the table of its operations.
// Its operations run in operations/apply/column.ts, its difference in operations/diff/column.ts
// and its rules over the whole diagram in operations/checks/columns.ts.

import { z } from "zod";
import type { Diagram } from "./diagram.ts";
import { type Held, table } from "./file/attribute.ts";
import { nodeId, text } from "./file/fields.ts";
import type { Read } from "./file/read.ts";
import { ID, many, PLACE, resettable } from "./file/words.ts";
import { buildHead, readHeads, writeHeads } from "./label.ts";
import type { DiagramNode } from "./node.ts";
import { ownTable, STYLE_MARKS } from "./style.ts";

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
export function columnRanks(d: Diagram): Map<string, number> {
  return new Map((d.columns ?? []).map((c, i) => [c.id, i]));
}

/**
 * A layer's nodes in column order: each column's in turn, and a node in no column right
 * after the node left of it, or first when nothing is left of it. Within that, the
 * layer's own order.
 */
export function inColumnOrder(
  nodes: readonly DiagramNode[],
  ranks: Map<string, number>,
): DiagramNode[] {
  let left = -1;
  return nodes
    .map((n, k) => {
      const r = n.column === undefined ? undefined : ranks.get(n.column);
      if (r !== undefined) left = r;
      return { n, k, key: r ?? left };
    })
    .sort((a, b) => a.key - b.key || a.k - b.k)
    .map((x) => x.n);
}

/** Whether a layer's nodes with a column come in column order. */
export function columnOrdered(nodes: readonly DiagramNode[], ranks: Map<string, number>): boolean {
  let last = -1;
  for (const n of nodes) {
    const r = n.column === undefined ? undefined : ranks.get(n.column);
    if (r === undefined) continue;
    if (r < last) return false;
    last = r;
  }
  return true;
}

/** Puts each layer in column order. Returns the ids of the nodes that moved. */
export function orderByColumns(d: Diagram): string[] {
  if ((d.columns ?? []).length === 0) return [];
  const ranks = columnRanks(d);
  const moved: string[] = [];
  for (const l of d.layers) {
    if (columnOrdered(l.nodes, ranks)) continue;
    const next = inColumnOrder(l.nodes, ranks);
    next.forEach((n, k) => {
      if (l.nodes[k] !== n) moved.push(n.id);
    });
    l.nodes = next;
  }
  return moved;
}

export const COLUMN_ATTRS = COLUMN_ATTRIBUTES.names;

/** The column blocks of the file, in the diagram's order of columns. */
export function writeColumns(d: Diagram): string[] {
  return writeHeads("column", d.columns ?? [], COLUMN_ATTRIBUTES);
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
