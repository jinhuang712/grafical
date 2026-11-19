// The write path shared by every write command (DESIGNS.md, "The command line comes first, and it holds all an agent needs", specs/decisions, "Defects owned by who can fix them"):
// read, apply, lay out, check, and write only if nothing is wrong.

import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { delta, drawing, warningsOf } from "../check/drawing.ts";
import { check } from "../check/index.ts";
import type { Defect, ErrorCode, Facts, OpError, Warning } from "../errors.ts";
import { layout } from "../layout/index.ts";
import { applyOps } from "../model/apply/index.ts";
import { readDiagram, writeDiagram } from "../model/io.ts";
import type { Diagram } from "../model/objects/diagram.ts";
import type { Op } from "../model/ops.ts";
import type { Scene } from "../scene.ts";
import { createMeasurer } from "../text/index.ts";
import type { Measurer } from "../text/types.ts";
import {
  parseStylesheet,
  provideStylesheet,
  stylesheetProblem,
  stylesheetRefs,
  unknownStyles,
  unknownWeights,
} from "../theme/themes.ts";
import { type Answer, changesOf, warningMoves } from "./answer.ts";
import { inFile, WEIGHTS } from "./in-file.ts";
import { bindMarkOps, loadMarks, settingSlots } from "./marks.ts";
import { type Block, defectBlock, errorBlock, kindsOf, warningBlock } from "./problems.ts";
import { IN_FILE, type Origin } from "./source.ts";

/** What is wrong: the errors and defects that refuse a command, and the warnings a read reports. */
export interface Report {
  ok: boolean;
  errors: OpError[];
  defects: Defect[];
  /** The measured conditions of the drawing, found in the file as it is: on check and render. */
  warnings?: Warning[];
  /** What each id of the diagram the defects are found in names, so that their detail names each by its kind. */
  kinds?: ReadonlyMap<string, string>;
}

/** The report's problems as blocks: its errors, then its defects, then its warnings, which the file has. */
export function blocks(r: Report): Block[] {
  const kinds = r.kinds ?? new Map<string, string>();
  return [
    ...r.errors.map(errorBlock),
    ...r.defects.map((d) => defectBlock(d, kinds)),
    ...(r.warnings ?? []).map((w) => warningBlock(w, IN_FILE)),
  ];
}

/** A refused command's answer: refused, and a block for each problem. Nothing is written. */
export function refused(r: Report): Answer {
  return { outcome: "REFUSED", problems: blocks(r) };
}

/** The report of a command that failed on these errors, with no defects. */
export function failure(errors: OpError[]): Report {
  return { ok: false, errors, defects: [] };
}

/** A file that cannot be had, which no operation causes: its error has no operation's index. */
export function fileError(code: ErrorCode, file: string, facts?: Facts): Report {
  return failure([{ code, index: -1, field: "file", found: file, ...(facts ? { facts } : {}) }]);
}

/** Errors given a source, those that have none yet. */
function sourced(errors: OpError[], source: (e: OpError) => string): OpError[] {
  return errors.map((e) => (e.source !== undefined ? e : { ...e, source: source(e) }));
}

/** True for an error the system raised, such as a file that cannot be read: it carries a code. */
function isSystemError(e: unknown): boolean {
  return e instanceof Error && "code" in e;
}

/**
 * Reads and validates a diagram file. A problem of its text is already in the file; one of reading it is the
 * command's, and gets its source from the caller.
 */
export function loadDiagram(file: string, setting: Set<string> = new Set()): Diagram | Report {
  if (!existsSync(file)) {
    return fileError("file-not-found", file);
  }
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (e) {
    // A file the system cannot read is the file's problem; any other error is grafical's own, and goes on.
    if (!isSystemError(e)) throw e;
    return fileError("file-unreadable", file);
  }
  const inFile = (errors: OpError[]) => failure(sourced(errors, () => IN_FILE));
  const d = readDiagram(text);
  if (Array.isArray(d)) return inFile(d);
  const marks = loadMarks(file, d, setting);
  if (marks.length > 0) return inFile(marks);
  const styles = loadStyles(file, stylesheetRefs(d, []));
  if (styles !== undefined) return inFile(styles.errors);
  // The file is read before its stylesheet, so a weight level is checked here (specs/decisions, "Edge weights").
  const weights = unknownWeights(d);
  if (weights.length > 0) return inFile(weights);
  // A style the diagram marks may be its stylesheet's (specs/decisions, "Styles set spacing as CSS does, and a later style wins").
  const styles2 = unknownStyles(d);
  return styles2.length > 0 ? inFile(styles2) : d;
}

