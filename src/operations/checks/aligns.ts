// The alignments of nodes across layers, checked over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { nodesIn } from "../../objects/places.ts";

/** A node's `align` names a node that exists, in a layer other than its own, and not one attached to another. */
export function checkAligns(
  d: Diagram,
  index: number,
  layerOf: ReadonlyMap<string, string>,
  nodeIds: readonly string[],
): OpError[] {
  const errors: OpError[] = [];
  d.layers.forEach((l) => {
    nodesIn(d, l).forEach((n) => {
      if (n.align === undefined) return;
      const field = `node ${n.id}.align`;
      const other = layerOf.get(n.align);
      if (other === undefined && nodeIds.includes(n.align)) {
        // Only an attached node lies in no layer here, and it takes no column to align to.
        errors.push({ code: "bad-reference", index, field, found: n.align, facts: { node: n.id } });
      } else if (other === undefined) {
        errors.push({
          code: "unknown-node",
          index,
          field,
          found: n.align,
          facts: { near: closest(n.align, nodeIds) },
        });
      } else if (other === l.id) {
        errors.push({
          code: "align-same-layer",
          index,
          field,
          found: n.align,
          facts: { node: n.id, layer: l.id },
        });
      }
    });
  });
  return errors;
}
