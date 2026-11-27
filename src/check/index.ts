// Defect checker (specs/decisions, "Defects owned by who can fix them"). Pure: it reads the diagram, the scene and a
// measurer, and returns every mechanical flaw, in a deterministic order.

import { DEFECT_CODES, DEFECT_OWNER, type Defect } from "../core/errors.ts";
import type { Scene } from "../layout/scene.ts";
import { placeAttached } from "../objects/attached.ts";
import { placeSteps } from "../objects/cells/place-steps.ts";
import type { Diagram } from "../objects/diagram.ts";
import type { Measurer } from "../text/types.ts";
import { checkSteps } from "./badges.ts";
import { checkLabelRoom } from "./blocked.ts";
import { checkEdgeOverlap, checkNeedlessBend, checkWalls } from "./edges.ts";
import type { Found } from "./found.ts";
import { checkLabelCollision, checkTextCrossing } from "./labels.ts";
import {
  checkEdgeThroughNode,
  checkGroupIntruder,
  checkLaneStray,
  checkMarkCovers,
  checkNodeOverlap,
} from "./nodes.ts";
import { checkLaneLabels, checkMissingGlyphs, checkNotes, checkOverflow } from "./text.ts";
import { type CheckOptions, checkBarsAcross, checkTitles } from "./titles.ts";

export { acrossTitle, type CheckOptions } from "./titles.ts";

/** The order of two strings: -1, 0 or 1. */
function compare(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Every defect, agent-owned and engine-owned, in a deterministic order (specs/decisions, "Defects owned by who can fix them").
 * With `places: false`, a blocked title does not list the places clear of edges, each of which takes a layout: for the
 * write path, which only asks which defects a diagram has while it finds where one comes from.
 */
export function check(
  facts: Diagram,
  scene: Scene,
  measurer: Measurer,
  options: CheckOptions = {},
): Defect[] {
  // Nodes placed by steps and attached nodes are checked in the layers they are drawn in (specs/decisions, "Steps from
  // another node").
  const diagram = placeAttached(placeSteps(facts).d);
  const out: Found[] = [];
  checkOverflow(diagram, scene, out);
  checkLaneLabels(scene, out);
  checkNodeOverlap(diagram, scene, out);
  checkMarkCovers(scene, out);
  checkEdgeThroughNode(scene, out);
  checkLabelCollision(scene, out);
  checkSteps(scene, out);
  checkEdgeOverlap(scene, out);
  checkNeedlessBend(scene, out);
  checkTextCrossing(scene, out);
  checkLabelRoom(scene, out);
  checkGroupIntruder(scene, out);
  checkLaneStray(diagram, scene, out);
  checkWalls(diagram, scene, out);
  checkTitles(facts, scene, measurer, options, out);
  checkBarsAcross(scene, out);
  checkNotes(diagram, measurer, out);
  checkMissingGlyphs(diagram, measurer, out);
  const order = (d: Found): number => DEFECT_CODES.indexOf(d.code);
  return out
    .sort(
      (a, b) =>
        order(a) - order(b) ||
        compare(a.elements.join("\u0000"), b.elements.join("\u0000")) ||
        compare(
          `${a.field ?? ""}\u0000${a.found ?? ""}`,
          `${b.field ?? ""}\u0000${b.found ?? ""}`,
        ) ||
        compare(JSON.stringify(a.facts), JSON.stringify(b.facts)),
    )
    .map((d) => ({
      code: d.code,
      owner: DEFECT_OWNER[d.code],
      elements: d.elements,
      ...(d.field !== undefined ? { field: d.field } : {}),
      ...(d.found !== undefined ? { found: d.found } : {}),
      facts: d.facts,
    }));
}
