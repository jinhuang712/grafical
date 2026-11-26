// The columns the nodes follow (specs/decisions, "Columns beside layers"), checked over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { nodesIn } from "../../objects/places.ts";
import { laneRun } from "../../objects/runs.ts";

/** Column rules: a node's column exists, and columns and column lanes do not mix. */
export function checkColumns(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  const ids = (d.columns ?? []).map((c) => c.id);
  d.layers.forEach((l, li) => {
    nodesIn(d, l).forEach((n, ni) => {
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
