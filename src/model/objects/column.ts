// A column: its fields, its schema, its form in the .grafical file, its checks and the table of its operations.
// Its operations run in apply/column.ts and its difference in diff/column.ts.

import { z } from "zod";
import type { OpError } from "../../errors.ts";
import { nodeId, styleNames, text } from "../fields.ts";
import { type Read, styles } from "../file/read.ts";
import { block, marks } from "../file/write.ts";
import { closest } from "../suggest.ts";
import { ID, many, PLACE, resettable, STYLE } from "../words.ts";
import type { Diagram } from "./diagram.ts";
import { along, named } from "./label.ts";
import { laneRun } from "./lane.ts";
import type { DiagramNode } from "./node.ts";
import type { Own } from "./style.ts";
import { copyOwn, own, ownAttrs, ownFields, ownWords, takeOwn } from "./style.ts";

/** A column (specs/decisions, "Columns beside layers"): a guide that its nodes follow, left of the next column's in every layer. */
export interface Column extends Own<"column"> {
  id: string;
  /** A heading above the first layer (specs/decisions, "A column may carry a heading"). */
  label?: string;
  /** Where its heading sits, from 0 to 1 along the column's span. Absent: centred. */
  labelAt?: number;
  /** The styles it marks (specs/decisions, "Styles set spacing as CSS does, and a later style wins"). */
  style?: string[];
}

export const columnSchema = z.strictObject({
  id: nodeId,
  label: text.optional(),
  labelAt: z.number().min(0).max(1).optional(),
  ...ownFields("column"),
  style: styleNames,
});

/** A column of a parsed file, as the model holds it. */
export function buildColumn(x: z.output<typeof columnSchema>): Column {
  const column: Column = { id: x.id };
  if (x.label !== undefined) column.label = x.label;
  if (x.labelAt !== undefined) column.labelAt = x.labelAt;
  copyOwn("column", x, column);
  if (x.style !== undefined) column.style = [...x.style];
  return column;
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

/** Column rules: a node's column exists, and columns and column lanes do not mix. */
export function checkColumns(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  const ids = (d.columns ?? []).map((c) => c.id);
  d.layers.forEach((l, li) => {
    l.nodes.forEach((n, ni) => {
      if (n.column === undefined || ids.includes(n.column)) return;
      errors.push({
        code: "unknown-column",
        index,
        field: `layers[${li}].nodes[${ni}].column`,
        found: n.column,
        facts: { near: closest(n.column, ids) },
      });
    });
  });
  if (ids.length > 0 && laneRun(d) === "columns") {
    errors.push({
      code: "column-lanes",
      index,
      field: "columns",
      found: ids[0] as string,
      facts: { lanes: (d.lanes ?? []).map((x) => x.id) },
    });
  }
  return errors;
}

export const COLUMN_ATTRS = ["style", ...ownAttrs("column")];

export function writeColumns(d: Diagram): string[] {
  return (d.columns ?? []).map((c) =>
    block("column", c.id, [...own("column", c), ["style", marks(c.style)]]),
  );
}

export function readColumns(r: Read): Record<string, unknown>[] {
  return r.of("column").map((b) => {
    const o: Record<string, unknown> = { id: b.id };
    takeOwn(b, "column", o);
    styles(b, o);
    named(r, b.id as string, o);
    along(r, b.id as string, o);
    return o;
  });
}

/** The operations on a column, by name, as the command line takes them. */
export const COLUMN_OPS = {
  "column.set": many(ID, {
    label: resettable(text),
    style: STYLE,
    ...ownWords("column"),
    ...PLACE,
  }),
  "column.move": many(ID, PLACE),
  "column.remove": many(ID, {}),
};
