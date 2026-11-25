// The checks of the whole diagram an operation made (DESIGNS.md, "Every write is checked, and each defect has an
// owner"): the integrity of its facts, then what the column grid cannot hold, each turned into errors of the operation.

import type { OpError } from "../../core/errors.ts";
import { validateAlignments, validateGroups, validateSteps } from "../../objects/cells/checks.ts";
import type { Diagram } from "../../objects/diagram.ts";
import type { Themes } from "../../style/themes.ts";
import { checkIntegrity } from "../schema.ts";

/**
 * A check of the whole diagram an operation made: its problems as errors of the operation at `index`. `changed` names
 * what the operation changed, so that an error can name the node it moved.
 */
export type WholeCheck = (
  s: { d: Diagram; changed: readonly string[] },
  index: number,
) => OpError[];

/** An alignment that cannot hold with the order of its layers is an operation error (specs/decisions, "Layout computed again on every change"). */
const alignmentErrors: WholeCheck = (s, index) =>
  validateAlignments(s.d).map((p) => ({
    code: p.code,
    index,
    field: "align",
    found: p.found,
    facts: p.facts,
  }));

/**
 * A group the engine cannot draw without a non-member inside is an operation error (specs/decisions, "Layers unseen,
 * groups as systems"). A layer between members that holds none is boxed over, its nodes beside the box. No field of an
 * operation is at fault, so the facts name what is there.
 */
const groupErrors: WholeCheck = (s, index) =>
  validateGroups(s.d).map((p) => ({ code: p.code, index, found: "", facts: p.facts }));

/**
 * A node placed by steps whose cell another fact keeps is an operation error (specs/decisions, "Steps from another
 * node"). Of two nodes in each other's way, the error names the one the operation moved.
 */
const stepPlaceErrors: WholeCheck = (s, index) =>
  validateSteps(s.d).map((p) => {
    const other = typeof p.facts.node === "string" ? p.facts.node : undefined;
    const swap =
      p.code === "step-blocked" &&
      other !== undefined &&
      !s.changed.includes(p.found) &&
      s.changed.includes(other);
    if (!swap) return { code: p.code, index, field: "from", found: p.found, facts: p.facts };
    return {
      code: p.code,
      index,
      field: "from",
      found: other,
      facts: { ...p.facts, node: p.found },
    };
  });

/**
 * The checks of the whole diagram, in the order they run: the integrity of its facts, then the alignments, the groups
 * and the nodes placed by steps that the column grid cannot hold. Each stops the rest, and its errors say which it was
 * (`stage`, its place here counted from 1), so that a diagram one check refuses is known to pass those before it.
 */
export function wholeChecks(themes: Themes): readonly WholeCheck[] {
  return [
    (s, index) => checkIntegrity(s.d, themes, index),
    alignmentErrors,
    groupErrors,
    stepPlaceErrors,
  ];
}
