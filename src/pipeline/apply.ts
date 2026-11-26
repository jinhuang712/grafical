// The operations handed the themes (specs/decisions, "The parts of src are layers, and a part reads only the parts
// under it"): a stylesheet is another file than the diagram's, so the pipeline, which reads it, hands the operations
// the themes it read, and every write, read and check of a diagram goes through here.

import type { OpError } from "../core/errors.ts";
import type { Diagram } from "../objects/diagram.ts";
import { type ApplyResult, applyOps as applyModel } from "../operations/apply/index.ts";
import type { Op } from "../operations/ops.ts";
import {
  readDiagram as readModel,
  validateDiagram as validateModel,
} from "../operations/schema.ts";
import { THEMES, type Themes, themeOf } from "../theme/themes.ts";

/** The built-in themes and every stylesheet read so far. */
export const LOADED: Themes = {
  builtIn: Object.keys(THEMES),
  of: (name) => themeOf(name === undefined ? {} : { stylesheet: name }),
};

/** Applies operations in turn, handed the themes. */
export function applyOps(diagram: Diagram | null, ops: readonly Op[]): ApplyResult {
  return applyModel(diagram, ops, LOADED);
}

/** A diagram from the text of a .grafical file, or the errors that refuse it. */
export function readDiagram(text: string): Diagram | OpError[] {
  return readModel(text, LOADED);
}

/** Validates a parsed file. Returns the diagram, or every error found. */
export function validateDiagram(raw: unknown): Diagram | OpError[] {
  return validateModel(raw, LOADED);
}
