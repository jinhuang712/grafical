// The model told what lies outside the diagram's file (specs/decisions, "The parts of src are layers, and a part reads
// only the parts under it"): the engine reads it from the parts above the model and hands it in, so that every write,
// read and check of a diagram goes through here.

import type { OpError } from "../core/errors.ts";
import { type ApplyResult, applyOps as applyModel } from "../model/apply/index.ts";
import { readDiagram as readModel } from "../model/io.ts";
import type { Diagram } from "../model/objects/diagram.ts";
import type { Op } from "../model/ops.ts";
import type { Outside } from "../model/outside.ts";
import { validateDiagram as validateModel } from "../model/schema.ts";
import { THEMES, themeOf } from "../style/themes.ts";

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
