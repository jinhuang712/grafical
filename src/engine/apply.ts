// The model told what lies outside the diagram's file (specs/decisions, "The parts of src are layers, and a part reads
// only the parts under it"): the engine reads it from the parts above the model and hands it in, so that every write,
// read and check of a diagram goes through here.

import type { OpError } from "../core/errors.ts";
import { validateAlignments, validateGroups, validateSteps } from "../objects/cells/checks.ts";
import { placeSteps } from "../objects/cells/place-steps.ts";
import type { Diagram } from "../objects/diagram.ts";
import { type ApplyResult, applyOps as applyModel } from "../operations/apply/index.ts";
import type { Op } from "../operations/ops.ts";
import type { Outside, WholeCheck } from "../operations/outside.ts";
import {
  readDiagram as readModel,
  validateDiagram as validateModel,
} from "../operations/schema.ts";
import { THEMES, themeOf } from "../style/themes.ts";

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

/** What the model is told from outside the diagram's file. */
export const OUTSIDE: Outside = {
  builtIn: Object.keys(THEMES),
  sheet: (name) => {
    const theme = themeOf(name === undefined ? {} : { stylesheet: name });
    return {
      weights: Object.keys(theme.paint.edge.weights),
      styles: theme.styles.map((x) => x.id),
    };
  },
  placed: (d) => placeSteps(d).d,
  checks: [alignmentErrors, groupErrors, stepPlaceErrors],
};

/** Applies operations in turn, as the model does, told what lies outside the file. */
export function applyOps(diagram: Diagram | null, ops: readonly Op[]): ApplyResult {
  return applyModel(diagram, ops, OUTSIDE);
}

/** A diagram from the text of a .grafical file, or the errors that refuse it. */
export function readDiagram(text: string): Diagram | OpError[] {
  return readModel(text, OUTSIDE);
}

/** Validates a parsed file. Returns the diagram, or every error found. */
export function validateDiagram(raw: unknown): Diagram | OpError[] {
  return validateModel(raw, OUTSIDE);
}
