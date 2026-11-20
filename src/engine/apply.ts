// The operations told what lies outside the diagram's file (specs/decisions, "The parts of src are layers, and a part
// reads only the parts under it"): the engine reads the stylesheets' words and hands them in, so that every write, read
// and check of a diagram goes through here.

import type { OpError } from "../core/errors.ts";
import type { Diagram } from "../objects/diagram.ts";
import { type ApplyResult, applyOps as applyModel } from "../operations/apply/index.ts";
import type { Op } from "../operations/ops.ts";
import type { Outside } from "../operations/outside.ts";
import {
  readDiagram as readModel,
  validateDiagram as validateModel,
} from "../operations/schema.ts";
import { THEMES, themeOf } from "../style/themes.ts";

/** What the operations are told from outside the diagram's file. */
export const OUTSIDE: Outside = {
  builtIn: Object.keys(THEMES),
  sheet: (name) => {
    const theme = themeOf(name === undefined ? {} : { stylesheet: name });
    return {
      weights: Object.keys(theme.paint.edge.weights),
      styles: theme.styles.map((x) => x.id),
    };
  },
};

/** Applies operations in turn, told what lies outside the file. */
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
