// The operations handed the themes (DECISIONS.md, "The parts of src are layers, and a part reads only the parts
// under it"): a stylesheet is another file than the diagram's, so the pipeline, which reads it, hands the operations
// the themes it read, runs the column grid's checks after them, and every write, read and check of a diagram goes
// through here.

import type { OpError } from "../core/errors.ts";
import type { Grid } from "../layout/grid/index.ts";
import { type Landed, land } from "../layout/index.ts";
import type { Diagram } from "../objects/diagram.ts";
import { writeDiagram } from "../objects/io.ts";
import { applyOp, checkFacts, INTEGRITY_STAGE } from "../operations/apply/index.ts";
import type { Op } from "../operations/ops.ts";
import {
  readDiagram as readModel,
  validateDiagram as validateModel,
} from "../operations/schema.ts";
import { THEMES, type Themes, themeOf, unknownWeights } from "../theme/themes.ts";

/** What applying operations returns: the diagram, changed ids and where its nodes landed, or refusal errors. */
export type Applied =
  | { diagram: Diagram; changed: string[]; landed: Landed }
  | { errors: OpError[] };

/** The built-in themes and every stylesheet read so far. */
export const LOADED: Themes = {
  builtIn: Object.keys(THEMES),
  of: (name) => themeOf(name === undefined ? {} : { stylesheet: name }),
};

/** An alignment that cannot hold with the order of its layers is an operation error (DECISIONS.md, "Layout computed again on every change"). */
function alignmentErrors(grid: Grid, index: number): OpError[] {
  return grid.alignProblems.map((p) => ({
    code: p.code,
    index,
    field: "align",
    found: p.found,
    facts: p.facts,
  }));
}

/**
 * A group the engine cannot draw without a non-member inside is an operation error (DECISIONS.md, "Layers unseen,
 * groups as systems"). A layer between members that holds none is boxed over, its nodes beside the box. No field of an
 * operation is at fault, so the facts name what is there.
 */
function groupErrors(grid: Grid, index: number): OpError[] {
  return grid.groupProblems.map((p) => ({ code: p.code, index, found: "", facts: p.facts }));
}

/**
 * The checks of the whole diagram after its integrity, in order: the column grid's alignments and groups, then the
 * weight levels its stylesheet knows (DECISIONS.md, "Edge weights"). Each stops the rest, and its errors carry their
 * `stage` so a diagram one check refuses is known to pass those before it.
 */
function checkWhole(d: Diagram, grid: Grid, index: number): OpError[] {
  const checks = [
    () => alignmentErrors(grid, index),
    () => groupErrors(grid, index),
    () => unknownWeights(d, index),
  ];
  for (const [k, check] of checks.entries()) {
    const errors = check();
    if (errors.length > 0) {
      return errors.map((e) => ({ ...e, whole: true, stage: INTEGRITY_STAGE + 1 + k }));
    }
  }
  return [];
}

/** Applies operations in turn, handed the themes and landed once per write against the column grid. */
export function applyOps(diagram: Diagram | null, ops: readonly Op[]): Applied {
  if (ops.length === 0) {
    if (diagram === null) return { errors: [{ code: "no-diagram", index: 0, found: "" }] };
    const r = checkFacts(structuredClone(diagram), LOADED, 0);
    if ("errors" in r) return r;
    const landed = land(r.diagram);
    const whole = checkWhole(r.diagram, landed.grid, 0);
    return whole.length > 0 ? { errors: whole } : { ...r, landed };
  }
  let d = diagram;
  let landed: Landed | undefined;
  let changed: string[] = [];
  for (const [i, given] of ops.entries()) {
    const r = applyOp(d, given, LOADED, i);
    if ("errors" in r) return r;
    const next = land(r.diagram);
    const whole = checkWhole(r.diagram, next.grid, i);
    if (whole.length > 0) return { errors: whole };
    landed = next;
    if (d !== null && writeDiagram(r.diagram) === writeDiagram(d)) continue;
    changed = [...new Set([...changed, ...r.changed])];
    d = r.diagram;
  }
  return { diagram: d as Diagram, changed, landed: landed as Landed };
}

/** A diagram from the text of a .grafical file, or the errors that refuse it. */
export function readDiagram(text: string): Diagram | OpError[] {
  return readModel(text, LOADED);
}

/** Validates a parsed file. Returns the diagram, or every error found. */
export function validateDiagram(raw: unknown): Diagram | OpError[] {
  return validateModel(raw, LOADED);
}
