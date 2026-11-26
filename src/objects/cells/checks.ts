// The checks of the facts the column grid reads (specs/decisions, "Layout computed again on every change", "Layers
// unseen, groups as systems", "Steps from another node"): each finds what the grid cannot hold, with no pixel.

import type { Diagram } from "../diagram.ts";
import { steppedNodes } from "../places.ts";
import type { AlignmentProblem } from "./align.ts";
import { buildGrid, type GroupProblem, type StepProblem } from "./index.ts";
import { placeSteps, type StepPlaceProblem } from "./place-steps.ts";
import { withCellTexts } from "./texts.ts";

/** The box a text in a cell is given where only its place counts, not its size. */
const UNSIZED = { w: 8, h: 4 };

/**
 * Alignments that cannot hold (specs/decisions, "Layout computed again on every change"): an aligned node must share its target's
 * column, and the order of a layer, another alignment or a group can put that
 * column on the other side of its neighbours. Also unknown targets, targets in
 * the same layer and a node aligned with itself. The operations turn each into
 * an error.
 */
export function validateAlignments(diagram: Diagram): AlignmentProblem[] {
  return buildGrid(withCellTexts(placeSteps(diagram).d, () => UNSIZED)).alignProblems;
}

/**
 * Groups that cannot be drawn as one node (specs/decisions, "Layers unseen, groups as systems"): a group whose members are split
 * by another node in a layer, and a group that another group or node would have
 * to lie both left and right of. The operations turn each into an
 * error.
 */
export function validateGroups(diagram: Diagram): GroupProblem[] {
  return buildGrid(withCellTexts(placeSteps(diagram).d, () => UNSIZED)).groupProblems;
}

/** Every node placed by steps that cannot be placed, or whose cell another fact keeps (specs/decisions, "Steps from another node"). */
export function validateSteps(d: Diagram): (StepPlaceProblem | StepProblem)[] {
  if (steppedNodes(d).length === 0) return [];
  const placed = placeSteps(d);
  return [...placed.problems, ...buildGrid(placed.d).stepProblems];
}
