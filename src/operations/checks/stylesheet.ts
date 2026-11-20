// The stylesheet the diagram names, checked against those that lie outside it.

import type { OpError } from "../../core/errors.ts";
import type { Diagram } from "../../objects/diagram.ts";
import { stylesheetProblem, stylesheetsAllowed } from "../../objects/file/fields.ts";

/** The stylesheet the diagram names must be one that exists. */
export function checkStylesheet(d: Diagram, builtIn: readonly string[], index: number): OpError[] {
  const errors: OpError[] = [];
  if (d.stylesheet !== undefined) {
    const problem = stylesheetProblem(d.stylesheet, builtIn);
    if (problem !== undefined) {
      errors.push({
        code: problem,
        index,
        field: "stylesheet",
        found: d.stylesheet,
        facts: { allowed: stylesheetsAllowed(builtIn) },
      });
    }
  }
  return errors;
}