/**
 * Reads the stylesheets a diagram names, relative to its folder, and hands them
 * to layout (specs/decisions, "A stylesheet is a .grafical file, and the built-in ones form a library"). Returns a report for the first one that is missing or wrong,
 * its errors with the source and the operation's index `sourceOf` gives the stylesheet. A style that is not a valid
 * name is left for the model to refuse.
 */
export function loadStyles(
  file: string,
  refs: string[],
  sourceOf?: (ref: string) => { source: string; index: number },
): Report | undefined {
  const of = (ref: string, r: Report) =>
    sourceOf === undefined ? r : failure(r.errors.map((e) => ({ ...e, ...sourceOf(ref) })));
  for (const ref of refs) {
    if (stylesheetProblem(ref) !== undefined) continue;
    const path = resolve(dirname(file), ref);
    if (!existsSync(path)) {
      return of(ref, fileError("style-not-found", path));
    }
    const theme = parseStylesheet(readFileSync(path, "utf8"), ref);
    if (Array.isArray(theme)) return of(ref, failure(theme));
    provideStylesheet(ref, theme);
  }
  return undefined;
}

/** True when a step returned a report, which ends the command, and not its result. */
export function isReport<T extends object>(x: T | Report): x is Report {
  return "ok" in x;
}

/** Writes a file whole or not at all: to a file beside it first, then renamed over it. */
export function writeAtomic(file: string, content: string | Uint8Array) {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, content);
  renameSync(tmp, file);
}

/** What every write would refuse in the file as it is: the checks of a whole diagram, with no operation applied. */
export function fileErrors(d: Diagram): Report | undefined {
  const r = applyOps(d, []);
  return "errors" in r ? failure(sourced(r.errors, () => IN_FILE)) : undefined;
}

/**
 * Lays out and checks a diagram as it is in its file, so that each defect is already in the file. With `agent`,
 * only the defects the agent can fix: engine-owned ones are the engine's to avoid, and only `check --all` reports
 * them (specs/decisions, "Defects owned by who can fix them").
 */
export function inspect(d: Diagram, m: Measurer, owners: "agent" | "all" = "agent"): Defect[] {
  const defects = check(d, layout(d, m), m).map((x) => ({ ...x, source: IN_FILE }));
  return owners === "all" ? defects : defects.filter((x) => x.owner === "agent");
}

/** A change grafical would accept: the diagram before and after it, and the picture after it. */
interface Planned {
  base: Diagram | null;
  next: Diagram;
  m: Measurer;
  scene: Scene;
}

/** Whether a write makes a new file, as diagram.set does with no file yet, or changes the file there is. */
type WriteMode = "create" | "change";

/**
 * The diagram a write starts from: none for a new file, which must not exist yet, or the file's diagram. A problem
 * reading it is the command's.
 */
function baseOf(file: string, op: Op, mode: WriteMode, origin: Origin): Diagram | null | Report {
  const command = () => origin.command;
  if (mode === "create") {
    return existsSync(file)
      ? failure(sourced(fileError("file-exists", file).errors, command))
      : null;
  }
  const loaded = loadDiagram(file, settingSlots([op]));
  return isReport(loaded) ? failure(sourced(loaded.errors, command)) : loaded;
}

/**
 * Applies an operation to the file's diagram in memory and checks the result, writing
 * nothing. With mode `create`, there is no file yet: the operation is diagram.set,
 * and an existing file is refused. A refusal's problems carry their sources, from `origin`.
 */
