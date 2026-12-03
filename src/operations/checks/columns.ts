// The columns the nodes follow (specs/decisions, "Columns beside layers"), checked over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { among } from "../../objects/members.ts";
import { NODE_ATTRIBUTES } from "../../objects/nodes/node.ts";
import { nodesIn } from "../../objects/places.ts";
import { laneRun } from "../../objects/runs.ts";

/** Column rules: a node's column exists, and columns and column lanes do not mix. */
export function checkColumns(d: Diagram, index: number): OpError[] {
  const errors: OpError[] = [];
  const ids = (d.columns ?? []).map((c) => c.id);
  const names = among(d);
  for (const l of d.layers) {
    for (const n of nodesIn(d, l)) {
      errors.push(
        ...NODE_ATTRIBUTES.unknown({ column: n.column }, names, index, (f) => `node ${n.id}.${f}`),
      );
    }
  }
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
