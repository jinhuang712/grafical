// The nodes of one size (specs/decisions, "A node's width and height take a multiple of its size"), checked over the
// whole diagram: a shape that is a dot has one size, so its node holds no multiple of it.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { DiagramNode } from "../../objects/node.ts";
import { nodesIn, steppedNodes } from "../../objects/places.ts";
import { type Paint, shapeOf } from "../../theme/paint.ts";

/**
 * A dot or a choice holds no multiple of its width or height, since it has one size (specs/decisions, "A node's width
 * and height take a multiple of its size"). One from a style leaves it as it is. The theme's paint gives each type's shape.
 */
export function fixedSizeProblems(d: Diagram, index: number, P: Paint): OpError[] {
  const out: OpError[] = [];
  const check = (n: DiagramNode, at: string) => {
    if (!shapeOf(P, d, n).dot) return;
    for (const k of ["width", "height"] as const) {
      const v = n[k];
      if (v === undefined) continue;
      out.push({
        code: "fixed-size",
        index,
        field: `${at}.${k}`,
        found: String(v),
        facts: { kind: n.type ?? n.kind, node: n.id },
      });
    }
  };
  for (const [li, l] of d.layers.entries()) {
    for (const [ni, n] of nodesIn(d, l).entries()) check(n, `layers[${li}].nodes[${ni}]`);
  }
  for (const [ni, n] of steppedNodes(d).entries()) check(n, `nodes[${ni}]`);
  return out;
}