async function plan(
  file: string,
  op: Op,
  mode: WriteMode,
  origin: Origin,
): Promise<Planned | Report> {
  const base = baseOf(file, op, mode, origin);
  if (base !== null && isReport(base)) return base;
  const named = op.op === "diagram.set" && op.stylesheet !== "-" ? op.stylesheet : undefined;
  // A stylesheet the operation names is the command's; the others are the file's.
  const styles = loadStyles(file, stylesheetRefs(base, [named]), (ref) =>
    ref === named ? { source: origin.command, index: 0 } : { source: IN_FILE, index: -1 },
  );
  if (styles !== undefined) return styles;
  const m = await createMeasurer();
  const bound = bindMarkOps(file, [op]);
  if (bound.errors.length > 0) {
    return failure(sourced(bound.errors, () => origin.command));
  }
  const a = attempt(base, bound.ops[0] as Op, origin, m);
  return isReport(a) ? a : { base, ...a, m };
}

/**
 * Applies an operation to a diagram in memory and checks the result, as a write does: the diagram it makes, or what it
 * would be refused for, each problem with its source: the command, or the file when the file already had it.
 */
export function attempt(
  base: Diagram | null,
  op: Op,
  origin: Origin,
  m: Measurer,
): Report | { next: Diagram; scene: Scene } {
  const result = applyOps(base, [op]);
  const weights = "errors" in result ? [] : unknownWeights(result.diagram);
  if ("errors" in result || weights.length > 0) {
    const errors =
      "errors" in result
        ? result.errors
        : weights.map((e) => ({ ...e, whole: true as const, stage: WEIGHTS }));
    const was = inFile(base, m);
    // An error of the whole diagram is the file's when the file already had it, else the command's. One that cannot be
    // told is no operation's: it has no index.
    return failure(
      errors.map((e) => {
        if (e.whole === undefined) return { ...e, source: origin.command };
        const s = was.error(e);
        if (s === "present") return { ...e, source: IN_FILE };
        return { ...e, index: s === "absent" ? 0 : -1, source: origin.command };
      }),
    );
  }
  const scene = layout(result.diagram, m);
  const defects = check(result.diagram, scene, m).filter((x) => x.owner === "agent");
  if (defects.length > 0) {
    const was = inFile(base, m);
    return {
      ok: false,
      errors: [],
      defects: defects.map((d) => ({
        ...d,
        source: was.defect(d) === "present" ? IN_FILE : origin.command,
      })),
      kinds: kindsOf(result.diagram),
    };
  }
  return { next: result.diagram, scene };
}

/**
 * Applies an operation to the file's diagram and writes it, or refuses and writes nothing
 * (specs/decisions, "An answer says what happened, and a write reports only what it changed"). It answers what it did
 * to each object, found by comparing the diagram before and after, and how the warnings moved: the ones it brought,
 * with the command as their source, and the ones it cleared. A file it would leave byte for byte as it is stays
 * unwritten.
 */
export async function runWrite(
  file: string,
  op: Op,
  origin: Origin,
  create = false,
): Promise<Answer> {
  const p = await plan(file, op, create ? "create" : "change", origin);
  if (isReport(p)) return refused(p);
  const text = writeDiagram(p.next);
  if (p.base !== null && readFileSync(file, "utf8") === text) return { outcome: "UNCHANGED" };
  writeAtomic(file, text);
  const after = warningsOf(drawing(p.next, p.scene), p.next);
  // The file's own warnings, which the diagram before the write is laid out for.
  const before = p.base === null ? [] : warningsOf(drawing(p.base, layout(p.base, p.m)), p.base);
  const { added, moves } = warningMoves(before, after);
  return {
    outcome: "WRITTEN",
    changes: changesOf(p.base, p.next, op),
    warnings: moves,
    problems: added.map((w) => warningBlock(w, origin.command)),
  };
}

/**
 * What a command would do, with --try (specs/decisions, "Records over prose"): what it would do to each object, and
 * the counts of the drawing before and after it, with nothing written. The agent decides what to try; grafical
 * measures.
 */
export async function tryWrite(file: string, op: Op, origin: Origin): Promise<Answer> {
  const p = await plan(file, op, "change", origin);
  if (isReport(p)) return refused(p);
  const base = p.base as Diagram;
  const before = drawing(base, layout(base, p.m)).counts;
  const after = drawing(p.next, p.scene).counts;
  return {
    outcome: "TRIED",
    changes: changesOf(base, p.next, op),
    before,
    after,
    delta: delta(before, after),
  };
}
