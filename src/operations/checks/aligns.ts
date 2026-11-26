// The alignments of nodes across layers, checked over the whole diagram.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { closest } from "../../objects/file/suggest.ts";
import { nodesIn } from "../../objects/places.ts";

/** A node's `align` names a node that exists, in a layer other than its own. */
export function checkAligns(
  d: Diagram,
  index: number,
  layerOf: ReadonlyMap<string, string>,
  nodeIds: readonly string[],
): OpError[] {
  const errors: OpError[] = [];
  d.layers.forEach((l, li) => {
    nodesIn(d, l).forEach((n, ni) => {
      if (n.align === undefined) return;
      const field = `layers[${li}].nodes[${ni}].align`;
      const other = layerOf.get(n.align);
      if (other === undefined) {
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
