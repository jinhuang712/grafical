// The types whose shape shows no dash (DECISIONS.md, "A type sets a shape and a dash, and one object cannot change
// them"), checked over the whole diagram: a dot and a ring are too small for a dash, so a type that draws one takes none.

import type { OpError } from "../../core/errors.ts";
import { builtInType } from "../../objects/classes/type.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { isNodeType, nodeTypes, type Paint, shapeOf, typeValue } from "../../theme/paint.ts";

/**
 * Each type of node, built-in or the diagram's own, whose chain gives a dash to a shape that draws none, where it had
 * been drawn solid with no word.
 */
export function solidShapeProblems(d: Diagram, index: number, P: Paint): OpError[] {
  const own = (d.types ?? [])
    .map((t) => t.id)
    .filter((id) => isNodeType(P, builtInType(d.types, id)));
  return [...nodeTypes(P), ...own].flatMap((id): OpError[] => {
    const shape = shapeOf(P, d.types, id);
    const dash = typeValue(P, d.types, id, "dash");
    if (shape.dashes || dash === undefined) return [];
    return [
      {
        code: "solid-shape",
        index,
        field: `type ${id}.dash`,
        found: String(dash),
        facts: { type: id, shape: shape.name },
      },
    ];
  });
}
