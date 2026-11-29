// The operations handed the themes (specs/decisions, "The parts of src are layers, and a part reads only the parts
// under it"): a stylesheet is another file than the diagram's, so the pipeline, which reads it, hands the operations
// the themes it read, runs the column grid's checks after them, and every write, read and check of a diagram goes
// through here.

import type { OpError } from "../core/errors.ts";
import { validateAlignments, validateGroups } from "../layout/grid/checks.ts";
import type { Diagram } from "../objects/diagram.ts";
import { writeDiagram } from "../objects/io.ts";
import { type ApplyResult, applyOp, checkFacts } from "../operations/apply/index.ts";
import type { Op } from "../operations/ops.ts";
import {
  readDiagram as readModel,
  validateDiagram as validateModel,
} from "../operations/schema.ts";
import { THEMES, type Themes, themeOf } from "../theme/themes.ts";

/** Stage number of the first column grid check, after the whole-diagram integrity check at 1. */
const GRID_STAGE_BASE = 2;

/** The built-in themes and every stylesheet read so far. */
export const LOADED: Themes = {
  builtIn: Object.keys(THEMES),
  of: (name) => themeOf(name === undefined ? {} : { stylesheet: name }),
};

/** An alignment that cannot hold with the order of its layers is an operation error (specs/decisions, "Layout computed again on every change"). */
function alignmentErrors(d: Diagram, index: number): OpError[] {
  return validateAlignments(d).map((p) => ({
    code: p.code,
    index,
    field: "align",
    found: p.found,
    facts: p.facts,
  }));
}

/**
 * A group the engine cannot draw without a non-member inside is an operation error (specs/decisions, "Layers unseen,
 * groups as systems"). A layer between members that holds none is boxed over, its nodes beside the box. No field of an
 * operation is at fault, so the facts name what is there.
 */
function groupErrors(d: Diagram, index: number): OpError[] {
  return validateGroups(d).map((p) => ({ code: p.code, index, found: "", facts: p.facts }));
}

/**
 * The column grid's checks of the whole diagram, after integrity: alignments, then groups. Each stops the rest, and
 * its errors carry their `stage` so a diagram one check refuses is known to pass those before it.
 */
function checkGrid(d: Diagram, index: number): OpError[] {
  const checks = [alignmentErrors, groupErrors];
  for (const [k, check] of checks.entries()) {
    const errors = check(d, index);
    if (errors.length > 0)
      return errors.map((e) => ({ ...e, whole: true, stage: GRID_STAGE_BASE + k }));
  }
  return [];
}

/** Applies operations in turn, handed the themes and checked against the column grid. */
export function applyOps(diagram: Diagram | null, ops: readonly Op[]): ApplyResult {
  if (ops.length === 0) {
    if (diagram === null) return { errors: [{ code: "no-diagram", index: 0, found: "" }] };
    const r = checkFacts(structuredClone(diagram), LOADED, 0);
    if ("errors" in r) return r;
    const grid = checkGrid(r.diagram, 0);
    return grid.length > 0 ? { errors: grid } : r;
  }
  let d = diagram;
  let changed: string[] = [];
  for (const [i, given] of ops.entries()) {
    const r = applyOp(d, given, LOADED, i);
    if ("errors" in r) return r;
    const grid = checkGrid(r.diagram, i);
    if (grid.length > 0) return { errors: grid };
    if (d !== null && writeDiagram(r.diagram) === writeDiagram(d)) continue;
    changed = [...new Set([...changed, ...r.changed])];
    d = r.diagram;
  }
  return { diagram: d as Diagram, changed };
}

/** A diagram from the text of a .grafical file, or the errors that refuse it. */
export function readDiagram(text: string): Diagram | OpError[] {
  return readModel(text, LOADED);
}

/** Validates a parsed file. Returns the diagram, or every error found. */
export function validateDiagram(raw: unknown): Diagram | OpError[] {
  return validateModel(raw, LOADED);
}
